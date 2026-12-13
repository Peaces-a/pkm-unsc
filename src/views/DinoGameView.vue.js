import { onMounted, onUnmounted, ref } from 'vue';
const BEST_KEY = 'pkm-dino-best';
const LOCAL_BEST_KEY = 'pkm-dino-best';
const canvasRef = ref(null);
const state = ref('ready');
const score = ref(0);
const best = ref(0);
const paused = ref(false);
/** 结束后短暂锁定输入，避免长按空格导致瞬间重开 */
const canRestart = ref(false);
let restartTimer = null;
const isPopup = typeof window !== 'undefined' && !!window.opener && window.opener !== window;
let ctx = null;
let raf = 0;
let last = 0;
let W = 320;
let H = 160;
let ro = null;
const GROUND_PAD = 46;
const GRAVITY = 0.72;
const JUMP_V = -12.6;
/* ---------- 难度曲线参数 ----------
 * 旧实现的问题：速度每 900 距离涨 1（上限 14），
 * 而障碍生成间隔除以 (speed / 5) —— 速度越快间隔越短，
 * 两者相乘让「障碍间距」恒定 450px，但「一次跳跃的距离」随速度线性增长。
 *
 * 实测：600 分时余量只剩 42px，800 分后跳跃距离超过障碍间距，
 *       变成物理上不可能通过（必死）。
 *
 * 现在改为：
 *   · 速度增长更缓，上限更低（5 → 8.5）
 *   · 障碍间距按「跳跃距离 + 安全余量」动态计算，永远留可反应的空间
 *   · 高分时只靠间隙变化制造压力，不靠缩短间距
 */
/** 起始速度 */
const SPEED_MIN = 5;
/** 极限速度：比原来 14 低很多，仍然看得出变快 */
const SPEED_MAX = 8.5;
/** 速度增长的距离系数：从 900 调到 2600，涨速约为原来的 1/3 */
const SPEED_RAMP = 2600;
/** 一次完整跳跃的滞空帧数（vy 从 -JUMP_V 到 +JUMP_V） */
const AIR_FRAMES = (2 * Math.abs(JUMP_V)) / GRAVITY;
/**
 * 生成下一个障碍前要等的帧数。
 *
 * 不用「固定帧数 ÷ 速度倍率」，而是先算出「至少要多大的间距」，
 * 再换算成当前速度下的帧数 —— 这样无论速度多快，
 * 障碍之间永远留得下一次起跳 + 反应时间的空间。
 */
