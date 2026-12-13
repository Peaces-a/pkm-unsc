/* ============================================================
 * 议程表决 + 动议与表决
 * 迁移自旧版 getMotionThreshold / motionResult / executeMotion
 * ============================================================ */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { COUNCIL_PASS_VOTES } from '../core/rules';
import { MOTION_TYPES } from '../data/motionTypes';
import { createMotion } from '../core/factory';
import { useConferenceStore } from './useConferenceStore';
import { useSeatsStore } from './useSeatsStore';
import { useRoundStore } from './useRoundStore';
import { useMinutesStore } from './useMinutesStore';
import { useTimerStore } from './useTimerStore';
export const useMotionStore = defineStore('motion', () => {
    const conference = useConferenceStore();
    const seats = useSeatsStore();
    const rounds = useRoundStore();
    const minutes = useMinutesStore();
    const timers = useTimerStore();
    const lastAnnounce = ref(null);
    const motions = computed(() => conference.state.motions);
    function threshold(m) {
        const info = MOTION_TYPES[m.type];
        if (!info) {
            return {
                need: COUNCIL_PASS_VOTES,
                base: 0,
                label: '出席理事国',
                threshold: 'fixed9',
                proposer: '理事国代表',
                target: '—',
                baseType: 'council',
            };
        }
        const a = seats.attendStats;
        const base = info.baseType === 'council' ? a.councilAttend : a.attendeeCount;
        const label = info.baseType === 'council' ? '出席理事国' : '出席参会代表';
        const need = info.threshold === 'fixed9' ? 9 : base > 0 ? Math.floor(base / 2) + 1 : 0;
        return {
            need,
            base,
            label,
            threshold: info.threshold,
            proposer: info.proposer,
            target: info.target,
            baseType: info.baseType,
        };
    }
    function result(m) {
        const thr = threshold(m);
        const y = Math.max(0, m.yea);
        const n = Math.max(0, m.nay);
        const a = Math.max(0, m.abstain);
        let pass;
        let desc;
        // 动议只在安理会模式出现，此处按安理会规则判定
        if (thr.threshold === 'fixed9') {
            pass = y >= COUNCIL_PASS_VOTES;
            desc = `赞成 ${y} · 反对 ${n} · 弃权 ${a} · 需至少 9 个理事国赞成`;
        }
        else {
            pass = thr.base > 0 && y >= thr.need;
            desc = `赞成 ${y} · 反对 ${n} · 弃权 ${a} · ${thr.label}共 ${thr.base} 个，简单多数需 ${thr.need} 票`;
        }
        return { pass, desc, thr };
    }
    function addMotion() {
        const m = createMotion();
        conference.state.motions.unshift(m);
        return m;
    }
    function removeMotion(id) {
        conference.state.motions = conference.state.motions.filter((m) => m.id !== id);
    }
    function clearMotions() {
        conference.state.motions = [];
    }
    /** 动议可投票上限 = 该动议的投票主体人数（理事国 / 参会代表） */
    function motionVoteMax(m) {
        if (!m)
            return 0;
        return threshold(m).base;
    }
    /** 动议已投票总数（赞成 + 反对 + 弃权） */
    function motionVoteTotal(m) {
        if (!m)
            return 0;
        return Math.max(0, m.yea) + Math.max(0, m.nay) + Math.max(0, m.abstain);
    }
    function incMotionVote(id, key, delta) {
        const m = conference.state.motions.find((x) => x.id === id);
        if (!m)
            return;
        // 增加时受投票主体人数约束
        if (delta > 0 && motionVoteTotal(m) >= motionVoteMax(m))
            return;
        m[key] = Math.max(0, (m[key] || 0) + delta);
    }
    function updateMotion(id, patch) {
        const m = conference.state.motions.find((x) => x.id === id);
        if (m)
            Object.assign(m, patch);
    }
    function canExecute(m) {
        const info = MOTION_TYPES[m.type];
        return result(m).pass && (!!info?.view || m.type === '推迟对当前议程的讨论');
    }
    /**
     * 执行动议：开启对应轮次 / 设定计时器，返回应跳转的路由。
     * 迁移自旧版 executeMotion
     */
    function executeMotion(m) {
        const info = MOTION_TYPES[m.type];
        if (!info)
            return null;
        const title = m.title || '';
        const sponsor = m.sponsor || '';
        const spDetail = sponsor ? `提案国：${sponsor}\n` : '';
        const spSuffix = sponsor ? `（${sponsor} 提出）` : '';
        const totalSec = Math.max(1, m.totalSec || 0);
        const perSec = Math.max(1, m.perSec || 0);
        if (m.type === '推迟对当前议程的讨论') {
            const sec = totalSec || 600;
            timers.setTotal('free', sec);
            timers.setLabel('free', `当前议程已推迟${title ? ` · ${title}` : ''} · ${Math.floor(sec / 60)} 分 ${sec % 60} 秒`);
            minutes.addMinute('motion', `${m.type}${title ? ` · ${title}` : ''}${spSuffix}`, `${spDetail}表决通过 · 赞成 ${m.yea} · 反对 ${m.nay} · 弃权 ${m.abstain}\n推迟时长：${sec} 秒`);
            return '/timer';
        }
        const view = info.view;
        if (!view)
            return null;
        if (m.type === '有主持核心磋商') {
            const r = rounds.ensure('mod', {
                topic: title || '未填写议题',
                sponsor,
                total: totalSec,
                per: perSec,
                motionId: m.id,
            });
            /*
             * 必须显式下发计时器。
             * ensure() 在「当前轮次未结束且名单为空」时会复用同一个轮次，
             * 此时 activeModRoundId 不变，ModView 的 watch(active.id) 与 onMounted 都不会重跑，
             * 主席刚通过 600 秒 / 45 秒的动议，计时器却还停在上一轮的旧值。
             */
            timers.setTotal('mod', perSec);
            timers.setTotal('mod-total', totalSec);
            timers.setLabel('mod-total', `磋商总时长 · ${totalSec} 秒`);
            conference.state.activeMotion.mod = { type: m.type, title: r.topic, sponsor };
        }
        else if (m.type === '自由辩论') {
            const r = rounds.ensure('unmod', {
                topic: title || '未填写议题',
                sponsor,
                total: totalSec,
                motionId: m.id,
            });
            timers.setTotal('unmod', totalSec);
            timers.setLabel('unmod', `自由辩论 · ${totalSec} 秒`);
            conference.state.activeMotion.unmod = { type: m.type, title: r.topic, sponsor };
        }
        else {
            rounds.ensure('gsl', { sponsor });
            conference.state.activeMotion[view] = {
                type: m.type,
                title: title || '未填写议题',
                sponsor,
            };
        }
        minutes.addMinute('motion', `${m.type}${title ? ` · ${title}` : ''}${spSuffix}`, `${spDetail}表决通过 · 赞成 ${m.yea} · 反对 ${m.nay} · 弃权 ${m.abstain}\n目标阶段：${info.target || '—'}\n系统已自动开启新的发言轮次`);
        const routeMap = { gsl: '/gsl', mod: '/mod', unmod: '/unmod' };
        return routeMap[view] ?? null;
    }
    return {
        lastAnnounce,
        motions,
        motionVoteMax,
        motionVoteTotal,
        threshold,
        result,
        addMotion,
        removeMotion,
        clearMotions,
        incMotionVote,
        updateMotion,
        canExecute,
        executeMotion,
    };
});
