import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useScriptStore } from '@/stores/useScriptStore'
import { SCRIPTS } from '@/data/scripts'

describe('主席话术库', () => {
  let script: ReturnType<typeof useScriptStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    const conf = useConferenceStore()
    conf.state = createEmptyState()
    script = useScriptStore()
  })

  it('内置话术分类与数量', () => {
    expect(script.items.length).toBe(SCRIPTS.length)
    expect(script.countByCategory('rollcall')).toBe(2)
    expect(script.countByCategory('draft')).toBe(5)
    expect(script.countByCategory('common')).toBeGreaterThan(0)
  })

  it('变量替换：填写则替换，未填写保留占位符', () => {
    script.variables.国家 = '中国'
    expect(script.resolve('{国家} 代表')).toBe('中国 代表')
    expect(script.resolve('尊敬的 {国家}')).toBe('尊敬的 中国')
    expect(script.resolve('时长 {时长}')).toBe('时长 {时长}')
  })

  it('resolveItem 拼接标题与正文', () => {
    script.variables.国家 = '美国'
    const item = script.items.find((i) => i.id === 'rollcall-call')!
    const text = script.resolveItem(item)
    expect(text.startsWith('点出代表')).toBe(true)
    expect(text).toContain('美国')
  })

  it('默认变量取自会议与当前文件', () => {
    const conf = useConferenceStore()
    conf.state.topic = '中东局势'
    conf.state.gslVote.sponsor = '法国'
    script.setDefaultVariables()
    expect(script.variables.议题).toBe('中东局势')
    expect(script.variables.提案国).toBe('法国')
    expect(script.variables.文件).toBe(conf.state.drafts[0].name)
  })

  it('收藏切换与最近使用', () => {
    script.toggleFavorite('mod-speaking')
    expect(script.isFavorite('mod-speaking')).toBe(true)
    script.toggleFavorite('mod-speaking')
    expect(script.isFavorite('mod-speaking')).toBe(false)

    script.markUsed('a')
    script.markUsed('b')
    script.markUsed('a')
    expect(script.recent[0]).toBe('a')
    expect(script.recent).toHaveLength(2)
  })

  it('分类 / 搜索 / 标签筛选', () => {
    script.category = 'mod'
    expect(script.filtered.every((i) => i.category === 'mod')).toBe(true)

    script.category = 'all'
    script.search = '议程'
    expect(script.filtered.length).toBeGreaterThan(0)

    script.search = ''
    script.activeTags = ['表决']
    expect(script.filtered.every((i) => i.tags.includes('表决'))).toBe(true)
  })
})
