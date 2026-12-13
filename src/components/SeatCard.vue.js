import { computed } from 'vue';
import FlagIcon from '@/components/FlagIcon.vue';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { sendCommand } from '@/core/sync';
const { defineProps, withDefaults, } = {};
const props = withDefaults(defineProps(), {
    official: false,
});
const seats = useSeatsStore();
/** 点名签到：在主屏闪烁显示该国的国旗、国名与出席状态 */
function onSetStatus(value, label) {
    seats.setStatus(props.seat.id, value);
    const seat = seats.find(props.seat.id);
    if (!seat?.status)
        return;
    sendCommand('rollcall-show', {
        name: seat.name,
        code: seat.code,
        custom: seat.custom,
        official: seat.type === 'official',
        status: seat.status,
        label,
    });
}
const options = computed(() => {
    const votingLabel = props.official ? '出席并发言' : '出席并投票';
    return [
        { value: 'present', label: '出席', cls: 'present' },
        { value: 'voting', label: votingLabel, cls: 'voting' },
        { value: 'absent', label: '缺席', cls: 'absent' },
    ];
});
const badgeText = computed(() => {
    switch (props.seat.type) {
        case 'permanent':
            return '常任';
        case 'member':
            return '非常任';
        case 'observer':
            return '观察员';
        case 'other':
            return '其他';
        default:
            return '联合国';
    }
});
const __VLS_defaults = {
    official: false,
};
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
    /** @type {__VLS_StyleScopedClasses['seat']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat']} */ ;
    /** @type {__VLS_StyleScopedClasses['act']} */ ;
    /** @type {__VLS_StyleScopedClasses['act']} */ ;
    /** @type {__VLS_StyleScopedClasses['act']} */ ;
    /** @type {__VLS_StyleScopedClasses['on']} */ ;
    /** @type {__VLS_StyleScopedClasses['act']} */ ;
    /** @type {__VLS_StyleScopedClasses['on']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "seat" },
        ...{ class: ({ set: !!__VLS_ctx.seat.status, late: __VLS_ctx.seat.late }) },
    });
    /** @type {__VLS_StyleScopedClasses['seat']} */ ;
    /** @type {__VLS_StyleScopedClasses['set']} */ ;
    /** @type {__VLS_StyleScopedClasses['late']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "seat-top" },
    });
    /** @type {__VLS_StyleScopedClasses['seat-top']} */ ;
    const __VLS_0 = FlagIcon;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        code: (__VLS_ctx.seat.code),
        // @ts-ignore
        name: (__VLS_ctx.seat.name),
        // @ts-ignore
        custom: (__VLS_ctx.seat.custom),
        // @ts-ignore
        official: (__VLS_ctx.seat.type === 'official'),
    }));
    const __VLS_2 = __VLS_1({
        code: (__VLS_ctx.seat.code),
        name: (__VLS_ctx.seat.name),
        custom: (__VLS_ctx.seat.custom),
        official: (__VLS_ctx.seat.type === 'official'),
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "seat-name" },
    });
    /** @type {__VLS_StyleScopedClasses['seat-name']} */ ;
    (__VLS_ctx.seat.name);
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "seat-kind" },
    });
    /** @type {__VLS_StyleScopedClasses['seat-kind']} */ ;
    (__VLS_unwrap(badgeText, {})[0]);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "seat-actions" },
    });
    /** @type {__VLS_StyleScopedClasses['seat-actions']} */ ;
    const __VLS_5 = __VLS_tryAsConstant((__VLS_unwrap(options, {})[0]));
    for (const [opt] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (onSetStatus(opt.value, opt.label));
                    // @ts-ignore
                    [seat, seat, seat, seat, seat, seat, seat, badgeText, options,];
                } },
            key: (opt.value),
            type: "button",
            ...{ class: "act" },
            ...{ class: ([opt.cls, { on: __VLS_ctx.seat.status === opt.value }]) },
        });
        /** @type {__VLS_StyleScopedClasses['act']} */ ;
        /** @type {__VLS_StyleScopedClasses['on']} */ ;
        (opt.label);
        // @ts-ignore
        [seat,];
    }
    if (__VLS_ctx.seat.late) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "late-flag" },
        });
        /** @type {__VLS_StyleScopedClasses['late-flag']} */ ;
    }
    // @ts-ignore
    [seat,];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeProps: {},
    props: {},
});
export default {};
