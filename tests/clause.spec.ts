import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useDraftStore } from '@/stores/useDraftStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useGeneralMode } from './helpers/mode'

function setup() {
  // 本文件的断言按「简单多数」语义编写
  setActivePinia(createPinia())
  localStorage.clear()
  // 必须在 clear 之后设置模式，否则会被清掉
  useGeneralMode()
  const seats = useSeatsStore()
  const draft = useDraftStore()
  const conf = useConferenceStore()
  seats.applyPreset15()
  conf.state.rollcallDone = true
  seats.all.forEach((s) => { s.status = 'present' })
  return { seats, draft, conf }
}

const ALL = [
  '中国', '法国', '俄罗斯', '英国', '美国',
  '澳大利亚', '巴西', '加拿大', '埃及', '德国',
  '印度', '日本', '肯尼亚', '尼日利亚', '南非',
]

describe('逐条表决', () => {
  it('点名范围覆盖常任 + 非常任', () => {
    const { draft } = setup()
    const d = draft.addDraft()
    expect(draft.p5Seats.length).toBe(5)
    expect(draft.memberSeats.length).toBe(10)
    expect(draft.rollcallSeats.length).toBe(15)
    void d
  })

  it('点名后投票成员为 15 个理事国', () => {
    const { draft } = setup()
    draft.addDraft()
    draft.setP5Present(ALL)
    // 注意：p5Present 是草案对象上的字段，要经 activeDraft 读取才是响应式值
    expect(draft.activeDraft?.p5Present?.length).toBe(5)
    expect(draft.activeDraft?.memberPresent?.length).toBe(10)
    expect(draft.votingMembers.length).toBe(15)
  })

  it('缺席国家不进入点名名单', () => {
    const { seats, draft } = setup()
    seats.all.find((s) => s.name === '法国')!.status = 'absent'
    draft.addDraft()
    expect(draft.p5Seats.map((s) => s.name)).not.toContain('法国')
    expect(draft.rollcallSeats.length).toBe(14)
  })

  it('生成条款 → 逐条表决 → 自动进入下一条 → 总结论', () => {
    const { draft } = setup()
    const d = draft.addDraft()
    draft.setP5Present(ALL)
    draft.initClauses(3)
    expect(d.clauses?.length).toBe(3)
    expect(d.voteMode).toBe('clause')

    // 第 1 条：全部赞成
    const c1 = draft.activeClause!
    for (const n of ALL) draft.voteClause(c1.id, n, 'yea')
    expect(draft.clauseStats(c1).allVoted).toBe(true)
    // 通用模式：单条结果也由主席宣布
    expect(draft.clauseStatus(c1)).toBe('pending')
    draft.setClauseResult(c1.id, 'pass')
    expect(draft.clauseStatus(c1)).toBe('pass')

    expect(draft.finishClause().hasNext).toBe(true)
    expect(draft.activeClause?.index).toBe(2)

    // 第 2 条：全部反对 → 未获通过（无否决）
    const c2 = draft.activeClause!
    for (const n of ALL) draft.voteClause(c2.id, n, 'nay')
    expect(draft.clauseStatus(c2)).toBe('pending')
    draft.setClauseResult(c2.id, 'fail')
    expect(draft.clauseStatus(c2)).toBe('fail')
    expect(draft.finishClause().hasNext).toBe(true)
    expect(draft.activeClause?.index).toBe(3)

    // 第 3 条：赞成 8 · 弃权 7 → 赞成多于反对，通过
    const c3 = draft.activeClause!
    ALL.slice(0, 8).forEach((n) => draft.voteClause(c3.id, n, 'yea'))
    ALL.slice(8).forEach((n) => draft.voteClause(c3.id, n, 'abstain'))
    expect(draft.clauseStatus(c3)).toBe('pending')
    draft.setClauseResult(c3.id, 'pass')
    expect(draft.clauseStatus(c3)).toBe('pass')

    expect(draft.finishClause().hasNext).toBe(false)
    const sum = draft.clauseSummary!
    expect(sum.allDone).toBe(true)
    expect(sum.passed).toEqual([1, 3])
    expect(sum.vetoed).toEqual([])
    expect(sum.failed).toEqual([2])
  })

  it('无否决权：常任反对只是普通一票', () => {
    const { draft } = setup()
    draft.addDraft()
    draft.setP5Present(ALL)
    draft.initClauses(1)
    const c = draft.activeClause!
    ALL.forEach((n) => draft.voteClause(c.id, n, 'yea'))
    draft.voteClause(c.id, '中国', 'nay')
    // 票数不自动判定
    expect(draft.clauseStatus(c)).toBe('pending')
    draft.setClauseResult(c.id, 'pass')
    expect(draft.clauseStatus(c)).toBe('pass')
  })

  it('已完成的条款不再接受投票', () => {
    const { draft } = setup()
    draft.addDraft()
    draft.setP5Present(ALL)
    draft.initClauses(2)
    const c1 = draft.activeClause!
    for (const n of ALL) draft.voteClause(c1.id, n, 'yea')
    draft.finishClause()
    // 对已完成条款投票应被拒绝
    draft.voteClause(c1.id, '美国', 'nay')
    expect(c1.votes['美国']).toBe('yea')
  })

  it('无 9 票门槛：赞成多于反对即通过', () => {
    const { draft } = setup()
    draft.addDraft()
    draft.setP5Present(ALL)
    draft.initClauses(1)
    const c = draft.activeClause!
    ALL.slice(0, 8).forEach((n) => draft.voteClause(c.id, n, 'yea'))
    ALL.slice(8).forEach((n) => draft.voteClause(c.id, n, 'abstain'))
    const st = draft.clauseStats(c)
    expect(st.allVoted).toBe(true)
    expect(st.yea).toBe(8)
    expect(st.abstain).toBe(7)
    expect(draft.clauseStatus(c)).toBe('pending')
    draft.setClauseResult(c.id, 'pass')
    expect(draft.clauseStatus(c)).toBe('pass')
  })
})
