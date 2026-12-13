import { computed, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import ScriptHintButton from '@/components/ScriptHintButton.vue';
import DraftTabs from '@/components/DraftTabs.vue';
import FlagIcon from '@/components/FlagIcon.vue';
import ResultOverlay from '@/components/ResultOverlay.vue';
import { useDraftStore } from '@/stores/useDraftStore';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { escapeHtml } from '@/core/utils';
import { isUnsc } from '@/core/mode';
const draft = useDraftStore();
const seats = useSeatsStore();
const message = useMessage();
const dialog = useDialog();
const drafts = computed(() => draft.drafts);
const active = computed(() => draft.activeDraft);
const stats = computed(() => draft.statsOf(active.value));
/** 当前是否为安理会模式：通用模式下手动宣布表决结果 */
const unscMode = computed(() => isUnsc());
/** 常任理事国点名的本地草稿（确认后才写入本次表决） */
const p5Draft = ref([]);
watch(() => [active.value?.id, draft.p5RollcallDone], () => {
    // 已点名 → 回显确认过的名单；未点名 → 默认全不勾选（必须逐一点名）
    const d = active.value;
    // 已点名 → 回显确认过的完整名单（常任 + 非常任）；未点名 → 默认全不勾选
    p5Draft.value = d?.p5Present ? [...d.p5Present, ...(d.memberPresent ?? [])] : [];
}, { immediate: true });
function onP5Toggle(name, e) {
    const on = e.target.checked;
    p5Draft.value = on ? [...p5Draft.value, name] : p5Draft.value.filter((n) => n !== name);
    // 只更新"点名预览"（主屏逐国点亮），**不**写入 p5Present。
    // 写入只发生在「确认本次点名」，否则勾一下就被判定为点名完成。
    draft.setP5Preview(p5Draft.value);
}
function p5All() {
    // 点名范围 = 常任 + 非常任（rollcallSeats 已排除签到缺席者）
    p5Draft.value = draft.rollcallSeats.map((c) => c.name);
    draft.setP5Preview(p5Draft.value);
}
function p5None() {
    p5Draft.value = [];
    draft.setP5Preview(p5Draft.value);
}
/** 「前往点名」：把视图滚到点名面板 */
function scrollToP5() {
    const el = document.querySelector('.p5-panel');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
/** 确认点名：未出席的常任理事国不参与本次投票 */
/**
 * 确认常任理事国点名。
 *
 * 点名完成即进入投票界面：主屏从「点名看板」直接切到「投票看板」，
 * 不再要求主席额外点一次「进入表决界面」，否则容易漏点，
 * 导致投票时主屏还卡在点名界面上。
 */
function confirmP5() {
    if (p5Draft.value.length === 0) {
        // 本系统无否决权，"缺少否决方"的理由已不成立；这里只是防止空名单无法投票
        message.warning('请至少勾选一个出席的理事国参与本次表决');
        return;
    }
    draft.setP5Present(p5Draft.value);
    // 预览使命结束：之后一律以 p5Present（已确认结果）为准
    draft.setP5Preview(null);
    /*
     * 点名完成后先进「选择表决方式」（整份 / 逐条），
     * 选择后才真正投屏到投票界面。主屏此时停在会议画面。
     */
    draft.setVoteMode(null);
    draft.setBoardStage(null);
    const missing = draft.p5Seats.filter((c) => !p5Draft.value.includes(c.name));
    const memMissing = draft.memberSeats.filter((c) => !p5Draft.value.includes(c.name));
    const parts = [];
    if (missing.length)
        parts.push(`${missing.length} 个常任未出席`);
    if (memMissing.length)
        parts.push(`${memMissing.length} 个非常任未出席`);
    message.success(parts.length
        ? `点名完成（${parts.join('、')}）；请选择表决方式`
        : '点名完成，全体理事国出席；请选择表决方式');
}
/**
 * 进入 / 退出表决界面。
 * 进入前必须完成常任理事国点名并二次确认，避免副屏误触导致主屏乱跳。
 */
/* ============================================================
 * 逐条表决
 * ============================================================ */
/** 条款数量输入 */
const clauseCount = ref(6);
/** 正在回看的条款 id（null = 未回看） */
const reviewClauseId = ref(null);
const reviewClause = computed(() => {
    if (!reviewClauseId.value)
        return null;
    return active.value?.clauses?.find((c) => c.id === reviewClauseId.value) ?? null;
});
function onReviewClause(id) {
    reviewClauseId.value = reviewClauseId.value === id ? null : id;
}
/** 回看列表：按当初的投票顺序排列 */
const reviewList = computed(() => {
    const c = reviewClause.value;
    if (!c)
        return [];
    const order = c.voteOrder;
    return draft.votingMembers.slice().sort((a, b) => {
        const av = !!c.votes[a.name];
        const bv = !!c.votes[b.name];
        if (av && !bv)
            return -1;
        if (!av && bv)
            return 1;
        if (av && bv)
            return (order[a.name] || 0) - (order[b.name] || 0);
        return 0;
    });
});
function reviewVoteOf(name) {
    return reviewClause.value?.votes[name] || '';
}
const reviewResultBadge = computed(() => {
    const c = reviewClause.value;
    if (!c)
        return '';
    const st = draft.clauseStatus(c);
    return st === 'pass' ? '本条通过' : st === 'veto' ? '本条被否决' : st === 'fail' ? '本条未获通过' : '等待投票';
});
const reviewResultClass = computed(() => {
    const c = reviewClause.value;
    if (!c)
        return 'pending';
    const st = draft.clauseStatus(c);
    return st === 'pass' ? 'pass' : st === 'veto' ? 'veto' : st === 'fail' ? 'fail' : 'pending';
});
const reviewResultDesc = computed(() => {
    const c = reviewClause.value;
    if (!c)
        return '';
    const s = draft.clauseStats(c);
    const base = `赞成 ${s.yea} · 反对 ${s.nay} · 弃权 ${s.abstain}`;
    if (s.vetoed)
        return `${base} · 常任理事国否决（${s.vetoers.join('、')}）`;
    if (s.yea > s.nay)
        return `${base} · 赞成多于反对，通过`;
    return `${base} · 赞成未超过反对，未获通过`;
});
/** 切换条款 / 重置时关闭回看 */
watch(() => [active.value?.id, draft.activeClause?.id], () => {
    reviewClauseId.value = null;
});
function onInitClauses() {
    draft.initClauses(clauseCount.value);
    message.success(`已生成 ${clauseCount.value} 条，开始第 1 条表决`);
}
/** 当前条的可投票席位（与整份表决同一份点名名单） */
const clauseVoteList = computed(() => {
    const c = draft.activeClause;
    if (!c)
        return [];
    const order = c.voteOrder;
    return draft.votingMembers.slice().sort((a, b) => {
        const av = !!c.votes[a.name];
        const bv = !!c.votes[b.name];
        if (av && !bv)
            return 1;
        if (!av && bv)
            return -1;
        if (av && bv)
            return (order[a.name] || 0) - (order[b.name] || 0);
        return 0;
    });
});
const clauseVoteOptions = ['yea', 'nay', 'abstain'];
function clauseVoteOf(name) {
    return draft.activeClause?.votes[name] || '';
}
function onClauseVote(name, value) {
    const c = draft.activeClause;
    if (!c)
        return;
    draft.voteClause(c.id, name, value);
}
function onClauseText(e) {
    const c = draft.activeClause;
    if (!c)
        return;
    draft.setClauseText(c.id, e.target.value);
}
const clauseResultBadge = computed(() => {
    const c = draft.activeClause;
    if (!c)
        return '';
    const st = draft.clauseStatus(c);
    if (st === 'pass')
        return '本条通过';
    if (st === 'veto')
        return '本条被否决';
    if (st === 'fail')
        return '本条未获通过';
    return '等待投票';
});
const clauseResultClass = computed(() => {
    const c = draft.activeClause;
    if (!c)
        return 'pending';
    const st = draft.clauseStatus(c);
    return st === 'pass' ? 'pass' : st === 'veto' ? 'veto' : st === 'fail' ? 'fail' : 'pending';
});
const clauseResultDesc = computed(() => {
    const c = draft.activeClause;
    if (!c)
        return '';
    const s = draft.clauseStats(c);
    const base = `赞成 ${s.yea} · 反对 ${s.nay} · 弃权 ${s.abstain}`;
    if (!s.allVoted)
        return `已投 ${s.votedCount}/${s.total} 国 · ${base}`;
    if (s.vetoed)
        return `常任理事国否决（${s.vetoers.join('、')}）`;
    if (s.yea > s.nay)
        return `${base} · 赞成多于反对，通过`;
    return `${base} · 赞成未超过反对，未获通过`;
});
/**
 * 本条完成 → 推送本条结果动画 → 动画播完后自动进入下一条；
 * 全部完成后推送总结论动画，并显示汇总界面。
 *
 * 动画期间按钮禁用，避免连点导致跳条。
 */
const clauseBusy = ref(false);
/** 结果动画时长（与 ResultOverlay 的自动关闭保持一致） */
const CLAUSE_RESULT_MS = 3000;
async function onFinishClause() {
    if (clauseBusy.value)
        return;
    clauseBusy.value = true;
    try {
        // 固化身份：3 秒动画期间主席可能切换文件标签，提交时必须认准同一条
        const targetId = draft.activeClause?.id;
        const targetDraftId = active.value?.id;
        /*
         * 先确认本条已出结论。
         * 未投完时 clauseStatus 是 pending，不会播动画；
         * 这里直接提示还差几票，而不是让主席空等 3 秒。
         */
        const st = draft.clauseStatus(draft.activeClause);
        if (st === 'pending') {
            const s = draft.clauseStats(draft.activeClause);
            message.warning(`本条还有 ${s.total - s.votedCount} 个理事国未投票，无法出结果`);
            return;
        }
        // 第一步：只播动画，界面仍停在本条，主副屏同时看动画
        draft.announceClauseResult();
        await new Promise((r) => setTimeout(r, CLAUSE_RESULT_MS));
        // 第二步：动画结束后才标记完成、进入下一条
        const after = draft.commitClause(targetId, targetDraftId);
        if (after.hasNext) {
            message.success('已记录本条，进入下一条');
            return;
        }
        // 最后一条：再播一次总结论动画
        message.info('全部条款完成，正在推送总结论…');
        draft.announceSummaryNow();
        await new Promise((r) => setTimeout(r, CLAUSE_RESULT_MS));
    }
    finally {
        clauseBusy.value = false;
    }
}
/** 总结论文案 */
const clauseSummaryTitle = computed(() => {
    const sum = draft.clauseSummary;
    if (!sum)
        return '';
    if (!sum.failed.length && !sum.vetoed.length)
        return '全部条款通过';
    if (!sum.passed.length)
        return '全部条款未获通过';
    return `${sum.passed.length} 条通过 · ${sum.failed.length + sum.vetoed.length} 条未获通过`;
});
const clauseSummaryDetail = computed(() => {
    const sum = draft.clauseSummary;
    const d = active.value;
    if (!sum || !d)
        return '';
    // d.name 本身已含「决议草案 N」，不要再拼前缀，否则会变成「决议草案 决议草案 2」
    const docName = d.name || '决议草案';
    const parts = [];
    if (sum.passed.length)
        parts.push(`${docName} 第 ${sum.passed.join('、')} 条获得通过`);
    if (sum.vetoed.length)
        parts.push(`第 ${sum.vetoed.join('、')} 条被常任理事国否决`);
    if (sum.failed.length)
        parts.push(`第 ${sum.failed.join('、')} 条未获通过`);
    return parts.join('；') + '。';
});
/** 重新开始逐条表决 */
function onResetClauses() {
    dialog.warning({
        title: '重新开始逐条表决',
        content: '将清空所有条款的表决记录，是否继续？',
        positiveText: '重新开始',
        negativeText: '取消',
        onPositiveClick: () => {
            draft.initClauses(clauseCount.value);
            message.success('已重置逐条表决');
        },
    });
}
/** 选择表决方式 */
function chooseMode(mode) {
    draft.setVoteMode(mode);
    // 选定方式后才把主屏切到投票界面
    draft.setBoardStage('vote');
    if (mode === 'whole')
        message.success('已选择整份表决，主屏已进入投票界面');
    else
        message.success('已选择逐条表决，请先设置条款数量');
}
/**
 * 重新点名：每次表决（整份或逐条）都应重新确认出席名单，
 * 避免沿用上一份草案遗留的名单（那样会漏掉非常任理事国）。
 */
function onRedoRollcall() {
    draft.beginP5Rollcall();
    p5Draft.value = [];
    draft.setP5Preview([]);
    message.info('已重新开始点名，请逐一点名理事国');
}
/**
 * 是否显示「选择表决方式」。
 * 只在点名完成、且本次表决还没选择过模式时出现。
 */
const showModePicker = computed(() => {
    const d = active.value;
    if (!d)
        return false;
    if (!draft.p5RollcallDone)
        return false;
    return d.voteMode === null || d.voteMode === undefined;
});
function onToggleBoard() {
    if (draft.boardVisible) {
        draft.setBoardVisible(false);
        message.info('已退出表决界面，主屏回到会议画面');
        return;
    }
    if (!active.value)
        return;
    if (!draft.p5RollcallDone) {
        // 还没点名：直接开始点名（主屏切到点名看板），而不是只弹一句警告
        draft.beginP5Rollcall();
        message.info('已开始常任理事国点名，点名完成后才能进入投票');
        return;
    }
    const d = active.value;
    const present = d.p5Present ?? [];
    const missing = draft.p5Seats.filter((c) => !present.includes(c.name)).map((c) => c.name);
    dialog.warning({
        title: '进入表决界面',
        content: `主屏将切换到「${d.name}」的投票界面。` +
            (missing.length ? `\n未出席的常任理事国：${missing.join('、')}（不参与投票）` : '\n全体常任理事国出席。') +
            '\n确定要投屏吗？',
        positiveText: '进入表决界面',
        negativeText: '取消',
        onPositiveClick: () => {
            draft.setBoardVisible(true);
            message.success('主屏已切换到表决界面');
        },
    });
}
const status = computed(() => draft.statusOf(active.value));
/** 被排除在投票之外的缺席理事国数量 */
const excludedAbsent = computed(() => seats.council.length - draft.votingSeats.length);
const voteOptions = computed(() => active.value?.round === 2 ? ['yea', 'nay', 'abstain'] : ['yea', 'nay', 'abstain', 'pass']);
const voteList = computed(() => {
    const d = active.value;
    if (!d)
        return [];
    let list = draft.votingSeats;
    if (d.round === 2)
        list = list.filter((c) => d.votes[c.name] === 'pass');
    const vo = d.round === 2 ? d.round2Votes : d.votes;
    const order = d.round === 2 ? d.voteOrder2 : d.voteOrder;
    return list.slice().sort((a, b) => {
        const av = !!vo[a.name];
        const bv = !!vo[b.name];
        if (av && !bv)
            return 1;
        if (!av && bv)
            return -1;
        if (av && bv)
            return (order[a.name] || 0) - (order[b.name] || 0);
        return 0;
    });
});
function voteOf(name) {
    return active.value ? draft.voteOf(active.value, name) : '';
}
function optLabel(v) {
    return v === 'yea' ? '赞成' : v === 'nay' ? '反对' : v === 'abstain' ? '弃权' : '过';
}
const resultCls = computed(() => {
    const st = status.value;
    return st === 'veto' ? 'veto' : st === 'pass' ? 'pass' : st === 'fail' ? 'fail' : 'pending';
});
const resultBadge = computed(() => {
    const s = stats.value;
    // 全部投票完成前一律「等待投票」，不提前公布结果
    if (!s.allVoted)
        return active.value?.round === 2 ? '投票进行中' : '等待投票';
    // 通用模式：票数只做记录，结果由主席宣布
    if (!unscMode.value) {
        const r = active.value?.manualResult;
        if (!r)
            return '待主席宣布';
        return r === 'pass' ? '通过' : r === 'veto' ? '否决' : '未通过';
    }
    if (s.yea > s.nay)
        return '通过';
    return '未通过';
});
const resultDesc = computed(() => {
    const s = stats.value;
    const base = `赞成 ${s.yea} · 反对 ${s.nay} · 弃权 ${s.abstain}`;
    if (active.value?.round === 1) {
        const withPass = `${base} · 过 ${s.passCount}`;
        if (!s.allVoted)
            return `已投 ${s.votedCount}/${s.total} 国 · ${withPass}`;
        if (s.passCount > 0)
            return `有 ${s.passCount} 国投「过」，请开启第二轮后公布结果 · ${withPass}`;
        if (s.vetoed)
            return `常任理事国否决（${s.vetoers.map(escapeHtml).join('、')}）`;
        if (s.yea > s.nay)
            return `赞成 ${s.yea} · 反对 ${s.nay} · 通过`;
        return `赞成 ${s.yea} · 反对 ${s.nay} · 未获通过`;
    }
    if (!s.allVoted)
        return `第二轮已投 ${s.r2Done}/${s.r2Total} 国 · ${base}`;
    if (s.yea > s.nay)
        return `赞成 ${s.yea} · 反对 ${s.nay} · 通过`;
    return `赞成 ${s.yea} · 反对 ${s.nay} · 未获通过`;
});
/** 需要时可手动开启第二轮（本系统不强制） */
const showSecond = computed(() => active.value?.round === 1 && stats.value.allVoted && stats.value.passCount > 0);
const final = computed(() => {
    const d = active.value;
    if (!d)
        return { show: false, borderClass: '', statusClass: '', statusText: '', title: '', reason: '' };
    const s = stats.value;
    const safeName = escapeHtml(d.name);
    const nm = `${safeName ? `<b>${safeName}</b> · ` : ''}${d.type === 'resolution' ? '决议草案' : '修正案草案'}`;
    if (s.votedCount === 0)
        return { show: false, borderClass: '', statusClass: '', statusText: '', title: '', reason: '' };
    if (d.round === 2 && !s.allVoted) {
        return {
            show: true,
            borderClass: '!border-t-[3px] !border-t-neutral-300',
            statusClass: 'text-neutral-400',
            statusText: '投票进行中',
            title: `${nm} · 第二轮已投 <b>${s.r2Done}</b> / ${s.r2Total}`,
            reason: `第一轮有 ${s.passCount} 个理事国投「过」。请等待第二轮投票全部完成后公布最终结果。`,
        };
    }
    if (d.round === 1 && !s.allVoted) {
        return {
            show: true,
            borderClass: '!border-t-[3px] !border-t-neutral-300',
            statusClass: 'text-neutral-400',
            statusText: '投票进行中',
            title: `${nm} · 已投 <b>${s.votedCount}</b> / ${s.total}`,
            reason: '所有理事国投票完成后才会公布表决结果。',
        };
    }
    if (s.yea > s.nay) {
        return {
            show: true,
            borderClass: '!border-t-[3px] !border-t-flag-green',
            statusClass: 'text-flag-green',
            statusText: '通过',
            title: nm,
            reason: `赞成 ${s.yea} 票 · 反对 ${s.nay} 票 · 弃权 ${s.abstain} 票。赞成票多于反对票，该文件获得通过。`,
        };
    }
    return {
        show: true,
        borderClass: '!border-t-[3px] !border-t-flag-red',
        statusClass: 'text-flag-red',
        statusText: '未通过',
        title: nm,
        reason: `赞成 ${s.yea} 票 · 反对 ${s.nay} 票 · 弃权 ${s.abstain} 票。赞成票未超过反对票，该文件未获通过。`,
    };
});
function onNew() {
    const d = draft.addDraft();
    message.success(`已新增：${d.name}`);
}
function onRemove(id) {
    const d = drafts.value.find((x) => x.id === id);
    if (!d)
        return;
    dialog.warning({
        title: '删除文件',
        content: `确定要删除文件「${d.name}」吗？`,
        positiveText: '删除',
        negativeText: '取消',
        onPositiveClick: () => {
            draft.removeDraft(id);
            message.success('已删除');
        },
    });
}
function onRename(e) {
    const d = active.value;
    if (!d)
        return;
    d.name = e.target.value;
}
function onTypeChange(e) {
    const d = active.value;
    if (!d)
        return;
    d.type = e.target.value;
}
function onSecondRound() {
    const d = active.value;
    if (!d)
        return;
    if (draft.startSecondRound(d.id))
        message.success('已开启第二轮');
    else
        message.warning('第一轮无人投「过」');
}
function onResetVotes() {
    const d = active.value;
    if (!d)
        return;
    dialog.warning({
        title: '重置投票',
        content: '确定要重置本文件的所有投票吗？',
        positiveText: '重置',
        negativeText: '取消',
        onPositiveClick: () => {
            draft.resetVotes(d.id);
            message.success('已重置');
        },
    });
}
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
    active: {},
    unscMode: {},
    draft: {},
    drafts: {},
    p5Draft: {},
    showModePicker: {},
    reviewClauseId: {},
    reviewClause: {},
    clauseBusy: {},
    stats: {},
    voteList: {},
    status: {},
    escapeHtml: {},
    showSecond: {},
    final: {},
});
const __VLS_template = () => {
    const { active, unscMode, draft, drafts, p5Draft, showModePicker, reviewClauseId, reviewClause, clauseBusy, stats, voteList, status, escapeHtml, showSecond, final } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-name']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['on']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['on']} */ ;
    /** @type {__VLS_StyleScopedClasses['vote-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['on']} */ ;
    /** @type {__VLS_StyleScopedClasses['result-tag']} */ ;
    /** @type {__VLS_StyleScopedClasses['result-tag']} */ ;
    /** @type {__VLS_StyleScopedClasses['result-tag']} */ ;
    /** @type {__VLS_StyleScopedClasses['veto']} */ ;
    /** @type {__VLS_StyleScopedClasses['verdict-pass']} */ ;
    /** @type {__VLS_StyleScopedClasses['verdict-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['verdict-veto']} */ ;
    /** @type {__VLS_StyleScopedClasses['verdict-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['verdict-fail']} */ ;
    /** @type {__VLS_StyleScopedClasses['verdict-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['verdict-pending']} */ ;
    /** @type {__VLS_StyleScopedClasses['verdict-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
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
        cat: "draft",
    }));
    const __VLS_2 = __VLS_1({
        cat: "draft",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "toolbar" },
    });
    /** @type {__VLS_StyleScopedClasses['toolbar']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onNew) },
        ...{ class: "btn btn-primary" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    if (active.value && unscMode.value && draft.value.p5RollcallDone) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (onRedoRollcall) },
            ...{ class: "btn" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    }
    if (active.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (onToggleBoard) },
            ...{ class: "btn" },
            ...{ class: (draft.value.boardVisible ? 'btn-await' : '') },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
        (draft.value.boardVisible ? '退出表决界面' : '进入表决界面');
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
        ...{ class: "grow" },
    });
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "count" },
    });
    /** @type {__VLS_StyleScopedClasses['count']} */ ;
    (drafts.value.length);
    if (active.value && !draft.value.p5RollcallDone) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "panel p5-panel" },
        });
        /** @type {__VLS_StyleScopedClasses['panel']} */ ;
        /** @type {__VLS_StyleScopedClasses['p5-panel']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "panel-head" },
        });
        /** @type {__VLS_StyleScopedClasses['panel-head']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "panel-title" },
        });
        /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "meta" },
        });
        /** @type {__VLS_StyleScopedClasses['meta']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-group-label" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-group-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-list" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-list']} */ ;
        const __VLS_5 = __VLS_tryAsConstant((draft.value.p5Seats));
        for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
                key: (c.id),
                ...{ class: "p5-item" },
                ...{ class: ({ on: p5Draft.value.includes(c.name) }) },
            });
            /** @type {__VLS_StyleScopedClasses['p5-item']} */ ;
            /** @type {__VLS_StyleScopedClasses['on']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
                ...{ onChange: (...[$event]) => {
                        void $event;
                        if (!(active.value && !draft.value.p5RollcallDone))
                            throw 0;
                        return (onP5Toggle(c.name, $event));
                        // @ts-ignore
                        [active, active, active, unscMode, draft, draft, draft, draft, draft, drafts, p5Draft,];
                    } },
                type: "checkbox",
                checked: (p5Draft.value.includes(c.name)),
            });
            const __VLS_6 = FlagIcon;
            // @ts-ignore
            const __VLS_7 = __VLS_asFunctionalComponent1(__VLS_6, new {}({
                // @ts-ignore
                code: (c.code),
                // @ts-ignore
                name: (c.name),
                // @ts-ignore
                custom: (c.custom),
            }));
            const __VLS_8 = __VLS_7({
                code: (c.code),
                name: (c.name),
                custom: (c.custom),
            }, ...__VLS_functionalComponentArgsRest(__VLS_7));
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "p5-name" },
            });
            /** @type {__VLS_StyleScopedClasses['p5-name']} */ ;
            (c.name);
            // @ts-ignore
            [p5Draft,];
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-group-label spaced" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-group-label']} */ ;
        /** @type {__VLS_StyleScopedClasses['spaced']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-list" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-list']} */ ;
        const __VLS_11 = __VLS_tryAsConstant((draft.value.memberSeats));
        for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_11))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
                key: (c.id),
                ...{ class: "p5-item" },
                ...{ class: ({ on: p5Draft.value.includes(c.name) }) },
            });
            /** @type {__VLS_StyleScopedClasses['p5-item']} */ ;
            /** @type {__VLS_StyleScopedClasses['on']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
                ...{ onChange: (...[$event]) => {
                        void $event;
                        if (!(active.value && !draft.value.p5RollcallDone))
                            throw 0;
                        return (onP5Toggle(c.name, $event));
                        // @ts-ignore
                        [draft, p5Draft,];
                    } },
                type: "checkbox",
                checked: (p5Draft.value.includes(c.name)),
            });
            const __VLS_12 = FlagIcon;
            // @ts-ignore
            const __VLS_13 = __VLS_asFunctionalComponent1(__VLS_12, new {}({
                // @ts-ignore
                code: (c.code),
                // @ts-ignore
                name: (c.name),
                // @ts-ignore
                custom: (c.custom),
            }));
            const __VLS_14 = __VLS_13({
                code: (c.code),
                name: (c.name),
                custom: (c.custom),
            }, ...__VLS_functionalComponentArgsRest(__VLS_13));
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "p5-name" },
            });
            /** @type {__VLS_StyleScopedClasses['p5-name']} */ ;
            (c.name);
            // @ts-ignore
            [p5Draft,];
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-actions" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-actions']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (p5All) },
            ...{ class: "btn btn-sm p5-all" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        /** @type {__VLS_StyleScopedClasses['p5-all']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (p5None) },
            ...{ class: "btn btn-sm p5-none" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        /** @type {__VLS_StyleScopedClasses['p5-none']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
            ...{ class: "grow" },
        });
        /** @type {__VLS_StyleScopedClasses['grow']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "meta" },
        });
        /** @type {__VLS_StyleScopedClasses['meta']} */ ;
        (p5Draft.value.length);
        (draft.value.rollcallSeats.length);
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (confirmP5) },
            ...{ class: "btn btn-sm btn-primary" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    }
    const __VLS_17 = DraftTabs;
    // @ts-ignore
    const __VLS_18 = __VLS_asFunctionalComponent1(__VLS_17, new {}({
        // @ts-ignore
        ...{ 'onSelect': {} },
        // @ts-ignore
        ...{ 'onRemove': {} },
    }));
    const __VLS_19 = __VLS_18({
        ...{ 'onSelect': {} },
        ...{ 'onRemove': {} },
    }, ...__VLS_functionalComponentArgsRest(__VLS_18));
    let __VLS_22;
    const __VLS_23 = {
        /** @type {typeof __VLS_22.select} */
        onSelect: (draft.value.setActive),
    };
    void __VLS_23;
    const __VLS_24 = {
        /** @type {typeof __VLS_22.remove} */
        onRemove: (onRemove),
    };
    void __VLS_24;
    var __VLS_20;
    var __VLS_21;
    if (!active.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "empty" },
        });
        /** @type {__VLS_StyleScopedClasses['empty']} */ ;
    }
    else {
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
            ...{ onInput: (onRename) },
            value: (active.value.name),
            ...{ class: "field" },
            placeholder: "例如：决议草案 1.1",
        });
        /** @type {__VLS_StyleScopedClasses['field']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
            ...{ class: "field-cell type" },
        });
        /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
        /** @type {__VLS_StyleScopedClasses['type']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "field-label" },
        });
        /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
            ...{ onChange: (onTypeChange) },
            value: (active.value.type),
            ...{ class: "field" },
        });
        /** @type {__VLS_StyleScopedClasses['field']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            value: "resolution",
        });
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            value: "amendment",
        });
        if (showModePicker.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel mode-picker" },
            });
            /** @type {__VLS_StyleScopedClasses['panel']} */ ;
            /** @type {__VLS_StyleScopedClasses['mode-picker']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel-head" },
            });
            /** @type {__VLS_StyleScopedClasses['panel-head']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel-title" },
            });
            /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "meta" },
            });
            /** @type {__VLS_StyleScopedClasses['meta']} */ ;
            (draft.value.votingMembers.length);
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "mode-grid" },
            });
            /** @type {__VLS_StyleScopedClasses['mode-grid']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!!(!active.value))
                            throw 0;
                        if (!(showModePicker.value))
                            throw 0;
                        return (chooseMode('whole'));
                        // @ts-ignore
                        [active, active, active, draft, draft, draft, p5Draft, showModePicker,];
                    } },
                ...{ class: "mode-card" },
                type: "button",
            });
            /** @type {__VLS_StyleScopedClasses['mode-card']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "mode-title" },
            });
            /** @type {__VLS_StyleScopedClasses['mode-title']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "mode-note" },
            });
            /** @type {__VLS_StyleScopedClasses['mode-note']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!!(!active.value))
                            throw 0;
                        if (!(showModePicker.value))
                            throw 0;
                        return (chooseMode('clause'));
                        // @ts-ignore
                        [];
                    } },
                ...{ class: "mode-card" },
                type: "button",
            });
            /** @type {__VLS_StyleScopedClasses['mode-card']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "mode-title" },
            });
            /** @type {__VLS_StyleScopedClasses['mode-title']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "mode-note" },
            });
            /** @type {__VLS_StyleScopedClasses['mode-note']} */ ;
        }
        if (!draft.value.p5RollcallDone) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel gate" },
            });
            /** @type {__VLS_StyleScopedClasses['panel']} */ ;
            /** @type {__VLS_StyleScopedClasses['gate']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "gate-title" },
            });
            /** @type {__VLS_StyleScopedClasses['gate-title']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                ...{ class: "gate-note" },
            });
            /** @type {__VLS_StyleScopedClasses['gate-note']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (scrollToP5) },
                ...{ class: "btn btn-sm btn-primary" },
                type: "button",
            });
            /** @type {__VLS_StyleScopedClasses['btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
            /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
        }
        else if (active.value.voteMode === null || active.value.voteMode === undefined) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel await-mode" },
            });
            /** @type {__VLS_StyleScopedClasses['panel']} */ ;
            /** @type {__VLS_StyleScopedClasses['await-mode']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "gate-title" },
            });
            /** @type {__VLS_StyleScopedClasses['gate-title']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                ...{ class: "gate-note" },
            });
            /** @type {__VLS_StyleScopedClasses['gate-note']} */ ;
        }
        else if (active.value.voteMode === 'clause') {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "clause-wrap" },
            });
            /** @type {__VLS_StyleScopedClasses['clause-wrap']} */ ;
            if (!active.value.clauses?.length) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "panel" },
                });
                /** @type {__VLS_StyleScopedClasses['panel']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "panel-head" },
                });
                /** @type {__VLS_StyleScopedClasses['panel-head']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "panel-title" },
                });
                /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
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
                    type: "number",
                    min: "1",
                    max: "99",
                    ...{ class: "field" },
                });
                (__VLS_unwrap(clauseCount, {})[0]);
                /** @type {__VLS_StyleScopedClasses['field']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (onInitClauses) },
                    ...{ class: "btn btn-primary" },
                    type: "button",
                });
                /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
            }
            else {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "clause-progress" },
                });
                /** @type {__VLS_StyleScopedClasses['clause-progress']} */ ;
                const __VLS_25 = __VLS_tryAsConstant((active.value.clauses));
                for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_25))) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ onClick: (...[$event]) => {
                                void $event;
                                if (!!(!active.value))
                                    throw 0;
                                if (!!(!draft.value.p5RollcallDone))
                                    throw 0;
                                if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                    throw 0;
                                if (!(active.value.voteMode === 'clause'))
                                    throw 0;
                                if (!!(!active.value.clauses?.length))
                                    throw 0;
                                return (c.done ? onReviewClause(c.id) : undefined);
                                // @ts-ignore
                                [active, active, active, active, active, draft, clauseCount,];
                            } },
                        key: (c.id),
                        ...{ class: "clause-dot" },
                        ...{ class: ({
                                done: c.done,
                                now: c.id === draft.value.activeClause?.id,
                                pass: c.done && draft.value.clauseStatus(c) === 'pass',
                                fail: c.done && draft.value.clauseStatus(c) === 'fail',
                                veto: c.done && draft.value.clauseStatus(c) === 'veto',
                                viewing: reviewClauseId.value === c.id,
                            }) },
                        title: (c.done ? '点击回看本条投票' : ''),
                    });
                    /** @type {__VLS_StyleScopedClasses['clause-dot']} */ ;
                    /** @type {__VLS_StyleScopedClasses['done']} */ ;
                    /** @type {__VLS_StyleScopedClasses['now']} */ ;
                    /** @type {__VLS_StyleScopedClasses['pass']} */ ;
                    /** @type {__VLS_StyleScopedClasses['fail']} */ ;
                    /** @type {__VLS_StyleScopedClasses['veto']} */ ;
                    /** @type {__VLS_StyleScopedClasses['viewing']} */ ;
                    (c.index);
                    // @ts-ignore
                    [draft, draft, draft, draft, reviewClauseId,];
                }
                if (reviewClause.value) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "panel clause-review" },
                    });
                    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
                    /** @type {__VLS_StyleScopedClasses['clause-review']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "clause-review-head" },
                    });
                    /** @type {__VLS_StyleScopedClasses['clause-review-head']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "clause-review-title" },
                    });
                    /** @type {__VLS_StyleScopedClasses['clause-review-title']} */ ;
                    (reviewClause.value.index);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "clause-of" },
                    });
                    /** @type {__VLS_StyleScopedClasses['clause-of']} */ ;
                    (active.value.clauses.length);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "meta" },
                    });
                    /** @type {__VLS_StyleScopedClasses['meta']} */ ;
                    (draft.value.clauseStats(reviewClause.value).votedCount);
                    (draft.value.clauseStats(reviewClause.value).total);
                    if (reviewClause.value.text) {
                        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                            ...{ class: "gate-note" },
                            ...{ style: {} },
                        });
                        /** @type {__VLS_StyleScopedClasses['gate-note']} */ ;
                        (reviewClause.value.text);
                    }
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "vote-list" },
                    });
                    /** @type {__VLS_StyleScopedClasses['vote-list']} */ ;
                    const __VLS_26 = __VLS_tryAsConstant((__VLS_unwrap(reviewList, {})[0]));
                    for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_26))) {
                        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                            key: (c.name),
                            ...{ class: "vote-row" },
                            ...{ class: ({ voted: !!reviewVoteOf(c.name) }) },
                        });
                        /** @type {__VLS_StyleScopedClasses['vote-row']} */ ;
                        /** @type {__VLS_StyleScopedClasses['voted']} */ ;
                        const __VLS_27 = FlagIcon;
                        // @ts-ignore
                        const __VLS_28 = __VLS_asFunctionalComponent1(__VLS_27, new {}({
                            // @ts-ignore
                            code: (c.code),
                            // @ts-ignore
                            name: (c.name),
                            // @ts-ignore
                            custom: (c.custom),
                        }));
                        const __VLS_29 = __VLS_28({
                            code: (c.code),
                            name: (c.name),
                            custom: (c.custom),
                        }, ...__VLS_functionalComponentArgsRest(__VLS_28));
                        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                            ...{ class: "vote-name" },
                            ...{ class: ({ done: !!reviewVoteOf(c.name) }) },
                        });
                        /** @type {__VLS_StyleScopedClasses['vote-name']} */ ;
                        /** @type {__VLS_StyleScopedClasses['done']} */ ;
                        (c.name);
                        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                            ...{ class: "vote-actions" },
                        });
                        /** @type {__VLS_StyleScopedClasses['vote-actions']} */ ;
                        const __VLS_32 = __VLS_tryAsConstant((__VLS_unwrap(clauseVoteOptions, {})[0]));
                        for (const [opt] of __VLS_vFor(__VLS_nonNull(__VLS_32))) {
                            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                                key: (opt),
                                type: "button",
                                ...{ class: "vote-btn" },
                                ...{ class: ({ on: reviewVoteOf(c.name) === opt }) },
                                'data-v': (opt),
                                disabled: true,
                            });
                            /** @type {__VLS_StyleScopedClasses['vote-btn']} */ ;
                            /** @type {__VLS_StyleScopedClasses['on']} */ ;
                            (optLabel(opt));
                            // @ts-ignore
                            [active, draft, draft, reviewClause, reviewClause, reviewClause, reviewClause, reviewClause, reviewClause, reviewList, clauseVoteOptions,];
                        }
                        // @ts-ignore
                        [];
                    }
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "result-line" },
                    });
                    /** @type {__VLS_StyleScopedClasses['result-line']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "result-tag" },
                        ...{ class: (__VLS_unwrap(reviewResultClass, {})[0]) },
                    });
                    /** @type {__VLS_StyleScopedClasses['result-tag']} */ ;
                    (__VLS_unwrap(reviewResultBadge, {})[0]);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "result-desc" },
                    });
                    /** @type {__VLS_StyleScopedClasses['result-desc']} */ ;
                    (__VLS_unwrap(reviewResultDesc, {})[0]);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "panel-footer" },
                    });
                    /** @type {__VLS_StyleScopedClasses['panel-footer']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                        ...{ onClick: (...[$event]) => {
                                void $event;
                                if (!!(!active.value))
                                    throw 0;
                                if (!!(!draft.value.p5RollcallDone))
                                    throw 0;
                                if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                    throw 0;
                                if (!(active.value.voteMode === 'clause'))
                                    throw 0;
                                if (!!(!active.value.clauses?.length))
                                    throw 0;
                                if (!(reviewClause.value))
                                    throw 0;
                                return (reviewClauseId.value = null);
                                // @ts-ignore
                                [reviewClauseId, reviewResultClass, reviewResultBadge, reviewResultDesc,];
                            } },
                        ...{ class: "btn btn-sm" },
                        type: "button",
                    });
                    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                }
                if (draft.value.activeClause) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "panel" },
                    });
                    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "panel-head" },
                    });
                    /** @type {__VLS_StyleScopedClasses['panel-head']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "panel-title" },
                    });
                    /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
                    (draft.value.activeClause.index);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "clause-of" },
                    });
                    /** @type {__VLS_StyleScopedClasses['clause-of']} */ ;
                    (active.value.clauses.length);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "meta" },
                    });
                    /** @type {__VLS_StyleScopedClasses['meta']} */ ;
                    (draft.value.clauseStats(draft.value.activeClause).votedCount);
                    (draft.value.clauseStats(draft.value.activeClause).total);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
                        ...{ class: "field-cell mb-3" },
                    });
                    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
                    /** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "field-label" },
                    });
                    /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
                        ...{ onInput: (onClauseText) },
                        ...{ class: "field" },
                        value: (draft.value.activeClause.text),
                        placeholder: "例如：设立特别调查委员会",
                    });
                    /** @type {__VLS_StyleScopedClasses['field']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "vote-list" },
                    });
                    /** @type {__VLS_StyleScopedClasses['vote-list']} */ ;
                    const __VLS_33 = __VLS_tryAsConstant((__VLS_unwrap(clauseVoteList, {})[0]));
                    for (const [c, idx] of __VLS_vFor(__VLS_nonNull(__VLS_33))) {
                        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                            key: (c.name),
                            ...{ class: "vote-row" },
                            ...{ class: ({ voted: !!clauseVoteOf(c.name) }) },
                        });
                        /** @type {__VLS_StyleScopedClasses['vote-row']} */ ;
                        /** @type {__VLS_StyleScopedClasses['voted']} */ ;
                        const __VLS_34 = FlagIcon;
                        // @ts-ignore
                        const __VLS_35 = __VLS_asFunctionalComponent1(__VLS_34, new {}({
                            // @ts-ignore
                            code: (c.code),
                            // @ts-ignore
                            name: (c.name),
                            // @ts-ignore
                            custom: (c.custom),
                        }));
                        const __VLS_36 = __VLS_35({
                            code: (c.code),
                            name: (c.name),
                            custom: (c.custom),
                        }, ...__VLS_functionalComponentArgsRest(__VLS_35));
                        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                            ...{ class: "vote-name" },
                            ...{ class: ({ done: !!clauseVoteOf(c.name) }) },
                        });
                        /** @type {__VLS_StyleScopedClasses['vote-name']} */ ;
                        /** @type {__VLS_StyleScopedClasses['done']} */ ;
                        (c.name);
                        if (idx === 0 && !clauseVoteOf(c.name)) {
                            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                                ...{ class: "next-tag" },
                            });
                            /** @type {__VLS_StyleScopedClasses['next-tag']} */ ;
                        }
                        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                            ...{ class: "vote-actions" },
                        });
                        /** @type {__VLS_StyleScopedClasses['vote-actions']} */ ;
                        const __VLS_39 = __VLS_tryAsConstant((__VLS_unwrap(clauseVoteOptions, {})[0]));
                        for (const [opt] of __VLS_vFor(__VLS_nonNull(__VLS_39))) {
                            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                                ...{ onClick: (...[$event]) => {
                                        void $event;
                                        if (!!(!active.value))
                                            throw 0;
                                        if (!!(!draft.value.p5RollcallDone))
                                            throw 0;
                                        if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                            throw 0;
                                        if (!(active.value.voteMode === 'clause'))
                                            throw 0;
                                        if (!!(!active.value.clauses?.length))
                                            throw 0;
                                        if (!(draft.value.activeClause))
                                            throw 0;
                                        return (onClauseVote(c.name, opt));
                                        // @ts-ignore
                                        [active, draft, draft, draft, draft, draft, draft, draft, clauseVoteOptions, clauseVoteList,];
                                    } },
                                key: (opt),
                                type: "button",
                                ...{ class: "vote-btn" },
                                ...{ class: ({ on: clauseVoteOf(c.name) === opt }) },
                                'data-v': (opt),
                            });
                            /** @type {__VLS_StyleScopedClasses['vote-btn']} */ ;
                            /** @type {__VLS_StyleScopedClasses['on']} */ ;
                            (optLabel(opt));
                            // @ts-ignore
                            [];
                        }
                        // @ts-ignore
                        [];
                    }
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "result-line" },
                    });
                    /** @type {__VLS_StyleScopedClasses['result-line']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "result-tag" },
                        ...{ class: (__VLS_unwrap(clauseResultClass, {})[0]) },
                    });
                    /** @type {__VLS_StyleScopedClasses['result-tag']} */ ;
                    (__VLS_unwrap(clauseResultBadge, {})[0]);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "result-desc" },
                    });
                    /** @type {__VLS_StyleScopedClasses['result-desc']} */ ;
                    (__VLS_unwrap(clauseResultDesc, {})[0]);
                    if (!unscMode.value) {
                        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                            ...{ class: "manual-result" },
                        });
                        /** @type {__VLS_StyleScopedClasses['manual-result']} */ ;
                        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                            ...{ class: "manual-label" },
                        });
                        /** @type {__VLS_StyleScopedClasses['manual-label']} */ ;
                        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                            ...{ onClick: (...[$event]) => {
                                    void $event;
                                    if (!!(!active.value))
                                        throw 0;
                                    if (!!(!draft.value.p5RollcallDone))
                                        throw 0;
                                    if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                        throw 0;
                                    if (!(active.value.voteMode === 'clause'))
                                        throw 0;
                                    if (!!(!active.value.clauses?.length))
                                        throw 0;
                                    if (!(draft.value.activeClause))
                                        throw 0;
                                    if (!(!unscMode.value))
                                        throw 0;
                                    return (draft.value.setClauseResult(draft.value.activeClause.id, 'pass'));
                                    // @ts-ignore
                                    [unscMode, draft, draft, clauseResultClass, clauseResultBadge, clauseResultDesc,];
                                } },
                            ...{ class: "btn btn-sm" },
                            ...{ class: (draft.value.activeClause.manualResult === 'pass' ? 'btn-primary' : '') },
                            type: "button",
                        });
                        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                            ...{ onClick: (...[$event]) => {
                                    void $event;
                                    if (!!(!active.value))
                                        throw 0;
                                    if (!!(!draft.value.p5RollcallDone))
                                        throw 0;
                                    if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                        throw 0;
                                    if (!(active.value.voteMode === 'clause'))
                                        throw 0;
                                    if (!!(!active.value.clauses?.length))
                                        throw 0;
                                    if (!(draft.value.activeClause))
                                        throw 0;
                                    if (!(!unscMode.value))
                                        throw 0;
                                    return (draft.value.setClauseResult(draft.value.activeClause.id, 'fail'));
                                    // @ts-ignore
                                    [draft, draft, draft,];
                                } },
                            ...{ class: "btn btn-sm" },
                            ...{ class: (draft.value.activeClause.manualResult === 'fail' ? 'btn-primary' : '') },
                            type: "button",
                        });
                        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                            ...{ onClick: (...[$event]) => {
                                    void $event;
                                    if (!!(!active.value))
                                        throw 0;
                                    if (!!(!draft.value.p5RollcallDone))
                                        throw 0;
                                    if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                        throw 0;
                                    if (!(active.value.voteMode === 'clause'))
                                        throw 0;
                                    if (!!(!active.value.clauses?.length))
                                        throw 0;
                                    if (!(draft.value.activeClause))
                                        throw 0;
                                    if (!(!unscMode.value))
                                        throw 0;
                                    return (draft.value.setClauseResult(draft.value.activeClause.id, 'veto'));
                                    // @ts-ignore
                                    [draft, draft, draft,];
                                } },
                            ...{ class: "btn btn-sm" },
                            ...{ class: (draft.value.activeClause.manualResult === 'veto' ? 'btn-primary' : '') },
                            type: "button",
                        });
                        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                    }
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "panel-footer" },
                    });
                    /** @type {__VLS_StyleScopedClasses['panel-footer']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
                        ...{ class: "grow" },
                    });
                    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                        ...{ onClick: (onFinishClause) },
                        ...{ class: "btn btn-primary" },
                        type: "button",
                        disabled: (!draft.value.clauseStats(draft.value.activeClause).allVoted || clauseBusy.value),
                    });
                    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
                    (clauseBusy.value ? '正在推送结果…' : '本条表决完成 · 进入下一条');
                }
                else if (draft.value.clauseSummary?.allDone) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "panel verdict verdict-summary" },
                    });
                    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
                    /** @type {__VLS_StyleScopedClasses['verdict']} */ ;
                    /** @type {__VLS_StyleScopedClasses['verdict-summary']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "verdict-status" },
                    });
                    /** @type {__VLS_StyleScopedClasses['verdict-status']} */ ;
                    (__VLS_unwrap(clauseSummaryTitle, {})[0]);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                        ...{ class: "verdict-reason" },
                    });
                    /** @type {__VLS_StyleScopedClasses['verdict-reason']} */ ;
                    (__VLS_unwrap(clauseSummaryDetail, {})[0]);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "clause-result-list" },
                    });
                    /** @type {__VLS_StyleScopedClasses['clause-result-list']} */ ;
                    const __VLS_40 = __VLS_tryAsConstant((active.value.clauses ?? []));
                    for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_40))) {
                        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                            key: (c.id),
                            ...{ class: "clause-result-row" },
                            ...{ class: ('is-' + draft.value.clauseStatus(c)) },
                        });
                        /** @type {__VLS_StyleScopedClasses['clause-result-row']} */ ;
                        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                            ...{ class: "clause-result-index" },
                        });
                        /** @type {__VLS_StyleScopedClasses['clause-result-index']} */ ;
                        (c.index);
                        if (c.text) {
                            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                                ...{ class: "clause-result-text" },
                            });
                            /** @type {__VLS_StyleScopedClasses['clause-result-text']} */ ;
                            (c.text);
                        }
                        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                            ...{ class: "clause-result-tag" },
                        });
                        /** @type {__VLS_StyleScopedClasses['clause-result-tag']} */ ;
                        (draft.value.clauseStatus(c) === 'pass'
                            ? '通过'
                            : draft.value.clauseStatus(c) === 'veto'
                                ? '被否决'
                                : '未获通过');
                        // @ts-ignore
                        [active, draft, draft, draft, draft, draft, draft, draft, clauseBusy, clauseBusy, clauseSummaryTitle, clauseSummaryDetail,];
                    }
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "verdict-tally" },
                    });
                    /** @type {__VLS_StyleScopedClasses['verdict-tally']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "tally-cell" },
                    });
                    /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "tally-num" },
                    });
                    /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
                    (draft.value.clauseSummary.passed.length);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "tally-label" },
                    });
                    /** @type {__VLS_StyleScopedClasses['tally-label']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "tally-cell" },
                    });
                    /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "tally-num" },
                    });
                    /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
                    (draft.value.clauseSummary.failed.length);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "tally-label" },
                    });
                    /** @type {__VLS_StyleScopedClasses['tally-label']} */ ;
                    if (draft.value.clauseSummary.vetoed.length) {
                        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                            ...{ class: "tally-cell" },
                        });
                        /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
                        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                            ...{ class: "tally-num" },
                        });
                        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
                        (draft.value.clauseSummary.vetoed.length);
                        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                            ...{ class: "tally-label" },
                        });
                        /** @type {__VLS_StyleScopedClasses['tally-label']} */ ;
                    }
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "panel-footer" },
                    });
                    /** @type {__VLS_StyleScopedClasses['panel-footer']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                        ...{ onClick: (onResetClauses) },
                        ...{ class: "btn btn-sm" },
                        type: "button",
                    });
                    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                }
            }
        }
        else {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel" },
            });
            /** @type {__VLS_StyleScopedClasses['panel']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel-head" },
            });
            /** @type {__VLS_StyleScopedClasses['panel-head']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel-title" },
            });
            /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
            (active.value.round === 2 ? '第二轮投票 · 针对第一轮选「过」的国家' : '第一轮投票');
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "meta" },
            });
            /** @type {__VLS_StyleScopedClasses['meta']} */ ;
            (stats.value.votedCount);
            (voteList.value.length);
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "vote-list" },
            });
            /** @type {__VLS_StyleScopedClasses['vote-list']} */ ;
            if (voteList.value.length === 0) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "empty-inline" },
                });
                /** @type {__VLS_StyleScopedClasses['empty-inline']} */ ;
            }
            const __VLS_41 = __VLS_tryAsConstant((voteList.value));
            for (const [c, idx] of __VLS_vFor(__VLS_nonNull(__VLS_41))) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    key: (c.name),
                    ...{ class: "vote-row" },
                    ...{ class: ({ voted: !!voteOf(c.name) }) },
                });
                /** @type {__VLS_StyleScopedClasses['vote-row']} */ ;
                /** @type {__VLS_StyleScopedClasses['voted']} */ ;
                const __VLS_42 = FlagIcon;
                // @ts-ignore
                const __VLS_43 = __VLS_asFunctionalComponent1(__VLS_42, new {}({
                    // @ts-ignore
                    code: (c.code),
                    // @ts-ignore
                    name: (c.name),
                    // @ts-ignore
                    custom: (c.custom),
                    // @ts-ignore
                    official: (c.type === 'official'),
                }));
                const __VLS_44 = __VLS_43({
                    code: (c.code),
                    name: (c.name),
                    custom: (c.custom),
                    official: (c.type === 'official'),
                }, ...__VLS_functionalComponentArgsRest(__VLS_43));
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "vote-name" },
                    ...{ class: ({ done: !!voteOf(c.name) }) },
                });
                /** @type {__VLS_StyleScopedClasses['vote-name']} */ ;
                /** @type {__VLS_StyleScopedClasses['done']} */ ;
                (c.name);
                if (idx === 0 && !voteOf(c.name)) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "next-tag" },
                    });
                    /** @type {__VLS_StyleScopedClasses['next-tag']} */ ;
                }
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "vote-actions" },
                });
                /** @type {__VLS_StyleScopedClasses['vote-actions']} */ ;
                const __VLS_47 = __VLS_tryAsConstant((__VLS_unwrap(voteOptions, {})[0]));
                for (const [opt] of __VLS_vFor(__VLS_nonNull(__VLS_47))) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                        ...{ onClick: (...[$event]) => {
                                void $event;
                                if (!!(!active.value))
                                    throw 0;
                                if (!!(!draft.value.p5RollcallDone))
                                    throw 0;
                                if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                    throw 0;
                                if (!!(active.value.voteMode === 'clause'))
                                    throw 0;
                                return (draft.value.vote(active.value?.id ?? '', c.name, opt));
                                // @ts-ignore
                                [active, active, draft, draft, draft, draft, draft, stats, voteList, voteList, voteList, voteOptions,];
                            } },
                        key: (opt),
                        type: "button",
                        ...{ class: "vote-btn" },
                        ...{ class: ({ on: voteOf(c.name) === opt }) },
                        'data-v': (opt),
                    });
                    /** @type {__VLS_StyleScopedClasses['vote-btn']} */ ;
                    /** @type {__VLS_StyleScopedClasses['on']} */ ;
                    (optLabel(opt));
                    // @ts-ignore
                    [];
                }
                // @ts-ignore
                [];
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "result-line" },
            });
            /** @type {__VLS_StyleScopedClasses['result-line']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "result-tag" },
                ...{ class: (__VLS_unwrap(resultCls, {})[0]) },
            });
            /** @type {__VLS_StyleScopedClasses['result-tag']} */ ;
            (__VLS_unwrap(resultBadge, {})[0]);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "result-desc" },
            });
            /** @type {__VLS_StyleScopedClasses['result-desc']} */ ;
            (__VLS_unwrap(resultDesc, {})[0]);
            if (!stats.value.allVoted && stats.value.pendingNames.length) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "hint hint-warn" },
                });
                /** @type {__VLS_StyleScopedClasses['hint']} */ ;
                /** @type {__VLS_StyleScopedClasses['hint-warn']} */ ;
                (stats.value.pendingNames.length);
                (stats.value.pendingNames.join('、'));
            }
            if (stats.value.vetoed && status.value === 'pending') {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "hint hint-bad" },
                });
                /** @type {__VLS_StyleScopedClasses['hint']} */ ;
                /** @type {__VLS_StyleScopedClasses['hint-bad']} */ ;
                (stats.value.vetoers.map(escapeHtml.value).join('、'));
                (stats.value.passCount > 0 ? '并开启第二轮' : '');
            }
            if (__VLS_unwrap(excludedAbsent, {})[0] > 0) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "hint" },
                });
                /** @type {__VLS_StyleScopedClasses['hint']} */ ;
                (__VLS_unwrap(excludedAbsent, {})[0]);
            }
            if (!unscMode.value) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "manual-result" },
                });
                /** @type {__VLS_StyleScopedClasses['manual-result']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "manual-label" },
                });
                /** @type {__VLS_StyleScopedClasses['manual-label']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(!active.value))
                                throw 0;
                            if (!!(!draft.value.p5RollcallDone))
                                throw 0;
                            if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                throw 0;
                            if (!!(active.value.voteMode === 'clause'))
                                throw 0;
                            if (!(!unscMode.value))
                                throw 0;
                            return (draft.value.setDraftResult('pass'));
                            // @ts-ignore
                            [unscMode, draft, stats, stats, stats, stats, stats, stats, stats, resultCls, resultBadge, resultDesc, status, escapeHtml, excludedAbsent, excludedAbsent,];
                        } },
                    ...{ class: "btn btn-sm" },
                    ...{ class: (active.value.manualResult === 'pass' ? 'btn-primary' : '') },
                    type: "button",
                });
                /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(!active.value))
                                throw 0;
                            if (!!(!draft.value.p5RollcallDone))
                                throw 0;
                            if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                throw 0;
                            if (!!(active.value.voteMode === 'clause'))
                                throw 0;
                            if (!(!unscMode.value))
                                throw 0;
                            return (draft.value.setDraftResult('fail'));
                            // @ts-ignore
                            [active, draft,];
                        } },
                    ...{ class: "btn btn-sm" },
                    ...{ class: (active.value.manualResult === 'fail' ? 'btn-primary' : '') },
                    type: "button",
                });
                /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(!active.value))
                                throw 0;
                            if (!!(!draft.value.p5RollcallDone))
                                throw 0;
                            if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                throw 0;
                            if (!!(active.value.voteMode === 'clause'))
                                throw 0;
                            if (!(!unscMode.value))
                                throw 0;
                            return (draft.value.setDraftResult('veto'));
                            // @ts-ignore
                            [active, draft,];
                        } },
                    ...{ class: "btn btn-sm" },
                    ...{ class: (active.value.manualResult === 'veto' ? 'btn-primary' : '') },
                    type: "button",
                });
                /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                if (active.value.manualResult) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                        ...{ onClick: (...[$event]) => {
                                void $event;
                                if (!!(!active.value))
                                    throw 0;
                                if (!!(!draft.value.p5RollcallDone))
                                    throw 0;
                                if (!!(active.value.voteMode === null || active.value.voteMode === undefined))
                                    throw 0;
                                if (!!(active.value.voteMode === 'clause'))
                                    throw 0;
                                if (!(!unscMode.value))
                                    throw 0;
                                if (!(active.value.manualResult))
                                    throw 0;
                                return (draft.value.setDraftResult(null));
                                // @ts-ignore
                                [active, active, draft,];
                            } },
                        ...{ class: "btn btn-sm" },
                        type: "button",
                    });
                    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                }
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel-footer" },
            });
            /** @type {__VLS_StyleScopedClasses['panel-footer']} */ ;
            if (showSecond.value) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (onSecondRound) },
                    ...{ class: "btn btn-sm btn-primary" },
                    type: "button",
                });
                /** @type {__VLS_StyleScopedClasses['btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
                /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
                ...{ class: "grow" },
            });
            /** @type {__VLS_StyleScopedClasses['grow']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (onResetVotes) },
                ...{ class: "btn btn-sm" },
                type: "button",
            });
            /** @type {__VLS_StyleScopedClasses['btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        }
        if (final.value.show) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "panel verdict" },
                ...{ class: ('verdict-' + __VLS_unwrap(resultCls, {})[0]) },
            });
            /** @type {__VLS_StyleScopedClasses['panel']} */ ;
            /** @type {__VLS_StyleScopedClasses['verdict']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "verdict-status" },
            });
            /** @type {__VLS_StyleScopedClasses['verdict-status']} */ ;
            (final.value.statusText);
            __VLS_asFunctionalElement1(__VLS_intrinsics.div)({
                ...{ class: "verdict-title" },
            });
            const __VLS_48 = __VLS_asFunctionalDirective(__VLS_directives.vHtml, {});
            __VLS_48(__VLS_nonNull(null), { ...__VLS_directiveBindingRestFields, value: (final.value.title), }, ...__VLS_directiveHookArgsRest(__VLS_48));
            /** @type {__VLS_StyleScopedClasses['verdict-title']} */ ;
            if (final.value.reason) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div)({
                    ...{ class: "verdict-reason" },
                });
                const __VLS_49 = __VLS_asFunctionalDirective(__VLS_directives.vHtml, {});
                __VLS_49(__VLS_nonNull(null), { ...__VLS_directiveBindingRestFields, value: (final.value.reason), }, ...__VLS_directiveHookArgsRest(__VLS_49));
                /** @type {__VLS_StyleScopedClasses['verdict-reason']} */ ;
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "verdict-tally" },
            });
            /** @type {__VLS_StyleScopedClasses['verdict-tally']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "tally-cell" },
            });
            /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "tally-num" },
            });
            /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
            (stats.value.yea);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "tally-label" },
            });
            /** @type {__VLS_StyleScopedClasses['tally-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "tally-cell" },
            });
            /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "tally-num" },
            });
            /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
            (stats.value.nay);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "tally-label" },
            });
            /** @type {__VLS_StyleScopedClasses['tally-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "tally-cell" },
            });
            /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "tally-num" },
            });
            /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
            (stats.value.abstain);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "tally-label" },
            });
            /** @type {__VLS_StyleScopedClasses['tally-label']} */ ;
            if (active.value.round === 1 && stats.value.passCount > 0) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "tally-cell" },
                });
                /** @type {__VLS_StyleScopedClasses['tally-cell']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "tally-num" },
                });
                /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
                (stats.value.passCount);
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "tally-label" },
                });
                /** @type {__VLS_StyleScopedClasses['tally-label']} */ ;
            }
        }
    }
    const __VLS_50 = ResultOverlay;
    // @ts-ignore
    const __VLS_51 = __VLS_asFunctionalComponent1(__VLS_50, new {}({}));
    const __VLS_52 = __VLS_51({}, ...__VLS_functionalComponentArgsRest(__VLS_51));
    // @ts-ignore
    [active, stats, stats, stats, stats, stats, resultCls, showSecond, final, final, final, final, final,];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
