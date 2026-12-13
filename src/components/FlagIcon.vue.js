import { useFlagImage } from '@/composables/useFlagImage';
const { defineProps, withDefaults, } = {};
const props = withDefaults(defineProps(), { code: '', name: '', custom: false, official: false });
const { src, onFlagError } = useFlagImage(() => props.code);
const __VLS_defaults = { code: '', name: '', custom: false, official: false };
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
    __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
        ...{ onError: (__VLS_unwrap(onFlagError, {})[0]) },
        src: (__VLS_unwrap(src, {})[0]),
        alt: "",
        ...{ class: "w-[26px] h-[18px] rounded-sm object-cover shrink-0 border border-black/5 bg-neutral-100" },
    });
    /** @type {__VLS_StyleScopedClasses['w-[26px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['h-[18px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['rounded-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['object-cover']} */ ;
    /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['border']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-black/5']} */ ;
    /** @type {__VLS_StyleScopedClasses['bg-neutral-100']} */ ;
    // @ts-ignore
    [onFlagError, src,];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeProps: {},
    props: {},
});
export default {};
