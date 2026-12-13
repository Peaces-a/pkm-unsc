import { computed } from 'vue';
import { MOTION_TYPES } from '@/data/motionTypes';
import { useMotionStore } from '@/stores/useMotionStore';
const { defineProps, defineEmits, } = {};
const props = defineProps();
const emit = defineEmits();
const motionStore = useMotionStore();
const info = computed(() => MOTION_TYPES[props.motion.type]);
const result = computed(() => motionStore.result(props.motion));
const canExecute = computed(() => motionStore.canExecute(props.motion));
/** 投票上限 = 该动议的投票主体人数；已投 = 赞成 + 反对 + 弃权 */
const voteMax = computed(() => motionStore.motionVoteMax(props.motion));
const voteTotal = computed(() => motionStore.motionVoteTotal(props.motion));
const voteFull = computed(() => voteTotal.value >= voteMax.value);
const motion = computed(() => props.motion);
const thrText = computed(() => result.value.thr.threshold === 'fixed9'
    ? '至少 9 票赞成'
    : `简单多数（${result.value.thr.label} ${result.value.thr.base} 个，需 ${result.value.thr.need} 票）`);
const voteCells = [
    { key: 'yea', label: '赞成' },
    { key: 'nay', label: '反对' },
    { key: 'abstain', label: '弃权' },
];
function update(field, value) {
    motionStore.updateMotion(props.motion.id, { [field]: value });
}
function num(field, e) {
    const el = e.target;
    const raw = Number(el.value);
    const fallback = field === 'perSec' ? 60 : 600;
    const min = field === 'perSec' ? 5 : 1;
    const value = Number.isFinite(raw) && raw >= min ? Math.round(raw) : fallback;
    motionStore.updateMotion(props.motion.id, { [field]: value });
    el.value = String(value);
}
function onType(e) {
    motionStore.updateMotion(props.motion.id, { type: e.target.value });
}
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
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    motion: {},
    info: {},
    motionStore: {},
    voteFull: {},
    voteMax: {},
    result: {},
    canExecute: {},
});
const __VLS_template = () => {
    const { motion, info, motionStore, voteFull, voteMax, result, canExecute } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['facts']} */ ;
    /** @type {__VLS_StyleScopedClasses['facts']} */ ;
    /** @type {__VLS_StyleScopedClasses['facts']} */ ;
    /** @type {__VLS_StyleScopedClasses['facts']} */ ;
    /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['step']} */ ;
    /** @type {__VLS_StyleScopedClasses['step']} */ ;
    /** @type {__VLS_StyleScopedClasses['result-tag']} */ ;
    /** @type {__VLS_StyleScopedClasses['result-tag']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "motion" },
    });
    /** @type {__VLS_StyleScopedClasses['motion']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "motion-head" },
    });
    /** @type {__VLS_StyleScopedClasses['motion-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
        ...{ onChange: (onType) },
        ...{ class: "field type" },
        value: (motion.value.type),
    });
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    /** @type {__VLS_StyleScopedClasses['type']} */ ;
    const __VLS_0 = __VLS_tryAsConstant((__VLS_unwrap(MOTION_TYPES, {})[0]));
    for (const [_, t] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            key: (t),
            value: (t),
        });
        (t);
        // @ts-ignore
        [motion, MOTION_TYPES,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ onInput: (...[$event]) => {
                void $event;
                return (update('title', $event.target.value));
                // @ts-ignore
                [];
            } },
        ...{ class: "field grow" },
        placeholder: "动议具体内容",
        value: (motion.value.title),
    });
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ onInput: (...[$event]) => {
                void $event;
                return (update('sponsor', $event.target.value));
                // @ts-ignore
                [motion,];
            } },
        ...{ class: "field sponsor" },
        placeholder: "提案国",
        list: "seatDatalist",
        value: (motion.value.sponsor),
    });
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    /** @type {__VLS_StyleScopedClasses['sponsor']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (__VLS_unwrap(emit, {})[0]('remove', motion.value.id));
                // @ts-ignore
                [motion, motion, emit,];
            } },
        ...{ class: "btn btn-sm btn-quiet" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-quiet']} */ ;
    if (motion.value.type === '有主持核心磋商') {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "field-row" },
        });
        /** @type {__VLS_StyleScopedClasses['field-row']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
            ...{ class: "field-cell num" },
        });
        /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
        /** @type {__VLS_StyleScopedClasses['num']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "field-label" },
        });
        /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
            ...{ onChange: (...[$event]) => {
                    void $event;
                    if (!(motion.value.type === '有主持核心磋商'))
                        throw 0;
                    return (num('totalSec', $event));
                    // @ts-ignore
                    [motion,];
                } },
            ...{ onBlur: (...[$event]) => {
                    void $event;
                    if (!(motion.value.type === '有主持核心磋商'))
                        throw 0;
                    return (num('totalSec', $event));
                    // @ts-ignore
                    [];
                } },
            type: "number",
            min: "1",
            ...{ class: "field" },
            value: (motion.value.totalSec),
        });
        /** @type {__VLS_StyleScopedClasses['field']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
            ...{ class: "field-cell num" },
        });
        /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
        /** @type {__VLS_StyleScopedClasses['num']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "field-label" },
        });
        /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
            ...{ onChange: (...[$event]) => {
                    void $event;
                    if (!(motion.value.type === '有主持核心磋商'))
                        throw 0;
                    return (num('perSec', $event));
                    // @ts-ignore
                    [motion,];
                } },
            ...{ onBlur: (...[$event]) => {
                    void $event;
                    if (!(motion.value.type === '有主持核心磋商'))
                        throw 0;
                    return (num('perSec', $event));
                    // @ts-ignore
                    [];
                } },
            type: "number",
            min: "5",
            ...{ class: "field" },
            value: (motion.value.perSec),
        });
        /** @type {__VLS_StyleScopedClasses['field']} */ ;
    }
    else if (motion.value.type === '自由辩论' || motion.value.type === '推迟对当前议程的讨论') {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "field-row" },
        });
        /** @type {__VLS_StyleScopedClasses['field-row']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
            ...{ class: "field-cell num" },
        });
        /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
        /** @type {__VLS_StyleScopedClasses['num']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "field-label" },
        });
        /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
        (motion.value.type === '推迟对当前议程的讨论' ? '推迟时长（秒）' : '总时长（秒）');
        __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
            ...{ onInput: (...[$event]) => {
                    void $event;
                    if (!!(motion.value.type === '有主持核心磋商'))
                        throw 0;
                    if (!(motion.value.type === '自由辩论' || motion.value.type === '推迟对当前议程的讨论'))
                        throw 0;
                    return (num('totalSec', $event));
                    // @ts-ignore
                    [motion, motion, motion, motion,];
                } },
            type: "number",
            min: "1",
            ...{ class: "field" },
            value: (motion.value.totalSec),
        });
        /** @type {__VLS_StyleScopedClasses['field']} */ ;
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.dl, __VLS_intrinsics.dl)({
        ...{ class: "facts" },
    });
    /** @type {__VLS_StyleScopedClasses['facts']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    (motion.value.sponsor || '未填写');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    (info.value?.proposer || '—');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    (__VLS_unwrap(thrText, {})[0]);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    (info.value?.target || '—');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "tally" },
    });
    /** @type {__VLS_StyleScopedClasses['tally']} */ ;
    const __VLS_1 = __VLS_tryAsConstant((__VLS_unwrap(voteCells, {})[0]));
    for (const [cell] of __VLS_vFor(__VLS_nonNull(__VLS_1))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            key: (cell.key),
            ...{ class: "tally-cell" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-label" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-label']} */ ;
        (cell.label);
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tally-control" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-control']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (motionStore.value.incMotionVote(motion.value.id, cell.key, -1));
                    // @ts-ignore
                    [motion, motion, motion, info, info, thrText, voteCells, motionStore,];
                } },
            ...{ class: "step" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['step']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-num" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
        (motion.value[cell.key]);
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (motionStore.value.incMotionVote(motion.value.id, cell.key, 1));
                    // @ts-ignore
                    [motion, motion, motionStore,];
                } },
            ...{ class: "step" },
            type: "button",
            disabled: (voteFull.value),
            title: (voteFull.value ? '已达可投票人数上限' : ''),
        });
        /** @type {__VLS_StyleScopedClasses['step']} */ ;
        // @ts-ignore
        [voteFull, voteFull,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "tally-meta" },
    });
    /** @type {__VLS_StyleScopedClasses['tally-meta']} */ ;
    (__VLS_unwrap(voteTotal, {})[0]);
    (voteMax.value);
    if (voteMax.value === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    }
    else if (voteFull.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "motion-foot" },
    });
    /** @type {__VLS_StyleScopedClasses['motion-foot']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "result-tag" },
        ...{ class: (result.value.pass ? 'pass' : 'fail') },
    });
    /** @type {__VLS_StyleScopedClasses['result-tag']} */ ;
    (result.value.pass ? '通过' : '未通过');
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "result-desc" },
    });
    /** @type {__VLS_StyleScopedClasses['result-desc']} */ ;
    (result.value.desc);
    __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
        ...{ class: "grow" },
    });
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    if (canExecute.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    if (!(canExecute.value))
                        throw 0;
                    return (__VLS_unwrap(emit, {})[0]('execute', motion.value.id));
                    // @ts-ignore
                    [motion, emit, voteFull, voteTotal, voteMax, voteMax, result, result, result, canExecute,];
                } },
            ...{ class: "btn btn-sm btn-primary" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    }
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
