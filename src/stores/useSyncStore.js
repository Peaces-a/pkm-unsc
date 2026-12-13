/* ============================================================
 * 主副屏同步状态：连接指示、命令路由、视图焦点
 * ============================================================ */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { sendCommand, sendView, syncHandlers } from '../core/sync';
import { useConferenceStore } from './useConferenceStore';
export const useSyncStore = defineStore('sync', () => {
    const conference = useConferenceStore();
    const supported = typeof BroadcastChannel !== 'undefined';
    const lastRemoteAt = ref(0);
    const now = ref(Date.now());
    const focusedView = ref('/control/rollcall');
    const mainHandler = ref(null);
    /** 控制台是否已放行主屏进入（由控制台按钮决定，用于主屏开屏动画联动） */
    const mainEntered = ref(false);
    /*
     * 心跳时钟：驱动「主屏在线」的判断。
     * store 是单例、正常只执行一次；但 HMR / 极端场景下重复创建会叠加定时器，
     * 这里用模块级句柄保证只保留一个。
     */
    if (typeof window !== 'undefined') {
        const w = window;
        if (w.__pkmSyncClock)
            clearInterval(w.__pkmSyncClock);
        w.__pkmSyncClock = setInterval(() => {
            now.value = Date.now();
        }, 2000);
    }
    const mainOnline = computed(() => supported && now.value - lastRemoteAt.value < 5000);
    syncHandlers.onMessage = () => {
        lastRemoteAt.value = Date.now();
    };
    /**
     * 话术库 / 小游戏 / 主屏等副窗口：不回应「请求状态」。
     * 否则副窗口会用自己默认的 focusedView 覆盖主屏的页面焦点，
     * 导致主屏取不到当前轮次、既不显示「当前发言 / 下一位」也不播报发言动画。
     */
    function isAuxWindow() {
        if (typeof window === 'undefined')
            return false;
        const hash = window.location.hash.replace(/^#/, '');
        return /^\/(main|main-screen|scripts|game|thanks)\b/.test(hash);
    }
    syncHandlers.onCommand = (payload) => {
        if (payload.action === 'request-state') {
            if (isAuxWindow())
                return;
            conference.sendStateNow();
            // 主屏（重新）打开时可能错过 view:change，这里补一次当前页面，保证焦点轮次正确
            sendView(focusedView.value);
            return;
        }
        if (payload.action === 'request-enter') {
            // 主屏询问：控制台若已放行则同步开屏状态
            if (mainEntered.value)
                sendCommand('system-enter');
            return;
        }
        if (payload.action === 'system-enter') {
            mainEntered.value = true;
            return;
        }
        if (payload.action === 'system-exit') {
            mainEntered.value = false;
            return;
        }
        mainHandler.value?.(payload);
    };
    syncHandlers.onView = (view) => {
        focusedView.value = view;
    };
    /** 主屏注册命令处理器（离开时传 null 注销） */
    function setMainHandler(fn) {
        mainHandler.value = fn;
    }
    function pushAnnounce(status, name) {
        sendCommand('announce', { status, name });
    }
    function pushClear() {
        sendCommand('clear');
    }
    function pushFullscreen() {
        sendCommand('fullscreen');
    }
    function requestState() {
        sendCommand('request-state');
    }
    function broadcastView(view) {
        focusedView.value = view;
        sendView(view);
    }
    function heartbeat() {
        sendCommand('heartbeat');
    }
    /** 控制台放行主屏进入：本地标记并广播，主屏据此结束开屏动画 */
    function allowMainEnter() {
        mainEntered.value = true;
        sendCommand('system-enter');
    }
    /** 主屏加载时询问控制台是否可以进入 */
    function requestSystemEnter() {
        sendCommand('request-enter');
    }
    /** 关闭主屏，使其回到开屏欢迎状态 */
    function closeMain() {
        mainEntered.value = false;
        sendCommand('system-exit');
    }
    return {
        supported,
        lastRemoteAt,
        mainOnline,
        focusedView,
        mainEntered,
        allowMainEnter,
        closeMain,
        requestSystemEnter,
        setMainHandler,
        pushAnnounce,
        pushClear,
        pushFullscreen,
        requestState,
        broadcastView,
        heartbeat,
    };
});
