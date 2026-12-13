import { computed } from 'vue';
const { defineProps, defineEmits, } = {};
const props = defineProps();
const labelText = computed(() => props.label || '时间到');
const hintText = computed(() => props.hint || '');
const emit = defineEmits();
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
void {};
void {};
const __VLS_dotValueBindings = () => ({
    hintText: {},
});
const __VLS_template = () => {
    const { hintText } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['end-enter-active']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['end-enter-active']} */ ;
    /** @type {__VLS_StyleScopedClasses['name']} */ ;
    /** @type {__VLS_StyleScopedClasses['end-enter-active']} */ ;
    /** @type {__VLS_StyleScopedClasses['mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['end-enter-active']} */ ;
    /** @type {__VLS_StyleScopedClasses['name']} */ ;
    let __VLS_0;
    /** @ts-ignore @type { | typeof __VLS_components.Transition | typeof __VLS_components.Transition} */
    Transition;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        name: "end",
    }));
    const __VLS_2 = __VLS_1({
        name: "end",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    var __VLS_3;
    const { default: __VLS_5 } = __VLS_nonNull(__VLS_3.slots);
    if (__VLS_ctx.open) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    if (!(__VLS_ctx.open))
                        throw 0;
                    return (__VLS_unwrap(emit, {})[0]('close'));
                    // @ts-ignore
                    [open, emit,];
                } },
            ...{ class: "end" },
        });
        /** @type {__VLS_StyleScopedClasses['end']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "end-inner" },
        });
        /** @type {__VLS_StyleScopedClasses['end-inner']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "mark" },
        });
        /** @type {__VLS_StyleScopedClasses['mark']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
            ...{ class: "bar" },
        });
        /** @type {__VLS_StyleScopedClasses['bar']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
            ...{ class: "bar" },
        });
        /** @type {__VLS_StyleScopedClasses['bar']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "label" },
        });
        /** @type {__VLS_StyleScopedClasses['label']} */ ;
        (__VLS_unwrap(labelText, {})[0]);
        if (__VLS_ctx.name) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "name" },
            });
            /** @type {__VLS_StyleScopedClasses['name']} */ ;
            (__VLS_ctx.name);
        }
        if (hintText.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "hint" },
            });
            /** @type {__VLS_StyleScopedClasses['hint']} */ ;
            (hintText.value);
        }
    }
    // @ts-ignore
    [labelText, name, name, hintText, hintText,];
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeEmits: {},
    __typeProps: {},
});
export default {};
