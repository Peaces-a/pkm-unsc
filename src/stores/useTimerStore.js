/* ============================================================
 * 计时器：gsl / mod / unmod / free 四路独立，单循环驱动
 * 迁移自旧版 Timer 类（Date.now 差 + SVG ring）
 * ============================================================ */
import { computed, reactive, ref } from 'vue';
import { defineStore } from 'pinia';
import { sendTimer, syncHandlers } from '../core/sync';
function initialTimer(key, total, label) {
    return { key, total, rem: total, running: false, endTime: 0, label };
}
export const useTimerStore = defineStore('timer', () => {
    const timers = reactive({
        gsl: initialTimer('gsl', 120, '当前无发言代表'),
        mod: initialTimer('mod', 60, '当前无发言代表'),
        'mod-total': initialTimer('mod-total', 600, '磋商总时长'),
        unmod: initialTimer('unmod', 600, '自由辩论倒计时'),
        free: initialTimer('free', 300, '独立计时器 · 随时可用'),
    });
    const activeKey = ref('free');
    const handlers = {
        gsl: {},
        mod: {},
        'mod-total': {},
        unmod: {},
        free: {},
    };
    let interval = null;
    const broadcastHook = ref(null);
    const active = computed(() => timers[activeKey.value]);
    function anyRunning() {
        return Object.keys(timers).some((k) => timers[k].running);
    }
    /*
     * 广播节流：tick 是 50ms 一次（20Hz），每路运行中的计时器都会 emit。
     * 跨设备时 sendTimer 走的是 fetch POST，两路同开就是 40 次/秒的网络请求 +
     * 40 次/秒的 JSON 序列化；主屏还要跟着重绘。按 0.1 秒对齐去重后，
     * 本地显示仍是 50ms 刷新，远端只收到自己看得出的变化。
     */
    const lastSentBucket = new Map();
    function emit(t) {
        broadcastHook.value?.(t);
        const bucket = Math.round(t.rem * 10);
        // 结束帧（rem=0 或已停表）必须立即发出，不能被子节流吃掉
        if (lastSentBucket.get(t.key) === bucket && t.running)
            return;
        lastSentBucket.set(t.key, bucket);
        sendTimer({ ...t });
    }
    function tick() {
        const now = Date.now();
        Object.keys(timers).forEach((k) => {
            const t = timers[k];
            if (!t.running)
                return;
            t.rem = Math.max(0, (t.endTime - now) / 1000);
            emit(t);
            if (t.rem <= 0) {
                t.running = false;
                t.rem = 0;
                // 单个回调抛异常不能让整个 tick 循环中断（否则全部计时一起冻结）
                try {
                    handlers[k].onEnd?.();
                }
                catch (err) {
                    console.error(`[timer] ${k} 的计时回调异常`, err);
                }
                emit(t);
            }
        });
        if (!anyRunning())
            stopLoop();
    }
    function startLoop() {
        if (interval)
            return;
        // 50ms 节拍：主屏圆环按 rAF 平滑，但数据源太粗仍会看出台阶，这里加倍采样
        interval = setInterval(tick, 50);
    }
    function stopLoop() {
        if (!interval)
            return;
        clearInterval(interval);
        interval = null;
    }
    function setTotal(key, sec) {
        const t = timers[key];
        t.total = Math.max(1, sec);
        t.running = false;
        t.rem = t.total;
        stopLoopIfNone();
        emit(t);
    }
    function start(key) {
        const t = timers[key];
        if (t.running)
            return;
        if (t.rem <= 0.05)
            t.rem = t.total;
        t.endTime = Date.now() + t.rem * 1000;
        t.running = true;
        startLoop();
        emit(t);
    }
    function pause(key) {
        const t = timers[key];
        t.running = false;
        stopLoopIfNone();
        emit(t);
    }
    function reset(key) {
        const t = timers[key];
        t.running = false;
        t.rem = t.total;
        stopLoopIfNone();
        emit(t);
    }
    function toggle(key) {
        if (timers[key].running)
            pause(key);
        else
            start(key);
    }
    function stopLoopIfNone() {
        if (!anyRunning())
            stopLoop();
    }
    function setLabel(key, label) {
        timers[key].label = label;
        emit(timers[key]);
    }
    function next(key) {
        handlers[key].onNext?.();
    }
    function register(key, h) {
        handlers[key] = h;
    }
    function setBroadcastHook(fn) {
        broadcastHook.value = fn;
    }
    /** 接收远程计时状态：只显示，不启动本地循环（避免回声） */
    function applyRemote(t) {
        const local = timers[t.key];
        if (!local)
            return;
        Object.assign(local, t);
    }
    syncHandlers.onTimer = applyRemote;
    function pauseAll() {
        ;
        Object.keys(timers).forEach((k) => {
            timers[k].running = false;
        });
        stopLoop();
    }
    return {
        timers,
        active,
        activeKey,
        setTotal,
        start,
        pause,
        reset,
        toggle,
        next,
        setLabel,
        register,
        setBroadcastHook,
        applyRemote,
        pauseAll,
    };
});
