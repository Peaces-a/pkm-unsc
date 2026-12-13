import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createEmptyState, createDraft } from '@/core/factory'
import type { AppState, Minute } from '@/core/types'
import { useConferenceStore } from '@/stores/useConferenceStore'

vi.mock('@/core/sync', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/sync')>()
  return {
    ...actual,
    sendState: vi.fn(),
    sendStateNow: vi.fn(),
    sendPatch: vi.fn(),
  }
})

vi.mock('@/core/storage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/storage')>()
  return { ...actual, loadState: vi.fn(actual.loadState) }
})

import { sendPatch, sendState, sendStateNow } from '@/core/sync'
import { loadState } from '@/core/storage'

const minute = (title: string): Minute => ({
  id: 'm-' + title,
  ts: Date.now(),
  type: 'custom',
  title,
  detail: '',
  meta: null,
})

describe('会议状态 · 广播抑制', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
  })

  it('本地修改会广播完整状态', async () => {
    const conf = useConferenceStore()
    await conf.hydrate()
    vi.clearAllMocks()

    conf.state.committee = '测试委员会'
    await nextTick()
    await nextTick()

    expect(sendState).toHaveBeenCalled()
  })

  it('水合不会触发广播', async () => {
    const conf = useConferenceStore()
    await conf.hydrate()
    await nextTick()
    await nextTick()
    // hydrate 的写入由 watcher 消费标志跳过
    expect(sendState).not.toHaveBeenCalled()
  })

  it('接收远程状态不会回播，也不会用旧状态覆盖（无回声）', async () => {
    const conf = useConferenceStore()
    await conf.hydrate()
    vi.clearAllMocks()

    const remote = { ...createEmptyState(), committee: '远程委员会', rollcallDone: true }
    conf.applyRemote(remote)
    await nextTick()
    await nextTick()

    expect(sendState).not.toHaveBeenCalled()
    expect(sendPatch).not.toHaveBeenCalled()
    expect(conf.state.committee).toBe('远程委员会')
    expect(conf.state.rollcallDone).toBe(true)
  })

  it('远程状态之后本地修改仍会正常广播', async () => {
    const conf = useConferenceStore()
    await conf.hydrate()
    conf.applyRemote({ ...createEmptyState(), committee: '远程' })
    await nextTick()
    vi.clearAllMocks()

    conf.state.topic = '新议题'
    await nextTick()
    await nextTick()

    expect(sendState).toHaveBeenCalled()
  })

  it('慢水合竞态：先到的远程状态不会被随后读到的本地旧存档覆盖，也不会回播', async () => {
    const conf = useConferenceStore()
    let resolveLoad!: (s: AppState) => void
    ;(loadState as unknown as Mock).mockReturnValueOnce(
      new Promise<AppState>((resolve) => {
        resolveLoad = resolve
      })
    )
    const pending = conf.hydrate() // 水合挂起：模拟 IndexedDB / 本地存档读取很慢

    const remote: AppState = { ...createEmptyState(), committee: '远程委员会' }
    remote.minutes = [minute('远程纪要')]
    conf.applyRemote(remote) // 控制台的实时状态先到
    await nextTick()
    await nextTick()
    vi.clearAllMocks()

    // 随后本地旧存档（没有会议纪要）才读出来
    resolveLoad({ ...createEmptyState(), committee: '本地旧存档' })
    await pending
    await nextTick()
    await nextTick()

    expect(sendState).not.toHaveBeenCalled() // 旧存档绝不回播给会场
    expect(conf.state.committee).toBe('远程委员会')
    expect(conf.state.minutes).toHaveLength(1)
  })

  it('主屏 / 小游戏等只读窗口不回播会议状态', async () => {
    const original = window.location.hash
    window.location.hash = '#/main'
    try {
      const conf = useConferenceStore()
      await conf.hydrate()
      vi.clearAllMocks()

      conf.state.committee = '只读窗口不该广播'
      await nextTick()
      await nextTick()

      expect(sendState).not.toHaveBeenCalled()
      expect(sendPatch).not.toHaveBeenCalled()
    } finally {
      window.location.hash = original
    }
  })

  it('读取本地存档失败也不会永久停止保存与广播', async () => {
    ;(loadState as unknown as Mock).mockRejectedValueOnce(new Error('indexedDB broken'))
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const conf = useConferenceStore()
    await conf.hydrate() // 不应抛出
    vi.clearAllMocks()

    conf.state.topic = '断库之后仍要广播'
    await nextTick()
    await nextTick()

    expect(sendState).toHaveBeenCalled()
    errSpy.mockRestore()
  })

  it('replace（导入/重置）会立即广播完整状态', async () => {
    const conf = useConferenceStore()
    await conf.hydrate()
    vi.clearAllMocks()

    conf.replace({ ...createEmptyState(), committee: '导入委员会' })
    await nextTick()

    expect(sendStateNow).toHaveBeenCalled()
  })
})
