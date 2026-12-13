import { describe, it, expect } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useAgendaStore } from '@/stores/useAgendaStore'
import { useRoundStore } from '@/stores/useRoundStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { useMinutesStore } from '@/stores/useMinutesStore'
import { useTimerStore } from '@/stores/useTimerStore'
import { writeMode } from '@/core/mode'
import { hasMeetingProgress } from '@/core/meetingReset'

/*
 * 锁定「点名完成后会议进行态必须清空」这条规则。
 *
 * 曾经的缺陷：重新点名后，正式辩论页仍显示上一场的议程表决票数与提案国，
 * 发言名单、文件投票、纪要也一并残留。两种模式都存在。
 */

function setup(mode: 'unsc' | 'general') {
  setActivePinia(createPinia())
  localStorage.clear()
  writeMode(mode)
  const conf = useConferenceStore()
  conf.state = createEmptyState()
  const seats = useSeatsStore()
  seats.applyPreset15()
  seats.all.forEach((s) => { s.status = 'present' })
  return {
    conf,
    seats,
    agenda: useAgendaStore(),
    rounds: useRoundStore(),
    draft: useDraftStore(),
    minutes: useMinutesStore(),
  }
}

describe('点名完成 · 清空会议进行态', () => {
  for (const mode of ['unsc', 'general'] as const) {
    it(mode + '：重新点名清空议程表决、发言名单、文件投票、纪要', () => {
      const { conf, seats, agenda, rounds, draft, minutes } = setup(mode)
      seats.completeRollCall()

      // 模拟上一场会议留下的全部内容
      for (let i = 0; i < 6; i++) agenda.incGslVote('yea', 1)
      agenda.setGslSponsor('上一场提案国')
      rounds.addItem('gsl', '上一场发言国')
      draft.activeDraft!.votes['中国'] = 'yea'
      minutes.addMinute('speech', '上一场纪要', '')

      expect(conf.state.gslVote.yea).toBe(6)
      expect(hasMeetingProgress(conf.state)).toBe(true)

      // 重新点名 = 开始新一场会议
      seats.resetRollCall()
      seats.all.forEach((s) => { s.status = 'present' })
      seats.completeRollCall()

      expect(conf.state.gslVote.yea).toBe(0)
      expect(conf.state.gslVote.sponsor).toBe('')
      expect(rounds.activeGsl?.speakers.length).toBe(0)
      expect(draft.activeDraft!.votes).toEqual({})
      expect(conf.state.drafts.length).toBe(1)
      expect(conf.state.motions).toEqual([])
      // 点名完成时写入的那条纪要会保留（它是本场会议的记录）
      expect(conf.state.minutes.every((m) => !m.title.includes('上一场'))).toBe(true)
      expect(conf.state.rollcallDone).toBe(true)
    })

    it(mode + '：清空后议程表决可重新投票', () => {
      const { conf, seats, agenda } = setup(mode)
      seats.completeRollCall()
      for (let i = 0; i < 6; i++) agenda.incGslVote('yea', 1)

      seats.resetRollCall()
      seats.all.forEach((s) => { s.status = 'present' })
      seats.completeRollCall()

      expect(agenda.gslPassed).toBe(false)
      agenda.incGslVote('yea', 1)
      expect(conf.state.gslVote.yea).toBe(1)
    })
  }
})

describe('点名完成 · 运行态也要清（不在 AppState 里）', () => {
  it('计时器停表并换回中性标签', () => {
    const { seats } = setup('unsc')
    const timers = useTimerStore()
    seats.completeRollCall()

    timers.setTotal('gsl', 120)
    timers.start('gsl')
    timers.setLabel('gsl', '上一场：中国发言')
    expect(timers.timers.gsl.running).toBe(true)

    seats.resetRollCall()
    seats.all.forEach((s) => { s.status = 'present' })
    seats.completeRollCall()

    expect(timers.timers.gsl.running).toBe(false)
    expect(timers.timers.gsl.rem).toBe(120)
    // 标签不能继续挂着上一场的人名
    expect(timers.timers.gsl.label).not.toContain('上一场')
  })

  it('投屏看板收起，主屏不会停在上一场的投票界面', () => {
    const { seats, draft } = setup('unsc')
    seats.completeRollCall()
    draft.setBoardStage('vote')
    expect(draft.boardStage).toBe('vote')

    seats.resetRollCall()
    seats.all.forEach((s) => { s.status = 'present' })
    seats.completeRollCall()

    expect(draft.boardStage).toBeNull()
  })
})

describe('点名完成 · 空会议不打扰', () => {
  it('全新会议没有需要清理的内容', () => {
    const { conf } = setup('unsc')
    expect(hasMeetingProgress(conf.state)).toBe(false)
  })

  it('只投了一票也算有内容', () => {
    const { conf, seats, agenda } = setup('unsc')
    seats.completeRollCall()
    agenda.incGslVote('yea', 1)
    expect(hasMeetingProgress(conf.state)).toBe(true)
  })
})