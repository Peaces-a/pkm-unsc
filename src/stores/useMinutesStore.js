/* ============================================================
 * 会议纪要（迁移自旧版 addMinute / renderMinutes / renderSpeechStats）
 * ============================================================ */
import { computed } from 'vue';
import { defineStore } from 'pinia';
import { uid } from '../core/utils';
import { useConferenceStore } from './useConferenceStore';
const MAX_MINUTES = 5000;
export const useMinutesStore = defineStore('minutes', () => {
    const conference = useConferenceStore();
    const minutes = computed(() => conference.state.minutes);
    const counts = computed(() => {
        const c = { total: minutes.value.length, speech: 0, motion: 0, draft: 0 };
        for (const m of minutes.value) {
            if (m.type === 'speech')
                c.speech++;
            else if (m.type === 'motion')
                c.motion++;
            else if (m.type === 'draft')
                c.draft++;
        }
        return c;
    });
    /**
     * 发言次数统计。
     * 「发言时间到」也会写一条 speech 纪要，但它不是一次独立发言，
     * 否则每个代表都会被统计成 2 次（起草 1 条 + 超时提示 1 条）。
     */
    const speechStats = computed(() => {
        const stats = {};
        for (const m of minutes.value) {
            if (m.type !== 'speech')
                continue;
            if (m.title.includes('发言时间到'))
                continue;
            const name = m.meta?.speaker || m.title.split(' · ')[0]?.trim();
            if (!name)
                continue;
            stats[name] = (stats[name] || 0) + 1;
        }
        return Object.entries(stats)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);
    });
    function addMinute(type, title, detail = '', meta = null) {
        const m = { id: uid(), ts: Date.now(), type, title, detail, meta };
        minutes.value.unshift(m);
        if (minutes.value.length > MAX_MINUTES)
            minutes.value.length = MAX_MINUTES;
        return m;
    }
    function removeMinute(id) {
        conference.state.minutes = minutes.value.filter((m) => m.id !== id);
    }
    function clear() {
        conference.state.minutes = [];
    }
    function filtered(type) {
        return type === 'all' ? minutes.value : minutes.value.filter((m) => m.type === type);
    }
    return { minutes, counts, speechStats, addMinute, removeMinute, clear, filtered };
});
