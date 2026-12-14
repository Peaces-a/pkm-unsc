import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { createEmptyState } from '@/core/factory'
import { LEGACY_BACKUP_KEY, LEGACY_STORAGE_KEY, readLegacyLocalStorage } from '@/core/migration'
import { loadState, persistLocalMirror, saveState } from '@/core/storage'

const database = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock('dexie', () => ({
  default: class {
    version() {
      return { stores: () => { this.state = database } }
    }
  },
}))

describe('存档恢复', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('indexedDB', {})
    database.get.mockReset().mockResolvedValue(undefined)
    database.put.mockReset().mockResolvedValue(undefined)
  })

  it('主镜像损坏后读取备用镜像', () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, '{')
    localStorage.setItem(LEGACY_BACKUP_KEY, JSON.stringify({ countries: [], topic: '备份议题' }))
    expect(readLegacyLocalStorage()?.topic).toBe('备份议题')
  })

  it('把响应式状态写成可复制的 IndexedDB 快照', async () => {
    const state = reactive(createEmptyState())
    database.put.mockImplementation(async (row) => structuredClone(row))
    expect(await saveState(state)).toBe(true)
    expect(database.put).toHaveBeenCalledOnce()
    await expect(database.put.mock.results[0].value).resolves.toMatchObject({ key: 'app' })
  })

  it('重新启动时恢复关闭页面前写入的较新镜像', async () => {
    const state = createEmptyState()
    database.get.mockResolvedValue({ value: { ...state, topic: '旧议题' }, updatedAt: Date.now() - 1000 })
    persistLocalMirror({ ...state, topic: '最新议题' })
    expect((await loadState()).topic).toBe('最新议题')
    expect(database.put).toHaveBeenCalledWith(expect.objectContaining({
      value: expect.objectContaining({ topic: '最新议题' }),
    }))
  })
})
