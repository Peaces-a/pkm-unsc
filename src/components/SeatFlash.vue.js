import { computed } from 'vue';
import { useFlagImage } from '@/composables/useFlagImage';
const { defineProps, withDefaults, } = {};
const props = withDefaults(defineProps(), { code: '', custom: false, official: false, status: null, statusLabel: '' });
const { src, onFlagError } = useFlagImage(() => props.code, 320);
const statusClass = computed(() => {
    switch (props.status) {
        case 'present':
            return 'text-emerald-400';
        case 'voting':
            return 'text-sky-400';
        case 'absent':
            return 'text-red-500';
        default:
            return 'text-white/70';
    }
});
const __VLS_defaults = { code: '', custom: false, official: false, status: null, statusLabel: '' };
void __VLS_defaults;
const __VLS_ctx = {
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
        name: "seat-flash",
    }));
    const __VLS_2 = __VLS_1({
        name: "seat-flash",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    var __VLS_3;
    const { default: __VLS_5 } = __VLS_nonNull(__VLS_3.slots);
    if (__VLS_ctx.open && __VLS_ctx.name) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "fixed inset-0 z-[9996] flex flex-col items-center justify-center pointer-events-none select-none" },
            ...{ style: {} },
        });
        /** @type {__VLS_StyleScopedClasses['fixed']} */ ;
        /** @type {__VLS_StyleScopedClasses['inset-0']} */ ;
        /** @type {__VLS_StyleScopedClasses['z-[9996]']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
        /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['pointer-events-none']} */ ;
        /** @type {__VLS_StyleScopedClasses['select-none']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex items-center justify-center" },
            ...{ style: {} },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
            ...{ onError: (__VLS_unwrap(onFlagError, {})[0]) },
            src: (__VLS_unwrap(src, {})[0]),
            alt: "",
            ...{ class: "object-contain rounded-md shadow-2xl" },
            ...{ style: {} },
        });
        /** @type {__VLS_StyleScopedClasses['object-contain']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
        /** @type {__VLS_StyleScopedClasses['shadow-2xl']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "font-serif font-bold text-white tracking-wide text-center px-6 mt-6" },
            ...{ style: {} },
        });
        /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-white']} */ ;
        /** @type {__VLS_StyleScopedClasses['tracking-wide']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['px-6']} */ ;
        /** @type {__VLS_StyleScopedClasses['mt-6']} */ ;
        (__VLS_ctx.name);
        if (__VLS_ctx.statusLabel) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "mt-3 font-serif font-bold tracking-[0.3em]" },
                ...{ class: (__VLS_unwrap(statusClass, {})[0]) },
                ...{ style: {} },
            });
            /** @type {__VLS_StyleScopedClasses['mt-3']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            /** @type {__VLS_StyleScopedClasses['tracking-[0.3em]']} */ ;
            (__VLS_ctx.statusLabel);
        }
    }
    // @ts-ignore
    [open, name, name, onFlagError, src, statusLabel, statusLabel, statusClass,];
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeProps: {},
    props: {},
});
export default {};
