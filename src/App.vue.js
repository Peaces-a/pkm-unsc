import { computed, onMounted, ref, watch } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import { createDiscreteApi, dateZhCN, zhCN, } from 'naive-ui';
import SplashScreen from '@/components/SplashScreen.vue';
import LoginView from '@/views/LoginView.vue';
import { useAuthStore } from '@/stores/useAuthStore';
import { useConferenceStore } from '@/stores/useConferenceStore';
import { useSyncStore } from '@/stores/useSyncStore';
import { useDraftStore } from '@/stores/useDraftStore';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { AUTO_ENTER_KEY, consumeJustReset } from '@/core/mode';
import { useHotkeys } from '@/composables/useHotkeys';
import { MAIN_WINDOW_TARGET, openAppWindow } from '@/core/utils';
const conference = useConferenceStore();
const sync = useSyncStore();
const auth = useAuthStore();
/* ---------------- 登录门禁 ---------------- */
/** 鉴权检查是否已完成（避免首帧闪一下登录页） */
const authGateReady = ref(false);
/**
 * 副窗口（主屏 / 话术库 / 小游戏 / 鸣谢）不要求登录：
 * 它们由已登录的控制台打开，且本身是只读展示窗口。
 */
const isAuxWindow = computed(() => route.path.startsWith('/main') ||
    route.path.startsWith('/main-screen') ||
    route.path.startsWith('/scripts') ||
    route.path.startsWith('/game') ||
    route.path.startsWith('/thanks'));
/** 是否可以渲染主应用 */
const canRender = computed(() => isAuxWindow.value || auth.authed);
/**
 * 登录状态一变，开屏状态必须跟着归位。
 *
 * 问题现象：
 *   · 登录后进入平台（showSplash = false）
 *   · 退出登录 → 只清了凭证、跳回登录页，showSplash 仍是 false
 *   · 再登录另一个账号 → 页面闪一下就直接进会议页，跳过模式选择
 *   · 主屏也不会回到等待界面（它收到的是「已进入」状态）
 *
 * 这里在「从未登录变成已登录」时显式把 showSplash 置回 true，
 * 保证每次登录成功都先看到模式选择。
 */
watch(() => auth.authed, (now, before) => {
    if (now && !before) {
        // 新登录：回到开屏（模式选择），并确保主屏回到等待态
        showSplash.value = true;
        sync.closeMain();
    }
    if (!now && before) {
        /*
         * 退出登录：主屏必须回到等待界面。
         *
         * closeMain() 会把 mainEntered 置 false 并广播 system-exit，
         * 主屏收到后回到「等待控制台」的欢迎画面。
         * 否则它会一直停在上一个账号的会议画面上。
         */
        sync.closeMain();
        showSplash.value = true;
    }
});
const route = useRoute();
const router = useRouter();
const showSplash = ref(true);
const roleReady = ref(false);
const isMainScreen = computed(() => route.path.startsWith('/main') || route.path.startsWith('/main-screen'));
/** 独立工具窗口（话术库 / 小游戏）：不显示开屏动画，也不参与控制台逻辑 */
const isBareWindow = computed(() => route.path.startsWith('/scripts') ||
    route.path.startsWith('/game') ||
    route.path.startsWith('/thanks'));
