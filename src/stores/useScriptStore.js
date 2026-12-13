/* ============================================================
 * 主席话术库：分类 / 搜索 / 标签 / 收藏 / 最近使用 / 变量替换
 * ============================================================ */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { SCRIPTS, SCRIPT_VARIABLES } from '../data/scripts';
import { useConferenceStore } from './useConferenceStore';
import { useDraftStore } from './useDraftStore';
const RECENT_MAX = 20;
export const useScriptStore = defineStore('script', () => {
    const conference = useConferenceStore();
    const draft = useDraftStore();
    const search = ref('');
    const category = ref('all');
    const activeTags = ref([]);
    const variables = ref({
        国家: '',
        时长: '',
        票数: '',
        议题: '',
        文件: '',
        提案国: '',
    });
    const items = computed(() => [...SCRIPTS, ...conference.state.scripts.custom]);
    const favorites = computed(() => conference.state.scripts.favorites);
    const recent = computed(() => conference.state.scripts.recent);
    const allTags = computed(() => {
        const set = new Set();
        items.value.forEach((i) => i.tags.forEach((t) => set.add(t)));
        return Array.from(set);
    });
    const filtered = computed(() => {
        const q = search.value.trim().toLowerCase();
        let list = items.value;
        const c = category.value;
        if (c === 'favorites')
            list = list.filter((i) => favorites.value.includes(i.id));
        else if (c === 'recent')
            list = recent.value
                .map((id) => list.find((i) => i.id === id))
                .filter((i) => !!i);
        else if (c !== 'all')
            list = list.filter((i) => i.category === c);
        if (activeTags.value.length) {
            list = list.filter((i) => activeTags.value.every((t) => i.tags.includes(t)));
        }
        if (q) {
            list = list.filter((i) => i.title.toLowerCase().includes(q) ||
                i.lines.some((l) => l.toLowerCase().includes(q)) ||
                i.tags.some((t) => t.toLowerCase().includes(q)));
        }
        return list;
    });
    function countByCategory(cat) {
        return items.value.filter((i) => i.category === cat).length;
    }
    function byId(id) {
        return items.value.find((i) => i.id === id);
    }
    function toggleFavorite(id) {
        const list = conference.state.scripts.favorites;
        const idx = list.indexOf(id);
        if (idx >= 0)
            list.splice(idx, 1);
        else
            list.unshift(id);
    }
    function isFavorite(id) {
        return favorites.value.includes(id);
    }
    function markUsed(id) {
        const list = conference.state.scripts.recent;
        const idx = list.indexOf(id);
        if (idx >= 0)
            list.splice(idx, 1);
        list.unshift(id);
        if (list.length > RECENT_MAX)
            list.length = RECENT_MAX;
    }
    function toggleTag(tag) {
        const list = activeTags.value;
        const idx = list.indexOf(tag);
        if (idx >= 0)
            list.splice(idx, 1);
        else
            list.push(tag);
    }
    function setDefaultVariables() {
        variables.value.议题 = variables.value.议题 || conference.state.topic;
        variables.value.文件 = variables.value.文件 || draft.activeDraft?.name || '';
        variables.value.提案国 = variables.value.提案国 || conference.state.gslVote.sponsor;
    }
    /** 将 {变量} 替换为当前值（未填写的保留占位符） */
    function resolve(text) {
        return text.replace(/\{([^}]+)\}/g, (m, name) => {
            const v = variables.value[name];
            return v ? v : m;
        });
    }
    function resolveItem(item) {
        return [resolve(item.title), ...item.lines.map(resolve)].join('\n');
    }
    function addCustom(item) {
        const created = { ...item, id: `custom-${Date.now().toString(36)}` };
        conference.state.scripts.custom.push(created);
        return created;
    }
    function removeCustom(id) {
        conference.state.scripts.custom = conference.state.scripts.custom.filter((i) => i.id !== id);
    }
    return {
        search,
        category,
        activeTags,
        variables,
        variableNames: SCRIPT_VARIABLES,
        items,
        favorites,
        recent,
        allTags,
        filtered,
        countByCategory,
        byId,
        toggleFavorite,
        isFavorite,
        markUsed,
        toggleTag,
        setDefaultVariables,
        resolve,
        resolveItem,
        addCustom,
        removeCustom,
    };
});
