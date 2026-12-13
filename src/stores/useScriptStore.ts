/* ============================================================
 * 主席话术库：分类 / 搜索 / 标签 / 收藏 / 最近使用 / 变量替换
 * ============================================================ */
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { ScriptCategory, ScriptItem } from '../core/types'
import { SCRIPTS, SCRIPT_VARIABLES, type ScriptVariable } from '../data/scripts'
import { useConferenceStore } from './useConferenceStore'
import { useDraftStore } from './useDraftStore'

const RECENT_MAX = 20

export const useScriptStore = defineStore('script', () => {
  const conference = useConferenceStore()
  const draft = useDraftStore()

  const search = ref('')
  const category = ref<ScriptCategory | 'all' | 'favorites' | 'recent'>('all')
  const activeTags = ref<string[]>([])
  const variables = ref<Record<ScriptVariable, string>>({
    国家: '',
    时长: '',
    票数: '',
    议题: '',
    文件: '',
    提案国: '',
  })

  const items = computed<ScriptItem[]>(() => [...SCRIPTS, ...conference.state.scripts.custom])
  const favorites = computed<string[]>(() => conference.state.scripts.favorites)
  const recent = computed<string[]>(() => conference.state.scripts.recent)

  const allTags = computed(() => {
    const set = new Set<string>()
    items.value.forEach((i) => i.tags.forEach((t) => set.add(t)))
    return Array.from(set)
  })

  const filtered = computed(() => {
    const q = search.value.trim().toLowerCase()
    let list = items.value
    const c = category.value
    if (c === 'favorites') list = list.filter((i) => favorites.value.includes(i.id))
    else if (c === 'recent')
      list = recent.value
        .map((id) => list.find((i) => i.id === id))
        .filter((i): i is ScriptItem => !!i)
    else if (c !== 'all') list = list.filter((i) => i.category === c)

    if (activeTags.value.length) {
      list = list.filter((i) => activeTags.value.every((t) => i.tags.includes(t)))
    }
    if (q) {
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.lines.some((l) => l.toLowerCase().includes(q)) ||
          i.tags.some((t) => t.toLowerCase().includes(q))
      )
    }
    return list
  })

  function countByCategory(cat: ScriptCategory): number {
    return items.value.filter((i) => i.category === cat).length
  }

  function byId(id: string): ScriptItem | undefined {
    return items.value.find((i) => i.id === id)
  }

  function toggleFavorite(id: string): void {
    const list = conference.state.scripts.favorites
    const idx = list.indexOf(id)
    if (idx >= 0) list.splice(idx, 1)
    else list.unshift(id)
  }

  function isFavorite(id: string): boolean {
    return favorites.value.includes(id)
  }

  function markUsed(id: string): void {
    const list = conference.state.scripts.recent
    const idx = list.indexOf(id)
    if (idx >= 0) list.splice(idx, 1)
    list.unshift(id)
    if (list.length > RECENT_MAX) list.length = RECENT_MAX
  }

  function toggleTag(tag: string): void {
    const list = activeTags.value
    const idx = list.indexOf(tag)
    if (idx >= 0) list.splice(idx, 1)
    else list.push(tag)
  }

  function setDefaultVariables(): void {
    variables.value.议题 = variables.value.议题 || conference.state.topic
    variables.value.文件 = variables.value.文件 || draft.activeDraft?.name || ''
    variables.value.提案国 = variables.value.提案国 || conference.state.gslVote.sponsor
  }

  /** 将 {变量} 替换为当前值（未填写的保留占位符） */
  function resolve(text: string): string {
    return text.replace(/\{([^}]+)\}/g, (m, name: string) => {
      const v = (variables.value as Record<string, string>)[name]
      return v ? v : m
    })
  }

  function resolveItem(item: ScriptItem): string {
    return [resolve(item.title), ...item.lines.map(resolve)].join('\n')
  }

  function addCustom(item: Omit<ScriptItem, 'id'>): ScriptItem {
    const created: ScriptItem = { ...item, id: `custom-${Date.now().toString(36)}` }
    conference.state.scripts.custom.push(created)
    return created
  }

  function removeCustom(id: string): void {
    conference.state.scripts.custom = conference.state.scripts.custom.filter((i) => i.id !== id)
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
  }
})
