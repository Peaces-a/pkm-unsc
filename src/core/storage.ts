/* ============================================================
 * 持久化：Dexie(IndexedDB) 主存 + localStorage 兼容镜像
 * ============================================================ */
import Dexie, { type Table } from 'dexie'
import type { AppState } from './types'
import { createEmptyState } from './factory'
import {
  LEGACY_BACKUP_KEY,
  LEGACY_STORAGE_KEY,
  isRecognizableSave,
  migrate,
  readLegacyLocalStorage,
} from './migration'

interface StateRow {
  key: string
  value: AppState
  updatedAt: number
}

class PkmDatabase extends Dexie {
  state!: Table<StateRow, string>

  constructor() {
    super('pkm-unsc')
    this.version(1).stores({ state: 'key' })
  }
}

let db: PkmDatabase | null = null
function getDb(): PkmDatabase | null {
  if (typeof indexedDB === 'undefined') return null
  if (!db) db = new PkmDatabase()
  return db
}

/** 写 localStorage 兼容镜像（旧版可继续读取 `pkm-unsc-v41`）；同步、可用于 pagehide */
function writeLegacyMirror(serialized: string): boolean {
  try {
    localStorage.setItem(LEGACY_STORAGE_KEY, serialized)
  } catch {
    return false
  }
  try {
    localStorage.setItem(LEGACY_BACKUP_KEY, serialized)
  } catch {
    /* 主镜像已写入 */
  }
  return true
}

/** 仅同步落 localStorage（用于页面隐藏 / 关闭时的兜底保存） */
export function persistLocalMirror(state: AppState): void {
  writeLegacyMirror(JSON.stringify({ ...state, _savedAt: new Date().toISOString() }))
}

/**
 * 将存档 JSON 写入项目根目录 `save/`（由 Vite 开发服务器中间件 `/api/save` 落盘）。
 * 生产静态部署下该接口不存在，静默失败并回退到 IndexedDB / localStorage。
 */
export async function saveStateToDisk(state: AppState): Promise<boolean> {
  if (!import.meta.env.DEV || typeof fetch === 'undefined') return false
  try {
    const res = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: serializeState(state),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function loadState(promoteMirror = true): Promise<AppState> {
  const mirror = readLegacyLocalStorage()
  const mirrorTime = mirror?._savedAt ? Date.parse(mirror._savedAt) : NaN
  const database = getDb()
  if (database) {
    try {
      const row = await database.state.get('app')
      if (row && isRecognizableSave(row.value) && !(mirrorTime > row.updatedAt)) {
        return migrate(row.value)
      }
    } catch {
      /* 尝试本地镜像 */
    }
  }
  if (mirror) {
    if (promoteMirror) await saveState(mirror)
    return mirror
  }
  return createEmptyState()
}

export async function saveState(state: AppState): Promise<boolean> {
  const updatedAt = Date.now()
  // 使用同一序列化快照，避免 IndexedDB 尝试克隆 Vue 响应式代理。
  const serialized = JSON.stringify({ ...state, _savedAt: new Date(updatedAt).toISOString() })
  const mirrorSaved = writeLegacyMirror(serialized)
  const database = getDb()
  if (!database) return mirrorSaved
  try {
    await database.state.put({ key: 'app', value: JSON.parse(serialized), updatedAt })
    return true
  } catch {
    return mirrorSaved
  }
}

/** 导出备份 JSON 文本 */
export function serializeState(state: AppState): string {
  return JSON.stringify({ ...state, _savedAt: new Date().toISOString() }, null, 2)
}

/** 解析导入的 JSON（兼容旧格式，返回 null 表示格式错误） */
export function parseImportedState(text: string): AppState | null {
  try {
    const parsed = JSON.parse(text)
    if (!isRecognizableSave(parsed)) return null
    return migrate(parsed)
  } catch {
    return null
  }
}
