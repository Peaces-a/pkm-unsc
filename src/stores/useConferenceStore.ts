/* ============================================================
 * 顶层会议状态：唯一数据源 + 自动持久化
 * ============================================================ */
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import type { AppState } from '../core/types'
import { createEmptyState } from '../core/factory'
import { isRecognizableSave, migrate, normalizeScripts } from '../core/migration'
import {
  loadState,
  parseImportedState,
  persistLocalMirror,
  saveState,
  saveStateToDisk,
  serializeState,
} from '../core/storage'
import { sendPatch, sendState, sendStateNow, syncHandlers } from '../core/sync'
import { currentWindowRole } from '../core/windowRole'
import { downloadBlob, fmtDate, pad2, safeFileName } from '../core/utils'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'backup-due' | 'error'

/** 自动保存提示的间隔：每 N 次保存提示一次 */
export const SAVE_NOTICE_EVERY = 10

export const useConferenceStore = defineStore('conference', () => {
  const state = ref<AppState>(createEmptyState())
  const hydrated = ref(false)
  /**
   * 冻结保存。
   *
   * 「重置会议」时先清空 localStorage / IndexedDB，再 reload。
   * 但 reload 会触发 pagehide → flushOnHide()，
   * 把内存里的旧状态又写回 localStorage —— 重置等于没做。
   * 置 true 后所有保存路径（防抖、flush、pagehide）全部短路。
   */
  const saveFrozen = ref(false)
  const saveStatus = ref<SaveStatus>('idle')
  const lastSavedAt = ref<number | null>(null)
  /** 已落盘保存次数（用于 1/N 提示） */
  const saveCount = ref(0)

  let saveTimer: ReturnType<typeof setTimeout> | null = null
  /**
   * 最近一次「水合 / 远程同步」写入的状态对象。
   * 之前用布尔标志表示"下一次 flush 跳过"，但慢水合时标志会被先到的远程状态 flush 消耗掉，
   * 随后读到的本地旧存档就会被广播出去，把控制台的会议数据（例如会议纪要）覆盖成旧的 ——
   * 打开第二个窗口 / 主屏 / 另一台设备时就可能发生。改为对象身份标记后不存在这个竞态。
   */
  let externalState: AppState | null = null
  /** 是否已经收到过远程（控制台）的实时状态：是则慢水合不再用本地旧存档覆盖 */
  let remoteApplied = false

  /**
   * 外部写入：记录对象身份（watcher 据此跳过持久化与回播）。
   * 注意要在赋值之后再取 state.value —— ref 会把普通对象包成响应式代理，
   * 直接比较原始对象与代理会不相等，导致跳过失效。
   */
  function markExternal(next: AppState): void {
    state.value = next
    externalState = state.value
  }

  const committee = computed(() => state.value.committee)
  const session = computed(() => state.value.session)
  const topic = computed(() => state.value.topic)

  const backupDue = computed(() => {
    const t = state.value.lastBackupTime
    if (!t) return true
    return Date.now() - t > 5 * 60 * 1000
  })

  async function hydrate(): Promise<void> {
    try {
      const loaded = await loadState(currentWindowRole() !== 'readonly')
      // 慢水合竞态：等待本地存档期间若已收到控制台的实时状态，不要用本地旧存档覆盖它
      if (!remoteApplied) markExternal(loaded)
      saveStatus.value = 'saved'
    } catch (err) {
      /*
       * 读取失败时必须禁止自动保存。
       *
       * 原先只打日志、照常继续：之后任何一次改动都会 schedulePersist()，
       * 把默认的空状态写回 IndexedDB 与 localStorage ——
       * 用户面前是「会议数据全没了」，而且原始存档被真删了。
       * 宁可本次不自动保存，也不能用空数据覆盖好存档。
       */
      console.error('[conference] 读取本地存档失败，已暂停自动保存以免覆盖原存档', err)
      saveFrozen.value = true
      saveStatus.value = 'error'
    } finally {
      hydrated.value = true
    }
  }

  /** 实际落盘：IndexedDB + localStorage 镜像 + 项目根目录 save/ 的 JSON */
  async function persist(snapshot = state.value): Promise<boolean> {
    const localSave = saveState(snapshot)
    // 同步提交当前快照，避免等待 IndexedDB 时读取到另一版状态。
    const diskSave = currentWindowRole() === 'console' ? saveStateToDisk(snapshot) : false
    const [localSaved, diskSaved] = await Promise.all([localSave, diskSave])
    if (!localSaved && !diskSaved) {
      saveStatus.value = 'error'
      return false
    }
    lastSavedAt.value = Date.now()
    saveStatus.value = 'saved'
    saveCount.value++
    return true
  }

  function schedulePersist(): void {
    if (saveFrozen.value || currentWindowRole() === 'readonly') return
    saveStatus.value = 'saving'
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      void persist()
    }, 400)
  }

  async function flush(): Promise<boolean> {
    if (saveFrozen.value || currentWindowRole() === 'readonly') return false
    if (saveTimer) {
      clearTimeout(saveTimer)
      saveTimer = null
    }
    return persist()
  }

  function patch(partial: Partial<AppState>): void {
    state.value = { ...state.value, ...partial }
  }

  function replace(next: AppState): void {
    markExternal(next)
    schedulePersist()
    sendStateNow(state.value)
  }

  /** 接收主副屏同步的完整状态（远程；不回播，但保留本地副本便于断网时显示） */
  function applyRemote(next: AppState): void {
    /*
     * 网络来的「完整状态」同样要过一遍迁移/校验。
     * 本地存档路径有 isRecognizableSave + migrate 双重防护，
     * 但远程路径原先直接 markExternal —— 一条畸形的 state:full 就能让界面白屏。
     */
    if (!isRecognizableSave(next)) {
      console.warn('[conference] 丢弃无法识别的远程状态')
      return
    }
    remoteApplied = true
    markExternal(migrate(next))
    schedulePersist()
  }

  /** 仅同步轻量字段并校验字段类型。 */
  function applyRemotePatch(partial: Partial<AppState>): void {
    const safe: Partial<AppState> = {}
    for (const key of ['committee', 'session', 'topic'] as const) {
      if (typeof partial[key] === 'string') safe[key] = partial[key]
    }
    if (partial.scripts && typeof partial.scripts === 'object' && !Array.isArray(partial.scripts)) {
      safe.scripts = normalizeScripts(partial.scripts)
    }
    if (!Object.keys(safe).length) return

    remoteApplied = true
    markExternal({ ...state.value, ...safe })
    schedulePersist()
  }

  /** 下载备份 JSON，并记录备份时间 */
  function backup(): void {
    const stamp = Date.now()
    const name = `会议备份_${safeFileName(state.value.committee || '会议')}_${fmtDate(
      stamp
    )}_${pad2(new Date(stamp).getHours())}${pad2(new Date(stamp).getMinutes())}.json`
    downloadBlob(new Blob([serializeState(state.value)], { type: 'application/json' }), name)
    state.value.lastBackupTime = stamp
    schedulePersist()
  }

  async function importJson(text: string): Promise<boolean> {
    const parsed = parseImportedState(text)
    if (!parsed) return false
    replace(parsed)
    await flush()
    return true
  }

  async function resetAll(): Promise<boolean> {
    const wasFrozen = saveFrozen.value
    freezeSaves()
    try {
      const next = createEmptyState()
      if (!(await persist(next))) return false
      replace(next)
      return true
    } finally {
      if (!wasFrozen) unfreezeSaves()
    }
  }

  watch(
    state,
    () => {
      // 水合 / 远程同步写入：跳过持久化与广播（按对象身份判断，慢水合也不会误播）
      if (state.value === externalState) {
        externalState = null
        return
      }
      if (!hydrated.value) return
      const role = currentWindowRole()
      schedulePersist()
      // 话术库只回传脚本偏好；主屏 / 小游戏等只读窗口一律不回播会议状态
      if (role === 'scripts') sendPatch({ scripts: state.value.scripts })
      else if (role === 'console') sendState(state.value)
    },
    { deep: true }
  )

  syncHandlers.onState = applyRemote
  syncHandlers.onPatch = applyRemotePatch

  /** 冻结所有保存（重置会议时调用） */
  function freezeSaves(): void {
    saveFrozen.value = true
    if (saveTimer) {
      clearTimeout(saveTimer)
      saveTimer = null
    }
  }

  /**
   * 解除冻结。
   *
   * 重置后必须解冻，否则用户接下来整场会议都无法保存 ——
   * 冻结只应持续到「重置完成、重新进入平台」这一段。
   */
  function unfreezeSaves(): void {
    saveFrozen.value = false
  }

  /** 页面隐藏 / 关闭前同步落一份 localStorage，避免防抖窗口内丢数据 */
  function flushOnHide(): void {
    if (saveFrozen.value || currentWindowRole() === 'readonly') return
    if (!hydrated.value) return
    if (saveTimer) {
      clearTimeout(saveTimer)
      saveTimer = null
    }
    persistLocalMirror(state.value)
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushOnHide)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushOnHide()
    })
  }

  return {
    state,
    saveFrozen,
    freezeSaves,
    unfreezeSaves,
    hydrated,
    saveStatus,
    lastSavedAt,
    saveCount,
    committee,
    session,
    topic,
    backupDue,
    hydrate,
    patch,
    replace,
    applyRemote,
    applyRemotePatch,
    schedulePersist,
    flush,
    backup,
    importJson,
    resetAll,
    sendStateNow: () => sendStateNow(state.value),
  }
})
