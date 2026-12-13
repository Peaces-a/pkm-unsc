import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { VueDraggable } from 'vue-draggable-plus';
import ScriptHintButton from '@/components/ScriptHintButton.vue';
import RoundTabs from '@/components/RoundTabs.vue';
import TimerRing from '@/components/TimerRing.vue';
import SeatSuggestInput from '@/components/SeatSuggestInput.vue';
import { useRoundStore } from '@/stores/useRoundStore';
import { useAgendaStore } from '@/stores/useAgendaStore';
import { useTimerStore } from '@/stores/useTimerStore';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { useMinutesStore } from '@/stores/useMinutesStore';
import { isUnsc } from '@/core/mode';
import { sendCommand } from '@/core/sync';
const rounds = useRoundStore();
const motion = useAgendaStore();
/** 当前是否为安理会模式：通用模式下手动判定议程通过与否 */
const unscMode = isUnsc();
/**
 * 手动判定议程是否通过（通用模式）。
 *
 * 通用会议不设议事规则，票数仅供参考，
 * 最终结果由主席根据会场情况决定。
 */
function onSetPassed(passed) {
    motion.setGslPassed(passed);
    message.success(passed ? '已标记为通过' : '已标记为未通过');
}
const timers = useTimerStore();
const seats = useSeatsStore();
const minutes = useMinutesStore();
const message = useMessage();
const selectName = ref('');
const manualName = ref('');
const duration = ref(120);
const active = computed(() => rounds.activeGsl);
/** 已在名单中的名称：联想时下沉显示并标记 */
const takenNames = computed(() => (active.value?.speakers ?? []).map((s) => s.name));
const gslTimer = computed(() => timers.timers.gsl);
/**
 * 发言计时已归零、且当前仍停在某位发言人上 → 等待主席切换下一位。
 * 用于高亮「下一个」按钮，提示该推进会议了。
 */
const awaitingNext = computed(() => {
    const r = active.value;
    if (!r || !r.curId || r.finished)
        return false;
    const t = gslTimer.value;
    return t.total > 0 && t.rem <= 0 && !t.running;
});
const sponsor = computed({
    get: () => motion.gslVote.sponsor,
    set: (v) => motion.setGslSponsor(v),
});
const voteCells = [
    { key: 'yea', label: '赞成' },
    { key: 'nay', label: '反对' },
    { key: 'abstain', label: '弃权' },
];
/** 议程表决已达可投上限（出席理事国数） */
const gslFull = computed(() => motion.gslVoteTotal >= motion.gslVoteMax);
const voteResult = computed(() => {
    const v = motion.gslVote;
    // 安理会模式自动判定；通用模式由主席手动选择
    if (motion.gslPassed) {
        return {
            cls: 'pass',
            badge: '议程通过',
            desc: `${v.sponsor ? `提案国：${v.sponsor} · ` : ''}赞成 ${v.yea} 票 · 反对 ${v.nay} 票 · 议程通过`,
        };
    }
    return {
        cls: 'pending',
        badge: '等待表决',
        desc: unscMode
            ? `${v.sponsor ? `提案国：${v.sponsor} · ` : ''}赞成 ${v.yea} · 反对 ${v.nay} · 弃权 ${v.abstain}`
            : `${v.sponsor ? `提案国：${v.sponsor} · ` : ''}赞成 ${v.yea} · 反对 ${v.nay} · 弃权 ${v.abstain} · 待主席判定`,
    };
});
const speakerList = computed({
    get: () => active.value?.speakers ?? [],
    set: (v) => {
        if (active.value)
            active.value.speakers = v;
    },
});
function logSpeech(name, dur, roundName) {
    minutes.addMinute('speech', `${name} · 正式辩论 发言`, `发言时长 ${dur} 秒（${roundName}）`, {
        speaker: name,
    });
}
/** 下一位未发言者：与主屏「下一位」共用同一条规则（含回绕） */
function findNext(r) {
    return rounds.nextSpeaker(r);
}
function startSpeaker(name, dur) {
    const r = active.value;
    if (!r)
        return;
    r.dur = dur;
    timers.setTotal('gsl', dur);
    timers.setLabel('gsl', `当前发言：${name}`);
    timers.start('gsl');
    logSpeech(name, dur, r.name);
}
/**
 * 当前发言者计时归零：停在这位发言者上，不自动跳到下一位。
 * - 计时已经由 store 置为 rem=0 / running=false（相当于暂停）
 * - 通知主屏播放「发言结束」动画
 * - 主席在控制台点「下一个 / 发言」才切换发言人（走原来的发言动画）
 */
