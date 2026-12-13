import { computed } from 'vue';
import FlagIcon from '@/components/FlagIcon.vue';
const { defineProps, withDefaults, } = {};
const props = withDefaults(defineProps(), { large: false });
const gridStyle = computed(() => ({
    gridTemplateColumns: `repeat(auto-fill, minmax(${props.large ? 232 : 168}px, 1fr))`,
}));
function voteClass(name) {
    const v = props.votes[name];
    if (v === 'yea')
        return 'is-yea';
    if (v === 'nay')
        return 'is-nay';
    if (v === 'abstain')
        return 'is-abstain';
    if (v === 'pass')
        return 'is-pass';
    return 'is-none';
}
function voteLabel(name) {
    const v = props.votes[name];
    if (v === 'yea')
        return '赞成';
    if (v === 'nay')
        return '反对';
    if (v === 'abstain')
        return '弃权';
    if (v === 'pass')
        return '过';
    return '未投';
}
const __VLS_defaults = { large: false };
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
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['flag']} */ ;
    /** @type {__VLS_StyleScopedClasses['lg']} */ ;
    /** @type {__VLS_StyleScopedClasses['lg']} */ ;
    /** @type {__VLS_StyleScopedClasses['name']} */ ;
    /** @type {__VLS_StyleScopedClasses['lg']} */ ;
    /** @type {__VLS_StyleScopedClasses['state']} */ ;
    /** @type {__VLS_StyleScopedClasses['is-yea']} */ ;
    /** @type {__VLS_StyleScopedClasses['state']} */ ;
    /** @type {__VLS_StyleScopedClasses['is-nay']} */ ;
    /** @type {__VLS_StyleScopedClasses['state']} */ ;
    /** @type {__VLS_StyleScopedClasses['is-abstain']} */ ;
    /** @type {__VLS_StyleScopedClasses['state']} */ ;
    /** @type {__VLS_StyleScopedClasses['is-pass']} */ ;
    /** @type {__VLS_StyleScopedClasses['state']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "grid" },
        ...{ style: (__VLS_unwrap(gridStyle, {})[0]) },
    });
    /** @type {__VLS_StyleScopedClasses['grid']} */ ;
    const __VLS_0 = __VLS_tryAsConstant((__VLS_ctx.items));
    for (const [item] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            key: (item.name),
            ...{ class: "cell" },
            ...{ class: ([voteClass(item.name), __VLS_ctx.large ? 'lg' : '']) },
        });
        /** @type {__VLS_StyleScopedClasses['cell']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "flag" },
            ...{ class: ({ lg: __VLS_ctx.large }) },
        });
        /** @type {__VLS_StyleScopedClasses['flag']} */ ;
        /** @type {__VLS_StyleScopedClasses['lg']} */ ;
        const __VLS_1 = FlagIcon;
        // @ts-ignore
        const __VLS_2 = __VLS_asFunctionalComponent1(__VLS_1, new {}({
            // @ts-ignore
            code: (item.code),
            // @ts-ignore
            name: (item.name),
            // @ts-ignore
            custom: (item.custom),
            // @ts-ignore
            official: (item.type === 'official'),
        }));
        const __VLS_3 = __VLS_2({
            code: (item.code),
            name: (item.name),
            custom: (item.custom),
            official: (item.type === 'official'),
        }, ...__VLS_functionalComponentArgsRest(__VLS_2));
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "name" },
        });
        /** @type {__VLS_StyleScopedClasses['name']} */ ;
        (item.name);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "state" },
        });
        /** @type {__VLS_StyleScopedClasses['state']} */ ;
        (voteLabel(item.name));
        // @ts-ignore
        [gridStyle, items, large, large,];
    }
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
