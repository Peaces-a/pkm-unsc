import { onMounted, onUnmounted, ref } from 'vue';
const BEST_KEY = 'pkm-2048-best';
const N = 4;
const GAP = 10;
/** 与 CSS 中的过渡时长保持一致 */
const TRANSITION_MS = 120;
const tiles = ref([]);
const score = ref(0);
const best = ref(0);
const over = ref(false);
const won = ref(false);
const keepPlaying = ref(false);
const isPopup = typeof window !== 'undefined' && !!window.opener && window.opener !== window;
let nextId = 1;
let animating = false;
let cleanupTimer = null;
function emptyCells() {
    const occupied = new Set(tiles.value.filter((t) => !t.removing).map((t) => `${t.r},${t.c}`));
    const list = [];
    for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
            if (!occupied.has(`${r},${c}`))
                list.push([r, c]);
        }
    }
    return list;
}
function addRandom(isNew = true) {
    const empties = emptyCells();
    if (!empties.length)
        return;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    tiles.value.push({ id: nextId++, r, c, value: Math.random() < 0.9 ? 2 : 4, isNew });
}
function reset() {
    tiles.value = [];
    score.value = 0;
    over.value = false;
    won.value = false;
    keepPlaying.value = false;
    animating = false;
    addRandom();
    addRandom();
}
function continuePlaying() {
    keepPlaying.value = true;
    won.value = false;
}
/** 某方向下按「先到达目标位置」顺序排列的坐标序列 */
function linesFor(dir) {
    const lines = [];
    for (let i = 0; i < N; i++) {
        const line = [];
        for (let j = 0; j < N; j++) {
            if (dir === 'left')
                line.push([i, j]);
            else if (dir === 'right')
                line.push([i, N - 1 - j]);
            else if (dir === 'up')
                line.push([j, i]);
            else
                line.push([N - 1 - j, i]);
        }
        lines.push(line);
    }
    return lines;
}
function canMove() {
    const grid = Array.from({ length: N }, () => Array(N).fill(0));
    for (const t of tiles.value) {
        if (!t.removing)
            grid[t.r][t.c] = t.value;
    }
    for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
            if (!grid[r][c])
                return true;
            if (c + 1 < N && grid[r][c] === grid[r][c + 1])
                return true;
            if (r + 1 < N && grid[r][c] === grid[r + 1][c])
                return true;
        }
    }
    return false;
}
function move(dir) {
    if (over.value || (won.value && !keepPlaying.value) || animating)
        return;
    const grid = Array.from({ length: N }, () => Array(N).fill(null));
    for (const t of tiles.value) {
        if (!t.removing)
            grid[t.r][t.c] = t;
    }
    let moved = false;
    let gained = 0;
    const created = [];
    for (const line of linesFor(dir)) {
        const seq = line.map(([r, c]) => grid[r][c]).filter((t) => !!t);
        const placed = [];
        for (const tile of seq) {
            const last = placed[placed.length - 1];
            if (last && !last.absorbed && last.tile.value === tile.value) {
                last.absorbed = tile;
            }
            else {
                placed.push({ tile });
            }
        }
        placed.forEach((entry, idx) => {
            const [r, c] = line[idx];
            if (entry.absorbed) {
                const value = entry.tile.value * 2;
                moved = true;
                gained += value;
                // 两个来源方块一同滑向目标格，随后移除
                entry.tile.r = r;
                entry.tile.c = c;
                entry.tile.removing = true;
                entry.absorbed.r = r;
                entry.absorbed.c = c;
                entry.absorbed.removing = true;
                created.push({ id: nextId++, r, c, value, merged: true });
            }
            else if (entry.tile.r !== r || entry.tile.c !== c) {
                moved = true;
                entry.tile.r = r;
                entry.tile.c = c;
            }
        });
    }
    if (!moved)
        return;
    score.value += gained;
    if (score.value > best.value) {
        best.value = score.value;
        try {
            localStorage.setItem(BEST_KEY, String(best.value));
        }
        catch {
            /* ignore */
        }
    }
    tiles.value.push(...created);
    addRandom();
    animating = true;
    if (cleanupTimer)
        clearTimeout(cleanupTimer);
    cleanupTimer = setTimeout(() => {
        tiles.value = tiles.value.filter((t) => !t.removing);
        for (const t of tiles.value) {
            t.merged = false;
            t.isNew = false;
        }
        animating = false;
        if (!keepPlaying.value && tiles.value.some((t) => t.value >= 2048))
            won.value = true;
        if (!canMove())
            over.value = true;
    }, TRANSITION_MS);
}
function tileStyle(t) {
    const size = `calc((100% - ${3 * GAP}px) / 4)`;
    const step = `((100% - ${3 * GAP}px) / 4 + ${GAP}px)`;
    return {
        width: size,
        height: size,
        left: `calc(${t.c} * ${step})`,
        top: `calc(${t.r} * ${step})`,
        zIndex: t.removing ? '1' : t.merged ? '3' : '2',
    };
}
function tileClass(v) {
    switch (v) {
        case 2:
            return 'bg-[#eee4da] text-[#776e65]';
        case 4:
            return 'bg-[#ede0c8] text-[#776e65]';
        case 8:
            return 'bg-[#f2b179] text-white';
        case 16:
            return 'bg-[#f59563] text-white';
        case 32:
            return 'bg-[#f67c5f] text-white';
        case 64:
            return 'bg-[#f65e3b] text-white';
        case 128:
            return 'bg-[#edcf72] text-white';
        case 256:
            return 'bg-[#edcc61] text-white';
        case 512:
            return 'bg-[#edc850] text-white';
        case 1024:
            return 'bg-[#edc53f] text-white';
        case 2048:
            return 'bg-[#edc22e] text-white';
        default:
            return v > 2048 ? 'bg-[#3c3a32] text-white' : 'bg-[#cdc1b4] text-transparent';
    }
}
function onKeydown(e) {
    const k = e.key.toLowerCase();
    const map = {
        arrowleft: 'left',
        arrowright: 'right',
        arrowup: 'up',
        arrowdown: 'down',
        a: 'left',
        d: 'right',
        w: 'up',
        s: 'down',
    };
    if (map[k]) {
        e.preventDefault();
        move(map[k]);
        return;
    }
    if (k === 'r') {
        e.preventDefault();
        reset();
        return;
    }
    if (e.key === 'Escape')
        closeWindow();
}
function closeWindow() {
    if (isPopup)
        window.close();
    else
        window.history.back();
}
onMounted(() => {
    try {
        best.value = Number(localStorage.getItem(BEST_KEY)) || 0;
    }
    catch {
        best.value = 0;
    }
    reset();
    window.addEventListener('keydown', onKeydown);
});
onUnmounted(() => {
    window.removeEventListener('keydown', onKeydown);
    if (cleanupTimer)
        clearTimeout(cleanupTimer);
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
const __VLS_dotValueBindings = () => ({
    isPopup: {},
    over: {},
    won: {},
    keepPlaying: {},
});
const __VLS_template = () => {
    const { isPopup, over, won, keepPlaying } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['dir-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['dir-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['tile']} */ ;
    /** @type {__VLS_StyleScopedClasses['tile-src']} */ ;
    /** @type {__VLS_StyleScopedClasses['tile-merged']} */ ;
    /** @type {__VLS_StyleScopedClasses['tile-new']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ onContextmenu: () => { } },
        ...{ class: "h-screen flex flex-col bg-[#faf8ef]" },
    });
    /** @type {__VLS_StyleScopedClasses['h-screen']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
    /** @type {__VLS_StyleScopedClasses['bg-[#faf8ef]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
        ...{ class: "shrink-0 flex items-center justify-between px-5 py-3 bg-[#faf8ef] border-b border-[#e6ddc9]" },
    });
    /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
    /** @type {__VLS_StyleScopedClasses['px-5']} */ ;
    /** @type {__VLS_StyleScopedClasses['py-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['bg-[#faf8ef]']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-b']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-[#e6ddc9]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "font-serif text-lg font-bold text-[#6b6252]" },
    });
    /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
    /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-[#6b6252]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex items-center gap-4" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "rounded-md bg-[#bbada0] px-3 py-1 text-center text-white" },
    });
    /** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
    /** @type {__VLS_StyleScopedClasses['bg-[#bbada0]']} */ ;
    /** @type {__VLS_StyleScopedClasses['px-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['py-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-white']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "text-[10px] tracking-widest opacity-80" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[10px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['tracking-widest']} */ ;
    /** @type {__VLS_StyleScopedClasses['opacity-80']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "font-mono text-lg font-bold leading-tight tabular-nums" },
    });
    /** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
    /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
    /** @type {__VLS_StyleScopedClasses['leading-tight']} */ ;
    /** @type {__VLS_StyleScopedClasses['tabular-nums']} */ ;
    (__VLS_unwrap(score, {})[0]);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "rounded-md bg-[#bbada0] px-3 py-1 text-center text-white" },
    });
    /** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
    /** @type {__VLS_StyleScopedClasses['bg-[#bbada0]']} */ ;
    /** @type {__VLS_StyleScopedClasses['px-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['py-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-white']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "text-[10px] tracking-widest opacity-80" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[10px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['tracking-widest']} */ ;
    /** @type {__VLS_StyleScopedClasses['opacity-80']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "font-mono text-lg font-bold leading-tight tabular-nums" },
    });
    /** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-lg']} */ ;
    /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
    /** @type {__VLS_StyleScopedClasses['leading-tight']} */ ;
    /** @type {__VLS_StyleScopedClasses['tabular-nums']} */ ;
    (__VLS_unwrap(best, {})[0]);
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (closeWindow) },
        ...{ class: "pkm-btn pkm-btn-sm" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    (isPopup.value ? '✕ 关闭窗口' : '← 返回');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex-1 min-h-0 flex flex-col items-center justify-center gap-4 px-4 py-4" },
    });
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-h-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
    /** @type {__VLS_StyleScopedClasses['px-4']} */ ;
    /** @type {__VLS_StyleScopedClasses['py-4']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "relative select-none" },
        ...{ style: {} },
    });
    /** @type {__VLS_StyleScopedClasses['relative']} */ ;
    /** @type {__VLS_StyleScopedClasses['select-none']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "relative rounded-lg bg-[#bbada0]" },
        ...{ style: ({ padding: __VLS_unwrap(GAP, {})[0] + 'px' }) },
    });
    /** @type {__VLS_StyleScopedClasses['relative']} */ ;
    /** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
    /** @type {__VLS_StyleScopedClasses['bg-[#bbada0]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "grid grid-cols-4" },
        ...{ style: ({ gap: __VLS_unwrap(GAP, {})[0] + 'px' }) },
    });
    /** @type {__VLS_StyleScopedClasses['grid']} */ ;
    /** @type {__VLS_StyleScopedClasses['grid-cols-4']} */ ;
    const __VLS_0 = __VLS_tryAsConstant((16));
    for (const [i] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            key: (i),
            ...{ class: "aspect-square rounded-md bg-[#cdc1b4]/70" },
        });
        /** @type {__VLS_StyleScopedClasses['aspect-square']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-[#cdc1b4]/70']} */ ;
        // @ts-ignore
        [score, best, isPopup, GAP, GAP,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "absolute pointer-events-none" },
        ...{ style: ({ inset: __VLS_unwrap(GAP, {})[0] + 'px' }) },
    });
    /** @type {__VLS_StyleScopedClasses['absolute']} */ ;
    /** @type {__VLS_StyleScopedClasses['pointer-events-none']} */ ;
    const __VLS_1 = __VLS_tryAsConstant((__VLS_unwrap(tiles, {})[0]));
    for (const [t] of __VLS_vFor(__VLS_nonNull(__VLS_1))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            key: (t.id),
            ...{ class: "tile" },
            ...{ class: ([
                    tileClass(t.value),
                    t.removing ? 'tile-src' : '',
                    t.merged ? 'tile-merged' : '',
                    t.isNew ? 'tile-new' : '',
                ]) },
            ...{ style: (tileStyle(t)) },
        });
        /** @type {__VLS_StyleScopedClasses['tile']} */ ;
        (t.value);
        // @ts-ignore
        [GAP, tiles,];
    }
    let __VLS_2;
    /** @ts-ignore @type { | typeof __VLS_components.Transition | typeof __VLS_components.Transition} */
    Transition;
    // @ts-ignore
    const __VLS_3 = __VLS_asFunctionalComponent1(__VLS_2, new {}({
        // @ts-ignore
        name: "fade",
    }));
    const __VLS_4 = __VLS_3({
        name: "fade",
    }, ...__VLS_functionalComponentArgsRest(__VLS_3));
    var __VLS_5;
    const { default: __VLS_7 } = __VLS_nonNull(__VLS_5.slots);
    if (over.value || (won.value && !keepPlaying.value)) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "absolute inset-0 z-30 rounded-lg flex flex-col items-center justify-center bg-[#faf8ef]/90 backdrop-blur-[1px] px-6 text-center" },
        });
        /** @type {__VLS_StyleScopedClasses['absolute']} */ ;
        /** @type {__VLS_StyleScopedClasses['inset-0']} */ ;
        /** @type {__VLS_StyleScopedClasses['z-30']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
        /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-[#faf8ef]/90']} */ ;
        /** @type {__VLS_StyleScopedClasses['backdrop-blur-[1px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['px-6']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
        if (won.value && !keepPlaying.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "font-serif text-3xl font-bold text-[#776e65]" },
            });
            /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-3xl']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[#776e65]']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "text-sm text-[#9c9186] mt-1" },
            });
            /** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[#9c9186]']} */ ;
            /** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
            (__VLS_unwrap(score, {})[0]);
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "flex gap-3 mt-4" },
            });
            /** @type {__VLS_StyleScopedClasses['flex']} */ ;
            /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
            /** @type {__VLS_StyleScopedClasses['mt-4']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (continuePlaying) },
                ...{ class: "pkm-btn pkm-btn-primary" },
            });
            /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (reset) },
                ...{ class: "pkm-btn" },
            });
            /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
        }
        else {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "font-serif text-3xl font-bold text-[#776e65]" },
            });
            /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-3xl']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[#776e65]']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "text-sm text-[#9c9186] mt-1" },
            });
            /** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[#9c9186]']} */ ;
            /** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
            (__VLS_unwrap(score, {})[0]);
            (__VLS_unwrap(best, {})[0]);
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "flex gap-3 mt-4" },
            });
            /** @type {__VLS_StyleScopedClasses['flex']} */ ;
            /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
            /** @type {__VLS_StyleScopedClasses['mt-4']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (reset) },
                ...{ class: "pkm-btn pkm-btn-primary" },
            });
            /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (closeWindow) },
                ...{ class: "pkm-btn" },
            });
            /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
            (isPopup.value ? '关闭窗口' : '返回');
        }
    }
    // @ts-ignore
    [score, score, best, isPopup, over, won, won, keepPlaying, keepPlaying,];
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "grid grid-cols-3 gap-2 w-[168px]" },
    });
    /** @type {__VLS_StyleScopedClasses['grid']} */ ;
    /** @type {__VLS_StyleScopedClasses['grid-cols-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
    /** @type {__VLS_StyleScopedClasses['w-[168px]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (move('up'));
                // @ts-ignore
                [];
            } },
        ...{ class: "dir-btn" },
    });
    /** @type {__VLS_StyleScopedClasses['dir-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (move('left'));
                // @ts-ignore
                [];
            } },
        ...{ class: "dir-btn" },
    });
    /** @type {__VLS_StyleScopedClasses['dir-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (move('down'));
                // @ts-ignore
                [];
            } },
        ...{ class: "dir-btn" },
    });
    /** @type {__VLS_StyleScopedClasses['dir-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (move('right'));
                // @ts-ignore
                [];
            } },
        ...{ class: "dir-btn" },
    });
    /** @type {__VLS_StyleScopedClasses['dir-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "text-[12px] text-[#9c9186] text-center leading-relaxed" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[12px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-[#9c9186]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.br)({});
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