function nextSpawnFrames(currentSpeed) {
    // 一次跳跃在这段时间内前进的距离
    const jumpDist = currentSpeed * AIR_FRAMES;
    // 安全余量：速度越快给得越多（反应时间按距离算才公平）
    const safety = 90 + currentSpeed * 14;
    /*
     * 随机间隙 + 节奏起伏。
     * 越是接近速度上限，随机范围越窄（避免忽快忽慢打乱手感），
     * 但用一个低频正弦制造「密一段、疏一段」的呼吸感，
     * 让长时间游玩不至于变成机械重复。
     */
    const t = performance.now() / 1000;
    const breathe = 1 + 0.22 * Math.sin(t * 0.35);
    const jitterMax = Math.max(40, 150 - (currentSpeed - SPEED_MIN) * 24);
    const gap = jumpDist + safety * breathe + Math.random() * jitterMax;
    return gap / currentSpeed;
}
const dino = { x: 60, w: 46, h: 48, duckH: 28, y: 0, vy: 0, onGround: true, ducking: false };
let obstacles = [];
let clouds = [];
let speed = 5;
let distance = 0;
let spawnTimer = 0;
function groundY() {
    return H - GROUND_PAD;
}
function reset() {
    obstacles = [];
    clouds = [];
    speed = SPEED_MIN;
    distance = 0;
    spawnTimer = 40;
    score.value = 0;
    dino.ducking = false;
    dino.onGround = true;
    dino.vy = 0;
    dino.y = groundY() - dino.h;
}
function loadBest() {
    try {
        return Number(localStorage.getItem(LOCAL_BEST_KEY)) || 0;
    }
    catch {
        return 0;
    }
}
function saveBest(v) {
    try {
        localStorage.setItem(BEST_KEY, String(v));
    }
    catch {
        /* ignore */
    }
}
function resize() {
    const el = canvasRef.value;
    if (!el)
        return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10)
        return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width;
    H = rect.height;
    el.width = Math.floor(W * dpr);
    el.height = Math.floor(H * dpr);
    ctx = el.getContext('2d');
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state.value !== 'running')
        dino.y = groundY() - dino.h;
    draw();
}
function jump() {
    if (state.value === 'ready') {
        state.value = 'running';
        paused.value = false;
        reset();
        return;
    }
    if (state.value === 'over') {
        // 结束后需等待锁定时间，且不响应长按自动重复
        if (!canRestart.value)
            return;
        state.value = 'running';
        paused.value = false;
        reset();
        return;
    }
    if (paused.value) {
        paused.value = false;
        return;
    }
    if (dino.onGround) {
        dino.vy = JUMP_V;
        dino.onGround = false;
    }
}
function setDuck(on) {
    dino.ducking = on && state.value === 'running' && dino.onGround;
}
function gameOver() {
    state.value = 'over';
    canRestart.value = false;
    if (score.value > best.value) {
        best.value = score.value;
        saveBest(best.value);
    }
    if (restartTimer)
        clearTimeout(restartTimer);
    restartTimer = setTimeout(() => {
        canRestart.value = true;
    }, 800);
}
function update(dt) {
    speed = Math.min(SPEED_MAX, SPEED_MIN + distance / SPEED_RAMP);
    distance += speed * dt;
    score.value = Math.floor(distance / 10);
    // 恐龙物理
    dino.vy += GRAVITY * dt;
    dino.y += dino.vy * dt;
    const targetH = dino.ducking && dino.onGround ? dino.duckH : dino.h;
    const gy = groundY() - targetH;
    if (dino.y >= gy) {
        dino.y = gy;
        dino.vy = 0;
        dino.onGround = true;
    }
    // 生成障碍
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
        const h = 34 + Math.random() * 36;
        const w = 18 + Math.random() * 22;
        obstacles.push({ x: W + 24, w, h, y: groundY() - h });
        spawnTimer = nextSpawnFrames(speed);
    }
    for (const o of obstacles)
        o.x -= speed * dt;
    obstacles = obstacles.filter((o) => o.x + o.w > -24);
    // 云
    if (Math.random() < 0.012) {
        clouds.push({ x: W + 40, y: 24 + Math.random() * 70, s: 0.6 + Math.random() * 0.9 });
    }
    for (const c of clouds)
        c.x -= speed * 0.25 * dt;
    clouds = clouds.filter((c) => c.x > -80);
    // 碰撞
    const dw = dino.ducking ? 62 : dino.w;
    const dh = dino.ducking ? dino.duckH : dino.h;
    const box = { x: dino.x + 8, y: dino.y + 6, w: dw - 16, h: dh - 12 };
    for (const o of obstacles) {
        if (box.x < o.x + o.w &&
            box.x + box.w > o.x &&
            box.y < o.y + o.h &&
            box.y + box.h > o.y) {
            gameOver();
            return;
        }
    }
}
function drawDino() {
    if (!ctx)
        return;
    const duck = dino.ducking;
    const w = duck ? 62 : dino.w;
    const h = duck ? dino.duckH : dino.h;
    const x = dino.x;
    const y = dino.y;
    ctx.fillStyle = '#3a3a3a';
    // 身体
    ctx.fillRect(x + 6, y + (duck ? 6 : 16), w - 18, h - (duck ? 6 : 24));
    // 头
    ctx.fillRect(x + w - 20, y + (duck ? 0 : 2), 18, 16);
    // 尾巴
    ctx.fillRect(x, y + (duck ? 8 : 20), 8, 9);
    // 眼睛
    ctx.fillStyle = '#f7f7f7';
    ctx.fillRect(x + w - 9, y + (duck ? 3 : 6), 3, 3);
    // 腿
    ctx.fillStyle = '#3a3a3a';
    const legPhase = Math.floor(performance.now() / 110) % 2;
    const legY = y + h - 9;
    ctx.fillRect(x + 12, legY, 6, 9 - (legPhase ? 3 : 0));
    ctx.fillRect(x + 24, legY, 6, 9 - (legPhase ? 0 : 3));
}
function draw() {
    if (!ctx)
        return;
    ctx.clearRect(0, 0, W, H);
    // 地面
    ctx.strokeStyle = '#8a8a8a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY());
    ctx.lineTo(W, groundY());
    ctx.stroke();
    // 地面碎石（随距离滚动）
    ctx.fillStyle = '#cfcfcf';
    const offset = distance % 60;
    for (let x = -offset; x < W; x += 60) {
        ctx.fillRect(x, groundY() + 8, 14, 2);
        ctx.fillRect(x + 30, groundY() + 16, 8, 2);
    }
    // 云
    ctx.fillStyle = '#dcdcdc';
    for (const c of clouds) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, 13 * c.s, 0, Math.PI * 2);
        ctx.arc(c.x + 15 * c.s, c.y + 3, 10 * c.s, 0, Math.PI * 2);
        ctx.fill();
    }
    // 障碍（仙人掌）
    ctx.fillStyle = '#535353';
    for (const o of obstacles) {
        const cx = o.x + o.w / 2;
        ctx.fillRect(cx - 4, o.y, 8, o.h);
        ctx.fillRect(cx - o.w / 2 + 2, o.y + o.h * 0.32, 6, o.h * 0.42);
        ctx.fillRect(cx + o.w / 2 - 8, o.y + o.h * 0.2, 6, o.h * 0.5);
        ctx.fillRect(cx - 3, o.y + 4, 6, 6);
    }
    drawDino();
}
function frame(now) {
    const dt = Math.min(2.8, (now - (last || now)) / 16.666);
    last = now;
    if (!paused.value && state.value === 'running')
        update(dt);
    draw();
    raf = requestAnimationFrame(frame);
}
function onKeydown(e) {
    // 忽略长按产生的自动重复，避免结束后瞬间重开
    if (e.repeat)
        return;
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault();
        jump();
        return;
    }
    if (e.key === 'ArrowDown') {
        e.preventDefault();
        setDuck(true);
        return;
    }
    if (e.key === 'Escape')
        closeWindow();
}
function onKeyup(e) {
    if (e.key === 'ArrowDown')
        setDuck(false);
}
function onVisibility() {
    if (document.visibilityState === 'hidden')
        paused.value = true;
}
function closeWindow() {
    if (isPopup)
        window.close();
    else
        window.history.back();
}
onMounted(() => {
    best.value = loadBest();
    reset();
    resize();
    ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
    if (ro && canvasRef.value)
        ro.observe(canvasRef.value);
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKeydown);
    window.addEventListener('keyup', onKeyup);
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(frame);
});
onUnmounted(() => {
    cancelAnimationFrame(raf);
    if (restartTimer)
        clearTimeout(restartTimer);
    ro?.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('keydown', onKeydown);
    window.removeEventListener('keyup', onKeyup);
    document.removeEventListener('visibilitychange', onVisibility);
});
const __VLS_ctx = {};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
void __VLS_ctx, __VLS_components, __VLS_intrinsics, __VLS_directives;
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    best: {},
    isPopup: {},
    score: {},
    state: {},
    canRestart: {},
    paused: {},
});
const __VLS_template = () => {
    const { best, isPopup, score, state, canRestart, paused } = __VLS_dotValueBindings();
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ onContextmenu: () => { } },
        ...{ class: "h-screen flex flex-col bg-[#f7f7f7]" },
    });
    /** @type {__VLS_StyleScopedClasses['h-screen']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
    /** @type {__VLS_StyleScopedClasses['bg-[#f7f7f7]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
        ...{ class: "shrink-0 flex items-center justify-between px-5 py-3 bg-white border-b border-neutral-200" },
    });
    /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
    /** @type {__VLS_StyleScopedClasses['px-5']} */ ;
    /** @type {__VLS_StyleScopedClasses['py-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-b']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "font-serif text-lg font-bold text-neutral-800" },
    });
    /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
    /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex items-center gap-4 text-[13px] text-neutral-500" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-[13px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-500']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.b, __VLS_intrinsics.b)({
        ...{ class: "font-mono text-neutral-800" },
    });
    /** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
    (String(best.value).padStart(5, '0'));
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (closeWindow) },
        ...{ class: "pkm-btn pkm-btn-sm" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    (isPopup.value ? '✕ 关闭窗口' : '← 返回');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex-1 min-h-0 flex flex-col items-center justify-center gap-3 px-6 py-4" },
    });
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-h-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['px-6']} */ ;
    /** @type {__VLS_StyleScopedClasses['py-4']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "font-mono text-3xl font-bold tabular-nums text-neutral-700" },
    });
    /** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-3xl']} */ ;
    /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
    /** @type {__VLS_StyleScopedClasses['tabular-nums']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-700']} */ ;
    (String(score.value).padStart(5, '0'));
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "relative w-full max-w-[980px] aspect-[980/260] select-none" },
    });
    /** @type {__VLS_StyleScopedClasses['relative']} */ ;
    /** @type {__VLS_StyleScopedClasses['w-full']} */ ;
    /** @type {__VLS_StyleScopedClasses['max-w-[980px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['aspect-[980/260]']} */ ;
    /** @type {__VLS_StyleScopedClasses['select-none']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.canvas)({
        ...{ onPointerdown: (jump) },
        ref: "canvasRef",
        ...{ class: "w-full h-full block" },
    });
    /** @type {__VLS_StyleScopedClasses['w-full']} */ ;
    /** @type {__VLS_StyleScopedClasses['h-full']} */ ;
    /** @type {__VLS_StyleScopedClasses['block']} */ ;
    if (state.value !== 'running') {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "absolute inset-0 flex flex-col items-center justify-center bg-white/80 backdrop-blur-[1px] px-6 text-center" },
        });
        /** @type {__VLS_StyleScopedClasses['absolute']} */ ;
        /** @type {__VLS_StyleScopedClasses['inset-0']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
        /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-white/80']} */ ;
        /** @type {__VLS_StyleScopedClasses['backdrop-blur-[1px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['px-6']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
        if (state.value === 'over') {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "font-serif text-3xl font-bold text-neutral-800" },
            });
            /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-3xl']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "mt-3 flex items-end gap-6" },
            });
            /** @type {__VLS_StyleScopedClasses['mt-3']} */ ;
            /** @type {__VLS_StyleScopedClasses['flex']} */ ;
            /** @type {__VLS_StyleScopedClasses['items-end']} */ ;
            /** @type {__VLS_StyleScopedClasses['gap-6']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "text-[11px] tracking-widest text-neutral-400 uppercase" },
            });
            /** @type {__VLS_StyleScopedClasses['text-[11px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['tracking-widest']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
            /** @type {__VLS_StyleScopedClasses['uppercase']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "font-mono text-4xl font-bold text-neutral-800 tabular-nums" },
            });
            /** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-4xl']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
            /** @type {__VLS_StyleScopedClasses['tabular-nums']} */ ;
            (score.value);
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "text-[11px] tracking-widest text-neutral-400 uppercase" },
            });
            /** @type {__VLS_StyleScopedClasses['text-[11px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['tracking-widest']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
            /** @type {__VLS_StyleScopedClasses['uppercase']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "font-mono text-2xl font-bold text-neutral-500 tabular-nums" },
            });
            /** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-500']} */ ;
            /** @type {__VLS_StyleScopedClasses['tabular-nums']} */ ;
            (best.value);
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "flex gap-3 mt-5" },
            });
            /** @type {__VLS_StyleScopedClasses['flex']} */ ;
            /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
            /** @type {__VLS_StyleScopedClasses['mt-5']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (jump) },
                ...{ class: "pkm-btn pkm-btn-primary" },
                disabled: (!canRestart.value),
            });
            /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
            (canRestart.value ? '重新开始' : '稍候…');
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!(state.value !== 'running'))
                            throw 0;
                        if (!(state.value === 'over'))
                            throw 0;
                        return (state.value = 'ready');
                        // @ts-ignore
                        [best, best, isPopup, score, score, state, state, state, canRestart, canRestart,];
                    } },
                ...{ class: "pkm-btn" },
            });
            /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (closeWindow) },
                ...{ class: "pkm-btn" },
            });
            /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
            (isPopup.value ? '关闭窗口' : '返回');
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "text-[12px] text-neutral-400 mt-3" },
            });
            /** @type {__VLS_StyleScopedClasses['text-[12px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
            /** @type {__VLS_StyleScopedClasses['mt-3']} */ ;
        }
        else {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "font-serif text-2xl font-bold text-neutral-800" },
            });
            /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-2xl']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "text-[13px] text-neutral-500 mt-3 leading-relaxed" },
            });
            /** @type {__VLS_StyleScopedClasses['text-[13px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-500']} */ ;
            /** @type {__VLS_StyleScopedClasses['mt-3']} */ ;
            /** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (jump) },
                ...{ class: "pkm-btn pkm-btn-primary mt-4" },
            });
            /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
            /** @type {__VLS_StyleScopedClasses['mt-4']} */ ;
        }
    }
    if (paused.value && state.value === 'running') {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "absolute inset-0 flex items-center justify-center bg-white/70 font-serif text-xl text-neutral-600" },
        });
        /** @type {__VLS_StyleScopedClasses['absolute']} */ ;
        /** @type {__VLS_StyleScopedClasses['inset-0']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-white/70']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-xl']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-600']} */ ;
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "text-[12px] text-neutral-400" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[12px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
    // @ts-ignore
    [isPopup, state, paused,];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
