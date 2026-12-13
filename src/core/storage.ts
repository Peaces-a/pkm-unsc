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
function writeLegacyMirror(state: AppState): void {
  if (typeof localStorage === 'undefined') return
  try {
    const serialized = JSON.stringify(state)
    localStorage.setItem(LEGACY_STORAGE_KEY, serialized)
    localStorage.setItem(LEGACY_BACKUP_KEY, serialized)
  } catch {
    /* quota exceeded — ignore */
  }
}

/** 仅同步落 localStorage（用于页面隐藏 / 关闭时的兜底保存） */
export function persistLocalMirror(state: AppState): void {
  writeLegacyMirror(state)
}

/**
 * 将存档 JSON 写入项目根目录 `save/`（由 Vite 开发服务器中间件 `/api/save` 落盘）。
 * 生产静态部署下该接口不存在，静默失败并回退到 IndexedDB / localStorage。
 */
export async function saveStateToDisk(state: AppState): Promise<boolean> {
  if (typeof fetch === 'undefined') return false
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

export async function loadState(): Promise<AppState> {
  // 1) Dexie 主存
  const database = getDb()
  if (database) {
    try {
      const row = await database.state.get('app')
      if (row && isRecognizableSave(row.value)) return migrate(row.value)
    } catch {
      /* fall through */
    }
  }
  // 2) 旧 localStorage 迁移
  const legacy = readLegacyLocalStorage()
  if (legacy) {
    await saveState(legacy)
    return legacy
  }
  // 3) 全新
  return createEmptyState()
}

export async function saveState(state: AppState): Promise<void> {
  writeLegacyMirror(state)
  const database = getDb()
  if (!database) return
  try {
    await database.state.put({ key: 'app', value: state, updatedAt: Date.now() })
  } catch {
    /* IndexedDB unavailable — localStorage mirror already written */
  }
}

export async function clearState(): Promise<void> {
  const database = getDb()
  if (database) {
    try {
      await database.state.delete('app')
    } catch {
      /* ignore */
    }
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(LEGACY_STORAGE_KEY)
    localStorage.removeItem(LEGACY_BACKUP_KEY)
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
