import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import ScriptHintButton from '@/components/ScriptHintButton.vue';
import RoundTabs from '@/components/RoundTabs.vue';
import TimerRing from '@/components/TimerRing.vue';
import SeatSuggestInput from '@/components/SeatSuggestInput.vue';
import { useRoundStore } from '@/stores/useRoundStore';
import { useTimerStore } from '@/stores/useTimerStore';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { useMinutesStore } from '@/stores/useMinutesStore';
import { sendCommand } from '@/core/sync';
const rounds = useRoundStore();
const timers = useTimerStore();
const seats = useSeatsStore();
const minutes = useMinutesStore();
const message = useMessage();
const selectName = ref('');
const manualName = ref('');
const active = computed(() => rounds.activeUnmod);
/** 已在名单中的名称：联想时下沉显示并标记 */
const takenNames = computed(() => (active.value?.participants ?? []).map((p) => p.name));
const unmodTimer = computed(() => timers.timers.unmod);
const topic = computed({
    get: () => active.value?.topic ?? '',
    set: (v) => {
        if (active.value)
            active.value.topic = v;
    },
});
const total = computed({
    get: () => active.value?.total ?? 600,
    set: (v) => {
        if (active.value)
            active.value.total = Math.max(1, Number(v) || 1);
    },
});
/** 开始计时：必须先有参与国家列表 */
function startTimer() {
    const r = active.value;
    if (!r) {
        message.warning('暂无辩论轮次');
        return;
    }
    if (!r.participants.length) {
        message.warning('请先添加参与国家，再开启发言计时');
        return;
    }
    timers.start('unmod');
}
function onSetDuration() {
    const r = active.value;
    if (!r) {
        message.warning('暂无辩论轮次');
        return;
    }
    const sec = Math.max(1, Number(total.value) || 600);
    r.total = sec;
    timers.setTotal('unmod', sec);
    minutes.addMinute('stage', `自由辩论 · ${r.name} 设定时长 ${sec} 秒`, r.topic ? `主题：${r.topic}` : '');
    message.success(`自由辩论时长已设为 ${sec} 秒`);
}
function addSelected() {
    if (!selectName.value) {
        message.warning('请先选择席位');
        return;
    }
    const r = active.value;
    if (!r)
        return;
    if (r.finished) {
        message.warning('本轮已结束，请点击「结束本轮」开启新辩论');
        return;
    }
    if (!rounds.addItem('unmod', selectName.value)) {
        message.warning('该席位已在列表中');
        return;
    }
    message.success(`已添加：${selectName.value}`);
    selectName.value = '';
}
function addManual(name) {
    const n = (typeof name === 'string' ? name : manualName.value).trim();
    if (!n)
        return;
    const r = active.value;
    if (!r)
        return;
    if (r.finished) {
        message.warning('本轮已结束，请点击「结束本轮」开启新辩论');
        return;
    }
    if (!rounds.addItem('unmod', n)) {
        message.warning('该席位已在列表中');
        return;
    }
    manualName.value = '';
}
function onClearList() {
    const r = active.value;
    if (!r || !r.participants.length)
        return;
    if (!confirm('确定要清空本轮参与列表吗？'))
        return;
    rounds.clearItems('unmod');
}
function onFinishRound() {
    const r = active.value;
    if (!r)
        return;
    const count = r.participants.length;
    let msg = `确定要结束「${r.name}」并自动开启新的一轮辩论吗？\n（本轮参与记录将完整留档，不会被删除）`;
    if (r.topic)
        msg += `\n主题：${r.topic}`;
    if (count > 0)
        msg += `\n参与共 ${count} 位。`;
    if (!confirm(msg))
        return;
    const detail = `${r.topic ? `主题：${r.topic}\n` : ''}${count > 0 ? `参与共 ${count} 位` : ''}（已留档）`;
    minutes.addMinute('stage', `自由辩论 · ${r.name} 结束`, detail);
    timers.pause('unmod');
    const nr = rounds.finish('unmod');
    timers.setTotal('unmod', nr.total);
    message.success(`已留档，自动开启 ${nr.name}`);
}
function onRoundSwitch() {
    timers.pause('unmod');
    const r = active.value;
    if (r)
        timers.setTotal('unmod', r.total || 600);
}
onMounted(() => {
    timers.activeKey = 'unmod';
    const r = active.value;
    if (r)
        timers.setTotal('unmod', r.total || 600);
    timers.register('unmod', {
        onEnd: () => {
            sendCommand('speech-end', {
                name: '',
                label: '自由辩论时间到',
                hint: '本轮辩论计时已结束',
            });
            message.info('自由辩论时间到');
        },
    });
});
watch(() => active.value?.id, () => onRoundSwitch());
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
void {};
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    unmodTimer: {},
    timers: {},
    seats: {},
    active: {},
    rounds: {},
});
const __VLS_template = () => {
    const { unmodTimer, timers, seats, active, rounds } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.section, __VLS_intrinsics.section)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "page-head" },
    });
    /** @type {__VLS_StyleScopedClasses['page-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
        ...{ class: "page-title" },
    });
    /** @type {__VLS_StyleScopedClasses['page-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "seat-rule" },
    });
    /** @type {__VLS_StyleScopedClasses['seat-rule']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "page-note" },
    });
    /** @type {__VLS_StyleScopedClasses['page-note']} */ ;
    const __VLS_0 = ScriptHintButton;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        cat: "unmod",
    }));
    const __VLS_2 = __VLS_1({
        cat: "unmod",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    const __VLS_5 = RoundTabs;
    // @ts-ignore
    const __VLS_6 = __VLS_asFunctionalComponent1(__VLS_5, new {}({
        // @ts-ignore
        ...{ 'onSwitch': {} },
        // @ts-ignore
        kind: "unmod",
    }));
    const __VLS_7 = __VLS_6({
        ...{ 'onSwitch': {} },
        kind: "unmod",
    }, ...__VLS_functionalComponentArgsRest(__VLS_6));
    let __VLS_10;
    const __VLS_11 = {
        /** @type {typeof __VLS_10.switch} */
        onSwitch: (onRoundSwitch),
    };
    void __VLS_11;
    var __VLS_8;
    var __VLS_9;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "field-row" },
    });
    /** @type {__VLS_StyleScopedClasses['field-row']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "field-cell grow" },
    });
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "field-label" },
    });
    /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field" },
        placeholder: "议题",
    });
    (__VLS_unwrap(topic, {})[0]);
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
        type: "number",
        min: "1",
        ...{ class: "field" },
    });
    (__VLS_unwrap(total, {})[0]);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onSetDuration) },
        ...{ class: "btn btn-primary" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel clock-panel" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    /** @type {__VLS_StyleScopedClasses['clock-panel']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "clock-label" },
    });
    /** @type {__VLS_StyleScopedClasses['clock-label']} */ ;
    const __VLS_12 = TimerRing;
    // @ts-ignore
    const __VLS_13 = __VLS_asFunctionalComponent1(__VLS_12, new {}({
        // @ts-ignore
        rem: (unmodTimer.value.rem),
        // @ts-ignore
        total: (unmodTimer.value.total),
        // @ts-ignore
        size: (190),
        // @ts-ignore
        fontSize: (54),
        // @ts-ignore
        running: (unmodTimer.value.running),
    }));
    const __VLS_14 = __VLS_13({
        rem: (unmodTimer.value.rem),
        total: (unmodTimer.value.total),
        size: (190),
        fontSize: (54),
        running: (unmodTimer.value.running),
    }, ...__VLS_functionalComponentArgsRest(__VLS_13));
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "clock-actions" },
    });
    /** @type {__VLS_StyleScopedClasses['clock-actions']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (startTimer) },
        ...{ class: "btn btn-primary" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (timers.value.pause('unmod'));
                // @ts-ignore
                [topic, total, unmodTimer, unmodTimer, unmodTimer, timers,];
            } },
        ...{ class: "btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (timers.value.reset('unmod'));
                // @ts-ignore
                [timers,];
            } },
        ...{ class: "btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "toolbar" },
    });
    /** @type {__VLS_StyleScopedClasses['toolbar']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
        value: (__VLS_unwrap(selectName, {})[0]),
        ...{ class: "field pick" },
    });
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    /** @type {__VLS_StyleScopedClasses['pick']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "",
    });
    const __VLS_17 = __VLS_tryAsConstant((seats.value.selectedNames));
    for (const [s] of __VLS_vFor(__VLS_nonNull(__VLS_17))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            key: (s.name),
            value: (s.name),
        });
        (s.label);
        // @ts-ignore
        [selectName, seats,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (addSelected) },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    const __VLS_18 = SeatSuggestInput;
    // @ts-ignore
    const __VLS_19 = __VLS_asFunctionalComponent1(__VLS_18, new {}({
        // @ts-ignore
        ...{ 'onSelect': {} },
        // @ts-ignore
        modelValue: (__VLS_unwrap(manualName, {})[0]),
        // @ts-ignore
        ...{ class: "suggest" },
        // @ts-ignore
        taken: (__VLS_unwrap(takenNames, {})[0]),
    }));
    const __VLS_20 = __VLS_19({
        ...{ 'onSelect': {} },
        modelValue: (__VLS_unwrap(manualName, {})[0]),
        ...{ class: "suggest" },
        taken: (__VLS_unwrap(takenNames, {})[0]),
    }, ...__VLS_functionalComponentArgsRest(__VLS_19));
    let __VLS_23;
    const __VLS_24 = {
        /** @type {typeof __VLS_23.select} */
        onSelect: (addManual),
    };
    void __VLS_24;
    /** @type {__VLS_StyleScopedClasses['suggest']} */ ;
    var __VLS_21;
    var __VLS_22;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (addManual());
                // @ts-ignore
                [manualName, takenNames,];
            } },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
        ...{ class: "grow" },
    });
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onClearList) },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onFinishRound) },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    if (!active.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "empty" },
        });
        /** @type {__VLS_StyleScopedClasses['empty']} */ ;
    }
    else if (active.value.participants.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "empty" },
        });
        /** @type {__VLS_StyleScopedClasses['empty']} */ ;
        (active.value.finished ? '本轮已结束，无参与记录' : '尚未添加参与国家');
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "speaker-list" },
        });
        /** @type {__VLS_StyleScopedClasses['speaker-list']} */ ;
        const __VLS_25 = __VLS_tryAsConstant((active.value.participants));
        for (const [p, i] of __VLS_vFor(__VLS_nonNull(__VLS_25))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (p.id),
                ...{ class: "sp-row" },
            });
            /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "sp-idx" },
            });
            /** @type {__VLS_StyleScopedClasses['sp-idx']} */ ;
            (String(i + 1).padStart(2, '0'));
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "sp-name" },
            });
            /** @type {__VLS_StyleScopedClasses['sp-name']} */ ;
            (p.name);
            if (!active.value.finished) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(!active.value))
                                throw 0;
                            if (!!(active.value.participants.length === 0))
                                throw 0;
                            if (!(!active.value.finished))
                                throw 0;
                            return (rounds.value.removeItem('unmod', p.id));
                            // @ts-ignore
                            [active, active, active, active, active, rounds,];
                        } },
                    ...{ class: "btn btn-sm btn-quiet" },
                    type: "button",
                });
                /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-quiet']} */ ;
            }
            // @ts-ignore
            [];
        }
    }
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
