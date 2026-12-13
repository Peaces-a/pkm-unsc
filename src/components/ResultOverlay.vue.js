import { computed, onUnmounted, watch } from 'vue';
import { useDraftStore } from '@/stores/useDraftStore';
import { useThreeStage } from '@/three/useThreeStage';
import ResultStage from '@/components/ThreeStage/ResultStage.vue';
const draft = useDraftStore();
const { isThree } = useThreeStage();
const announce = computed(() => draft.lastAnnounce);
let timer = null;
watch(announce, (v) => {
    if (timer)
        clearTimeout(timer);
    if (v)
        timer = setTimeout(() => draft.dismissAnnounce(), 3000);
});
onUnmounted(() => {
    if (timer)
        clearTimeout(timer);
});
/*
 * 通用主持系统不设一票否决：status 只会是 pass / fail。
 * 'veto' 仅保留给旧存档与顶栏的「否决」快捷推送，
 * 但标题一律用中性说法 —— 会场上不该当众投出「五常」二字。
 */
const title = computed(() => {
    if (!announce.value)
        return '';
    if (announce.value.status === 'pass')
        return '该决议草案通过';
    return '决议草案未获通过';
});
const sub = computed(() => {
    if (!announce.value)
        return '';
    return announce.value.name;
});
function dismiss() {
    draft.dismissAnnounce();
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
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    announce: {},
    isThree: {},
});
const __VLS_template = () => {
    const { announce, isThree } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['title']} */ ;
    /** @type {__VLS_StyleScopedClasses['title']} */ ;
    /** @type {__VLS_StyleScopedClasses['title']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['pass']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['pass']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['fail']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['fail']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['veto']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['veto']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    let __VLS_0;
    /** @ts-ignore @type { | typeof __VLS_components.Transition | typeof __VLS_components.Transition} */
    Transition;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        name: "announce",
    }));
    const __VLS_2 = __VLS_1({
        name: "announce",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    var __VLS_3;
    const { default: __VLS_5 } = __VLS_nonNull(__VLS_3.slots);
    if (announce.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ onClick: (dismiss) },
            ...{ class: "announce" },
            ...{ class: (announce.value.status) },
        });
        /** @type {__VLS_StyleScopedClasses['announce']} */ ;
        if (isThree.value && announce.value) {
            const __VLS_6 = ResultStage;
            // @ts-ignore
            const __VLS_7 = __VLS_asFunctionalComponent1(__VLS_6, new {}({
                // @ts-ignore
                status: (announce.value.status),
            }));
            const __VLS_8 = __VLS_7({
                status: (announce.value.status),
            }, ...__VLS_functionalComponentArgsRest(__VLS_7));
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "announce-inner" },
        });
        /** @type {__VLS_StyleScopedClasses['announce-inner']} */ ;
        if (!isThree.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.svg, __VLS_intrinsics.svg)({
                ...{ class: "mark" },
                viewBox: "0 0 220 220",
            });
            /** @type {__VLS_StyleScopedClasses['mark']} */ ;
            if (announce.value.status === 'pass') {
                __VLS_asFunctionalElement1(__VLS_intrinsics.circle)({
                    cx: "110",
                    cy: "110",
                    r: "100",
                    pathLength: "100",
                });
                __VLS_asFunctionalElement1(__VLS_intrinsics.path)({
                    d: "M68 112 L98 148 L156 72",
                    pathLength: "100",
                });
            }
            else {
                __VLS_asFunctionalElement1(__VLS_intrinsics.circle)({
                    cx: "110",
                    cy: "110",
                    r: "100",
                    pathLength: "100",
                });
                __VLS_asFunctionalElement1(__VLS_intrinsics.line)({
                    x1: "72",
                    y1: "72",
                    x2: "148",
                    y2: "148",
                    pathLength: "100",
                });
                __VLS_asFunctionalElement1(__VLS_intrinsics.line)({
                    x1: "148",
                    y1: "72",
                    x2: "72",
                    y2: "148",
                    pathLength: "100",
                });
            }
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "title" },
        });
        /** @type {__VLS_StyleScopedClasses['title']} */ ;
        (__VLS_unwrap(title, {})[0]);
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "sub" },
        });
        /** @type {__VLS_StyleScopedClasses['sub']} */ ;
        (__VLS_unwrap(sub, {})[0]);
    }
    // @ts-ignore
    [announce, announce, announce, announce, announce, isThree, isThree, title, sub,];
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
