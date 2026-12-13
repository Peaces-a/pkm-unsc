import { computed } from 'vue';
import { useMessage } from 'naive-ui';
import Icon from '@/components/Icon.vue';
import { useSyncStore } from '@/stores/useSyncStore';
import { useDraftStore } from '@/stores/useDraftStore';
import { MAIN_WINDOW_TARGET, SCRIPTS_WINDOW_TARGET, openAppWindow } from '@/core/utils';
import { MAIN_ZOOM_STEPS, useMainZoomControl } from '@/composables/useMainZoom';
const sync = useSyncStore();
const draft = useDraftStore();
const message = useMessage();
const { zoom: mainZoom, setZoom } = useMainZoomControl();
const dotTone = computed(() => {
    if (!sync.supported)
        return 'bad';
    return sync.mainOnline ? 'ok' : 'idle';
});
function onZoomChange(e) {
    const value = Number(e.target.value);
    setZoom(value);
}
function openMain() {
    const w = openAppWindow('/main', 'popup=yes,width=1600,height=900', MAIN_WINDOW_TARGET);
    if (!w)
        message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试');
}
function openScripts() {
    const w = openAppWindow('/scripts', 'popup=yes,width=1180,height=840', SCRIPTS_WINDOW_TARGET);
    if (!w)
        message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试');
}
function toggleMain() {
    if (sync.mainEntered) {
        sync.closeMain();
        message.info('已关闭主屏，回到开屏欢迎界面');
    }
    else {
        sync.allowMainEnter();
        message.success('已允许主屏进入系统');
    }
}
function push(status) {
    if (!sync.supported) {
        message.warning('当前环境不支持 BroadcastChannel');
        return;
    }
    const name = draft.activeDraft?.name || '决议草案';
    sync.pushAnnounce(status, name);
    message.success(status === 'pass' ? '已推送：通过' : status === 'veto' ? '已推送：否决' : '已推送：未通过');
}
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
    sync: {},
});
const __VLS_template = () => {
    const { sync } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['dot']} */ ;
    /** @type {__VLS_StyleScopedClasses['dot']} */ ;
    /** @type {__VLS_StyleScopedClasses['zoom']} */ ;
    /** @type {__VLS_StyleScopedClasses['push-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['push-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pass']} */ ;
    /** @type {__VLS_StyleScopedClasses['push-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['push-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['veto']} */ ;
    /** @type {__VLS_StyleScopedClasses['push-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['push-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['fail']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "controls" },
    });
    /** @type {__VLS_StyleScopedClasses['controls']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "status" },
    });
    /** @type {__VLS_StyleScopedClasses['status']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
        ...{ class: "dot" },
        ...{ class: (__VLS_unwrap(dotTone, {})[0]) },
    });
    /** @type {__VLS_StyleScopedClasses['dot']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    (sync.value.supported ? (sync.value.mainOnline ? '主屏在线' : '主屏离线') : '同步不可用');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div)({
        ...{ class: "divider" },
    });
    /** @type {__VLS_StyleScopedClasses['divider']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (openMain) },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (toggleMain) },
        ...{ class: "btn btn-sm" },
        ...{ class: (sync.value.mainEntered ? 'btn-quiet' : 'btn-primary') },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    (sync.value.mainEntered ? '主屏关闭' : '主屏进入');
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "zoom" },
        title: "只放大主屏窗口，控制台不受影响",
    });
    /** @type {__VLS_StyleScopedClasses['zoom']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
        ...{ onChange: (onZoomChange) },
        value: (__VLS_unwrap(mainZoom, {})[0]),
    });
    const __VLS_0 = __VLS_tryAsConstant((__VLS_unwrap(MAIN_ZOOM_STEPS, {})[0]));
    for (const [s] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            key: (s),
            value: (s),
        });
        (Math.round(s * 100));
        // @ts-ignore
        [dotTone, sync, sync, sync, sync, mainZoom, MAIN_ZOOM_STEPS,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div)({
        ...{ class: "divider" },
    });
    /** @type {__VLS_StyleScopedClasses['divider']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "push" },
    });
    /** @type {__VLS_StyleScopedClasses['push']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "push-label" },
    });
    /** @type {__VLS_StyleScopedClasses['push-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (push('pass'));
                // @ts-ignore
                [];
            } },
        ...{ class: "push-btn pass" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['push-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pass']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (push('veto'));
                // @ts-ignore
                [];
            } },
        ...{ class: "push-btn veto" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['push-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['veto']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (push('fail'));
                // @ts-ignore
                [];
            } },
        ...{ class: "push-btn fail" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['push-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['fail']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (openScripts) },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    const __VLS_1 = Icon;
    // @ts-ignore
    const __VLS_2 = __VLS_asFunctionalComponent1(__VLS_1, new {}({
        // @ts-ignore
        name: "sparkles",
        // @ts-ignore
        size: (14),
    }));
    const __VLS_3 = __VLS_2({
        name: "sparkles",
        size: (14),
    }, ...__VLS_functionalComponentArgsRest(__VLS_2));
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
