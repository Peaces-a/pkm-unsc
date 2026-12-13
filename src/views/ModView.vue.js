import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { VueDraggable } from 'vue-draggable-plus';
import ScriptHintButton from '@/components/ScriptHintButton.vue';
import RoundTabs from '@/components/RoundTabs.vue';
import TimerRing from '@/components/TimerRing.vue';
import SeatSuggestInput from '@/components/SeatSuggestInput.vue';
import { useRoundStore } from '@/stores/useRoundStore';
import { useTimerStore } from '@/stores/useTimerStore';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { useMinutesStore } from '@/stores/useMinutesStore';
import { sendCommand } from '@/core/sync';
import { fmtTime } from '@/core/utils';
const rounds = useRoundStore();
const timers = useTimerStore();
const seats = useSeatsStore();
const minutes = useMinutesStore();
const message = useMessage();
const selectName = ref('');
const manualName = ref('');
const active = computed(() => rounds.activeMod);
/** 已在名单中的名称：联想时下沉显示并标记 */
const takenNames = computed(() => (active.value?.speakers ?? []).map((s) => s.name));
const modTimer = computed(() => timers.timers.mod);
const topic = computed({
    get: () => active.value?.topic ?? '',
    set: (v) => {
        if (active.value)
            active.value.topic = v;
    },
});
/**
 * 秒数输入使用本地字符串状态：输入过程中不回填，允许自由删除；
 * 失焦 / 回车提交时才解析并夹取范围。
 */
