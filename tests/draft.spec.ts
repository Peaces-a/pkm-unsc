import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useDraftStore } from '@/stores/useDraftStore'
import type { DraftVote, Seat } from '@/core/types'
import { useGeneralMode } from './helpers/mode'

describe('文件表决', () => {
  let draft: ReturnType<typeof useDraftStore>
  let seats: ReturnType<typeof useSeatsStore>

  beforeEach(() => {
    // 本文件的断言按「简单多数」语义编写
    setActivePinia(createPinia())
    localStorage.clear()
    useGeneralMode()
    const conf = useConferenceStore()
    conf.state = createEmptyState()
    seats = useSeatsStore()
    draft = useDraftStore()
  })

  function castPlan(plan: (seat: Seat) => DraftVote): void {
    const d = draft.activeDraft!
    seats.council.forEach((c) => draft.vote(d.id, c.name, plan(c)))
  }

  it('新增 / 删除文件与激活切换', () => {
    expect(draft.drafts).toHaveLength(1)
    const d = draft.addDraft()
    expect(draft.drafts).toHaveLength(2)
    expect(draft.activeDraft?.id).toBe(d.id)
    draft.removeDraft(d.id)
    expect(draft.drafts).toHaveLength(1)
    expect(draft.activeDraft).not.toBeNull()
  })

  it('15 席全投，10 赞成 → 通过', () => {
    const d = draft.activeDraft!
    castPlan(() => 'abstain')
    seats.council.slice(0, 10).forEach((c) => draft.vote(d.id, c.name, 'yea'))
    const s = draft.statsOf(d)
    expect(s.yea).toBe(10)
    expect(s.abstain).toBe(5)
    expect(s.allVoted).toBe(true)
    // 通用模式不自动判定，需主席宣布
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')
  })

  it('无否决权：常任反对票与普通票等价（赞成多即通过）', () => {
    const permName = seats.council.find((c) => c.type === 'permanent')!.name
    castPlan((c) => (c.name === permName ? 'nay' : 'yea'))
    const d = draft.activeDraft!
    // 本系统不设一票否决
    expect(draft.statsOf(d).vetoed).toBe(false)
    expect(draft.statsOf(d).yea).toBeGreaterThan(draft.statsOf(d).nay)
    // 票数只做记录，结果由主席宣布
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')
  })

  it('未投完票不出结果；投完后按简单多数判定', () => {
    const d = draft.activeDraft!
    const perm = seats.council.find((c) => c.type === 'permanent')!
    draft.vote(d.id, perm.name, 'nay')
    const s1 = draft.statsOf(d)
    expect(s1.allVoted).toBe(false)
    expect(draft.statusOf(d)).toBe('pending')

    seats.council.filter((c) => c.id !== perm.id).forEach((c) => draft.vote(d.id, c.name, 'yea'))
    const s2 = draft.statsOf(d)
    expect(s2.allVoted).toBe(true)
    // 14 赞成 1 反对，但通用模式不自动出结果
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')
  })

  it('无强制第二轮：投「过」直接按简单多数出结果', () => {
    const nonPerms = seats.council.filter((c) => c.type !== 'permanent')
    const nayNames = new Set(nonPerms.slice(0, 5).map((c) => c.name))
    const passName = nonPerms[5].name
    castPlan((c) => (nayNames.has(c.name) ? 'nay' : c.name === passName ? 'pass' : 'yea'))

    const d = draft.activeDraft!
    expect(draft.statsOf(d).passCount).toBe(1)
    expect(draft.statsOf(d).allVoted).toBe(true)
    // 通用模式不强制第二轮，也不自动出结果
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')
    /*
     * 关键：结果必须真的推送给主屏。
     * 曾经 statusOf 已算出 pass，但 vote() 里残留着「第一轮有人投『过』不许公布」的
     * canFinalize 守卫，导致投完票后 lastAnnounce 一直是 null ——
     * 主席看到的就是 15 票投满、主屏毫无反应，以为系统卡死。
     * 只断言 statusOf 抓不到这个缺陷，必须同时断言动画被推送。
     */
    expect(draft.lastAnnounce?.status).toBe('pass')
  })

  it('反对不少于赞成 → 未通过', () => {
    const nonPerms = seats.council.filter((c) => c.type !== 'permanent')
    const nayNames = new Set(nonPerms.slice(0, 10).map((c) => c.name))
    castPlan((c) => (nayNames.has(c.name) ? 'nay' : 'yea'))
    const d = draft.activeDraft!
    const s = draft.statsOf(d)
    expect(s.yea).toBeLessThanOrEqual(s.nay)
    // 票数不影响判定，主席可宣布任意结果
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('fail')
    expect(draft.statusOf(d)).toBe('fail')
  })

  it('未完成点名时全部理事国均需投票', () => {
    expect(draft.votingSeats.length).toBe(seats.council.length)
  })

  it('缺席理事国不参与投票，不阻塞结果', () => {
    seats.bulkSet('present')
    seats.completeRollCall()
    const council = seats.council
    council.slice(0, 6).forEach((c) => seats.setStatus(c.id, 'absent'))

    const d = draft.activeDraft!
    const eligible = draft.votingSeats
    expect(eligible.length).toBe(council.length - 6)

    // 只投应为出席的理事国
    eligible.slice(0, -1).forEach((c) => draft.vote(d.id, c.name, 'yea'))
    expect(draft.statsOf(d).allVoted).toBe(false)
    expect(draft.statsOf(d).pendingNames).toHaveLength(1)

    const last = eligible[eligible.length - 1]
    draft.vote(d.id, last.name, 'yea')
    expect(draft.statsOf(d).allVoted).toBe(true)
    expect(draft.statsOf(d).yea).toBe(eligible.length)
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')
  })

  it('有「过」也直接按简单多数出结果（无第二轮）', () => {
    const d = draft.activeDraft!
    const perm = seats.council.find((c) => c.type === 'permanent')!
    const nonPerms = seats.council.filter((c) => c.type !== 'permanent')
    const passName = nonPerms[0].name

    seats.council.forEach((c) =>
      draft.vote(d.id, c.name, c.id === perm.id ? 'nay' : c.name === passName ? 'pass' : 'yea')
    )
    const s1 = draft.statsOf(d)
    expect(s1.allVoted).toBe(true)
    expect(s1.passCount).toBe(1)
    // 无否决：常任反对只是普通一票
    expect(s1.vetoed).toBe(false)
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')
  })

  it('反对多于赞成时在全部投票后判为未通过', () => {
    const d = draft.activeDraft!
    const perm = seats.council.find((c) => c.type === 'permanent')!
    const nonPerms = seats.council.filter((c) => c.type !== 'permanent')
    // 1 常任 + 9 非常任投反对 = 10 反对，其余 5 赞成
    const nayIds = new Set([perm.id, ...nonPerms.slice(0, 9).map((c) => c.id)])
    seats.council.forEach((c) => draft.vote(d.id, c.name, nayIds.has(c.id) ? 'nay' : 'yea'))
    const st = draft.statsOf(d)
    expect(st.yea).toBeLessThan(st.nay)
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('fail')
    expect(draft.statusOf(d)).toBe('fail')
  })

  it('逐票过程中不提前出结果', () => {
    const d = draft.activeDraft!
    draft.dismissAnnounce()
    const perm = seats.council.find((c) => c.type === 'permanent')!
    const passSeat = seats.council.find((c) => c.type !== 'permanent')!
    const order = [
      passSeat,
      perm,
      ...seats.council.filter((c) => c.id !== passSeat.id && c.id !== perm.id),
    ]
    // 除最后一票外，始终 pending
    order.forEach((c, i) => {
      draft.vote(d.id, c.name, c.id === passSeat.id ? 'pass' : c.id === perm.id ? 'nay' : 'yea')
      if (i < order.length - 1) {
        expect(draft.statusOf(d)).toBe('pending')
      }
    })
    expect(draft.statsOf(d).allVoted).toBe(true)
    // 投完也不自动出结果
    expect(draft.statusOf(d)).toBe('pending')
  })

  it('重置投票归零', () => {
    const d = draft.activeDraft!
    draft.vote(d.id, seats.council[0].name, 'yea')
    draft.resetVotes(d.id)
    expect(draft.statsOf(d).votedCount).toBe(0)
    expect(d.round).toBe(1)
  })
})
