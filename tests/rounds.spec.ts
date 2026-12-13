import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useRoundStore } from '@/stores/useRoundStore'

describe('轮次发言者 · 当前 / 下一位', () => {
  let rounds: ReturnType<typeof useRoundStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    const conf = useConferenceStore()
    conf.state = createEmptyState()
    rounds = useRoundStore()
    rounds.addItem('gsl', '肯尼亚')
    rounds.addItem('gsl', '法国')
    rounds.addItem('gsl', '巴西')
  })

  it('未开始发言时：当前为空，下一位为名单首位', () => {
    const r = rounds.activeGsl
    expect(rounds.currentSpeaker(r)).toBeNull()
    expect(rounds.nextSpeaker(r)?.name).toBe('肯尼亚')
  })

  it('当前发言者不会同时出现在下一位', () => {
    const r = rounds.activeGsl!
    r.curId = r.speakers[0].id // 肯尼亚
    expect(rounds.currentSpeaker(r)?.name).toBe('肯尼亚')
    expect(rounds.nextSpeaker(r)?.name).toBe('法国')
  })

  it('首位发言结束后下一位顺延', () => {
    const r = rounds.activeGsl!
    r.speakers[0].spoken = true
    r.curId = r.speakers[1].id // 法国
    expect(rounds.currentSpeaker(r)?.name).toBe('法国')
    expect(rounds.nextSpeaker(r)?.name).toBe('巴西')
  })

  it('最后一位发言者之后没有下一位', () => {
    const r = rounds.activeGsl!
    r.speakers[0].spoken = true
    r.speakers[1].spoken = true
    r.curId = r.speakers[2].id
    expect(rounds.nextSpeaker(r)).toBeNull()
  })

  it('当前之后已无未发言者时回绕到名单开头（主屏与控制台必须同一套规则）', () => {
    const r = rounds.activeGsl!
    r.curId = r.speakers[2].id // 巴西
    r.speakers[2].spoken = true
    expect(rounds.nextSpeaker(r)?.name).toBe('肯尼亚')
  })

  it('下一位只取未发言者，跳过已发言者', () => {
    const r = rounds.activeGsl!
    r.curId = r.speakers[0].id // 肯尼亚
    r.speakers[1].spoken = true // 法国已发言
    expect(rounds.nextSpeaker(r)?.name).toBe('巴西')
  })

  it('全部发言完毕后没有下一位', () => {
    const r = rounds.activeGsl!
    r.speakers.forEach((s) => (s.spoken = true))
    r.curId = r.speakers[1].id
    expect(rounds.nextSpeaker(r)).toBeNull()
  })

  it('自由辩论参与列表不参与当前/下一位', () => {
    rounds.addItem('unmod', '肯尼亚')
    const r = rounds.activeUnmod
    expect(r?.participants).toHaveLength(1)
    expect(rounds.nextSpeaker(r)).toBeNull()
  })
})