const totalInput = ref('');
const perInput = ref('');
function syncNumberInputs() {
    totalInput.value = String(active.value?.total ?? 600);
    perInput.value = String(active.value?.per ?? 60);
}
function currentPer() {
    return Math.max(5, Number(active.value?.per) || 60);
}
function commitTotal() {
    const r = active.value;
    if (!r)
        return;
    const raw = Number(totalInput.value);
    const v = Number.isFinite(raw) && raw >= 1 ? Math.round(raw) : r.total || 600;
    r.total = v;
    totalInput.value = String(v);
    if (!timers.timers['mod-total'].running) {
        timers.setTotal('mod-total', v);
        timers.setLabel('mod-total', `磋商总时长 · ${v} 秒`);
    }
}
function commitPer() {
    const r = active.value;
    if (!r)
        return;
    const raw = Number(perInput.value);
    const v = Number.isFinite(raw) && raw >= 5 ? Math.round(raw) : r.per || 60;
    r.per = v;
    perInput.value = String(v);
    if (!timers.timers.mod.running)
        timers.setTotal('mod', v);
}
const speakerList = computed({
    get: () => active.value?.speakers ?? [],
    set: (v) => {
        if (active.value)
            active.value.speakers = v;
    },
});
function logSpeech(name, dur, roundName) {
    minutes.addMinute('speech', `${name} · 有主持核心磋商 发言`, `发言时长 ${dur} 秒（${roundName}）`, {
        speaker: name,
    });
}
function advance() {
    const r = active.value;
    if (!r) {
        message.warning('暂无磋商轮次');
        return;
    }
    if (r.finished) {
        message.warning('该轮次已结束');
        return;
    }
    if (!r.speakers.length) {
        message.warning('发言人名单为空');
        return;
    }
    const cur = r.speakers.find((x) => x.id === r.curId);
    if (cur)
        cur.spoken = true;
    // 与主屏「下一位」共用同一规则（含回绕），避免主屏显示的下一人与实际开始的人不一致
    const next = rounds.nextSpeaker(r);
    if (next) {
        r.curId = next.id;
        const p = currentPer();
        r.per = p;
        timers.setTotal('mod', p);
        timers.setLabel('mod', `当前发言：${next.name}`);
        ensureSessionTimer();
        timers.start('mod');
        logSpeech(next.name, p, r.name);
    }
    else {
        // 全部发言结束：个人计时与总时长一并暂停
        r.curId = null;
        timers.pause('mod');
        timers.pause('mod-total');
        timers.setLabel('mod', '发言名单已全部结束');
        timers.setLabel('mod-total', '磋商总时长（发言已全部结束）');
        message.info('发言名单已全部结束，计时已暂停');
    }
}
/** 名单出现发言时启动总时长倒计时（幂等） */
function ensureSessionTimer() {
    if (!timers.timers['mod-total'].running)
        timers.start('mod-total');
}
/** 总时长显示值 */
const totalTimer = computed(() => timers.timers['mod-total']);
/** 个人计时与总时长联动：暂停 / 重置 */
function pauseAll() {
    timers.pause('mod');
    timers.pause('mod-total');
}
function resetAll() {
    timers.reset('mod');
    timers.reset('mod-total');
}
/** 开始计时：必须先有发言名单；若尚未指定当前发言者，则自动取名单中第一位未发言者 */
function startCurrent() {
    const r = active.value;
    if (!r) {
        message.warning('暂无磋商轮次');
        return;
    }
    if (!r.speakers.length) {
        message.warning('请先添加发言名单，再开启发言计时');
        return;
    }
    if (r.finished) {
        message.warning('本轮已结束，请点击「结束本轮」开启新磋商');
        return;
    }
    if (!r.curId) {
        const next = rounds.nextSpeaker(r);
        if (!next) {
            message.warning('发言名单已全部结束');
            return;
        }
        const p = currentPer();
        r.curId = next.id;
        r.per = p;
        timers.setTotal('mod', p);
        timers.setLabel('mod', `当前发言：${next.name}`);
        logSpeech(next.name, p, r.name);
        ensureSessionTimer();
        timers.start('mod');
        return;
    }
    ensureSessionTimer();
    timers.start('mod');
}
function speak(id) {
    const r = active.value;
    if (!r)
        return;
    const s = r.speakers.find((x) => x.id === id);
    if (!s)
        return;
    // 换人：上一位视为发言结束，避免名单出现「空洞」让「下一位」跳回前面的人
    if (r.curId && r.curId !== id) {
        const prev = r.speakers.find((x) => x.id === r.curId);
        if (prev)
            prev.spoken = true;
    }
    r.curId = id;
    const p = currentPer();
    r.per = p;
    timers.setTotal('mod', p);
    timers.setLabel('mod', `当前发言：${s.name}`);
    ensureSessionTimer();
    timers.start('mod');
    logSpeech(s.name, p, r.name);
}
function addSelected() {
    if (!selectName.value) {
        message.warning('请先选择席位');
        return;
    }
    if (!rounds.addItem('mod', selectName.value)) {
        message.warning('本轮已结束，请点击「结束本轮」开启新磋商');
        return;
    }
    message.success(`已添加：${selectName.value}`);
    selectName.value = '';
}
function addManual(name) {
    const n = (typeof name === 'string' ? name : manualName.value).trim();
    if (!n)
        return;
    if (!rounds.addItem('mod', n)) {
        message.warning('本轮已结束，请点击「结束本轮」开启新磋商');
        return;
    }
    manualName.value = '';
}
function onClearList() {
    const r = active.value;
    if (!r || !r.speakers.length)
        return;
    if (!confirm('确定要清空本轮发言名单吗？'))
        return;
    timers.pause('mod');
    timers.setLabel('mod', '当前无发言代表');
    rounds.clearItems('mod');
}
function onFinishRound() {
    const r = active.value;
    if (!r)
        return;
    const totalCount = r.speakers.length;
    const spoken = r.speakers.filter((s) => s.spoken).length;
    let msg = `确定要结束「${r.name}」并自动开启新的一轮磋商吗？\n（本轮发言名单将完整留档，不会被删除）`;
    if (r.topic)
        msg += `\n主题：${r.topic}`;
    if (totalCount > 0)
        msg += `\n本轮共 ${totalCount} 位，已发言 ${spoken} 位。`;
    if (!confirm(msg))
        return;
    const detail = `${r.topic ? `主题：${r.topic}\n` : ''}${totalCount > 0 ? `本轮共 ${totalCount} 位，已发言 ${spoken} 位` : ''}（已留档）`;
    minutes.addMinute('stage', `有主持核心磋商 · ${r.name} 结束`, detail);
    timers.pause('mod');
    timers.pause('mod-total');
    const nr = rounds.finish('mod');
    timers.setTotal('mod', nr.per);
    timers.setTotal('mod-total', nr.total || 600);
    timers.setLabel('mod-total', `磋商总时长 · ${nr.total || 600} 秒`);
    timers.setLabel('mod', '当前无发言代表');
    message.success(`已留档，自动开启 ${nr.name}`);
}
function onRoundSwitch() {
    timers.pause('mod');
    timers.pause('mod-total');
    const r = active.value;
    if (r) {
        timers.setTotal('mod', r.per || 60);
        timers.setTotal('mod-total', r.total || 600);
        timers.setLabel('mod-total', `磋商总时长 · ${r.total || 600} 秒`);
    }
    timers.setLabel('mod', '当前无发言代表');
    syncNumberInputs();
}
onMounted(() => {
    timers.activeKey = 'mod';
    const r = active.value;
    if (r) {
        timers.setTotal('mod', r.per || 60);
        timers.setTotal('mod-total', r.total || 600);
        timers.setLabel('mod-total', `磋商总时长 · ${r.total || 600} 秒`);
    }
    syncNumberInputs();
    timers.register('mod', {
        onEnd: () => {
            const rr = active.value;
            const cur = rr?.speakers.find((x) => x.id === rr?.curId);
            const name = cur?.name ?? rounds.currentSpeaker(rr ?? null)?.name ?? '';
            // 个人发言计时结束：总时长同步暂停，等待主席点「下一个 / 开始」。
            // 无论名单后面还有没有人，都按「发言时间到」播报；只有全部发言完毕时提示文案不同。
            timers.pause('mod-total');
            const allDone = !!rr && rr.speakers.every((x) => x.spoken || x.id === rr.curId);
            const hasNext = !!rounds.nextSpeaker(rr ?? null);
            if (allDone && !hasNext && rr) {
                rr.curId = null;
                timers.setLabel('mod', '发言名单已全部结束');
                timers.setLabel('mod-total', '磋商总时长（发言已全部结束）');
                sendCommand('speech-end', {
                    name,
                    label: '发言时间到',
                    hint: '本轮发言名单已全部结束',
                });
                message.info(name ? name + ' 发言时间到，名单已全部结束' : '发言名单已全部结束');
                return;
            }
            timers.setLabel('mod', name ? '发言结束：' + name : '发言时间已结束');
            sendCommand('speech-end', {
                name,
                label: '发言时间到',
                hint: '已暂停计时，等待主席切换下一位',
            });
            message.info(name ? name + ' 发言时间到（总时长已同步暂停）' : '发言时间到（总时长已同步暂停）');
        },
        onNext: advance,
    });
    timers.register('mod-total', {
        onEnd: () => {
            timers.setLabel('mod-total', '磋商总时长已结束');
            // 总时长结束：主屏播结束动画，不带国名
            sendCommand('speech-end', {
                name: '',
                label: '磋商时间到',
                hint: '总时长已结束，由主席决定是否结束本轮',
            });
            message.info('有主持核心磋商总时长已结束');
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
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    modTimer: {},
    totalTimer: {},
    seats: {},
    active: {},
    rounds: {},
});
const __VLS_template = () => {
    const { modTimer, totalTimer, seats, active, rounds } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['total-value']} */ ;
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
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
        cat: "mod",
    }));
    const __VLS_2 = __VLS_1({
        cat: "mod",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    const __VLS_5 = RoundTabs;
    // @ts-ignore
    const __VLS_6 = __VLS_asFunctionalComponent1(__VLS_5, new {}({
        // @ts-ignore
        ...{ 'onSwitch': {} },
        // @ts-ignore
        kind: "mod",
    }));
    const __VLS_7 = __VLS_6({
        ...{ 'onSwitch': {} },
        kind: "mod",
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
        ...{ class: "panel setup" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    /** @type {__VLS_StyleScopedClasses['setup']} */ ;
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
        ...{ onChange: (commitTotal) },
        ...{ onBlur: (commitTotal) },
        type: "number",
        min: "1",
        ...{ class: "field" },
    });
    (__VLS_unwrap(totalInput, {})[0]);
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
        ...{ onChange: (commitPer) },
        ...{ onBlur: (commitPer) },
        type: "number",
        min: "5",
        ...{ class: "field" },
    });
    (__VLS_unwrap(perInput, {})[0]);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel clock-panel" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    /** @type {__VLS_StyleScopedClasses['clock-panel']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "clock-label" },
    });
    /** @type {__VLS_StyleScopedClasses['clock-label']} */ ;
    (modTimer.value.label);
    const __VLS_12 = TimerRing;
    // @ts-ignore
    const __VLS_13 = __VLS_asFunctionalComponent1(__VLS_12, new {}({
        // @ts-ignore
        rem: (modTimer.value.rem),
        // @ts-ignore
        total: (modTimer.value.total),
        // @ts-ignore
        size: (190),
        // @ts-ignore
        fontSize: (54),
        // @ts-ignore
        running: (modTimer.value.running),
    }));
    const __VLS_14 = __VLS_13({
        rem: (modTimer.value.rem),
        total: (modTimer.value.total),
        size: (190),
        fontSize: (54),
        running: (modTimer.value.running),
    }, ...__VLS_functionalComponentArgsRest(__VLS_13));
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "clock-actions" },
    });
    /** @type {__VLS_StyleScopedClasses['clock-actions']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (startCurrent) },
        ...{ class: "btn btn-primary" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (pauseAll) },
        ...{ class: "btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (resetAll) },
        ...{ class: "btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (advance) },
        ...{ class: "btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "total-row" },
    });
    /** @type {__VLS_StyleScopedClasses['total-row']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "total-label" },
    });
    /** @type {__VLS_StyleScopedClasses['total-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "total-value" },
        ...{ class: ({ done: totalTimer.value.rem <= 0 && totalTimer.value.total > 0 }) },
    });
    /** @type {__VLS_StyleScopedClasses['total-value']} */ ;
    /** @type {__VLS_StyleScopedClasses['done']} */ ;
    (__VLS_unwrap(fmtTime, {})[0](totalTimer.value.rem));
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "total-note" },
    });
    /** @type {__VLS_StyleScopedClasses['total-note']} */ ;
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
        [topic, totalInput, perInput, modTimer, modTimer, modTimer, modTimer, totalTimer, totalTimer, totalTimer, fmtTime, selectName, seats,];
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
    else if (active.value.speakers.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "empty" },
        });
        /** @type {__VLS_StyleScopedClasses['empty']} */ ;
        (active.value.finished ? '本轮已结束，无发言记录' : '暂无发言人');
    }
    else {
        let __VLS_25;
        /** @ts-ignore @type { | typeof VueDraggable | typeof VueDraggable} */
        VueDraggable;
        // @ts-ignore
        const __VLS_26 = __VLS_asFunctionalComponent1(__VLS_25, new {}({
            // @ts-ignore
            modelValue: (__VLS_unwrap(speakerList, {})[0]),
            // @ts-ignore
            animation: (150),
            // @ts-ignore
            handle: ".drag-handle",
            // @ts-ignore
            ...{ class: "speaker-list" },
        }));
        const __VLS_27 = __VLS_26({
            modelValue: (__VLS_unwrap(speakerList, {})[0]),
            animation: (150),
            handle: ".drag-handle",
            ...{ class: "speaker-list" },
        }, ...__VLS_functionalComponentArgsRest(__VLS_26));
        /** @type {__VLS_StyleScopedClasses['speaker-list']} */ ;
        var __VLS_28;
        const { default: __VLS_30 } = __VLS_nonNull(__VLS_28.slots);
        const __VLS_31 = __VLS_tryAsConstant((active.value.speakers));
        for (const [s, i] of __VLS_vFor(__VLS_nonNull(__VLS_31))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (s.id),
                ...{ class: "sp-row" },
                ...{ class: ({ active: s.id === active.value.curId, spoken: s.spoken }) },
            });
            /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
            /** @type {__VLS_StyleScopedClasses['active']} */ ;
            /** @type {__VLS_StyleScopedClasses['spoken']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "drag-handle" },
                title: "拖动排序",
            });
            /** @type {__VLS_StyleScopedClasses['drag-handle']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "sp-idx" },
            });
            /** @type {__VLS_StyleScopedClasses['sp-idx']} */ ;
            (String(i + 1).padStart(2, '0'));
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "sp-name" },
            });
            /** @type {__VLS_StyleScopedClasses['sp-name']} */ ;
            (s.name);
            if (s.spoken) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "sp-done" },
                });
                /** @type {__VLS_StyleScopedClasses['sp-done']} */ ;
            }
            if (!active.value.finished) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(!active.value))
                                throw 0;
                            if (!!(active.value.speakers.length === 0))
                                throw 0;
                            if (!(!active.value.finished))
                                throw 0;
                            return (speak(s.id));
                            // @ts-ignore
                            [active, active, active, active, active, active, speakerList,];
                        } },
                    ...{ class: "btn btn-sm btn-primary" },
                    type: "button",
                });
                /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(!active.value))
                                throw 0;
                            if (!!(active.value.speakers.length === 0))
                                throw 0;
                            if (!(!active.value.finished))
                                throw 0;
                            return (rounds.value.removeItem('mod', s.id));
                            // @ts-ignore
                            [rounds,];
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
        // @ts-ignore
        [];
    }
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
