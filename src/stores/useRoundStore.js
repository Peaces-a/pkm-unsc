/* ============================================================
 * 轮次（正式辩论 / 有主持 / 自由辩论）
 * 迁移自旧版 getRounds / makeRound / ensureRound / finishRound / deleteRound
 * ============================================================ */
import { computed } from 'vue';
import { defineStore } from 'pinia';
import { createRound } from '../core/factory';
import { uid } from '../core/utils';
import { useConferenceStore } from './useConferenceStore';
export const useRoundStore = defineStore('round', () => {
    const conference = useConferenceStore();
    function roundsRef(kind) {
        if (kind === 'gsl')
            return conference.state.gslRounds;
        if (kind === 'mod')
            return conference.state.modRounds;
        return conference.state.unmodRounds;
    }
    function activeIdOf(kind) {
        if (kind === 'gsl')
            return conference.state.activeGslRoundId;
        if (kind === 'mod')
            return conference.state.activeModRoundId;
        return conference.state.activeUnmodRoundId;
    }
    function setActiveId(kind, id) {
        if (kind === 'gsl')
            conference.state.activeGslRoundId = id;
        else if (kind === 'mod')
            conference.state.activeModRoundId = id;
        else
            conference.state.activeUnmodRoundId = id;
    }
    function items(kind, r) {
        return kind === 'unmod' ? r.participants : r.speakers;
    }
    function findById(kind, id) {
        return roundsRef(kind).find((r) => r.id === id) ?? null;
    }
    function activeRound(kind) {
        const list = roundsRef(kind);
        let r = findById(kind, activeIdOf(kind) ?? '');
        if (!r && list.length) {
            r = list[0];
            setActiveId(kind, r.id);
        }
        return r;
    }
    const gslRounds = computed(() => conference.state.gslRounds);
    const modRounds = computed(() => conference.state.modRounds);
    const unmodRounds = computed(() => conference.state.unmodRounds);
    const activeGsl = computed(() => gslRounds.value.find((r) => r.id === conference.state.activeGslRoundId) ?? null);
    const activeMod = computed(() => modRounds.value.find((r) => r.id === conference.state.activeModRoundId) ?? null);
    const activeUnmod = computed(() => unmodRounds.value.find((r) => r.id === conference.state.activeUnmodRoundId) ?? null);
    function make(kind, opts = {}) {
        const list = roundsRef(kind);
        return createRound(kind, { name: opts.name ?? `第 ${list.length + 1} 轮`, ...opts });
    }
    /** 活动轮次为空且未结束则复用，否则新建 */
    function ensure(kind, opts = {}) {
        const r = activeRound(kind);
        const list = r ? items(kind, r) : [];
        if (r && !r.finished && list.length === 0) {
            if (opts.topic)
                r.topic = opts.topic;
            if (opts.sponsor)
                r.sponsor = opts.sponsor;
            if (opts.dur)
                r.dur = opts.dur;
            if (opts.per)
                r.per = opts.per;
            if (opts.total)
                r.total = opts.total;
            if (opts.motionId)
                r.motionId = opts.motionId;
            return r;
        }
        const nr = make(kind, opts);
        roundsRef(kind).push(nr);
        setActiveId(kind, nr.id);
        return nr;
    }
    function finish(kind, opts = {}) {
        const r = activeRound(kind);
        if (r) {
            r.finished = true;
            r.finishedAt = Date.now();
        }
        const nr = make(kind, {
            dur: r?.dur ?? 120,
            per: r?.per ?? 60,
            total: r?.total ?? 600,
            ...opts,
        });
        roundsRef(kind).push(nr);
        setActiveId(kind, nr.id);
        return nr;
    }
    function remove(kind, id) {
        const list = roundsRef(kind);
        if (list.length <= 1)
            return false;
        const idx = list.findIndex((r) => r.id === id);
        if (idx < 0)
            return false;
        list.splice(idx, 1);
        if (activeIdOf(kind) === id) {
            setActiveId(kind, list[Math.min(idx, list.length - 1)].id);
        }
        return true;
    }
    function addItem(kind, name) {
        const r = activeRound(kind);
        if (!r || r.finished)
            return null;
        if (kind === 'unmod') {
            if (r.participants.some((x) => x.name === name))
                return null;
            const p = { id: uid(), name };
            r.participants.push(p);
            return p;
        }
        const s = { id: uid(), name, spoken: false };
        r.speakers.push(s);
        return s;
    }
    function removeItem(kind, id) {
        const r = activeRound(kind);
        if (!r)
            return;
        if (kind === 'unmod') {
            r.participants = r.participants.filter((x) => x.id !== id);
        }
        else {
            r.speakers = r.speakers.filter((x) => x.id !== id);
            if (r.curId === id)
                r.curId = null;
        }
    }
    function setSpoken(kind, id, spoken) {
        const r = activeRound(kind);
        const s = r?.speakers.find((x) => x.id === id);
        if (s)
            s.spoken = spoken;
    }
    function clearItems(kind) {
        const r = activeRound(kind);
        if (!r)
            return;
        if (kind === 'unmod')
            r.participants = [];
        else {
            r.speakers = [];
            r.curId = null;
        }
    }
    function reorderItems(kind, next) {
        const r = activeRound(kind);
        if (!r)
            return;
        if (kind === 'unmod')
            r.participants = next;
        else
            r.speakers = next;
    }
    function setRoundField(kind, key, value) {
        const r = activeRound(kind);
        if (r)
            r[key] = value;
    }
    /** 当前发言者 */
    function currentSpeaker(r) {
        if (!r || !r.curId)
            return null;
        return r.speakers.find((s) => s.id === r.curId) ?? null;
    }
    /**
     * 下一位发言者：当前发言者之后的第一位未发言者；若其后已无未发言者，回绕到名单开头。
     * 主屏「下一位」与控制台「下一个 / 下一位」共用这一个规则，
     * 否则主屏显示的下一位可能与控制台实际点名的人不一致。
     */
    function nextSpeaker(r) {
        if (!r)
            return null;
        const idx = r.speakers.findIndex((s) => s.id === r.curId);
        if (idx < 0)
            return r.speakers.find((s) => !s.spoken) ?? null;
        for (let i = idx + 1; i < r.speakers.length; i++) {
            if (!r.speakers[i].spoken)
                return r.speakers[i];
        }
        for (let i = 0; i < idx; i++) {
            if (!r.speakers[i].spoken)
                return r.speakers[i];
        }
        return null;
    }
    return {
        gslRounds,
        modRounds,
        unmodRounds,
        activeGsl,
        activeMod,
        activeUnmod,
        roundsRef,
        activeRound,
        items,
        make,
        ensure,
        finish,
        remove,
        addItem,
        removeItem,
        setSpoken,
        clearItems,
        reorderItems,
        setRoundField,
        setActiveId,
        findById,
        currentSpeaker,
        nextSpeaker,
    };
});
