import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'

describe('席位 / 点名统计', () => {
  let seats: ReturnType<typeof useSeatsStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    const conf = useConferenceStore()
    conf.state = createEmptyState()
    seats = useSeatsStore()
  })

  it('默认安理会 15 席（5 常任 + 10 非常任）', () => {
    expect(seats.stats.councilTotal).toBe(15)
    expect(seats.stats.permanent).toBe(5)
    expect(seats.stats.member).toBe(10)
    expect(seats.stats.selectedTotal).toBe(15)
    expect(seats.attendStats.attend).toBe(0)
    expect(seats.attendStats.quorum).toBe(false)
  })

  it('全部出席并投票 → 法定人数/简单多数', () => {
    seats.bulkSet('present')
    expect(seats.attendStats.present).toBe(15)
    expect(seats.attendStats.councilAttend).toBe(15)
    expect(seats.attendStats.quorum).toBe(true)
    expect(seats.attendStats.councilMajority).toBe(8)
    expect(seats.attendStats.attendeeMajority).toBe(8)
    expect(seats.attendStats.councilTwoThirds).toBe(10)
    expect(seats.attendStats.attendeeTwoThirds).toBe(10)
    expect(seats.attendStats.unattended).toBe(0)
  })

  it('状态三态切换与迟到标记', () => {
    const id = seats.national[0].id
    seats.setStatus(id, 'voting')
    expect(seats.find(id)?.status).toBe('voting')
    seats.setStatus(id, 'voting')
    expect(seats.find(id)?.status).toBe(null)

    seats.resetRollCall()
    const lateCount = seats.markLate()
    expect(lateCount).toBe(15)
    expect(seats.attendStats.late).toBe(15)

    seats.setStatus(id, 'absent')
    expect(seats.find(id)?.late).toBe(false)
  })

  it('自定义席位与官员席位', () => {
    expect(seats.addCustom('测试国', 'observer')).toBe(true)
    expect(seats.addCustom('测试国', 'observer')).toBe(false)
    expect(seats.addOfficial('秘书长')).toBe(true)

    const custom = seats.all.find((c) => c.name === '测试国')
    expect(custom?.custom).toBe(true)
    seats.removeSeat(custom!.id)
    expect(seats.all.find((c) => c.name === '测试国')).toBeUndefined()

    expect(seats.officials).toHaveLength(1)
    expect(seats.attendStats.officialsTotal).toBe(1)
  })

  it('全选 / 清空 / 恢复默认 15 席', () => {
    seats.clearAll()
    expect(seats.stats.selectedTotal).toBe(0)
    expect(seats.attendStats.total).toBe(0)

    seats.selectAll()
    expect(seats.stats.selectedTotal).toBe(197)

    seats.clearAll()
    seats.applyPreset15()
    expect(seats.stats.councilTotal).toBe(15)
  })

  it('搜索与筛选', () => {
    seats.search = '中国'
    expect(seats.filtered.some((c) => c.name === '中国')).toBe(true)
    seats.search = ''
    seats.filter = 'selected'
    expect(seats.filtered.every((c) => c.selected)).toBe(true)
  })
})
