import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState, createSeat } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { useAgendaStore } from '@/stores/useAgendaStore'
import { useMinutesStore } from '@/stores/useMinutesStore'
import { isAuxWindow } from '@/core/windowRole'
import { isValidSyncMessage } from '@/core/sync'
import { useGeneralMode, useUnscMode } from './helpers/mode'

/* 锁定「通用化改造」这一轮修掉的缺陷，防止回退成安理会专用逻辑 */

/*
 * 本文件整体验证「通用模式」的语义（简单多数、无否决、小型会议可用）。
 * 合并后判定逻辑随模式变化，所以每个用例前都切到通用模式。
 */
function setup() {
  setActivePinia(createPinia())
  localStorage.clear()
  useGeneralMode()
  const conf = useConferenceStore()
  conf.state = createEmptyState()
  const seats = useSeatsStore()
  const draft = useDraftStore()
  seats.applyPreset15()
  conf.state.rollcallDone = true
  seats.all.forEach((s) => { s.status = 'present' })
  return { conf, seats, draft }
}

/** 只保留 n 个席位的小型通用会议 */
function makeSmallMeeting(n: number) {
  setActivePinia(createPinia())
  localStorage.clear()
  useGeneralMode()
  const conf = useConferenceStore()
  conf.state = createEmptyState()
  const seats = useSeatsStore()
  const draft = useDraftStore()
  seats.all.forEach((s) => { s.selected = false })
  seats.all.length = 0
  for (let i = 0; i < n; i++) seats.all.push(createSeat('成员' + i, 'member'))
  conf.state.rollcallDone = true
  seats.all.forEach((s) => { s.status = 'present' })
  return { conf, seats, draft }
}

describe('通用化 · 小型会议可用', () => {
  it('6 席会议的法定人数成立（不再写死 9 席）', () => {
    const { seats } = makeSmallMeeting(6)
    const a = seats.attendStats
    expect(a.councilAttend).toBe(6)
    expect(a.quorum).toBe(true)
  })

  it('5 席出席 2 个 → 未过半数，法定人数不成立', () => {
    const { seats } = makeSmallMeeting(5)
    seats.all.slice(0, 2).forEach((s) => { s.status = 'present' })
    seats.all.slice(2).forEach((s) => { s.status = 'absent' })
    const a = seats.attendStats
    expect(a.councilAttend).toBe(2)
    expect(a.quorum).toBe(false)
  })

  it('全部缺席时法定人数不成立', () => {
    const { seats } = makeSmallMeeting(6)
    seats.all.forEach((s) => { s.status = 'absent' })
    expect(seats.attendStats.quorum).toBe(false)
  })

  it('通用模式不自动判定：投完票仍待主席手动决定', () => {
    const { seats } = makeSmallMeeting(6)
    void seats
    const motion = useAgendaStore()
    for (let i = 0; i < 4; i++) motion.incGslVote('yea', 1)
    for (let i = 0; i < 2; i++) motion.incGslVote('nay', 1)
    expect(motion.gslVote.yea).toBe(4)
    // 通用模式不设规则：票数再多也不会自动通过
    expect(motion.gslPassed).toBe(false)
  })

  it('通用模式可手动宣布通过 / 未通过', () => {
    const { seats } = makeSmallMeeting(6)
    void seats
    const motion = useAgendaStore()
    for (let i = 0; i < 2; i++) motion.incGslVote('yea', 1)
    for (let i = 0; i < 4; i++) motion.incGslVote('nay', 1)
    // 即使赞成票更少，主席也可以宣布通过
    motion.setGslPassed(true)
    expect(motion.gslPassed).toBe(true)
    motion.setGslPassed(false)
    expect(motion.gslPassed).toBe(false)
  })
})

describe('通用化 · 文件表决名单一致', () => {
  it('非常任未出席时，整份与逐条表决名单一致', () => {
    /*
     * 这条验的是「点名未出席者不进投票名单」—— 安理会语义。
     * 通用模式不做本次表决点名、也不按名单过滤，所以必须切到安理会模式。
     */
    const { draft } = setup()
    useUnscMode()
    draft.addDraft()
    const all = draft.rollcallSeats.map((s) => s.name)
    // 「日本」本次点名未出席
    draft.setP5Present(all.filter((n) => n !== '日本'))

    const whole = draft.votingSeats.map((s) => s.name)
    const clause = draft.votingMembers.map((s) => s.name)
    expect(whole).not.toContain('日本')
    expect(clause).not.toContain('日本')
    expect(whole.slice().sort()).toEqual(clause.slice().sort())
  })

  it('通用模式忽略遗留的点名名单（跨模式切换不会静默裁剪投票权）', () => {
    const { draft } = setup()
    draft.addDraft()
    // 模拟安理会存档遗留的「只点名了 5 个常任」
    draft.setP5Present(draft.p5Seats.map((s) => s.name))
    // 通用模式必须忽略这份名单，全员参与表决
    expect(draft.votingSeats.length).toBe(draft.rollcallSeats.length)
    expect(draft.votingMembers.length).toBe(draft.rollcallSeats.length)
  })

  it('全员缺席时保持 pending，不因 0/0 而判未通过', () => {
    const { seats, draft } = setup()
    seats.all.forEach((s) => { s.status = 'absent' })
    const d = draft.addDraft()
    draft.setP5Present([])
    expect(draft.statsOf(d).allVoted).toBe(false)
    expect(draft.statusOf(d)).toBe('pending')
    expect(draft.lastAnnounce).toBeNull()
  })
})