function handleSpeechTimeout() {
    const r = active.value;
    const cur = r?.speakers.find((x) => x.id === r.curId);
    const name = cur?.name ?? rounds.currentSpeaker(r)?.name ?? '';
    timers.setLabel('gsl', name ? `发言结束：${name}` : '发言时间到');
    if (name) {
        sendCommand('speech-end', {
            name,
            label: '发言时间到',
            hint: '已暂停计时，等待主席切换下一位',
        });
        minutes.addMinute('speech', `${name} · 发言时间到`, '计时归零，已暂停等待主席切换', {
            speaker: name,
        });
    }
    message.info(name ? `${name} 发言时间到，已暂停计时` : '发言时间到，已暂停计时');
}
function advance() {
    const r = active.value;
    if (!r) {
        message.warning('暂无发言轮次');
        return;
    }
    if (r.finished) {
        message.warning('该轮次已结束');
        return;
    }
    if (!r.speakers.length) {
        message.warning('发言名单为空');
        return;
    }
    const cur = r.speakers.find((x) => x.id === r.curId);
    if (cur)
        cur.spoken = true;
    const next = findNext(r);
    if (next) {
        r.curId = next.id;
        startSpeaker(next.name, Math.max(10, Number(duration.value) || 120));
    }
    else {
        r.curId = null;
        timers.pause('gsl');
        timers.setLabel('gsl', '发言名单已全部结束');
        message.info('发言名单已全部结束');
    }
}
/** 开始计时：若尚未指定当前发言者，则自动取名单中第一位未发言者 */
function startCurrent() {
    const r = active.value;
    /*
     * 议程未通过 / 名单为空时必须拒绝，而不是「照样开始计时」。
     * 原实现把条件写成「不通过就 start」，条件不满足反而启动计时，
     * 等于让议程锁定形同虚设：主屏会出现一个没有任何发言人的倒计时。
     */
    if (!motion.gslPassed) {
        message.warning('议程尚未通过，无法开始正式辩论');
        return;
    }
    if (!r || r.finished || !r.speakers.length) {
        message.warning('暂无可用发言轮次');
        return;
    }
    if (!r.curId) {
        const next = findNext(r);
        if (!next) {
            message.warning('发言名单已全部结束');
            return;
        }
        const dur = Math.max(10, Number(duration.value) || 120);
        r.curId = next.id;
        r.dur = dur;
        timers.setTotal('gsl', dur);
        timers.setLabel('gsl', `当前发言：${next.name}`);
        logSpeech(next.name, dur, r.name);
        timers.start('gsl');
        return;
    }
    timers.start('gsl');
}
function speak(id) {
    const r = active.value;
    if (!r || !motion.gslPassed)
        return;
    const s = r.speakers.find((x) => x.id === id);
    if (!s)
        return;
    // 直接点某国「发言」= 换人：上一位视为发言结束，
    // 否则其未发言状态会在名单里留一个「空洞」，导致「下一位」跳回前面的人
    if (r.curId && r.curId !== id) {
        const prev = r.speakers.find((x) => x.id === r.curId);
        if (prev)
            prev.spoken = true;
    }
    r.curId = id;
    timers.setLabel('gsl', `当前发言：${s.name}`);
    timers.setTotal('gsl', Math.max(10, Number(duration.value) || 120));
    timers.start('gsl');
    logSpeech(s.name, Math.max(10, Number(duration.value) || 120), r.name);
}
function toggleSpoken(id) {
    const s = active.value?.speakers.find((x) => x.id === id);
    if (s)
        rounds.setSpoken('gsl', id, !s.spoken);
}
function addSelected() {
    if (!motion.gslPassed) {
        message.warning('议程尚未通过');
        return;
    }
    if (!selectName.value) {
        message.warning('请先选择席位');
        return;
    }
    const r = rounds.addItem('gsl', selectName.value);
    if (!r) {
        message.warning('本轮已结束，请点击「结束本轮」开启新名单');
        return;
    }
    message.success(`已添加：${selectName.value}`);
    selectName.value = '';
}
function addManual(name) {
    if (!motion.gslPassed) {
        message.warning('议程尚未通过');
        return;
    }
    const n = (typeof name === 'string' ? name : manualName.value).trim();
    if (!n)
        return;
    const r = rounds.addItem('gsl', n);
    if (!r) {
        message.warning('本轮已结束，请点击「结束本轮」开启新名单');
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
    timers.pause('gsl');
    timers.setLabel('gsl', '当前无发言代表');
    rounds.clearItems('gsl');
}
function onFinishRound() {
    const r = active.value;
    if (!r)
        return;
    const total = r.speakers.length;
    const spoken = r.speakers.filter((s) => s.spoken).length;
    const hadVotes = motion.gslVoteTotal > 0;
    let msg = `确定要结束「${r.name}」并自动开启新的一轮吗？\n（本轮发言名单将完整留档，不会被删除）`;
    if (total > 0)
        msg += `\n本轮共 ${total} 位，已发言 ${spoken} 位。`;
    if (hadVotes)
        msg += '\n\n开启新轮次后，本轮议程表决票数将自动归零。';
    if (!confirm(msg))
        return;
    const detail = (total > 0 ? `本轮共 ${total} 位，已发言 ${spoken} 位` : '本轮无发言记录') +
        '（已留档）' +
        (hadVotes ? `\n议程表决票数已自动归零（上轮赞成 ${motion.gslVote.yea}）` : '');
    minutes.addMinute('stage', `正式辩论 · ${r.name} 结束`, detail);
    timers.pause('gsl');
    // 结束本轮 → 议程表决归零，新议程重新表决
    if (hadVotes)
        motion.resetGslVote();
    const nr = rounds.finish('gsl');
    timers.setLabel('gsl', '当前无发言代表');
    message.success(`已留档，自动开启 ${nr.name}${hadVotes ? '（议程表决已归零）' : ''}`);
}
function onResetVote() {
    if (!confirm('确定要重置议程表决吗？'))
        return;
    motion.resetGslVote();
    message.success('议程表决已重置');
}
/** 自定义议程 / 轮次标题（同步到主屏与轮次标签） */
function onRenameRound(e) {
    rounds.setRoundField('gsl', 'name', e.target.value);
}
function onEditTopic(e) {
    rounds.setRoundField('gsl', 'topic', e.target.value);
}
function onRoundSwitch() {
    timers.pause('gsl');
    const r = active.value;
    if (r) {
        duration.value = r.dur || 120;
        timers.setTotal('gsl', r.dur || 120);
    }
    timers.setLabel('gsl', '当前无发言代表');
}
onMounted(() => {
    timers.activeKey = 'gsl';
    const r = active.value;
    duration.value = r?.dur || 120;
    if (r)
        timers.setTotal('gsl', r.dur || 120);
    timers.register('gsl', { onEnd: handleSpeechTimeout, onNext: advance });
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
    unscMode: {},
    motion: {},
    gslFull: {},
    voteResult: {},
    active: {},
    gslTimer: {},
    timers: {},
    awaitingNext: {},
    seats: {},
    rounds: {},
});
const __VLS_template = () => {
    const { unscMode, motion, gslFull, voteResult, active, gslTimer, timers, awaitingNext, seats, rounds } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['vote-round']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-round']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-round']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-round-disabled']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-round']} */ ;
    /** @type {__VLS_StyleScopedClasses['result-badge']} */ ;
    /** @type {__VLS_StyleScopedClasses['result-badge']} */ ;
    /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    /** @type {__VLS_StyleScopedClasses['sp-idx']} */ ;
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
    (unscMode.value ? '议程表决需至少 9 个理事国赞成方可通过。' : '议程表决不设规则，投完票后由主席手动选择是否通过。');
    const __VLS_0 = ScriptHintButton;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        cat: "gsl-speech",
    }));
    const __VLS_2 = __VLS_1({
        cat: "gsl-speech",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card-title" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card-title']} */ ;
    (unscMode.value ? '需 9 个理事国赞成' : '由主席判定');
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "text-[13.5px] text-neutral-500 leading-relaxed mb-4" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[13.5px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-500']} */ ;
    /** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
    /** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.b, __VLS_intrinsics.b)({
        ...{ class: "text-neutral-800" },
    });
    /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
    if (unscMode.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.b, __VLS_intrinsics.b)({
            ...{ class: "text-neutral-800" },
        });
        /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.b, __VLS_intrinsics.b)({
            ...{ class: "text-neutral-800" },
        });
        /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex flex-wrap gap-3 items-end mb-4" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-end']} */ ;
    /** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex-1 min-w-[200px]" },
    });
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-w-[200px]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "pkm-label" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "pkm-input" },
        placeholder: "例如：美国代表团 / 主席团",
        list: "seatDatalist",
    });
    (__VLS_unwrap(sponsor, {})[0]);
    /** @type {__VLS_StyleScopedClasses['pkm-input']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "grid grid-cols-3 gap-2.5 my-3.5" },
    });
    /** @type {__VLS_StyleScopedClasses['grid']} */ ;
    /** @type {__VLS_StyleScopedClasses['grid-cols-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-2.5']} */ ;
    /** @type {__VLS_StyleScopedClasses['my-3.5']} */ ;
    const __VLS_5 = __VLS_tryAsConstant((__VLS_unwrap(voteCells, {})[0]));
    for (const [cell] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            key: (cell.key),
            ...{ class: "bg-neutral-50 border border-neutral-200 rounded-[5px] px-3 py-3.5 text-center" },
        });
        /** @type {__VLS_StyleScopedClasses['bg-neutral-50']} */ ;
        /** @type {__VLS_StyleScopedClasses['border']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-[5px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['px-3']} */ ;
        /** @type {__VLS_StyleScopedClasses['py-3.5']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "text-[10.5px] font-extrabold text-neutral-400 tracking-widest uppercase mb-2" },
        });
        /** @type {__VLS_StyleScopedClasses['text-[10.5px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-extrabold']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
        /** @type {__VLS_StyleScopedClasses['tracking-widest']} */ ;
        /** @type {__VLS_StyleScopedClasses['uppercase']} */ ;
        /** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
        (cell.label);
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex items-center justify-center gap-2.5" },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-2.5']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (motion.value.incGslVote(cell.key, -1));
                    // @ts-ignore
                    [unscMode, unscMode, unscMode, sponsor, voteCells, motion,];
                } },
            ...{ class: "vote-round" },
        });
        /** @type {__VLS_StyleScopedClasses['vote-round']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "font-serif text-[28px] font-bold min-w-[44px] leading-none" },
        });
        /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-[28px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
        /** @type {__VLS_StyleScopedClasses['min-w-[44px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['leading-none']} */ ;
        (motion.value.gslVote[cell.key]);
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (motion.value.incGslVote(cell.key, 1));
                    // @ts-ignore
                    [motion, motion,];
                } },
            ...{ class: "vote-round" },
            ...{ class: ({ 'vote-round-disabled': gslFull.value }) },
            disabled: (gslFull.value),
            title: (gslFull.value ? '已达出席理事国总数上限' : ''),
        });
        /** @type {__VLS_StyleScopedClasses['vote-round']} */ ;
        /** @type {__VLS_StyleScopedClasses['vote-round-disabled']} */ ;
        // @ts-ignore
        [gslFull, gslFull, gslFull,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "text-center text-[12px] text-neutral-400 mb-1" },
    });
    /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-[12px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
    /** @type {__VLS_StyleScopedClasses['mb-1']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.b, __VLS_intrinsics.b)({
        ...{ class: "text-neutral-700" },
    });
    /** @type {__VLS_StyleScopedClasses['text-neutral-700']} */ ;
    (motion.value.gslVoteTotal);
    (motion.value.gslVoteMax);
    if (motion.value.gslVoteMax === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "text-amber-600 ml-1" },
        });
        /** @type {__VLS_StyleScopedClasses['text-amber-600']} */ ;
        /** @type {__VLS_StyleScopedClasses['ml-1']} */ ;
    }
    else if (gslFull.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "text-amber-600 ml-1" },
        });
        /** @type {__VLS_StyleScopedClasses['text-amber-600']} */ ;
        /** @type {__VLS_StyleScopedClasses['ml-1']} */ ;
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex items-center gap-3 pt-3.5 border-t border-neutral-200 flex-wrap" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['pt-3.5']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-t']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "result-badge" },
        ...{ class: (voteResult.value.cls) },
    });
    /** @type {__VLS_StyleScopedClasses['result-badge']} */ ;
    (voteResult.value.badge);
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "text-[13.5px] text-neutral-600" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[13.5px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-600']} */ ;
    (voteResult.value.desc);
    if (!unscMode.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex gap-2.5 items-center mt-4 pt-4 border-t border-neutral-200 flex-wrap" },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-2.5']} */ ;
        /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['mt-4']} */ ;
        /** @type {__VLS_StyleScopedClasses['pt-4']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-t']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "text-[12.5px] text-neutral-500" },
        });
        /** @type {__VLS_StyleScopedClasses['text-[12.5px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-500']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    if (!(!unscMode.value))
                        throw 0;
                    return (onSetPassed(true));
                    // @ts-ignore
                    [unscMode, motion, motion, motion, gslFull, voteResult, voteResult, voteResult,];
                } },
            ...{ class: "pkm-btn pkm-btn-sm" },
            ...{ class: (motion.value.gslPassed ? 'pkm-btn-primary' : '') },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    if (!(!unscMode.value))
                        throw 0;
                    return (onSetPassed(false));
                    // @ts-ignore
                    [motion,];
                } },
            ...{ class: "pkm-btn pkm-btn-sm" },
            ...{ class: (!motion.value.gslPassed && motion.value.gslVoteTotal > 0 ? 'pkm-btn-danger' : '') },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex gap-2.5 items-center mt-4 pt-4 border-t border-neutral-200 flex-wrap" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-2.5']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['mt-4']} */ ;
    /** @type {__VLS_StyleScopedClasses['pt-4']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-t']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onResetVote) },
        ...{ class: "pkm-btn pkm-btn-sm pkm-btn-danger" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-danger']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "flex-1" },
    });
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "text-[12.5px] font-semibold" },
        ...{ class: (motion.value.gslPassed ? 'text-neutral-700' : 'text-neutral-400') },
    });
    /** @type {__VLS_StyleScopedClasses['text-[12.5px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
    (motion.value.gslPassed ? '✓ 议程已通过，发言名单可用' : '议程尚未通过，发言名单暂不可用');
    const __VLS_6 = RoundTabs;
    // @ts-ignore
    const __VLS_7 = __VLS_asFunctionalComponent1(__VLS_6, new {}({
        // @ts-ignore
        ...{ 'onSwitch': {} },
        // @ts-ignore
        kind: "gsl",
    }));
    const __VLS_8 = __VLS_7({
        ...{ 'onSwitch': {} },
        kind: "gsl",
    }, ...__VLS_functionalComponentArgsRest(__VLS_7));
    let __VLS_11;
    const __VLS_12 = {
        /** @type {typeof __VLS_11.switch} */
        onSwitch: (onRoundSwitch),
    };
    void __VLS_12;
    var __VLS_9;
    var __VLS_10;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex flex-wrap gap-3 items-end" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-end']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex-[2] min-w-[220px]" },
    });
    /** @type {__VLS_StyleScopedClasses['flex-[2]']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-w-[220px]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "pkm-label" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ onInput: (onRenameRound) },
        value: (active.value?.name ?? ''),
        ...{ class: "pkm-input" },
        placeholder: "例如：议程 1.1",
    });
    /** @type {__VLS_StyleScopedClasses['pkm-input']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex-1 min-w-[200px]" },
    });
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-w-[200px]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "pkm-label" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ onInput: (onEditTopic) },
        value: (active.value?.topic ?? ''),
        ...{ class: "pkm-input" },
        placeholder: "例如：波斯尼亚和黑塞哥维那地区局势",
    });
    /** @type {__VLS_StyleScopedClasses['pkm-input']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: (motion.value.gslPassed ? '' : 'opacity-40 pointer-events-none') },
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card text-center" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "text-[13.5px] font-semibold text-neutral-600 mb-2.5 min-h-[18px]" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[13.5px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-600']} */ ;
    /** @type {__VLS_StyleScopedClasses['mb-2.5']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-h-[18px]']} */ ;
    (gslTimer.value.label);
    const __VLS_13 = TimerRing;
    // @ts-ignore
    const __VLS_14 = __VLS_asFunctionalComponent1(__VLS_13, new {}({
        // @ts-ignore
        rem: (gslTimer.value.rem),
        // @ts-ignore
        total: (gslTimer.value.total),
        // @ts-ignore
        running: (gslTimer.value.running),
    }));
    const __VLS_15 = __VLS_14({
        rem: (gslTimer.value.rem),
        total: (gslTimer.value.total),
        running: (gslTimer.value.running),
    }, ...__VLS_functionalComponentArgsRest(__VLS_14));
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex gap-2 justify-center mt-3.5 flex-wrap" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
    /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['mt-3.5']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (startCurrent) },
        ...{ class: "pkm-btn pkm-btn-primary" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (timers.value.pause('gsl'));
                // @ts-ignore
                [motion, motion, motion, motion, motion, active, active, gslTimer, gslTimer, gslTimer, gslTimer, timers,];
            } },
        ...{ class: "pkm-btn" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (timers.value.reset('gsl'));
                // @ts-ignore
                [timers,];
            } },
        ...{ class: "pkm-btn" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (advance) },
        ...{ class: "btn btn-next" },
        ...{ class: (awaitingNext.value ? 'btn-await' : '') },
        title: (awaitingNext.value ? '当前发言已结束，点击切换到下一位' : ''),
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-next']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex flex-wrap gap-2 items-end mb-3.5" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-end']} */ ;
    /** @type {__VLS_StyleScopedClasses['mb-3.5']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
        value: (__VLS_unwrap(selectName, {})[0]),
        ...{ class: "pkm-select flex-1 min-w-[180px]" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-select']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-w-[180px]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "",
    });
    const __VLS_18 = __VLS_tryAsConstant((seats.value.selectedNames));
    for (const [s] of __VLS_vFor(__VLS_nonNull(__VLS_18))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            key: (s.name),
            value: (s.name),
        });
        (s.label);
        // @ts-ignore
        [awaitingNext, awaitingNext, selectName, seats,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (addSelected) },
        ...{ class: "pkm-btn pkm-btn-primary" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
    const __VLS_19 = SeatSuggestInput;
    // @ts-ignore
    const __VLS_20 = __VLS_asFunctionalComponent1(__VLS_19, new {}({
        // @ts-ignore
        ...{ 'onSelect': {} },
        // @ts-ignore
        modelValue: (__VLS_unwrap(manualName, {})[0]),
        // @ts-ignore
        ...{ class: "flex-1 min-w-[160px]" },
        // @ts-ignore
        taken: (__VLS_unwrap(takenNames, {})[0]),
    }));
    const __VLS_21 = __VLS_20({
        ...{ 'onSelect': {} },
        modelValue: (__VLS_unwrap(manualName, {})[0]),
        ...{ class: "flex-1 min-w-[160px]" },
        taken: (__VLS_unwrap(takenNames, {})[0]),
    }, ...__VLS_functionalComponentArgsRest(__VLS_20));
    let __VLS_24;
    const __VLS_25 = {
        /** @type {typeof __VLS_24.select} */
        onSelect: (addManual),
    };
    void __VLS_25;
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-w-[160px]']} */ ;
    var __VLS_22;
    var __VLS_23;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (addManual());
                // @ts-ignore
                [manualName, takenNames,];
            } },
        ...{ class: "pkm-btn" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "text-[12px] text-neutral-400 self-center" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[12px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
    /** @type {__VLS_StyleScopedClasses['self-center']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        type: "number",
        min: "10",
        ...{ class: "pkm-input !w-20" },
    });
    (__VLS_unwrap(duration, {})[0]);
    /** @type {__VLS_StyleScopedClasses['pkm-input']} */ ;
    /** @type {__VLS_StyleScopedClasses['!w-20']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onClearList) },
        ...{ class: "pkm-btn pkm-btn-danger" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-danger']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "mb-3.5" },
    });
    /** @type {__VLS_StyleScopedClasses['mb-3.5']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onFinishRound) },
        ...{ class: "pkm-btn pkm-btn-primary" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.datalist, __VLS_intrinsics.datalist)({
        id: "seatDatalist",
    });
    const __VLS_26 = __VLS_tryAsConstant((seats.value.selectedNames));
    for (const [s] of __VLS_vFor(__VLS_nonNull(__VLS_26))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.option)({
            key: (s.name),
            value: (s.name),
        });
        // @ts-ignore
        [seats, duration,];
    }
    if (!active.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "text-center italic text-neutral-400 py-8 bg-neutral-50 border border-dashed border-neutral-300 rounded-lg font-serif" },
        });
        /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['italic']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
        /** @type {__VLS_StyleScopedClasses['py-8']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-neutral-50']} */ ;
        /** @type {__VLS_StyleScopedClasses['border']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-dashed']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-300']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
    }
    else if (active.value.speakers.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "text-center italic text-neutral-400 py-8 bg-neutral-50 border border-dashed border-neutral-300 rounded-lg font-serif" },
        });
        /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['italic']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
        /** @type {__VLS_StyleScopedClasses['py-8']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-neutral-50']} */ ;
        /** @type {__VLS_StyleScopedClasses['border']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-dashed']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-300']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
        (active.value.finished ? '本轮已结束，无发言记录' : '主发言名单为空，请在上方添加代表团');
    }
    else {
        let __VLS_27;
        /** @ts-ignore @type { | typeof VueDraggable | typeof VueDraggable} */
        VueDraggable;
        // @ts-ignore
        const __VLS_28 = __VLS_asFunctionalComponent1(__VLS_27, new {}({
            // @ts-ignore
            modelValue: (__VLS_unwrap(speakerList, {})[0]),
            // @ts-ignore
            animation: (150),
            // @ts-ignore
            handle: ".drag-handle",
            // @ts-ignore
            ...{ class: "flex flex-col gap-1.5" },
        }));
        const __VLS_29 = __VLS_28({
            modelValue: (__VLS_unwrap(speakerList, {})[0]),
            animation: (150),
            handle: ".drag-handle",
            ...{ class: "flex flex-col gap-1.5" },
        }, ...__VLS_functionalComponentArgsRest(__VLS_28));
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-1.5']} */ ;
        var __VLS_30;
        const { default: __VLS_32 } = __VLS_nonNull(__VLS_30.slots);
        const __VLS_33 = __VLS_tryAsConstant((active.value.speakers));
        for (const [s, i] of __VLS_vFor(__VLS_nonNull(__VLS_33))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (s.id),
                ...{ class: "sp-row" },
                ...{ class: ({ active: s.id === active.value.curId, spoken: s.spoken }) },
            });
            /** @type {__VLS_StyleScopedClasses['sp-row']} */ ;
            /** @type {__VLS_StyleScopedClasses['active']} */ ;
            /** @type {__VLS_StyleScopedClasses['spoken']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "drag-handle cursor-grab text-neutral-300 select-none px-1" },
            });
            /** @type {__VLS_StyleScopedClasses['drag-handle']} */ ;
            /** @type {__VLS_StyleScopedClasses['cursor-grab']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-300']} */ ;
            /** @type {__VLS_StyleScopedClasses['select-none']} */ ;
            /** @type {__VLS_StyleScopedClasses['px-1']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "sp-idx" },
            });
            /** @type {__VLS_StyleScopedClasses['sp-idx']} */ ;
            (i + 1);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "flex-1 font-semibold text-[13.5px] truncate" },
            });
            /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[13.5px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['truncate']} */ ;
            (s.name);
            if (s.spoken) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "text-[9.5px] font-extrabold text-neutral-400 border border-neutral-200 px-1.5 py-0.5 rounded" },
                });
                /** @type {__VLS_StyleScopedClasses['text-[9.5px]']} */ ;
                /** @type {__VLS_StyleScopedClasses['font-extrabold']} */ ;
                /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
                /** @type {__VLS_StyleScopedClasses['border']} */ ;
                /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
                /** @type {__VLS_StyleScopedClasses['px-1.5']} */ ;
                /** @type {__VLS_StyleScopedClasses['py-0.5']} */ ;
                /** @type {__VLS_StyleScopedClasses['rounded']} */ ;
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
                    ...{ class: "pkm-btn pkm-btn-sm pkm-btn-primary" },
                });
                /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
                /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(!active.value))
                                throw 0;
                            if (!!(active.value.speakers.length === 0))
                                throw 0;
                            if (!(!active.value.finished))
                                throw 0;
                            return (toggleSpoken(s.id));
                            // @ts-ignore
                            [];
                        } },
                    ...{ class: "pkm-btn pkm-btn-sm" },
                });
                /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
                (s.spoken ? '取消标记' : '标记完成');
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(!active.value))
                                throw 0;
                            if (!!(active.value.speakers.length === 0))
                                throw 0;
                            if (!(!active.value.finished))
                                throw 0;
                            return (rounds.value.removeItem('gsl', s.id));
                            // @ts-ignore
                            [rounds,];
                        } },
                    ...{ class: "pkm-btn pkm-btn-sm pkm-btn-danger" },
                });
                /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
                /** @type {__VLS_StyleScopedClasses['pkm-btn-danger']} */ ;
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
