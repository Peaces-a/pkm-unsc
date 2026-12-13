import { useFlagImage } from '@/composables/useFlagImage';
const { defineProps, defineEmits, withDefaults, } = {};
const props = withDefaults(defineProps(), { code: '', custom: false, official: false, nextName: '', nextCode: '', seq: 0 });
/* 国旗：大图用 320 档（投屏清晰），下一位小图用 80 档；没有国旗时统一回退联合国旗 */
const { src: flagSrc, onFlagError } = useFlagImage(() => props.code, 320);
const { src: nextFlagSrc, onFlagError: onNextFlagError } = useFlagImage(() => props.nextCode, 80);
const emit = defineEmits();
const __VLS_defaults = { code: '', custom: false, official: false, nextName: '', nextCode: '', seq: 0 };
void __VLS_defaults;
const __VLS_ctx = {
    ...{},
    ...{},
    ...{},
    ...{},
};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
void __VLS_ctx, __VLS_components, __VLS_intrinsics, __VLS_directives;
const __VLS_template = () => {
    void {};
    let __VLS_0;
    /** @ts-ignore @type { | typeof __VLS_components.Transition | typeof __VLS_components.Transition} */
    Transition;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        name: "speak",
        // @ts-ignore
        mode: "out-in",
    }));
    const __VLS_2 = __VLS_1({
        name: "speak",
        mode: "out-in",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    var __VLS_3;
    const { default: __VLS_5 } = __VLS_nonNull(__VLS_3.slots);
    if (__VLS_ctx.open && __VLS_ctx.name) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    if (!(__VLS_ctx.open && __VLS_ctx.name))
                        throw 0;
                    return (__VLS_unwrap(emit, {})[0]('close'));
                    // @ts-ignore
                    [open, name, emit,];
                } },
            key: (__VLS_ctx.seq),
            ...{ class: "speak" },
        });
        /** @type {__VLS_StyleScopedClasses['speak']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "speak-inner" },
        });
        /** @type {__VLS_StyleScopedClasses['speak-inner']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flag-hold" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-hold']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
            ...{ onError: (__VLS_unwrap(onFlagError, {})[0]) },
            src: (__VLS_unwrap(flagSrc, {})[0]),
            alt: "",
            ...{ class: "flag" },
        });
        /** @type {__VLS_StyleScopedClasses['flag']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "label" },
        });
        /** @type {__VLS_StyleScopedClasses['label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "name" },
        });
        /** @type {__VLS_StyleScopedClasses['name']} */ ;
        (__VLS_ctx.name);
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "next" },
        });
        /** @type {__VLS_StyleScopedClasses['next']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "next-label" },
        });
        /** @type {__VLS_StyleScopedClasses['next-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
            ...{ class: "rule" },
        });
        /** @type {__VLS_StyleScopedClasses['rule']} */ ;
        if (__VLS_ctx.nextName) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
                ...{ onError: (__VLS_unwrap(onNextFlagError, {})[0]) },
                src: (__VLS_unwrap(nextFlagSrc, {})[0]),
                alt: "",
                ...{ class: "next-flag" },
            });
            /** @type {__VLS_StyleScopedClasses['next-flag']} */ ;
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "next-name" },
        });
        /** @type {__VLS_StyleScopedClasses['next-name']} */ ;
        (__VLS_ctx.nextName || '—');
    }
    // @ts-ignore
    [name, seq, onFlagError, flagSrc, nextName, nextName, onNextFlagError, nextFlagSrc,];
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeEmits: {},
    __typeProps: {},
    props: {},
});
export default {};