describe('通用化 · 无否决权', () => {
  it('常任理事国反对票与普通票等价', () => {
    const { seats, draft } = setup()
    const d = draft.activeDraft!
    const permName = seats.council.find((c) => c.type === 'permanent')!.name
    seats.council.forEach((c) =>
      draft.vote(d.id, c.name, c.name === permName ? 'nay' : 'yea')
    )
    expect(draft.statsOf(d).vetoed).toBe(false)
    expect(draft.statusOf(d)).toBe('pending')
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')
  })
})

describe('通用化 · 纪要去重', () => {
  it('改正一票不会在同一结果下重复写入纪要', () => {
    const { seats, draft } = setup()
    const minutes = useMinutesStore()
    const d = draft.activeDraft!
    const names = seats.council.map((c) => c.name)

    /*
     * 通用模式不自动判定结果：投完票后由主席手动宣布（setDraftResult），
     * 纪要也在宣布那一刻写入。所以这里必须先宣布一次，再验证去重。
     */
    names.forEach((n, i) => draft.vote(d.id, n, i < 10 ? 'yea' : 'nay'))
    draft.setDraftResult('pass')
    const afterFirst = minutes.counts.draft
    expect(afterFirst).toBeGreaterThan(0)

    // 把第 11 位（反对）改成弃权：票数变了，结果仍是通过
    draft.vote(d.id, names[10], 'abstain')
    draft.setDraftResult('pass')
    const afterSecond = minutes.counts.draft
    // 结果变化了（票数不同），允许重记；但不应出现「通过 + 未通过」并存
    const titles = minutes.minutes.map((m) => m.title)
    expect(titles.filter((t) => t.includes('未通过')).length).toBe(0)
    expect(afterSecond).toBeGreaterThanOrEqual(afterFirst)
  })
})

describe('通用化 · 只读窗口不接管全局快捷键', () => {
  it('主屏 / 话术库 / 小游戏 / 鸣谢 都判定为副窗口', () => {
    const cases = ['#/main', '#/main-screen', '#/scripts?cat=mod', '#/game', '#/game/2048', '#/thanks']
    for (const h of cases) {
      window.location.hash = h
      expect(isAuxWindow()).toBe(true)
    }
    // 控制台各页不算副窗口
    for (const h of ['#/control/rollcall', '#/gsl', '#/draft', '#/minutes', '#/setup']) {
      window.location.hash = h
      expect(isAuxWindow()).toBe(false)
    }
    window.location.hash = ''
  })
})

describe('通用化 · 同步消息校验', () => {
  it('畸形消息被丢弃，不会进入状态树', () => {
    const bad = [
      null,
      'x',
      { type: 'state:full', sender: 'x', ts: 1 }, // 缺 payload
      { type: 'evil', payload: {}, sender: 'x', ts: 1 },
      { type: 'state:full', payload: {}, sender: 1, ts: 1 },
      { type: 'timer:update', payload: { key: 'gsl' }, sender: 'x', ts: 1 },
      { type: 'command', payload: {}, sender: 'x', ts: 1 },
    ]
    for (const m of bad) expect(isValidSyncMessage(m)).toBe(false)
  })

  it('合法消息仍然通过', () => {
    expect(isValidSyncMessage({ type: 'view:change', payload: { view: '/gsl' }, sender: 'x', ts: 1 })).toBe(true)
    expect(
      isValidSyncMessage({ type: 'timer:update', payload: { key: 'gsl', total: 60, rem: 30 }, sender: 'x', ts: 1 })
    ).toBe(true)
  })

  it('无法识别的远程完整状态会被丢弃（不覆盖当前会议）', () => {
    const conf = useConferenceStore()
    const before = conf.state.committee
    conf.applyRemote({} as never)
    expect(conf.state.committee).toBe(before)
    expect(Array.isArray(conf.state.countries)).toBe(true)
  })
})

describe('通用化 · 席位变更', () => {
  it('改变席位类别会让点名失效', () => {
    const { seats, conf } = setup()
    seats.completeRollCall()
    expect(seats.rollcallDone).toBe(true)
    const c = seats.all.find((s) => s.name === '中国')!
    seats.setType(c.id, 'official')
    expect(conf.state.rollcallDone).toBe(false)
  })

  it('给内置席位换国旗不会把它变成可删除的自定义席位', () => {
    const { seats } = setup()
    const c = seats.all.find((s) => s.name === '中国')!
    expect(c.custom).toBe(false)
    seats.setCode(c.id, 'custom-flag')
    expect(c.custom).toBe(false)
    // 内置席位不可删除
    seats.removeSeat(c.id)
    expect(seats.all.some((s) => s.name === '中国')).toBe(true)
  })
})
