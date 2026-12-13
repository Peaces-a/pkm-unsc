/* ============================================================
 * 文件表决
 * 迁移自旧版 draftStats / draftStatus / renderDraft* / logDraftResult
 * ============================================================ */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { createDraft } from '../core/factory';
import { COUNCIL_PASS_VOTES, judgeVote, usesCouncilRules } from '../core/rules';
import { uid } from '../core/utils';
import { isUnsc } from '../core/mode';
import { sendAnnounce, sendCommand, syncHandlers } from '../core/sync';
import { useConferenceStore } from './useConferenceStore';
import { useSeatsStore } from './useSeatsStore';
import { useMinutesStore } from './useMinutesStore';
const EMPTY_STATS = {
    yea: 0,
    nay: 0,
    abstain: 0,
    passCount: 0,
    votedCount: 0,
    total: 0,
    allVoted: false,
    vetoed: false,
    vetoers: [],
    r2Total: 0,
    r2Done: 0,
    pendingNames: [],
};
export const useDraftStore = defineStore('draft', () => {
    const conference = useConferenceStore();
    const seats = useSeatsStore();
    const minutes = useMinutesStore();
    const lastAnnounce = ref(null);
    /**
     * 主屏是否已进入「文件表决看板」。
     * 控制台点「进入表决界面」并确认后才置 true，主屏据此全屏显示投票界面；
     * 出结果或控制台点「退出表决界面」时置 false。
     * 用 localStorage 跨窗口共享（同源），主屏的 storage 事件即时生效。
     */
    const BOARD_KEY = 'pkm-draft-board';
    function readStage() {
        try {
            const v = localStorage.getItem(BOARD_KEY);
            return v === 'p5' || v === 'vote' ? v : null;
        }
        catch {
            return null;
        }
    }
    const boardStage = ref(readStage());
    /** 是否正处于投票看板（兼容原有调用方） */
    const boardVisible = computed(() => boardStage.value === 'vote');
    /** 供主屏从 localStorage 重新读取（storage 事件触发） */
    function syncBoardFromStorage() {
        boardStage.value = readStage();
    }
    function setBoardStage(stage) {
        boardStage.value = stage;
        try {
            localStorage.setItem(BOARD_KEY, stage ?? '');
        }
        catch {
            /* 隐私模式忽略 */
        }
    }
    /** 兼容旧调用：true → 'vote'，false → null */
    function setBoardVisible(on) {
        setBoardStage(on ? 'vote' : null);
    }
    /**
     * 打开应用时校验投屏状态是否仍然有效。
     * boardStage 存在 localStorage，若不校验会残留到下次打开：
     * 草案已出结果、已删除、或已全部移除时，主屏不应还停在投票看板上。
     */
    function validateBoardStage() {
        const stage = boardStage.value;
        if (!stage)
            return;
        const d = activeDraft.value;
        if (!d) {
            setBoardStage(null);
            return;
        }
        if (stage === 'vote' && statusOf(d) !== 'pending') {
            setBoardStage(null);
            return;
        }
        /*
         * 通用模式：p5Present 永远是 null（没有这一步点名），
         * 若只按「已点过名」判断，残留的 'p5' 标记会一直留着，主屏就卡在点名看板。
         */
        if (stage === 'p5' && (!isUnsc() || d.p5Present)) {
            setBoardStage(null);
        }
    }
    /** 开始常任理事国点名：主屏切到点名看板 */
    function startP5Rollcall() {
        setBoardStage('p5');
    }
    const drafts = computed(() => conference.state.drafts);
    const activeDraft = computed(() => {
        const list = drafts.value;
        if (!list.length)
            return null;
        return list.find((d) => d.id === conference.state.activeDraftId) ?? list[0];
    });
    /**
     * 应参与文件表决的理事国：
     * - 未完成点名时 = 全部理事国
     * - 已完成点名时 = 排除「缺席」的理事国（缺席者不参与投票，不应阻塞结果）
     * - 另外排除「本次表决点名未出席的常任理事国」（见 p5Present），它们不参与本次投票
     */
    const votingSeats = computed(() => {
        const cm = seats.council;
        const base = seats.rollcallDone ? cm.filter((c) => c.status !== 'absent') : cm;
        /*
         * 通用模式没有「本次表决点名」这一步，不参考 p5Present / memberPresent。
         *
         * 否则跨模式切换会静默算错票：
         * 安理会会上只点名了 5 个常任的存档，切到通用模式后
         * 投票名单会被这份旧名单裁成 5 人（而会议实际有 15 席），
         * 界面没有任何提示，表决结果却是错的。
         */
        if (!isUnsc())
            return base;
        const d = activeDraft.value;
        const present = d?.p5Present;
        // null/undefined 才表示「未点名」；空数组表示「一个常任都没出席」，是有效结果
        if (present === null || present === undefined)
            return base;
        /*
         * 常任与非常任都必须按本次点名名单过滤。
         * 之前只过滤常任，导致「非常任在本次点名中未出席」时：
         *   整份表决仍要求它投票（永远投不完、出不了结果），
         *    而逐条表决已把它排除 —— 界面写着「未勾选者不参与本次投票」，两种模式却各算各的。
         */
        const p5 = new Set(present);
        const mem = d?.memberPresent ? new Set(d.memberPresent) : null;
        return base.filter((c) => {
            if (c.type === 'permanent')
                return p5.has(c.name);
            if (mem)
                return mem.has(c.name);
            return true;
        });
    });
    /**
     * 本次表决可点名的常任理事国。
     *
     * 必须排除「开始点名签到时就已判为缺席」的国家：
     * 否则主席在点名签到里点了法国缺席，文件表决的常任点名里仍会出现法国，
     * 而且勾上它还会被当成出席理事国参与投票。
     */
    const p5Seats = computed(() => seats.council.filter((c) => c.type === 'permanent' && (!seats.rollcallDone || c.status !== 'absent')));
    /** 本次表决可点名的非常任理事国（同样排除签到缺席者） */
    /** 非常任 + 其他（「其他」同样参与表决，故与非常任同组点名） */
    const memberSeats = computed(() => seats.council.filter((c) => (c.type === 'member' || c.type === 'other') &&
        (!seats.rollcallDone || c.status !== 'absent')));
    /** 点名范围 = 常任 + 非常任 + 其他（即全体理事国） */
    const rollcallSeats = computed(() => [...p5Seats.value, ...memberSeats.value]);
    /**
     * 当前文件是否已完成本次表决的「理事国点名」。
     *
     * 通用模式没有「常任理事国」这个概念，也没有五常否决 ——
     * 那里根本不需要这一步点名，直接视为已完成。
     * 否则主席每份文件都要先对一个不存在的分类点一遍名，
     * 主屏还会亮出一整块「常任理事国点名」看板。
     */
    const p5RollcallDone = computed(() => {
        if (!isUnsc())
            return true;
        /*
         * 用 !== null 判断，而不是真值判断：
         * 空数组 [] 是「本次点名一个常任都没出席」的正当结果，代表已点名；
         * 若按真值判，[] 会被当成「还没点名」，界面重新显示点名面板。
         */
        return activeDraft.value?.p5Present !== null && activeDraft.value?.p5Present !== undefined;
    });
    /**
     * 点名过程中的实时勾选（仅用于主屏逐国点亮，不代表点名已完成）。
     * 必须与 p5Present 分开：否则一勾选就让 p5RollcallDone 变 true，
     * 面板会立刻收起、看起来像"点一下就完成点名"。
     */
    /**
     * 点名中的实时勾选。
     * 必须跨窗口共享（主屏要逐国点亮），所以走 localStorage + storage 事件，
     * 不能只放在本窗口的 ref 里。
     */
    const P5_PREVIEW_KEY = 'pkm-p5-preview';
    const p5Preview = ref(readP5Preview());
    function readP5Preview() {
        try {
            const raw = localStorage.getItem(P5_PREVIEW_KEY);
            if (!raw)
                return null;
            const arr = JSON.parse(raw);
            return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : null;
        }
        catch {
            return null;
        }
    }
    function setP5Preview(names) {
        p5Preview.value = names ? [...names] : null;
        try {
            if (names)
                localStorage.setItem(P5_PREVIEW_KEY, JSON.stringify(names));
            else
                localStorage.removeItem(P5_PREVIEW_KEY);
        }
        catch {
            /* 隐私模式忽略 */
        }
    }
    /** 供主屏从 localStorage 重新读取点名预览（storage 事件触发） */
    function syncP5Preview() {
        p5Preview.value = readP5Preview();
    }
    /**
     * 开始一次常任理事国点名：
     * 清掉上次的点名结果，回到「未点名」状态，主屏切到点名看板。
     */
    function beginP5Rollcall() {
        // 通用模式没有常任理事国点名这一步，调用直接忽略
        if (!isUnsc())
            return;
        const d = activeDraft.value;
        if (d) {
            d.p5Present = null;
            d.memberPresent = null;
        }
        /*
         * 必须走 setP5Preview：它同时清掉 localStorage 里的预览键并触发 storage 事件。
         * 直接赋 ref 的话，主屏（另一窗口）收不到通知，会继续显示上一轮点亮的国家 ——
         * 控制台已清空、主屏还亮着，两边对不上。
         */
        setP5Preview(null);
        setBoardStage('p5');
    }
    /** 记录本次表决点名的常任理事国 */
    function setP5Present(names) {
        const d = activeDraft.value;
        if (!d)
            return;
        /*
         * names 里可能既有常任也有非常任：拆成两份分别保存，
         * 便于「未点名的常任不参与投票」这类判定单独使用常任名单。
         */
        const p5Names = new Set(p5Seats.value.map((c) => c.name));
        d.p5Present = names.filter((n) => p5Names.has(n));
        // 「其他」与非常任一样进 memberPresent
        d.memberPresent = names.filter((n) => !p5Names.has(n));
        // 未出席的常任理事国不参与本次投票：清掉其可能存在的旧票，
        // 否则之后若又改回出席，旧票会自动"复活"，主席会误以为没投过。
        for (const c of seats.council) {
            if (c.type !== 'permanent')
                continue;
            if (names.includes(c.name))
                continue;
            delete d.votes[c.name];
            delete d.round2Votes[c.name];
            delete d.voteOrder[c.name];
            delete d.voteOrder2[c.name];
        }
    }
    /** 打开新的表决时重置点名为「全部常任出席」，保持与原先行为一致 */
    function resetP5Present() {
        const d = activeDraft.value;
        if (d)
            d.p5Present = null;
    }
    /* ============================================================
     * 逐条表决
     * 决议草案按「第一条、第二条…」分别表决；每条用完即自动进入下一条，
     * 全部完成后给出「第 X 条通过 / 第 Y 条未获通过」的总结论。
     * ============================================================ */
    /** 本次表决有投票权的席位（点名确认的常任 + 非常任） */
    const votingMembers = computed(() => {
        // 通用模式无需点名名单，与 votingSeats 保持一致
        if (!isUnsc())
            return votingSeats.value;
        const d = activeDraft.value;
        if (!d || !d.p5Present)
            return votingSeats.value;
        const p5 = new Set(d.p5Present);
        const mem = d.memberPresent ? new Set(d.memberPresent) : null;
        return seats.council.filter((c) => {
            if (c.status === 'absent')
                return false;
            if (c.type === 'permanent')
                return p5.has(c.name);
            if (mem)
                return mem.has(c.name);
            return true;
        });
    });
    /** 当前正在表决的条款 */
    const activeClause = computed(() => {
        const d = activeDraft.value;
        if (!d || !d.clauses?.length)
            return null;
        return d.clauses.find((c) => !c.done) ?? null;
    });
    /** 按序号取某一条的统计 */
    function clauseStats(clause) {
        if (!clause) {
            return {
                yea: 0,
                nay: 0,
                abstain: 0,
                votedCount: 0,
                total: 0,
                allVoted: false,
                vetoed: false,
                vetoers: [],
            };
        }
        const list = votingMembers.value;
        let yea = 0;
        let nay = 0;
        let abstain = 0;
        const vetoers = [];
        for (const c of list) {
            const v = clause.votes[c.name] || '';
            if (v === 'yea')
                yea++;
            else if (v === 'nay')
                nay++;
            else if (v === 'abstain')
                abstain++;
            /*
             * 安理会模式：常任理事国的反对票构成否决，与整份表决一致。
             * 之前这里被注释掉了，导致逐条表决「没有五常否决」——
             * 同一份文件，整份表决会因五常反对被否，逐条表决却照样通过，
             * 两套规则自相矛盾。
             */
            if (usesCouncilRules() && c.type === 'permanent' && v === 'nay')
                vetoers.push(c.name);
        }
        const votedCount = list.filter((c) => !!clause.votes[c.name]).length;
        return {
            yea,
            nay,
            abstain,
            votedCount,
            total: list.length,
            allVoted: list.length > 0 && votedCount === list.length,
            vetoed: vetoers.length > 0,
            vetoers,
        };
    }
    /** 单条结果：与整份表决同一套规则（简单多数） */
    /** 单条结果：同样只按简单多数（无门槛、无否决） */
    /** 单条结果：按当前会议模式判定 */
    /**
     * 单条结果。
     * 安理会模式按规则自动判定；通用模式由主席手动宣布。
     */
    function clauseStatus(clause) {
        if (!clause)
            return 'pending';
        if (!usesCouncilRules())
            return clause.manualResult ?? 'pending';
        const s = clauseStats(clause);
        return judgeVote({ allVoted: s.allVoted, yea: s.yea, nay: s.nay, vetoed: s.vetoed });
    }
    /** 手动宣布某一条的结果（通用模式） */
    function setClauseResult(clauseId, result) {
        const d = activeDraft.value;
        const c = d?.clauses?.find((x) => x.id === clauseId);
        if (!c)
            return;
        Object.assign(c, { manualResult: result });
    }
    /** 给某一条投票（入参校验与整份表决一致） */
    function voteClause(clauseId, name, value) {
        const d = activeDraft.value;
        if (!d || !d.clauses)
            return;
        const c = d.clauses.find((x) => x.id === clauseId);
        if (!c || c.done)
            return;
        if (!votingMembers.value.some((s) => s.name === name))
            return;
        if (value !== 'yea' && value !== 'nay' && value !== 'abstain')
            return;
        if (c.votes[name] === value) {
            delete c.votes[name];
            delete c.voteOrder[name];
        }
        else {
            c.votes[name] = value;
            c.voteOrder[name] = Date.now();
        }
    }
    /** 结束当前条并自动进入下一条；返回是否还有下一条 */
    /**
     * 完成当前条。
     *
     * 行为：先推送本条的「通过 / 未获通过 / 被否决」动画，
     * 动画播放期间界面保持禁用；动画结束后再进入下一条。
     * 全部条款完成后，由界面在动画结束后调用 announceSummaryNow() 推送总结论。
     *
     * 返回 { hasNext } —— 是否还有下一条。
     */
    /**
     * 播报当前条的结果动画（不标记完成）。
     *
     * 刻意分成两步：
     *   1. announceClauseResult() —— 立刻推送动画，界面仍停在本条；
     *   2. commitClause()        —— 动画播完后才标记完成、进入下一条。
     * 否则一副屏会瞬间跳到下一条，而主屏还在播上一条的动画，两边不同步。
     */
    function announceClauseResult() {
        const d = activeDraft.value;
        if (!d || !d.clauses)
            return { hasNext: false };
        const c = d.clauses.find((x) => !x.done);
        if (!c)
            return { hasNext: false };
        const st = clauseStatus(c);
        const nm = d.name || '决议草案';
        /*
         * 关键：clauseStatus 在「未投完」时返回 pending，
         * 而动画只认 pass / fail / veto。
         * 之前直接判 `st === 'pass' ? 'pass' : st === 'veto' ? 'veto' : 'fail'`，
         * 把 pending 也当成 fail —— 于是刚投完就点「完成」时，
         * 动画会以「未通过」的错误结论弹出。
         *
         * 这里明确：只有出了结论才播动画；pending 时静默返回，
         * 由界面提示还差几票。
         */
        if (st !== 'pending') {
            announce(st, nm + ' · 第 ' + c.index + ' 条');
        }
        // 仍停在本条；hasNext 用于界面决定动画后走哪条路
        const hasNext = d.clauses.filter((x) => !x.done).length > 1;
        return { hasNext };
    }
    /** 动画播完后：标记本条完成 */
    /**
     * 标记某一条完成。
     *
     * 必须传入 clauseId（以及可选的 draftId）：播报动画有 3 秒窗口，
     * 期间主席可能切换文件标签，若这里重新取 activeDraft 的「第一条未完成」，
     * 就会把**另一份草案**的条款标记完成，本条的记录反而丢失。
     */
    function commitClause(clauseId, draftId) {
        const active = activeDraft.value;
        if (!active || !active.clauses)
            return { hasNext: false };
        let owner = active;
        let c;
        if (clauseId) {
            // 先在本份草案里找，找不到再跨草案找（按 id 认准同一条）
            c = active.clauses.find((x) => x.id === clauseId && !x.done);
            if (!c) {
                for (const d of drafts.value) {
                    if (draftId && d.id !== draftId)
                        continue;
                    const hit = d.clauses?.find((x) => x.id === clauseId && !x.done);
                    if (hit) {
                        owner = d;
                        c = hit;
                        break;
                    }
                }
            }
        }
        else {
            c = active.clauses.find((x) => !x.done);
        }
        if (!c)
            return { hasNext: false };
        c.done = true;
        return { hasNext: !!owner.clauses?.some((x) => !x.done) };
    }
    /** 兼容旧调用：一步完成（播报 + 标记） */
    function finishClause() {
        const target = activeClause.value;
        const draftId = activeDraft.value?.id;
        const r = announceClauseResult();
        commitClause(target?.id, draftId);
        return r;
    }
    /** 全部条款的表决动画播完后，推送总结论动画 */
    function announceSummaryNow() {
        announceClauseSummary();
    }
    /** 逐条表决总结论：第几条通过、第几条未获通过 */
    const clauseSummary = computed(() => {
        const d = activeDraft.value;
        if (!d?.clauses?.length)
            return null;
        const passed = [];
        const failed = [];
        const vetoed = [];
        for (const c of d.clauses) {
            const st = clauseStatus(c);
            if (st === 'pass')
                passed.push(c.index);
            else if (st === 'veto')
                vetoed.push(c.index);
            else if (st === 'fail')
                failed.push(c.index);
        }
        const allDone = d.clauses.every((c) => c.done);
        return { passed, failed, vetoed, allDone, total: d.clauses.length };
    });
    function announceClauseSummary() {
        const sum = clauseSummary.value;
        if (!sum)
            return;
        const d = activeDraft.value;
        const nm = d?.name || '决议草案';
        if (sum.passed.length === sum.total) {
            announce('pass', `${nm} · 全部条款通过`);
        }
        else if (sum.passed.length === 0) {
            announce('fail', `${nm} · 全部条款未获通过`);
        }
        else {
            announce('pass', `${nm} · 第 ${sum.passed.join('、')} 条通过`);
        }
        // 写会议纪要
        minutes.addMinute('stage', `文件表决 · ${d?.name || '决议草案'} 逐条表决完成`, [
            sum.passed.length ? `通过：第 ${sum.passed.join('、')} 条` : '',
            sum.vetoed.length ? `被否决：第 ${sum.vetoed.join('、')} 条` : '',
            sum.failed.length ? `未获通过：第 ${sum.failed.join('、')} 条` : '',
        ]
            .filter(Boolean)
            .join('\n'));
    }
    /** 初始化条款：按数量生成「第 1 条…第 N 条」 */
    function initClauses(count) {
        const d = activeDraft.value;
        if (!d)
            return;
        const n = Math.max(1, Math.min(99, Math.round(count)));
        d.clauses = Array.from({ length: n }, (_, i) => ({
            id: uid(),
            index: i + 1,
            text: '',
            votes: {},
            voteOrder: {},
            done: false,
        }));
        d.voteMode = 'clause';
    }
    /** 设置某条条款的正文 */
    function setClauseText(clauseId, text) {
        const d = activeDraft.value;
        const c = d?.clauses?.find((x) => x.id === clauseId);
        if (c)
            c.text = text;
    }
    /** 选择表决模式 */
    function setVoteMode(mode) {
        const d = activeDraft.value;
        if (d)
            d.voteMode = mode;
    }
    function statsOf(d) {
        if (!d)
            return { ...EMPTY_STATS };
        const cm = votingSeats.value;
        const r2 = d.round === 2;
        let y = 0;
        let n = 0;
        let a = 0;
        let pc = 0;
        let r2Total = 0;
        let r2Done = 0;
        let v1Count = 0;
        const vetoers = [];
        const pendingNames = [];
        for (const c of cm) {
            const v1 = d.votes[c.name] || '';
            const v2 = d.round2Votes[c.name] || '';
            if (v1)
                v1Count++;
            if (v1 === 'pass') {
                pc++;
                r2Total++;
                if (v2)
                    r2Done++;
            }
            // 待投名单：第一轮未投；第二轮仅统计第一轮投「过」的国家
            if (r2) {
                if (v1 === 'pass' && !v2)
                    pendingNames.push(c.name);
            }
            else if (!v1) {
                pendingNames.push(c.name);
            }
        }
        for (const c of cm) {
            const v1 = d.votes[c.name] || '';
            const v2 = d.round2Votes[c.name] || '';
            const eff = r2 ? (v1 === 'pass' ? v2 : v1) : v1;
            if (!eff || eff === 'pass')
                continue;
            if (eff === 'yea')
                y++;
            else if (eff === 'nay')
                n++;
            else if (eff === 'abstain')
                a++;
            // 安理会模式：常任理事国的反对票构成否决；通用模式忽略
            if (usesCouncilRules() && c.type === 'permanent' && eff === 'nay')
                vetoers.push(c.name);
        }
        /*
         * 第二轮只统计「本轮应投」的国家：
         * 第一轮投「过」的国家才进入第二轮，其余国家的第一轮票不应算进本轮的进度。
         * 之前 total 用全体席位、votedCount 用累计值，会让主屏显示 13/15 这种误导数字。
         */
        const total = r2 ? r2Total : cm.length;
        /*
         * 必须带 total > 0：全部缺席（或点名后 0 个应投席位）时 cm 为空，
         * 0 === 0 会让 allVoted 立刻为 true，statusOf 直接判「未通过」——
         * 主席一票未投，所有文件标签就先显示「未通过」。
         */
        const allVoted = r2 ? r2Total > 0 && r2Done === r2Total : total > 0 && v1Count === total;
        const votedCount = r2 ? r2Done : v1Count;
        return {
            yea: y,
            nay: n,
            abstain: a,
            passCount: pc,
            votedCount,
            total,
            allVoted,
            vetoed: vetoers.length > 0,
            vetoers,
            r2Total,
            r2Done,
            pendingNames,
        };
    }
    /**
     * 表决结果。
     *
     * 本系统（通用主持系统）不设议事规则限制：
     *   · 没有 9 票门槛，没有一票否决，也没有强制第二轮
     *   · 唯一判定标准 = 简单多数：赞成 > 反对 即通过
     *   · 必须在全部应投席位投完票后出结果
     */
    /**
     * 表决结果。
     *
     * unsc    ：全投完 → 五常否决优先 → 赞成 ≥ 9 通过
     * general ：全投完 → 赞成 > 反对 通过
     */
    /**
     * 表决结果。
     *
     *   · 安理会模式 —— 按议事规则自动判定（9 票门槛 + 五常否决）
     *   · 通用模式   —— 不设规则，票数只做记录；
     *                   结果由主席手动宣布（写入 d.manualResult）
     */
    function statusOf(d) {
        if (!d)
            return 'pending';
        if (!usesCouncilRules()) {
            // 通用模式：没宣布过就是 pending，宣布过就用宣布的结果
            return d.manualResult ?? 'pending';
        }
        const s = statsOf(d);
        /*
         * 安理会模式：全部投完即出结果。
         *
         * 这里曾有「第一轮有人投『过』就留到第二轮再出结果」的守卫。
         * 但本系统的第二轮是**手动可选**的（主席点「开启第二轮投票」），
         * 保留这条守卫会导致：投满票后 statusOf 永远返回 pending
         *   → vote() 里 next !== prev 不成立
         *   → 结果动画永远不推送（界面显示 15/15 已投，主屏毫无反应）。
         * 需要第二轮时由主席主动开启，开启后 round=2，走第二轮分支。
         */
        return judgeVote({ allVoted: s.allVoted, yea: s.yea, nay: s.nay, vetoed: s.vetoed });
    }
    /**
     * 手动宣布整份表决结果（通用模式）。
     *
     * 与议程表决的 setGslPassed 同一思路：不设门槛，
     * 主席根据会场情况自行决定，结果写入会议纪要便于追溯。
     */
    function setDraftResult(result) {
        const d = activeDraft.value;
        if (!d)
            return;
        const prev = d.manualResult ?? null;
        if (prev === result)
            return;
        /*
         * 用展开赋值而不是 d.manualResult = result：
         * 草案可能来自旧存档（水合时没有这个字段），
         * 直接赋值新增属性不会触发 Vue 的响应式追踪，界面不刷新。
         */
        Object.assign(d, { manualResult: result });
        if (!result || result === 'pending')
            return;
        const nm = d.name || (d.type === 'resolution' ? '决议草案' : '修正案草案');
        const st = statsOf(d);
        minutes.addMinute('draft', `${nm} · ${result === 'pass' ? '通过' : result === 'veto' ? '被否决' : '未通过'}`, `赞成 ${st.yea} · 反对 ${st.nay} · 弃权 ${st.abstain}\n结果：由主席宣布${result === 'pass' ? '通过' : result === 'veto' ? '被否决' : '未通过'}`, { status: result });
        // 同步推送结果动画
        announce(result, nm);
    }
    function addDraft() {
        /*
         * 新建草案 = 一轮全新的表决：
         * 必须重新点名常任理事国，所以直接进入「点名看板」，
         * 而不是先退出投屏再等主席手动点一次（那样主屏会停在会议画面，看起来像跳回了主页）。
         */
        const d = createDraft(conference.state.drafts.length + 1);
        conference.state.drafts.push(d);
        conference.state.activeDraftId = d.id;
        // 清掉上一个草案的残留状态，避免新草案沿用旧票/旧点名/旧看板
        d.p5Present = null;
        setP5Preview(null);
        /*
         * 只有安理会模式才进「常任理事国点名」看板；
         * 通用模式直接进入「选择表决方式」，否则主屏会弹出的点名界面，
         * 而控制台那边的点名面板又被 p5RollcallDone 短路隐藏 —— 两边对不上。
         */
        setBoardStage(isUnsc() ? 'p5' : null);
        return d;
    }
    function removeDraft(id) {
        conference.state.drafts = conference.state.drafts.filter((d) => d.id !== id);
        if (conference.state.activeDraftId === id) {
            conference.state.activeDraftId = conference.state.drafts[0]?.id ?? null;
        }
    }
    function setActive(id) {
        if (conference.state.activeDraftId === id)
            return;
        conference.state.activeDraftId = id;
        // 换文件 = 重新一轮表决：收起投屏，并让该文件重新走一次常任理事国点名
        setBoardVisible(false);
    }
    /** 需要第二轮的理事国席位 */
    function secondRoundSeats(d) {
        return votingSeats.value.filter((c) => d.votes[c.name] === 'pass');
    }
    function voteOrder(d) {
        return d.round === 2 ? d.voteOrder2 : d.voteOrder;
    }
    function voteOf(d, name) {
        return d.round === 2 ? d.round2Votes[name] || '' : d.votes[name] || '';
    }
    function vote(draftId, name, value) {
        const d = conference.state.drafts.find((x) => x.id === draftId);
        if (!d)
            return;
        // 入参校验：只有本次应投的理事国、且票型合法的写入才被接受。
        // 否则错名字/错票型会静默污染存档，并在重新点名后"复活"。
        if (!votingSeats.value.some((s) => s.name === name))
            return;
        if (value !== 'yea' && value !== 'nay' && value !== 'abstain' && value !== 'pass')
            return;
        const prev = statusOf(d);
        if (!d.voteOrder)
            d.voteOrder = {};
        if (!d.voteOrder2)
            d.voteOrder2 = {};
        if (d.round === 2) {
            if (d.round2Votes[name] === value) {
                delete d.round2Votes[name];
                delete d.voteOrder2[name];
            }
            else {
                d.round2Votes[name] = value;
                d.voteOrder2[name] = Date.now();
            }
        }
        else {
            if (d.votes[name] === value) {
                delete d.votes[name];
                delete d.voteOrder[name];
            }
            else {
                d.votes[name] = value;
                if (value !== 'pass')
                    delete d.round2Votes[name];
                d.voteOrder[name] = Date.now();
            }
        }
        /*
         * 去重标志只在「表决结果指纹」变化时才清。
         * 原先每次投票都无脑清空：投完 15 票纪要记下「通过」→ 主席改正一票（仍是满票）
         * → 标志被清 → 纪要里再写一条「未通过」，两条结论互相矛盾。
         */
        const next = statusOf(d);
        const after = statsOf(d);
        const resultKey = `${next}|${after.yea}-${after.nay}-${after.abstain}`;
        if (d._rk !== resultKey) {
            d._rk = resultKey;
            d._lv = null;
            d._lp = null;
            d._lf = null;
        }
        /*
         * 通用主持系统没有强制第二轮：全部投完即按简单多数出结果。
         * 这里曾保留「第一轮有人投『过』就不许公布」的守卫（canFinalize），
         * 但 statusOf 已不管第二轮 —— 两者叠加会导致投完票后永远不出结果：
         * 界面上 15 票投满、状态算出来是 pass，主屏却毫无反应，主席会以为系统卡死。
         */
        // 注意要包含 'veto'：安理会模式下五常反对会返回 veto，
        // 漏掉它会导致「被否决」时不推动画（界面只显示票数，主屏毫无反应）。
        if (next !== prev && (next === 'pass' || next === 'fail' || next === 'veto')) {
            if (d._announced !== next) {
                d._announced = next;
                /*
                 * 出结果后**保留**投票看板：结果动画盖在最上层，动画收起后
                 * 主屏仍停在票数明细上，主席和会场可以看到最终票型。
                 * （之前这里同步收起了看板，导致动画一结束就"跳回主页"。）
                 * 需要离场时由主席点「退出表决界面」，或新增草案时自动切换。
                 */
                announce(next, d.name || (d.type === 'resolution' ? '决议草案' : '修正案草案'));
            }
        }
        else if (next === 'pending') {
            d._announced = null;
            // 回到进行中时清掉可能残留的上一轮结果动画
            if (lastAnnounce.value)
                dismissAnnounce();
        }
        logResult(d);
    }
    function resetVotes(id) {
        const d = conference.state.drafts.find((x) => x.id === id);
        if (!d)
            return;
        d.round = 1;
        d.votes = {};
        d.round2Votes = {};
        d.voteOrder = {};
        d.voteOrder2 = {};
        d._lv = null;
        d._lp = null;
        d._lf = null;
        d._announced = null;
        /*
         * 必须一并清掉：通用模式的 statusOf 直接返回 manualResult，
         * 不清的话「重置投票」后票数归零、结论却还挂着上一次的「通过」，
         * 主屏的结果动画也可能残留。_rk 不清则下一次投票的指纹比较会少清一次去重标志。
         */
        Object.assign(d, { manualResult: null, _rk: null });
        dismissAnnounce();
        sendCommand('clear');
    }
    function startSecondRound(id) {
        const d = conference.state.drafts.find((x) => x.id === id);
        if (!d)
            return false;
        const pc = secondRoundSeats(d);
        if (!pc.length)
            return false;
        d.round = 2;
        d.round2Votes = {};
        d.voteOrder2 = {};
        d._lv = null;
        d._lp = null;
        d._lf = null;
        d._announced = null;
        // 进入第二轮：清掉可能残留的结果动画（含主屏）
        dismissAnnounce();
        sendCommand('clear');
        minutes.addMinute('stage', '文件表决 · 进入第二轮', `${d.name || '决议草案'} · 第一轮有 ${pc.length} 个理事国投「过」\n进入第二轮：${pc
            .map((c) => c.name)
            .join('、')}`);
        return true;
    }
    /** 结果去重写纪要（迁移自 logDraftResult） */
    function logResult(d) {
        const s = statsOf(d);
        if (s.votedCount === 0)
            return;
        const nm = d.name || (d.type === 'resolution' ? '决议草案' : '修正案草案');
        // 未全部投票完成前不记录最终结果
        if (!s.allVoted)
            return;
        /*
         * 这里曾残留「第一轮有人投『过』就不记录」的守卫（保留自安理会版本的强制第二轮）。
         * statusOf 已改为简单投票出结果，两边不一致会导致：
         * 主屏广播了「通过」，纪要里却查无此事 —— 而纪要是会后导出的正式材料。
         */
        const detailLines = [];
        for (const c of votingSeats.value) {
            const v1 = d.votes[c.name] || '';
            const v2 = d.round2Votes[c.name] || '';
            const eff = d.round === 2 ? (v1 === 'pass' ? v2 : v1) : v1;
            if (!eff)
                continue;
            const label = { yea: '赞成', nay: '反对', abstain: '弃权', pass: '过' };
            detailLines.push(`${label[eff]}：${c.name}`);
        }
        /*
         * 结论必须与 statusOf 一致。
         *
         * 原先这里自己判「sent.y e a > s.nay」，完全没走模式分支：
         * 安理会模式下 8 赞成 0 反对 7 弃权时，
         * 主屏按 9 票门槛播「未通过」，纪要却写「通过 · 赞成多于反对（简单多数）」——
         * 纪要是会后导出的正式材料，两处结论互斥。
         */
        const verdict = statusOf(d);
        const isCouncil = usesCouncilRules();
        const ruleText = isCouncil
            ? `通过条件：至少 ${COUNCIL_PASS_VOTES} 个理事国赞成，且无任何常任理事国反对`
            : '通过条件：赞成多于反对（简单多数）';
        const tally = `最终票数 —— 赞成 ${s.yea} · 反对 ${s.nay} · 弃权 ${s.abstain}`;
        if (verdict === 'veto') {
            if (!d._lv) {
                minutes.addMinute('draft', `${nm} · 被否决`, `常任理事国 ${s.vetoers.join('、')} 投出反对票。\n${tally}\n${detailLines.join('\n')}`, { status: 'veto' });
                d._lv = true;
                d._lp = null;
                d._lf = null;
            }
        }
        else if (verdict === 'pass') {
            if (!d._lp) {
                minutes.addMinute('draft', `${nm} · 通过`, `${tally}\n${ruleText}\n${detailLines.join('\n')}`, { status: 'pass' });
                d._lp = true;
                d._lv = null;
                d._lf = null;
            }
        }
        else if (verdict === 'fail') {
            if (!d._lf) {
                minutes.addMinute('draft', `${nm} · 未通过`, `${tally}\n${ruleText}\n${detailLines.join('\n')}`, { status: 'fail' });
                d._lf = true;
                d._lv = null;
                d._lp = null;
            }
        }
    }
    /** 本地触发并广播结果动画 */
    function announce(status, name) {
        lastAnnounce.value = { status, name, ts: Date.now() };
        sendAnnounce(status, name);
    }
    /** 仅本地展示（接收远程 / 主屏推送） */
    function receiveAnnounce(payload) {
        lastAnnounce.value = { status: payload.status, name: payload.name, ts: Date.now() };
    }
    function dismissAnnounce() {
        lastAnnounce.value = null;
    }
    syncHandlers.onAnnounce = receiveAnnounce;
    return {
        lastAnnounce,
        drafts,
        activeDraft,
        votingSeats,
        boardVisible,
        boardStage,
        setBoardVisible,
        setBoardStage,
        startP5Rollcall,
        validateBoardStage,
        syncBoardFromStorage,
        p5Seats,
        memberSeats,
        rollcallSeats,
        p5RollcallDone,
        p5Preview,
        setP5Preview,
        syncP5Preview,
        beginP5Rollcall,
        setP5Present,
        resetP5Present,
        votingMembers,
        activeClause,
        clauseStats,
        clauseStatus,
        setClauseResult,
        voteClause,
        finishClause,
        announceClauseResult,
        commitClause,
        announceSummaryNow,
        clauseSummary,
        initClauses,
        setClauseText,
        setVoteMode,
        statsOf,
        statusOf,
        setDraftResult,
        voteOf,
        voteOrder,
        secondRoundSeats,
        addDraft,
        removeDraft,
        setActive,
        vote,
        resetVotes,
        startSecondRound,
        logResult,
        announce,
        receiveAnnounce,
        dismissAnnounce,
    };
});
