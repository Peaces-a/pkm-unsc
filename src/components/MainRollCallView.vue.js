import { computed } from 'vue';
import FlagIcon from '@/components/FlagIcon.vue';
import { useSeatsStore } from '@/stores/useSeatsStore';
const { defineProps, withDefaults, } = {};
const props = withDefaults(defineProps(), { narrow: false });
const seats = useSeatsStore();
const seatGridStyle = computed(() => ({
    gridTemplateColumns: `repeat(auto-fill, minmax(${props.narrow ? 150 : 208}px, 1fr))`,
}));
const attend = computed(() => seats.attendStats);
const councilSeats = computed(() => seats.council);
const officialSeats = computed(() => seats.officials);
function statusLabel(seat) {
    if (seat.status === 'present')
        return '出席';
    if (seat.status === 'voting')
        return seat.type === 'official' ? '出席并发言' : '出席并投票';
    if (seat.status === 'absent')
        return '缺席';
    if (seat.late)
        return '迟到';
    return '未点名';
}
function cellClass(seat) {
    if (seat.status === 'present')
        return 'is-present';
    if (seat.status === 'voting')
        return 'is-voting';
    if (seat.status === 'absent')
        return 'is-absent';
    if (seat.late)
        return 'is-late';
    return 'is-idle';
}
function labelClass(seat) {
    if (seat.status === 'present')
        return 'ok';
    if (seat.status === 'voting')
        return 'brass';
    if (seat.status === 'absent')
        return 'bad';
    if (seat.late)
        return 'warn';
    return 'muted';
}
const __VLS_defaults = { narrow: false };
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
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    attend: {},
    councilSeats: {},
    officialSeats: {},
});
const __VLS_template = () => {
    const { attend, councilSeats, officialSeats } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['quorum']} */ ;
    /** @type {__VLS_StyleScopedClasses['quorum']} */ ;
    /** @type {__VLS_StyleScopedClasses['quorum']} */ ;
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['ok']} */ ;
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['warn']} */ ;
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['group-label']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat-state']} */ ;
    /** @type {__VLS_StyleScopedClasses['ok']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat-state']} */ ;
    /** @type {__VLS_StyleScopedClasses['brass']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat-state']} */ ;
    /** @type {__VLS_StyleScopedClasses['bad']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat-state']} */ ;
    /** @type {__VLS_StyleScopedClasses['warn']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat-state']} */ ;
    /** @type {__VLS_StyleScopedClasses['muted']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat']} */ ;
    /** @type {__VLS_StyleScopedClasses['seat']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "rollcall" },
    });
    /** @type {__VLS_StyleScopedClasses['rollcall']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
        ...{ class: "rc-head" },
    });
    /** @type {__VLS_StyleScopedClasses['rc-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
        ...{ class: "rc-title" },
    });
    /** @type {__VLS_StyleScopedClasses['rc-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "rc-note" },
    });
    /** @type {__VLS_StyleScopedClasses['rc-note']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "quorum" },
        ...{ class: (attend.value.quorum ? 'ok' : 'warn') },
    });
    /** @type {__VLS_StyleScopedClasses['quorum']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.i)({
        ...{ class: "dot" },
    });
    /** @type {__VLS_StyleScopedClasses['dot']} */ ;
    (attend.value.quorum ? '已达法定人数' : '未达法定人数');
    (attend.value.councilAttend);
    (attend.value.councilExpected);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "strip" },
    });
    /** @type {__VLS_StyleScopedClasses['strip']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "cell" },
    });
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "num" },
    });
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    (attend.value.attend);
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "lbl" },
    });
    /** @type {__VLS_StyleScopedClasses['lbl']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "cell" },
    });
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "num ok" },
    });
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['ok']} */ ;
    (attend.value.present);
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "lbl" },
    });
    /** @type {__VLS_StyleScopedClasses['lbl']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "cell" },
    });
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "num brass" },
    });
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['brass']} */ ;
    (attend.value.voting);
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "lbl" },
    });
    /** @type {__VLS_StyleScopedClasses['lbl']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "cell" },
    });
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "num" },
        ...{ class: ({ bad: attend.value.absent }) },
    });
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['bad']} */ ;
    (attend.value.absent);
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "lbl" },
    });
    /** @type {__VLS_StyleScopedClasses['lbl']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "cell" },
    });
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "num" },
        ...{ class: ({ warn: attend.value.late }) },
    });
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['warn']} */ ;
    (attend.value.late);
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "lbl" },
    });
    /** @type {__VLS_StyleScopedClasses['lbl']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "cell" },
    });
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "num" },
        ...{ class: ({ muted: !attend.value.unattended }) },
    });
    /** @type {__VLS_StyleScopedClasses['num']} */ ;
    /** @type {__VLS_StyleScopedClasses['muted']} */ ;
    (attend.value.unattended);
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "lbl" },
    });
    /** @type {__VLS_StyleScopedClasses['lbl']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "rc-body" },
    });
    /** @type {__VLS_StyleScopedClasses['rc-body']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "group-label" },
    });
    /** @type {__VLS_StyleScopedClasses['group-label']} */ ;
    (councilSeats.value.length);
    if (councilSeats.value.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "empty" },
        });
        /** @type {__VLS_StyleScopedClasses['empty']} */ ;
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "seat-grid" },
            ...{ style: (__VLS_unwrap(seatGridStyle, {})[0]) },
        });
        /** @type {__VLS_StyleScopedClasses['seat-grid']} */ ;
        const __VLS_0 = __VLS_tryAsConstant((councilSeats.value));
        for (const [seat] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (seat.id),
                ...{ class: "seat" },
                ...{ class: (cellClass(seat)) },
            });
            /** @type {__VLS_StyleScopedClasses['seat']} */ ;
            const __VLS_1 = FlagIcon;
            // @ts-ignore
            const __VLS_2 = __VLS_asFunctionalComponent1(__VLS_1, new {}({
                // @ts-ignore
                code: (seat.code),
                // @ts-ignore
                name: (seat.name),
                // @ts-ignore
                custom: (seat.custom),
            }));
            const __VLS_3 = __VLS_2({
                code: (seat.code),
                name: (seat.name),
                custom: (seat.custom),
            }, ...__VLS_functionalComponentArgsRest(__VLS_2));
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "seat-name" },
            });
            /** @type {__VLS_StyleScopedClasses['seat-name']} */ ;
            (seat.name);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "seat-state" },
                ...{ class: (labelClass(seat)) },
            });
            /** @type {__VLS_StyleScopedClasses['seat-state']} */ ;
            (statusLabel(seat));
            // @ts-ignore
            [attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, councilSeats, councilSeats, councilSeats, seatGridStyle,];
        }
    }
    if (officialSeats.value.length) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "group-label spaced" },
        });
        /** @type {__VLS_StyleScopedClasses['group-label']} */ ;
        /** @type {__VLS_StyleScopedClasses['spaced']} */ ;
        (officialSeats.value.length);
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "seat-grid" },
            ...{ style: (__VLS_unwrap(seatGridStyle, {})[0]) },
        });
        /** @type {__VLS_StyleScopedClasses['seat-grid']} */ ;
        const __VLS_6 = __VLS_tryAsConstant((officialSeats.value));
        for (const [seat] of __VLS_vFor(__VLS_nonNull(__VLS_6))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (seat.id),
                ...{ class: "seat" },
                ...{ class: (cellClass(seat)) },
            });
            /** @type {__VLS_StyleScopedClasses['seat']} */ ;
            const __VLS_7 = FlagIcon;
            // @ts-ignore
            const __VLS_8 = __VLS_asFunctionalComponent1(__VLS_7, new {}({
                // @ts-ignore
                code: (seat.code),
                // @ts-ignore
                name: (seat.name),
                // @ts-ignore
                custom: (seat.custom),
                // @ts-ignore
                official: true,
            }));
            const __VLS_9 = __VLS_8({
                code: (seat.code),
                name: (seat.name),
                custom: (seat.custom),
                official: true,
            }, ...__VLS_functionalComponentArgsRest(__VLS_8));
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "seat-name" },
            });
            /** @type {__VLS_StyleScopedClasses['seat-name']} */ ;
            (seat.name);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "seat-state" },
                ...{ class: (labelClass(seat)) },
            });
            /** @type {__VLS_StyleScopedClasses['seat-state']} */ ;
            (statusLabel(seat));
            // @ts-ignore
            [seatGridStyle, officialSeats, officialSeats, officialSeats,];
        }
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
