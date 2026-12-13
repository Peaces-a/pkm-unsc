import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useDraftStore } from '@/stores/useDraftStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { escapeHtml } from '@/core/utils'
import { useGeneralMode, useUnscMode } from './helpers/mode'

/* 这些用例锁定本轮代码审查修掉的缺陷，防止回归 */

function setup() {
  setActivePinia(createPinia())
  localStorage.clear()
  // 必须在 clear 之后设置模式，否则会被清掉
  useGeneralMode()
  const seats = useSeatsStore()
  const draft = useDraftStore()
  const conf = useConferenceStore()
  seats.applyPreset15()
  conf.state.rollcallDone = true
  seats.all.forEach((s) => {
    s.status = 'present'
  })
  return { seats, draft, conf }
}

const ALL_P5 = ['中国', '法国', '俄罗斯', '英国', '美国']

describe('审查修复 · 安全', () => {
  it('escapeHtml 转义标签与引号', () => {
    expect(escapeHtml('<img src=x onerror=alert(1)>')).toBe(
      '&lt;img src=x onerror=alert(1)&gt;'
    )
    expect(escapeHtml('a"b\'c&d')).toBe('a&quot;b&#39;c&amp;d')
    expect(escapeHtml('')).toBe('')
  })
})

describe('审查修复 · 第二轮计数', () => {
  it('第二轮只统计本轮应投国家，进度从 0 开始', () => {
    const { draft } = setup()
    const d = draft.addDraft()
    draft.setP5Present(ALL_P5)
    const names = draft.votingSeats.map((s) => s.name)
    // 第一轮：3 国投「过」，其余赞成
    names.slice(0, 3).forEach((n) => draft.vote(d.id, n, 'pass'))
    names.slice(3).forEach((n) => draft.vote(d.id, n, 'yea'))

    draft.startSecondRound(d.id)
    const s = draft.statsOf(d)
    expect(s.r2Total).toBe(3)
    expect(s.total).toBe(3)      // 本轮应投人数
    expect(s.votedCount).toBe(0) // 尚未开始投

    // 第二轮投一票后应为 1/3
    draft.vote(d.id, names[0], 'yea')
    const s2 = draft.statsOf(d)
    expect(s2.votedCount).toBe(1)
    expect(s2.total).toBe(3)
  })
})

describe('审查修复 · 投票入参校验', () => {
  it('拒绝不在投票名单内的国家', () => {
    /*
     * 这条测的是「本次表决点名未出席者不参与投票」—— 安理会语义。
     * 通用模式没有这一步点名，也不按点名名单过滤，故必须切到安理会模式。
     */
    const { seats, draft } = setup()
    // setup 内部写了通用模式，这里覆盖为安理会模式（本用例验的是安理会的点名过滤）
    useUnscMode()
    const d = draft.addDraft()
    draft.setP5Present(['中国', '法国', '俄罗斯', '美国']) // 英国未出席
    draft.vote(d.id, '英国', 'nay')
    expect(d.votes['英国']).toBeUndefined()
    expect(draft.statsOf(d).nay).toBe(0)
    void seats
  })

  it('拒绝非法票型', () => {
    const { draft } = setup()
    const d = draft.addDraft()
    draft.setP5Present(ALL_P5)
    // @ts-expect-error 故意传非法票型
    draft.vote(d.id, '中国', 'hacked')
    expect(d.votes['中国']).toBeUndefined()
  })
})

describe('审查修复 · 缺席常任的旧票不再复活', () => {
  it('把常任改为未出席时清掉其旧票', () => {
    const { draft } = setup()
    const d = draft.addDraft()
    draft.setP5Present(ALL_P5)
    draft.vote(d.id, '英国', 'nay')
    expect(d.votes['英国']).toBe('nay')

    draft.setP5Present(['中国', '法国', '俄罗斯', '美国'])
    expect(d.votes['英国']).toBeUndefined()

    // 再改回出席，票不会"复活"
    draft.setP5Present(ALL_P5)
    expect(d.votes['英国']).toBeUndefined()
  })
})

describe('审查修复 · 重新点名使旧点名失效', () => {
  it('resetRollCall 清空各草案的常任点名记录', () => {
    const { seats, draft } = setup()
    const d = draft.addDraft()
    draft.setP5Present(['中国'])
    expect(d.p5Present).toEqual(['中国'])

    seats.resetRollCall()
    expect(d.p5Present).toBeNull()
  })
})

describe('审查修复 · 投屏状态残留', () => {
  it('草案已出结果时，打开应用会清掉投票看板状态', () => {
    const { draft } = setup()
    const d = draft.addDraft()
    draft.setP5Present(ALL_P5)
    const names = draft.votingSeats.map((s) => s.name)
    names.forEach((n) => draft.vote(d.id, n, 'yea'))
    // 通用模式需主席宣布结果
    draft.setDraftResult('pass')
    expect(draft.statusOf(d)).toBe('pass')

    draft.setBoardStage('vote')
    draft.validateBoardStage()
    expect(draft.boardStage).toBeNull()
  })

  it('仍在表决中的草案保留投票看板状态', () => {
    const { draft } = setup()
    const d = draft.addDraft()
    draft.setP5Present(ALL_P5)
    draft.setBoardStage('vote')
    draft.validateBoardStage()
    expect(draft.boardStage).toBe('vote')
    void d
  })
})

