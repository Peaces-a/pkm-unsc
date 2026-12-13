import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useAgendaStore } from '@/stores/useAgendaStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { writeMode } from '@/core/mode'

/* 锁定安理会两处核心规则：议程表决 9 票门槛、文件表决 9 票 + 五常否决 */

function setup(mode: 'unsc' | 'general') {
  setActivePinia(createPinia())
  localStorage.clear()
  writeMode(mode)
  const conf = useConferenceStore()
  conf.state = createEmptyState()
  const seats = useSeatsStore()
  const agenda = useAgendaStore()
  const draft = useDraftStore()
  seats.applyPreset15()
  conf.state.rollcallDone = true
  seats.all.forEach((s) => {
    s.status = 'present'
  })
  return { conf, seats, agenda, draft }
}

describe('安理会规则 · 议程表决（正式辩论）', () => {
  it('8 票赞成 → 未通过', () => {
    const { agenda } = setup('unsc')
    for (let i = 0; i < 8; i++) agenda.incGslVote('yea', 1)
    expect(agenda.gslPassed).toBe(false)
  })

  it('9 票赞成 → 通过', () => {
    const { agenda } = setup('unsc')
    for (let i = 0; i < 9; i++) agenda.incGslVote('yea', 1)
    expect(agenda.gslPassed).toBe(true)
  })

  it('9 赞成 + 6 反对 → 仍通过（议程无五常否决）', () => {
    const { agenda } = setup('unsc')
    for (let i = 0; i < 9; i++) agenda.incGslVote('yea', 1)
    for (let i = 0; i < 6; i++) agenda.incGslVote('nay', 1)
    expect(agenda.gslPassed).toBe(true)
  })
})

describe('安理会规则 · 文件表决', () => {
  it('8 票赞成 → 未通过（需 9 票）', () => {
    const { seats, draft } = setup('unsc')
    const d = draft.addDraft()
    // 点名「全部出席」：常任 + 非常任都参与投票
    draft.setP5Present(seats.council.map((c) => c.name))
    const list = draft.votingSeats
    expect(list.length).toBe(15)
    // 前 8 个赞成，其余弃权
    list.forEach((c, i) => draft.vote(d.id, c.name, i < 8 ? 'yea' : 'abstain'))
    const s = draft.statsOf(d)
    expect(s.allVoted).toBe(true)
    expect(s.yea).toBe(8)
    expect(draft.statusOf(d)).toBe('fail')
  })

  it('9 票赞成且无五常反对 → 通过', () => {
    const { seats, draft } = setup('unsc')
    const d = draft.addDraft()
    // 点名「全部出席」：常任 + 非常任都参与投票
    draft.setP5Present(seats.council.map((c) => c.name))
    const list = draft.votingSeats
    expect(list.length).toBe(15)
    list.forEach((c, i) => draft.vote(d.id, c.name, i < 9 ? 'yea' : 'abstain'))
    expect(draft.statsOf(d).yea).toBe(9)
    expect(draft.statusOf(d)).toBe('pass')
  })

  it('14 赞成但五常之一反对 → 被否决', () => {
    const { seats, draft } = setup('unsc')
    const d = draft.addDraft()
    // 点名「全部出席」：常任 + 非常任都参与投票
    draft.setP5Present(seats.council.map((c) => c.name))
    const p5 = seats.council.filter((c) => c.type === 'permanent')
    const list = draft.votingSeats
    const vetoName = p5[0].name
    list.forEach((c) => draft.vote(d.id, c.name, c.name === vetoName ? 'nay' : 'yea'))
    const s = draft.statsOf(d)
    expect(s.yea).toBeGreaterThanOrEqual(9)
    expect(s.vetoed).toBe(true)
    expect(draft.statusOf(d)).toBe('veto')
  })
})

