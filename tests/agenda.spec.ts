import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useAgendaStore } from '@/stores/useAgendaStore'

describe('议程表决', () => {
  let agenda: ReturnType<typeof useAgendaStore>
  let seats: ReturnType<typeof useSeatsStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    const conf = useConferenceStore()
    conf.state = createEmptyState()
    seats = useSeatsStore()
    agenda = useAgendaStore()
    seats.bulkSet('present')
  })

  it('安理会规则：需至少 9 个理事国赞成', () => {
    // 8 票赞成 → 未通过
    for (let i = 0; i < 8; i++) agenda.incGslVote('yea', 1)
    expect(agenda.gslVote.yea).toBe(8)
    expect(agenda.gslPassed).toBe(false)

    // 第 9 票 → 通过
    agenda.incGslVote('yea', 1)
    expect(agenda.gslVote.yea).toBe(9)
    expect(agenda.gslPassed).toBe(true)

    agenda.resetGslVote()
    expect(agenda.gslVote.yea).toBe(0)
    expect(agenda.gslPassed).toBe(false)
  })

  it('赞成票达 9 即通过，反对票不构成否决', () => {
    // 9 赞成 + 6 反对 → 仍通过（安理会没有对议程的五常否决）
    for (let i = 0; i < 9; i++) agenda.incGslVote('yea', 1)
    for (let i = 0; i < 6; i++) agenda.incGslVote('nay', 1)
    expect(agenda.gslVote.yea).toBe(9)
    expect(agenda.gslVote.nay).toBe(6)
    expect(agenda.gslPassed).toBe(true)
  })

  it('议程票数不得超过出席理事国总数', () => {
    expect(agenda.gslVoteMax).toBe(15)
    for (let i = 0; i < 30; i++) agenda.incGslVote('yea', 1)
    expect(agenda.gslVote.yea).toBe(15)
    expect(agenda.gslVoteTotal).toBe(15)

    // 已达上限，反对票无法增加
    agenda.incGslVote('nay', 1)
    expect(agenda.gslVote.nay).toBe(0)

    // 减少后可继续投
    agenda.incGslVote('yea', -1)
    agenda.incGslVote('nay', 1)
    expect(agenda.gslVote.nay).toBe(1)
    expect(agenda.gslVoteTotal).toBe(15)
  })

  it('未点名出席时议程表决不可投票', () => {
    seats.bulkSet('reset')
    expect(agenda.gslVoteMax).toBe(0)
    agenda.incGslVote('yea', 1)
    expect(agenda.gslVote.yea).toBe(0)
  })

  it('提案国可设置与重置', () => {
    agenda.setGslSponsor('美国代表团')
    expect(agenda.gslVote.sponsor).toBe('美国代表团')
    agenda.resetGslVote()
    expect(agenda.gslVote.sponsor).toBe('')
  })
})
