import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { writeMode } from '@/core/mode'

/* 锁定安理会逐条表决规则：与整份表决同一套（9 票 + 五常否决） */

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
  draft.initClauses(2)
  return { seats, draft, d }
}

describe('安理会规则 · 逐条表决', () => {
  it('8 票赞成 → 未通过（需 9 票）', () => {
    const { draft } = setup()
    const c = draft.activeClause!
    const list = draft.votingMembers
    list.forEach((s, i) => draft.voteClause(c.id, s.name, i < 8 ? 'yea' : 'abstain'))
    const st = draft.clauseStats(c)
    expect(st.allVoted).toBe(true)
    expect(st.yea).toBe(8)
    expect(draft.clauseStatus(c)).toBe('fail')
  })

  it('9 票赞成且无五常反对 → 通过', () => {
    const { draft } = setup()
    const c = draft.activeClause!
    const list = draft.votingMembers
    list.forEach((s, i) => draft.voteClause(c.id, s.name, i < 9 ? 'yea' : 'abstain'))
    expect(draft.clauseStats(c).yea).toBe(9)
    expect(draft.clauseStatus(c)).toBe('pass')
  })

  it('五常之一反对 → 该条被否决（即使赞成票足够）', () => {
    const { seats, draft } = setup()
    const c = draft.activeClause!
    const list = draft.votingMembers
    const p5 = seats.council.filter((s) => s.type === 'permanent')
    const vetoName = p5[0].name
    list.forEach((s) => draft.voteClause(c.id, s.name, s.name === vetoName ? 'nay' : 'yea'))
    const st = draft.clauseStats(c)
    expect(st.yea).toBeGreaterThanOrEqual(9)
    expect(st.vetoed).toBe(true)
    expect(draft.clauseStatus(c)).toBe('veto')
  })

  it('未投完 → pending，不播动画', () => {
    const { draft } = setup()
    const c = draft.activeClause!
    const list = draft.votingMembers
    // 只投一半
    list.slice(0, 5).forEach((s) => draft.voteClause(c.id, s.name, 'yea'))
    expect(draft.clauseStatus(c)).toBe('pending')
    // 未出结论时不产生动画
    draft.dismissAnnounce()
    draft.announceClauseResult()
    expect(draft.lastAnnounce).toBeNull()
  })

  it('投完后播动画，且内容含条号', () => {
    const { draft } = setup()
    const c = draft.activeClause!
    const list = draft.votingMembers
    list.forEach((s, i) => draft.voteClause(c.id, s.name, i < 9 ? 'yea' : 'abstain'))
    draft.dismissAnnounce()
    draft.announceClauseResult()
    expect(draft.lastAnnounce).not.toBeNull()
    expect(draft.lastAnnounce?.status).toBe('pass')
    expect(draft.lastAnnounce?.name).toContain('第 1 条')
  })
})

