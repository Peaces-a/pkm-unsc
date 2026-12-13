/* ============================================================
 * 席位 / 点名 状态（迁移自旧版 renderSettings / renderRollCall）
 * ============================================================ */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { createSeat } from '../core/factory';
import { COUNCIL_QUORUM } from '../core/rules';
import { isUnsc } from '../core/mode';
import { DEFAULT_SEATS } from '../data/defaultSeats';
import { useConferenceStore } from './useConferenceStore';
import { resetMeetingProgress } from '../core/meetingReset';
import { useTimerStore } from './useTimerStore';
import { useDraftStore } from './useDraftStore';
export const useSeatsStore = defineStore('seats', () => {
    const conference = useConferenceStore();
    const search = ref('');
    const filter = ref('all');
    const rcSearch = ref('');
    const all = computed(() => conference.state.countries);
    const selected = computed(() => all.value.filter((c) => c.selected));
    /**
     * 理事国席位 = 常任 + 非常任 + 其他。
     * 「其他」是通用主持系统的自定义类别，同样参与表决与法定人数计算。
     */
    /**
     * 是否把「其他」类别算作理事国。
     *
     * 「其他」是通用模式的自定义类别；安理会模式的理事国只有常任与非常任两种，
     * 若把「其他」也算进去，会直接污染 9 票门槛与法定人数
     * （实测：5 常任 + 5 非常任 + 5 其他 时，法定人数按 15 算而不是 10）。
     */
    const includeOther = computed(() => !isUnsc());
    const isCouncilSeat = (c) => c.type === 'permanent' || c.type === 'member' || (c.type === 'other' && includeOther.value);
    const council = computed(() => selected.value.filter(isCouncilSeat));
    const national = computed(() => selected.value.filter((c) => c.type !== 'official'));
    const officials = computed(() => selected.value.filter((c) => c.type === 'official'));
    const selectedNames = computed(() => selected.value.map((c) => ({
        name: c.name,
        label: c.type === 'official' ? `${c.name}（联合国官员）` : c.name,
    })));
    const filtered = computed(() => {
        const q = search.value.trim().toLowerCase();
        let list = all.value;
        if (q) {
            list = list.filter((c) => c.name.toLowerCase().includes(q) || (c.code || '').toLowerCase().includes(q));
        }
        const f = filter.value;
        if (f === 'selected')
            list = list.filter((c) => c.selected);
        else if (f === 'unselected')
            list = list.filter((c) => !c.selected);
        else if (f === 'custom')
            list = list.filter((c) => c.custom);
        else if (f === 'official')
            list = list.filter((c) => c.type === 'official');
        else if (f !== 'all')
            list = list.filter((c) => c.type === f);
        return list;
    });
    const stats = computed(() => {
        const c = all.value;
        const count = (fn) => c.filter(fn).length;
        const pe = count((s) => s.selected && s.type === 'permanent');
        const me = count((s) => s.selected && s.type === 'member');
        const ob = count((s) => s.selected && s.type === 'observer');
        const of = count((s) => s.selected && s.type === 'official');
        const ot = count((s) => s.selected && s.type === 'other');
        return {
            selectedTotal: count((s) => s.selected),
            total: c.length,
            permanent: pe,
            member: me,
            observer: ob,
            official: of,
            other: ot,
            // 「其他」只在通用模式计入理事国总数
            councilTotal: pe + me + (includeOther.value ? ot : 0),
        };
    });
    /** 是否已完成点名（会议控制功能的前置条件） */
    const rollcallDone = computed(() => conference.state.rollcallDone);
    const rollcallDoneAt = computed(() => conference.state.rollcallDoneAt);
    const attendStats = computed(() => {
        const nat = national.value;
        const off = officials.value;
        let present = 0;
        let voting = 0;
        let absent = 0;
        let late = 0;
        for (const c of nat) {
            if (c.status === 'present')
                present++;
            else if (c.status === 'voting')
                voting++;
            else if (c.status === 'absent')
                absent++;
            if (c.late && !c.status)
                late++;
        }
        const total = nat.length;
        const attend = present + voting;
        const unattended = total - attend - absent - late;
        // 「其他」同样计入理事国（法定人数 / 多数门槛）
        const isCouncil = (s) => isCouncilSeat(s);
        const isDelegate = (s) => s.type !== 'official';
        const ac = nat.filter((s) => isCouncil(s) && (s.status === 'present' || s.status === 'voting')).length;
        const aa = nat.filter((s) => isDelegate(s) && (s.status === 'present' || s.status === 'voting')).length;
        /** 应到理事国总数（排除已判缺席者）：法定人数的分母 */
        const councilExpected = nat.filter(isCouncil).length;
        return {
            total,
            present,
            voting,
            absent,
            late,
            unattended,
            attend,
            councilAttend: ac,
            attendeeCount: aa,
            councilExpected,
            /*
             * 法定人数：
             *   · 安理会模式 —— 固定 9 席（《暂行议事规则》第 40 条：9 个理事国出席即构成法定人数）
             *   · 通用模式   —— 应到理事国的过半数（小规模会议也能正常开始）
             *
             * 之前统一用过半数，导致 15 席的安理会只需 8 席就「已达」，
             * 与议事规则不符（9 才是门槛）。
             */
            quorum: isUnsc()
                ? ac >= COUNCIL_QUORUM
                : councilExpected > 0 && ac * 2 > councilExpected,
            /** 是否达到安理会 9 席法定数（仅供展示） */
            councilQuorum9: ac >= COUNCIL_QUORUM,
            councilMajority: ac > 0 ? Math.floor(ac / 2) + 1 : 0,
            attendeeMajority: aa > 0 ? Math.floor(aa / 2) + 1 : 0,
            councilTwoThirds: ac > 0 ? Math.ceil((ac * 2) / 3) : 0,
            attendeeTwoThirds: aa > 0 ? Math.ceil((aa * 2) / 3) : 0,
            officialsPresent: off.filter((c) => c.status === 'present' || c.status === 'voting').length,
            officialsTotal: off.length,
        };
    });
    function find(id) {
        return all.value.find((c) => c.id === id);
    }
    function completeRollCall() {
        /*
         * 点名 = 本场会议的开始。
         *
         * 必须在这里清掉上一场的「会议进行态」：
         * 议程表决票数与提案国、发言名单、动议、文件投票、纪要。
         * 之前完全没清，主席重新点名后进正式辩论，
         * 会看到上一场留下的投票结果 —— 两种模式都有这个问题。
         */
        resetMeetingProgress(conference.state, () => {
            /*
             * 运行态不在 AppState 里，必须单独清：
             * 计时器（否则上一场的倒计时还在跑、标签还写着"某某发言"）
             * 与投屏看板（否则主屏还停在上一场的投票界面）。
             */
            const timers = useTimerStore();
            /*
             * reset() 只复位 rem/running，不改 label ——
             * 上一场的「某某发言」「磋商总时长 · 600 秒」会继续挂在主屏上。
             * 这里显式给每个计时器换回中性标签。
             */
            const initialLabels = {
                gsl: '当前无发言代表',
                mod: '当前无发言代表',
                'mod-total': '磋商总时长',
                unmod: '自由辩论倒计时',
                free: '独立计时器 · 随时可用',
            };
            const ids = Object.keys(timers.timers);
            ids.forEach((k) => {
                timers.reset(k);
                timers.setLabel(k, initialLabels[k] ?? '');
            });
            const draft = useDraftStore();
            draft.setBoardStage(null);
        });
        conference.state.rollcallDone = true;
        conference.state.rollcallDoneAt = Date.now();
    }
    /** 席位名单发生变化时，点名结果失效 */
    function invalidateRollCall() {
        if (!conference.state.rollcallDone)
            return;
        conference.state.rollcallDone = false;
        conference.state.rollcallDoneAt = null;
    }
    function setSelected(id, value) {
        const seat = find(id);
        if (!seat)
            return;
        if (seat.selected !== value)
            invalidateRollCall();
        seat.selected = value;
        if (!value) {
            seat.status = null;
            seat.late = false;
        }
    }
    function setType(id, type) {
        const seat = find(id);
        if (!seat)
            return;
        // 类别变化会改变理事国集合（进而改变法定人数与多数门槛），点名结果必须失效
        if (seat.type !== type)
            invalidateRollCall();
        seat.type = type;
        if (!seat.selected)
            seat.selected = true;
    }
    /**
     * 修改席位国旗（「其他」类别常用）。
     * 传空字符串则回退为联合国旗。
     */
    function setCode(id, code) {
        const c = all.value.find((x) => x.id === id);
        if (!c)
            return;
        // DataURL / 文件路径大小写敏感，只有纯国家码才规范化
        const raw = code.trim();
        c.code = /^(data:|blob:|https?:)/i.test(raw) || raw.includes('/') ? raw : raw.toLowerCase();
        /*
         * 不再把 custom 置 true。
         * custom 的语义是「用户新建的席位」，removeSeat 据此放行删除、
         * applyPreset15 据此跳过重置 —— 给内置国家换个国旗就变成可删除的临时席位，
         * 既能让「中国」被删掉，也会让它无法被「恢复默认」找回。
         */
    }
    /**
     * 新增自定义席位。
     * code 用于指定国旗（'other' 类别可自选）；留空则渲染为联合国旗兜底。
     */
    function addCustom(name, type, code = '') {
        const n = name.trim();
        if (!n)
            return false;
        if (all.value.some((c) => c.name === n))
            return false;
        all.value.push(createSeat(n, type, code));
        invalidateRollCall();
        return true;
    }
    function addOfficial(name) {
        const n = name.trim();
        if (!n)
            return false;
        if (all.value.some((c) => c.name === n))
            return false;
        all.value.push(createSeat(n, 'official'));
        invalidateRollCall();
        return true;
    }
    function removeSeat(id) {
        const seat = find(id);
        if (!seat || !seat.custom)
            return;
        const idx = all.value.findIndex((c) => c.id === id);
        if (idx >= 0)
            all.value.splice(idx, 1);
        invalidateRollCall();
    }
    /**
     * 套用「安理会 15 席」预设。
     * 这是通用会议系统里的一个便捷模板，不是强制初始状态。
     */
    function applyPreset15() {
        invalidateRollCall();
        for (const c of all.value) {
            if (c.custom || c.type === 'official')
                continue;
            c.selected = !!DEFAULT_SEATS[c.name];
            if (DEFAULT_SEATS[c.name])
                c.type = DEFAULT_SEATS[c.name];
            if (!c.selected) {
                c.status = null;
                c.late = false;
            }
        }
    }
    function selectAll() {
        all.value.forEach((c) => (c.selected = true));
        invalidateRollCall();
    }
    function clearAll() {
        all.value.forEach((c) => {
            c.selected = false;
            c.status = null;
            c.late = false;
        });
        invalidateRollCall();
    }
    function setStatus(id, status) {
        const seat = find(id);
        if (!seat)
            return;
        /*
         * 注意：这里刻意不让点名结果失效。
         * 点名之后临时标记某国缺席/出席（如中途离场）是正常操作，
         * 不应该让整场点名作废、把会议控制重新锁上。
         * 需要重开一场会议时，走「重置」或「开始新会议」。
         */
        seat.status = seat.status === status ? null : status;
        if (seat.status)
            seat.late = false;
    }
    function bulkSet(status) {
        // 与 setStatus 同理：批量改出席状态不作废点名
        selected.value.forEach((c) => {
            c.status = status === 'reset' ? null : status;
            c.late = false;
        });
    }
    function markLate() {
        let n = 0;
        selected.value.forEach((c) => {
            if (!c.status) {
                c.late = true;
                n++;
            }
        });
        return n;
    }
    function resetRollCall() {
        all.value.forEach((c) => {
            c.status = null;
            c.late = false;
        });
        invalidateRollCall();
        /*
         * 重新点名 = 出席情况可能全部改变，
         * 之前文件表决记录的常任理事国出席名单必须失效，
         * 否则下次表决会沿用旧名单跳过点名。
         */
        conference.state.drafts.forEach((d) => {
            d.p5Present = null;
        });
    }
    return {
        search,
        filter,
        rcSearch,
        all,
        selected,
        council,
        national,
        officials,
        selectedNames,
        filtered,
        stats,
        attendStats,
        rollcallDone,
        rollcallDoneAt,
        completeRollCall,
        invalidateRollCall,
        find,
        setSelected,
        setType,
        setCode,
        addCustom,
        addOfficial,
        removeSeat,
        applyPreset15,
        selectAll,
        clearAll,
        setStatus,
        bulkSet,
        markLate,
        resetRollCall,
    };
});
