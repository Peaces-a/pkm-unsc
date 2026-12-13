import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState, createSeat } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { useMinutesStore } from '@/stores/useMinutesStore'
import { writeMode } from '@/core/mode'
import { groupKeyOf, buildNavGroups } from '@/router/navGroups'

/* 锁定「二合一」重构里的模式隔离与导航分组缺陷 */

function setup(mode: 'unsc' | 'general') {
  setActivePinia(createPinia())
  localStorage.clear()
  writeMode(mode)
  const conf = useConferenceStore()
  conf.state = createEmptyState()
  const seats = useSeatsStore()
  const draft = useDraftStore()
  seats.applyPreset15()
  conf.state.rollcallDone = true
  seats.all.forEach((s) => { s.status = 'present' })
  return { conf, seats, draft }
}

describe('模式隔离 · 文件表决点名', () => {
  it('通用模式不需要「常任理事国点名」', () => {
    const { draft } = setup('general')
    draft.addDraft()
    // 一进来就该视为已点名，否则每份文件都要对一个不存在的分类点名
    expect(draft.p5RollcallDone).toBe(true)
  })

  it('安理会模式仍必须先完成常任理事国点名', () => {
    const { draft } = setup('unsc')
    draft.addDraft()
    expect(draft.p5RollcallDone).toBe(false)

    draft.setP5Present(draft.rollcallSeats.map((s) => s.name))
    expect(draft.p5RollcallDone).toBe(true)
  })
})

describe('模式隔离 · 纪要结论必须与主屏结论一致', () => {
  it('安理会：8 赞成 7 弃权（未达 9 票）→ 主屏判未通过，纪要也必须是未通过', () => {
    setActivePinia(createPinia())
    localStorage.clear()
    writeMode('unsc')
    const conf = useConferenceStore()
    conf.state = createEmptyState()
    const seats = useSeatsStore()
    const draft = useDraftStore()
    const minutes = useMinutesStore()
    seats.applyPreset15()
    conf.state.rollcallDone = true
    seats.all.forEach((s) => { s.status = 'present' })

    const d = draft.activeDraft!
    draft.setP5Present(draft.rollcallSeats.map((s) => s.name))
    const names = draft.votingSeats.map((s) => s.name)
    // 8 赞成 + 7 弃权，无否决 → 9 票门槛未达
    names.forEach((n, i) => draft.vote(d.id, n, i < 8 ? 'yea' : 'abstain'))

    expect(draft.statusOf(d)).toBe('fail')
    const titles = minutes.minutes.filter((m) => m.type === 'draft').map((m) => m.title)
    expect(titles.some((t) => t.includes('未通过'))).toBe(true)
    // 绝不能出现「通过」这种与主屏矛盾的结论
    expect(titles.some((t) => t.includes('· 通过'))).toBe(false)
  })

  it('安理会：10 赞成 5 弃权 → 主屏与纪要都判通过', () => {
    setActivePinia(createPinia())
    localStorage.clear()
    writeMode('unsc')
    const conf = useConferenceStore()
    conf.state = createEmptyState()
    const seats = useSeatsStore()
    const draft = useDraftStore()
    const minutes = useMinutesStore()
    seats.applyPreset15()
    conf.state.rollcallDone = true
    seats.all.forEach((s) => { s.status = 'present' })

    const d = draft.activeDraft!
    draft.setP5Present(draft.rollcallSeats.map((s) => s.name))
    const names = draft.votingSeats.map((s) => s.name)
    names.forEach((n, i) => draft.vote(d.id, n, i < 10 ? 'yea' : 'abstain'))

    expect(draft.statusOf(d)).toBe('pass')
    const titles = minutes.minutes.filter((m) => m.type === 'draft').map((m) => m.title)
    expect(titles.some((t) => t.includes('· 通过'))).toBe(true)
  })
})

describe('模式隔离 · 「其他」席位只属于通用模式', () => {
  /** 构造 5 常任 + 5 非常任 + 5 其他 的席位表 */
  function buildMixedSeats(mode: 'unsc' | 'general') {
    setActivePinia(createPinia())
    localStorage.clear()
    writeMode(mode)
    const conf = useConferenceStore()
    conf.state = createEmptyState()
    const seats = useSeatsStore()
    seats.all.forEach((s) => { s.selected = false })
    seats.all.length = 0
    for (let i = 0; i < 5; i++) seats.all.push(createSeat('常任' + i, 'permanent'))
    for (let i = 0; i < 5; i++) seats.all.push(createSeat('非常任' + i, 'member'))
    for (let i = 0; i < 5; i++) seats.all.push(createSeat('其他' + i, 'other'))
    conf.state.rollcallDone = true
    seats.all.forEach((s) => { s.status = 'present' })
    return seats
  }

  it('安理会模式：「其他」不计入理事国，不污染 9 票门槛与法定人数', () => {
    const seats = buildMixedSeats('unsc')
    expect(seats.council.length).toBe(10)
    expect(seats.attendStats.councilAttend).toBe(10)
    expect(seats.attendStats.councilExpected).toBe(10)
    expect(seats.stats.councilTotal).toBe(10)
  })

  it('通用模式：「其他」计入理事国', () => {
    const seats = buildMixedSeats('general')
    expect(seats.council.length).toBe(15)
    expect(seats.attendStats.councilAttend).toBe(15)
    expect(seats.stats.councilTotal).toBe(15)
  })
})

describe('导航分组 · 路径段匹配', () => {
  it('控制台各页归属「会议控制」，不被 /control 抢走', () => {
    const cases = ['/control/rollcall', '/control/gsl', '/control/mod', '/control/draft', '/control/timer']
    for (const p of cases) {
      expect(groupKeyOf(p)).toBe('control')
    }
    // 别名写法同样归到 control
    for (const p of ['/rollcall', '/gsl', '/draft', '/timer']) {
      expect(groupKeyOf(p)).toBe('control')
    }
  })

  it('其余分组归属正确', () => {
    expect(groupKeyOf('/setup')).toBe('prep')
    expect(groupKeyOf('/data')).toBe('prep')
    expect(groupKeyOf('/minutes')).toBe('tools')
    expect(groupKeyOf('/thanks')).toBe('tools')
    expect(groupKeyOf('/control')).toBe('display')
  })

  it('按路径段匹配，不做裸字符串前缀', () => {
    expect(groupKeyOf('/minutely')).toBeNull()
    expect(groupKeyOf('/setup-x')).toBeNull()
    expect(groupKeyOf('/drafting')).toBeNull()
  })

  it('前缀更长者优先，/game/2048 不被 /game 抢走', () => {
    expect(groupKeyOf('/game')).toBe('tools')
    expect(groupKeyOf('/game/2048')).toBe('tools')
  })
})

describe('模式隔离 · /motion 路由', () => {
  it('通用模式没有「动议与表决」导航项，安理会模式有', () => {
    writeMode('general')
    const gen = buildNavGroups().flatMap((g) => g.items.map((i) => i.route))
    expect(gen).not.toContain('/motion')

    writeMode('unsc')
    const unsc = buildNavGroups().flatMap((g) => g.items.map((i) => i.route))
    expect(unsc).toContain('/motion')
  })
})

describe('导航分组 · 随模式变化', () => {
  it('通用模式下「动议与表决」不在任何分组里', () => {
    writeMode('general')
    // 该页在通用模式会被重定向到文件表决，因此不应出现在导航中
    expect(groupKeyOf('/motion')).not.toBe('control')
  })
})
