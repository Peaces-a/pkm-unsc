import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState } from '@/core/factory'
import { isGatedRoute } from '@/router/gate'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'

describe('点名前置校验', () => {
  it('会议控制路由受门禁，其他路由不受影响', () => {
    expect(isGatedRoute('/gsl')).toBe(true)
    expect(isGatedRoute('/control/gsl')).toBe(true)
    expect(isGatedRoute('/rollcall')).toBe(false)
    expect(isGatedRoute('/control/rollcall')).toBe(false)
    expect(isGatedRoute('/setup')).toBe(false)
    expect(isGatedRoute('/minutes')).toBe(false)
    expect(isGatedRoute('/main')).toBe(false)
    expect(isGatedRoute('/scripts?cat=mod&from=/mod')).toBe(false)
    expect(isGatedRoute('/control/mod')).toBe(true)
    expect(isGatedRoute('/control/timer')).toBe(true)
  })
})

describe('点名完成状态', () => {
  let seats: ReturnType<typeof useSeatsStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    const conf = useConferenceStore()
    conf.state = createEmptyState()
    seats = useSeatsStore()
  })

  it('默认未完成', () => {
    expect(seats.rollcallDone).toBe(false)
  })

  it('完成点名后解锁，重置后重新锁定', () => {
    seats.bulkSet('present')
    seats.completeRollCall()
    expect(seats.rollcallDone).toBe(true)
    expect(seats.rollcallDoneAt).not.toBeNull()

    seats.resetRollCall()
    expect(seats.rollcallDone).toBe(false)
    expect(seats.rollcallDoneAt).toBeNull()
  })

  it('修改席位名单会使点名结果失效', () => {
    seats.completeRollCall()
    expect(seats.rollcallDone).toBe(true)

    const first = seats.all[0]
    seats.setSelected(first.id, !first.selected)
    expect(seats.rollcallDone).toBe(false)
  })

  it('状态标注不影响点名完成状态', () => {
    seats.bulkSet('present')
    seats.completeRollCall()
    const id = seats.national[0].id
    seats.setStatus(id, 'absent')
    expect(seats.rollcallDone).toBe(true)
  })
})
