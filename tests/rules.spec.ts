import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { writeMode } from '@/core/mode'

/* 锁定安理会议事规则的数值，防止被通用化改造误伤 */

function setup(mode: 'unsc' | 'general') {
  setActivePinia(createPinia())
  localStorage.clear()
  writeMode(mode)
  const conf = useConferenceStore()
  conf.state = createEmptyState()
  const seats = useSeatsStore()
  seats.applyPreset15()
  conf.state.rollcallDone = true
  seats.all.forEach((s) => {
    s.status = 'present'
  })
  return { conf, seats }
}

/** 只让前 n 个理事国出席，其余缺席 */
function attendOnly(seats: ReturnType<typeof useSeatsStore>, n: number) {
  const council = seats.council
  council.forEach((s, i) => {
    s.status = i < n ? 'present' : 'absent'
  })
}

describe('安理会规则 · 法定人数', () => {
  it('15 席出席 9 个 → 法定人数已达', () => {
    const { seats } = setup('unsc')
    attendOnly(seats, 9)
    const a = seats.attendStats
    expect(a.councilAttend).toBe(9)
    expect(a.quorum).toBe(true)
  })

  it('15 席出席 8 个 → 未达（安理会需 9 席，不是过半数）', () => {
    const { seats } = setup('unsc')
    attendOnly(seats, 8)
    const a = seats.attendStats
    expect(a.councilAttend).toBe(8)
    // 关键：8 席虽然超过 15 的一半，但安理会规则要求 9 席
    expect(a.quorum).toBe(false)
  })
})

describe('通用模式 · 法定人数', () => {
  it('15 席出席 8 个 → 过半数，已达', () => {
    const { seats } = setup('general')
    attendOnly(seats, 8)
    const a = seats.attendStats
    expect(a.councilAttend).toBe(8)
    // 通用模式：8 > 15/2，构成过半数
    expect(a.quorum).toBe(true)
  })

  it('15 席出席 7 个 → 未过半，未达', () => {
    const { seats } = setup('general')
    attendOnly(seats, 7)
    expect(seats.attendStats.quorum).toBe(false)
  })
})

