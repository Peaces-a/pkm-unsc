import { onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import GroupNav from '@/components/GroupNav.vue';
import SaveStatusBar from '@/components/SaveStatusBar.vue';
import MainScreenControls from '@/components/MainScreenControls.vue';
import { useConferenceStore } from '@/stores/useConferenceStore';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { useDraftStore } from '@/stores/useDraftStore';
import { useSyncStore } from '@/stores/useSyncStore';
import { isGatedRoute } from '@/router/gate';
const conference = useConferenceStore();
const seats = useSeatsStore();
const sync = useSyncStore();
const message = useMessage();
const route = useRoute();
const router = useRouter();
const collapsed = ref(false);
function updateCollapsed() {
    collapsed.value = window.innerWidth <= 900;
}
onMounted(() => {
    updateCollapsed();
    window.addEventListener('resize', updateCollapsed);
    sync.broadcastView(route.path);
});
onUnmounted(() => window.removeEventListener('resize', updateCollapsed));
watch(() => route.path, (p, prev) => {
    sync.broadcastView(p);
    /*
     * 离开「文件表决」页时收回主屏看板。
     * 主屏的投票/点名看板只认 boardStage 一个开关，若控制台切到点名、辩论、
     * 计时等页面而不清理它，主屏会一直卡在投票界面上。
     */
    if (prev && prev.startsWith('/draft') && !p.startsWith('/draft')) {
        useDraftStore().setBoardStage(null);
    }
});
// 未完成点名时，禁止进入会议控制各页
watch(() => [route.path, seats.rollcallDone, conference.hydrated], ([path, done, hydrated]) => {
    if (!hydrated)
        return;
    if (isGatedRoute(path) && !done) {
        router.replace('/rollcall');
        message.warning('请先完成点名签到，才能进行后续会议控制');
    }
}, { immediate: true });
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
    collapsed: {},
    conference: {},
});
const __VLS_template = () => {
    const { collapsed, conference } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['rail']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "shell" },
    });
    /** @type {__VLS_StyleScopedClasses['shell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.aside, __VLS_intrinsics.aside)({
        ...{ class: "rail" },
        ...{ class: ({ collapsed: collapsed.value }) },
    });
    /** @type {__VLS_StyleScopedClasses['rail']} */ ;
    /** @type {__VLS_StyleScopedClasses['collapsed']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "brand" },
    });
    /** @type {__VLS_StyleScopedClasses['brand']} */ ;
    if (!collapsed.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "brand-name display" },
        });
        /** @type {__VLS_StyleScopedClasses['brand-name']} */ ;
        /** @type {__VLS_StyleScopedClasses['display']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "brand-sub" },
        });
        /** @type {__VLS_StyleScopedClasses['brand-sub']} */ ;
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "brand-mark display" },
        });
        /** @type {__VLS_StyleScopedClasses['brand-mark']} */ ;
        /** @type {__VLS_StyleScopedClasses['display']} */ ;
    }
    const __VLS_0 = GroupNav;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        ...{ class: "rail-nav" },
    }));
    const __VLS_2 = __VLS_1({
        ...{ class: "rail-nav" },
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    /** @type {__VLS_StyleScopedClasses['rail-nav']} */ ;
    if (!collapsed.value) {
        const __VLS_5 = SaveStatusBar;
        // @ts-ignore
        const __VLS_6 = __VLS_asFunctionalComponent1(__VLS_5, new {}({}));
        const __VLS_7 = __VLS_6({}, ...__VLS_functionalComponentArgsRest(__VLS_6));
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "work" },
    });
    /** @type {__VLS_StyleScopedClasses['work']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
        ...{ class: "topbar" },
    });
    /** @type {__VLS_StyleScopedClasses['topbar']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "topbar-context" },
    });
    /** @type {__VLS_StyleScopedClasses['topbar-context']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "committee" },
    });
    /** @type {__VLS_StyleScopedClasses['committee']} */ ;
    (conference.value.state.committee || '未命名委员会');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "session" },
    });
    /** @type {__VLS_StyleScopedClasses['session']} */ ;
    (conference.value.state.session || '未填写会期');
    if (conference.value.state.topic) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
        (conference.value.state.topic);
    }
    const __VLS_10 = MainScreenControls;
    // @ts-ignore
    const __VLS_11 = __VLS_asFunctionalComponent1(__VLS_10, new {}({}));
    const __VLS_12 = __VLS_11({}, ...__VLS_functionalComponentArgsRest(__VLS_11));
    __VLS_asFunctionalElement1(__VLS_intrinsics.main, __VLS_intrinsics.main)({
        ...{ class: "canvas" },
    });
    /** @type {__VLS_StyleScopedClasses['canvas']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "canvas-inner" },
    });
    /** @type {__VLS_StyleScopedClasses['canvas-inner']} */ ;
    let __VLS_15;
    /** @ts-ignore @type { | typeof RouterView | typeof RouterView} */
    RouterView;
    // @ts-ignore
    const __VLS_16 = __VLS_asFunctionalComponent1(__VLS_15, new {}({}));
    const __VLS_17 = __VLS_16({}, ...__VLS_functionalComponentArgsRest(__VLS_16));
    var __VLS_18;
    {
        const { default: __VLS_20 } = __VLS_nonNull(__VLS_18.slots);
        const [{ Component }] = __VLS_vSlot(__VLS_nonNull(__VLS_20));
        let __VLS_21;
        /** @ts-ignore @type { | typeof __VLS_components.Transition | typeof __VLS_components.Transition} */
        Transition;
        // @ts-ignore
        const __VLS_22 = __VLS_asFunctionalComponent1(__VLS_21, new {}({
            // @ts-ignore
            name: "view",
            // @ts-ignore
            mode: "out-in",
        }));
        const __VLS_23 = __VLS_22({
            name: "view",
            mode: "out-in",
        }, ...__VLS_functionalComponentArgsRest(__VLS_22));
        var __VLS_24;
        const { default: __VLS_26 } = __VLS_nonNull(__VLS_24.slots);
        const __VLS_27 = (Component);
        // @ts-ignore
        const __VLS_28 = __VLS_asFunctionalComponent1(__VLS_27, new {}({}));
        const __VLS_29 = __VLS_28({}, ...__VLS_functionalComponentArgsRest(__VLS_28));
        // @ts-ignore
        [collapsed, collapsed, collapsed, conference, conference, conference, conference,];
        // @ts-ignore
        [];
    }
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
