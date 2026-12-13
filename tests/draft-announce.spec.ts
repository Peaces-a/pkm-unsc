import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { writeMode } from '@/core/mode'

/* 锁定整份表决的结果动画推送（安理会模式） */

function setup() {
  setActivePinia(createPinia())
  localStorage.clear()
  writeMode('unsc')
  const conf = useConferenceStore()
  conf.state = createEmptyState()
  const seats = useSeatsStore()
  const draft = useDraftStore()
  seats.applyPreset15()
  conf.state.rollcallDone = true
  seats.all.forEach((s) => {
    s.status = 'present'
  })
  const d = draft.addDraft()
  draft.setP5Present(seats.council.map((c) => c.name))
  return { seats, draft, d }
}

/** 投满全部席位 */
function voteAll(draft: ReturnType<typeof useDraftStore>, plan: (i: number) => 'yea' | 'nay' | 'abstain' | 'pass') {
  const d = draft.activeDraft!
  const list = draft.votingSeats
  list.forEach((c, i) => draft.vote(d.id, c.name, plan(i)))
}

describe('安理会 · 整份表决动画推送', () => {
  it('15 票投满且 9 票赞成 → 状态为 pass', () => {
    const { draft } = setup()
    voteAll(draft, (i) => (i < 9 ? 'yea' : 'abstain'))
    const d = draft.activeDraft!
    const s = draft.statsOf(d)
    expect(s.allVoted).toBe(true)
    expect(s.yea).toBe(9)
    // 关键：全投完就应出结果，不能被"第二轮守卫"卡成 pending
    expect(draft.statusOf(d)).toBe('pass')
  })

  it('投满最后一票时推送结果动画', () => {
    const { draft } = setup()
    const d = draft.activeDraft!
    const list = draft.votingSeats
    draft.dismissAnnounce()

    // 先投前 14 票（此时仍 pending）
    list.slice(0, 14).forEach((c, i) => draft.vote(d.id, c.name, i < 9 ? 'yea' : 'abstain'))
    expect(draft.statusOf(d)).toBe('pending')

    // 最后一票 → 出结果 + 推动画
    draft.vote(d.id, list[14].name, 'abstain')
    expect(draft.statsOf(d).allVoted).toBe(true)
    expect(draft.lastAnnounce).not.toBeNull()
    expect(draft.lastAnnounce?.status).toBe('pass')
  })

  it('有人投「过」也直接出结果（不强制第二轮）', () => {
    const { draft } = setup()
    const d = draft.activeDraft!
    const list = draft.votingSeats
    draft.dismissAnnounce()

    list.forEach((c, i) => {
      if (i === 0) draft.vote(d.id, c.name, 'pass')
      else draft.vote(d.id, c.name, i < 10 ? 'yea' : 'abstain')
    })
    const s = draft.statsOf(d)
    expect(s.passCount).toBe(1)
    expect(s.allVoted).toBe(true)
    // 有「过」也不该卡在 pending
    expect(draft.statusOf(d)).toBe('pass')
    expect(draft.lastAnnounce).not.toBeNull()
  })

  it('五常反对 → 动画状态为 veto', () => {
    const { seats, draft } = setup()
    const d = draft.activeDraft!
    const list = draft.votingSeats
    const p5 = seats.council.filter((c) => c.type === 'permanent')
    const vetoName = p5[0].name
    draft.dismissAnnounce()

    list.forEach((c) => draft.vote(d.id, c.name, c.name === vetoName ? 'nay' : 'yea'))
    expect(draft.statusOf(d)).toBe('veto')
    expect(draft.lastAnnounce?.status).toBe('veto')
  })

  it('赞成不足 9 票 → 动画状态为 fail', () => {
    const { draft } = setup()
    const d = draft.activeDraft!
    const list = draft.votingSeats
    draft.dismissAnnounce()

    list.forEach((c, i) => draft.vote(d.id, c.name, i < 8 ? 'yea' : 'abstain'))
    expect(draft.statusOf(d)).toBe('fail')
    expect(draft.lastAnnounce?.status).toBe('fail')
  })
})

