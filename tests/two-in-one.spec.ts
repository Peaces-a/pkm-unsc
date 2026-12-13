import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { writeMode } from '@/core/mode'

/* 二合一：同一套代码在两种模式下的判定差异 */

/** @param mode 会议模式，必须在 localStorage.clear() 之后写入 */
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
  seats.all.forEach((s) => {
    s.status = 'present'
  })
  return { conf, seats, draft }
}

describe('二合一 · 安理会模式', () => {
  it('五常反对 → 一票否决', () => {
    const { seats, draft } = setup('unsc')
    const d = draft.activeDraft!
    const perm = seats.council.find((c) => c.type === 'permanent')!
    seats.council.forEach((c) => draft.vote(d.id, c.name, c.id === perm.id ? 'nay' : 'yea'))
    expect(draft.statsOf(d).vetoed).toBe(true)
    expect(draft.statusOf(d)).toBe('veto')
  })

  it('赞成 8 票（不足 9）→ 未通过', () => {
    const { seats, draft } = setup('unsc')
    const d = draft.activeDraft!
    const nonPerms = seats.council.filter((c) => c.type !== 'permanent')
    const nayIds = new Set(nonPerms.slice(0, 7).map((c) => c.id))
    seats.council.forEach((c) => draft.vote(d.id, c.name, nayIds.has(c.id) ? 'nay' : 'yea'))
    const s = draft.statsOf(d)
    expect(s.allVoted).toBe(true)
    expect(s.yea).toBe(8)
    expect(draft.statusOf(d)).toBe('fail')
  })

  it('赞成 9 票且无五常反对 → 通过', () => {
    const { seats, draft } = setup('unsc')
    const d = draft.activeDraft!
    let i = 0
    seats.council.forEach((c) => draft.vote(d.id, c.name, i++ < 9 ? 'yea' : 'abstain'))
    const st = draft.statsOf(d)
    expect(st.allVoted).toBe(true)
    expect(st.yea).toBe(9)
    expect(draft.statusOf(d)).toBe('pass')
  })
})

describe('二合一 · 通用模式', () => {
  it('无否决权：常任反对只是普通一票', () => {
    const { seats, draft } = setup('general')
    const d = draft.activeDraft!
    const perm = seats.council.find((c) => c.type === 'permanent')!
    seats.council.forEach((c) => draft.vote(d.id, c.name, c.id === perm.id ? 'nay' : 'yea'))
    expect(draft.statsOf(d).vetoed).toBe(false)
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')
  })

  it('无 9 票门槛：赞成 3 反对 2 即通过', () => {
    const { seats, draft } = setup('general')
    const d = draft.activeDraft!
    let i = 0
    seats.council.forEach((c) => {
      const n = i++
      draft.vote(d.id, c.name, n < 3 ? 'yea' : n < 5 ? 'nay' : 'abstain')
    })
    const s = draft.statsOf(d)
    expect(s.allVoted).toBe(true)
    expect(s.yea).toBe(3)
    expect(s.nay).toBe(2)
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')
  })
})

