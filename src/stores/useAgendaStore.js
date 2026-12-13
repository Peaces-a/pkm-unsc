/* ============================================================
 * 议程表决
 * ------------------------------------------------------------
 * 正式辩论开始前，先对「本次议程」表决，通过后才能建立发言名单。
 * 是否通过由会议模式决定：
 *   · 安理会模式 —— 按议事规则自动判定（赞成达门槛即通过）
 *   · 通用模式   —— 不设任何规则，投完票后由主席手动选择通过 / 未通过
 *
 * 注：本文件原名 useMotionStore，同时承载了「动议与表决」功能。
 * 通用会议版本已移除动议页，动议 CRUD 随之删除，只保留议程表决。
 * ============================================================ */
import { computed } from 'vue';
import { defineStore } from 'pinia';
import { useConferenceStore } from './useConferenceStore';
import { useSeatsStore } from './useSeatsStore';
import { useMinutesStore } from './useMinutesStore';
import { COUNCIL_PASS_VOTES } from '../core/rules';
import { isUnsc } from '../core/mode';
export const useAgendaStore = defineStore('agenda', () => {
    const conference = useConferenceStore();
    const seats = useSeatsStore();
    const minutes = useMinutesStore();
    const gslVote = computed(() => conference.state.gslVote);
    const gslPassed = computed(() => gslVote.value.passed);
    /** 议程表决可投票上限 = 已点名出席的理事国数 */
    const gslVoteMax = computed(() => seats.attendStats.councilAttend);
    /** 议程表决已投票总数（赞成 + 反对 + 弃权） */
    const gslVoteTotal = computed(() => {
        const v = gslVote.value;
        return Math.max(0, v.yea) + Math.max(0, v.nay) + Math.max(0, v.abstain);
    });
    function incGslVote(key, delta) {
        const v = conference.state.gslVote;
        // 增加时受「出席理事国总数」约束，不允许超过点名签到人数
        if (delta > 0 && gslVoteTotal.value >= gslVoteMax.value)
            return;
        v[key] = Math.max(0, (v[key] || 0) + delta);
        /*
         * 是否通过：
         *   · 安理会模式 —— 按《暂行议事规则》：**至少 9 个理事国赞成**方可通过
         *     （议程属于实质性问题，适用 9 票门槛；安理会没有五常否决议程的表决）
         *   · 通用模式   —— 不设规则，由主席在界面上手动选择
         * 所以这里只在安理会模式下自动写 v.passed。
         */
        if (isUnsc()) {
            const wasPassed = v.passed;
            const passed = Math.max(0, v.yea) >= COUNCIL_PASS_VOTES;
            v.passed = passed;
            if (passed && !wasPassed) {
                const sponsor = v.sponsor;
                minutes.addMinute('stage', `正式辩论 · 议程表决通过${sponsor ? `（${sponsor} 提出）` : ''}`, `${sponsor ? `提案国：${sponsor}\n` : ''}赞成 ${v.yea} · 反对 ${v.nay} · 弃权 ${v.abstain}\n通过条件：至少 ${COUNCIL_PASS_VOTES} 个理事国赞成`);
            }
        }
    }
    /**
     * 手动判定议程是否通过（通用模式）。
     *
     * 不设任何票数门槛 —— 主席根据会场实际情况自行决定，
     * 结果写入会议纪要，便于事后追溯。
     */
    function setGslPassed(passed) {
        const v = conference.state.gslVote;
        if (v.passed === passed)
            return;
        v.passed = passed;
        const sponsor = v.sponsor;
        minutes.addMinute('stage', `正式辩论 · 议程表决${passed ? '通过' : '未通过'}${sponsor ? `（${sponsor} 提出）` : ''}`, `${sponsor ? `提案国：${sponsor}\n` : ''}赞成 ${v.yea} · 反对 ${v.nay} · 弃权 ${v.abstain}\n结果：由主席宣布${passed ? '通过' : '未通过'}`);
    }
    function setGslSponsor(sponsor) {
        conference.state.gslVote.sponsor = sponsor;
    }
    function resetGslVote() {
        conference.state.gslVote = { yea: 0, nay: 0, abstain: 0, passed: false, sponsor: '' };
    }
    return {
        gslVote,
        gslPassed,
        gslVoteMax,
        gslVoteTotal,
        incGslVote,
        setGslPassed,
        setGslSponsor,
        resetGslVote,
    };
});