const isControl = computed(() => roleReady.value && !isMainScreen.value && !isBareWindow.value);
const splashVisible = computed(() => showSplash.value && !isBareWindow.value);
const { dialog } = createDiscreteApi(['dialog']);
useHotkeys();
onMounted(async () => {
    // 等路由就绪后再判断角色，避免主屏被误判为控制台而卡在开屏
    await router.isReady();
    roleReady.value = true;
    /*
     * 登录校验。
     * 副窗口（主屏等）跳过 —— 它们不参与鉴权，也不该因为没登录而白屏。
     * 检查完成后 authGateReady 置 true，界面才渲染，
     * 避免「先闪一下登录页、再跳回主界面」。
     */
    if (isAuxWindow.value) {
        authGateReady.value = true;
    }
    else {
        await auth.check();
        authGateReady.value = true;
    }
    /*
     * 刚重置过：照常水合（读到的已是空存档），
     * 但保持保存冻结，避免任何初始化写入把旧数据带回来。
     */
    const justReset = consumeJustReset();
    if (justReset) {
        conference.freezeSaves();
        /*
         * 重置后必须重新显示开屏（模式选择界面）。
         *
         * 重置用的是 location.replace(pathname)：页面确实重新加载了，
         * 但 showSplash 的初值虽然为 true，主屏/控制台的后续逻辑会把界面留在会议页 ——
         * 而且 sessionStorage 已被清空，autoEnter 读不到，用户会停在
         * 「点名签到」页而不是模式选择。
         * 这里显式保证：重置后回到开屏。
         */
        showSplash.value = true;
        sync.closeMain();
    }
    await conference.hydrate();
    // 校验投屏状态：草案已出结果/已删除时，不要把上次的投票看板带到这次会议
    useDraftStore().validateBoardStage();
    /*
     * 模式切换后重载：读一次性标记，直接进入平台，不再停在开屏页。
     * 否则用户点「进入平台」后会看到界面闪一下又回到选择页。
     */
    let autoEnter = false;
    try {
        autoEnter = sessionStorage.getItem(AUTO_ENTER_KEY) === '1';
        if (autoEnter)
            sessionStorage.removeItem(AUTO_ENTER_KEY);
    }
    catch {
        /* 隐私模式忽略 */
    }
    if (autoEnter && !justReset) {
        showSplash.value = false;
        // 同样重置点名，保证进入后是「未点名」状态
        useSeatsStore().resetRollCall();
    }
    // 话术库 / 小游戏等独立窗口直接进入，不显示开屏
    if (isBareWindow.value) {
        showSplash.value = false;
        return;
    }
    // 主屏幕：只保留欢迎界面（无进入按钮），等待控制台放行
    if (isMainScreen.value) {
        if (sync.mainEntered)
            showSplash.value = false;
        else
            sync.requestSystemEnter();
    }
});
// 主屏进入 / 关闭 与开屏动画联动（关闭时回到欢迎界面）
watch(() => sync.mainEntered, (entered) => {
    if (isMainScreen.value)
        showSplash.value = !entered;
});
function showProjectionTip() {
    dialog.info({
        title: '投屏设置提示',
        content: '请先连接投影 / 外接显示器，按下快捷键「Win + P」打开投影设置，并选择「扩展」（不要选择「复制」）。' +
            '然后把主屏幕窗口拖动到投影屏，双击画面（或按 F11）进入全屏。',
        positiveText: '我知道了',
        style: { width: '440px' },
    });
}
function enter() {
    showSplash.value = false;
    // 重置后进入平台：解冻保存，之后正常持久化
    conference.unfreezeSaves();
    /*
     * 每次从开屏进入平台，都把点名状态重置为「未点名」。
     *
     * 点名结果会随存档持久化（刷新/断电不丢），但这也意味着
     * 下一次开会打开系统时，界面直接就是「已点名」状态，
     * 主席容易误以为本次会议已经点过名。
     * 这里在「进入平台」这个明确的开会动作上清空，语义最清晰：
     *   · 存档仍然保留，数据不丢
     *   · 每次开会都从点名签到开始
     */
    useSeatsStore().resetRollCall();
    // 默认打开主屏幕窗口（是否进入由控制台「主屏进入」按钮决定）
    openAppWindow('/main', 'popup=yes,width=1600,height=900', MAIN_WINDOW_TARGET);
    showProjectionTip();
}
const themeOverrides = {
    common: {
        primaryColor: '#3a3a3a',
        primaryColorHover: '#4a4a4a',
        primaryColorPressed: '#2a2a2a',
        primaryColorSuppl: '#3a3a3a',
        borderRadius: '5px',
        fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    },
};
const __VLS_ctx = {};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
void __VLS_ctx, __VLS_components, __VLS_intrinsics, __VLS_directives;
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    authGateReady: {},
    canRender: {},
    roleReady: {},
});
const __VLS_template = () => {
    const { authGateReady, canRender, roleReady } = __VLS_dotValueBindings();
    let __VLS_0;
    /** @ts-ignore @type { | typeof __VLS_components.nConfigProvider | typeof NConfigProvider | typeof __VLS_components['n-config-provider'] | typeof __VLS_components.nConfigProvider | typeof NConfigProvider | typeof __VLS_components['n-config-provider']} */
    nConfigProvider;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        locale: (__VLS_unwrap(zhCN, {})[0]),
        // @ts-ignore
        dateLocale: (__VLS_unwrap(dateZhCN, {})[0]),
        // @ts-ignore
        themeOverrides: (__VLS_unwrap(themeOverrides, {})[0]),
    }));
    const __VLS_2 = __VLS_1({
        locale: (__VLS_unwrap(zhCN, {})[0]),
        dateLocale: (__VLS_unwrap(dateZhCN, {})[0]),
        themeOverrides: (__VLS_unwrap(themeOverrides, {})[0]),
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    var __VLS_3;
    const { default: __VLS_5 } = __VLS_nonNull(__VLS_3.slots);
    let __VLS_6;
    /** @ts-ignore @type { | typeof __VLS_components.nMessageProvider | typeof NMessageProvider | typeof __VLS_components['n-message-provider'] | typeof __VLS_components.nMessageProvider | typeof NMessageProvider | typeof __VLS_components['n-message-provider']} */
    nMessageProvider;
    // @ts-ignore
    const __VLS_7 = __VLS_asFunctionalComponent1(__VLS_6, new {}({}));
    const __VLS_8 = __VLS_7({}, ...__VLS_functionalComponentArgsRest(__VLS_7));
    var __VLS_9;
    const { default: __VLS_11 } = __VLS_nonNull(__VLS_9.slots);
    let __VLS_12;
    /** @ts-ignore @type { | typeof __VLS_components.nDialogProvider | typeof NDialogProvider | typeof __VLS_components['n-dialog-provider'] | typeof __VLS_components.nDialogProvider | typeof NDialogProvider | typeof __VLS_components['n-dialog-provider']} */
    nDialogProvider;
    // @ts-ignore
    const __VLS_13 = __VLS_asFunctionalComponent1(__VLS_12, new {}({}));
    const __VLS_14 = __VLS_13({}, ...__VLS_functionalComponentArgsRest(__VLS_13));
    var __VLS_15;
    const { default: __VLS_17 } = __VLS_nonNull(__VLS_15.slots);
    let __VLS_18;
    /** @ts-ignore @type { | typeof __VLS_components.nNotificationProvider | typeof NNotificationProvider | typeof __VLS_components['n-notification-provider'] | typeof __VLS_components.nNotificationProvider | typeof NNotificationProvider | typeof __VLS_components['n-notification-provider']} */
    nNotificationProvider;
    // @ts-ignore
    const __VLS_19 = __VLS_asFunctionalComponent1(__VLS_18, new {}({}));
    const __VLS_20 = __VLS_19({}, ...__VLS_functionalComponentArgsRest(__VLS_19));
    var __VLS_21;
    const { default: __VLS_23 } = __VLS_nonNull(__VLS_21.slots);
    if (authGateReady.value && !canRender.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "h-full" },
        });
        /** @type {__VLS_StyleScopedClasses['h-full']} */ ;
        const __VLS_24 = LoginView;
        // @ts-ignore
        const __VLS_25 = __VLS_asFunctionalComponent1(__VLS_24, new {}({}));
        const __VLS_26 = __VLS_25({}, ...__VLS_functionalComponentArgsRest(__VLS_25));
    }
    else if (authGateReady.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "h-full" },
        });
        /** @type {__VLS_StyleScopedClasses['h-full']} */ ;
        let __VLS_29;
        /** @ts-ignore @type { | typeof RouterView} */
        RouterView;
        // @ts-ignore
        const __VLS_30 = __VLS_asFunctionalComponent1(__VLS_29, new {}({}));
        const __VLS_31 = __VLS_30({}, ...__VLS_functionalComponentArgsRest(__VLS_30));
        if (roleReady.value) {
            const __VLS_34 = SplashScreen;
            // @ts-ignore
            const __VLS_35 = __VLS_asFunctionalComponent1(__VLS_34, new {}({
                // @ts-ignore
                ...{ 'onEnter': {} },
                // @ts-ignore
                open: (__VLS_unwrap(splashVisible, {})[0]),
                // @ts-ignore
                interactive: (__VLS_unwrap(isControl, {})[0]),
            }));
            const __VLS_36 = __VLS_35({
                ...{ 'onEnter': {} },
                open: (__VLS_unwrap(splashVisible, {})[0]),
                interactive: (__VLS_unwrap(isControl, {})[0]),
            }, ...__VLS_functionalComponentArgsRest(__VLS_35));
            let __VLS_39;
            const __VLS_40 = {
                /** @type {typeof __VLS_39.enter} */
                onEnter: (enter),
            };
            void __VLS_40;
            var __VLS_37;
            var __VLS_38;
        }
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div)({
            ...{ class: "h-full" },
        });
        /** @type {__VLS_StyleScopedClasses['h-full']} */ ;
    }
    // @ts-ignore
    [zhCN, dateZhCN, themeOverrides, authGateReady, authGateReady, canRender, roleReady, splashVisible, isControl,];
    // @ts-ignore
    [];
    // @ts-ignore
    [];
    // @ts-ignore
    [];
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
