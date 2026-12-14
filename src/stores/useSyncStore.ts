/* ============================================================
 * 主副屏同步状态：连接指示、命令路由、视图焦点
 * ============================================================ */
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { sendCommand, sendView, syncHandlers } from '../core/sync'
import { applyProjectedMode, readMode } from '../core/mode'
import { isAuxWindow } from '../core/windowRole'
import { useDraftStore } from './useDraftStore'
import type { DraftStatus } from '../core/types'
import { useConferenceStore } from './useConferenceStore'

export interface MainCommand {
  action: string
  args?: unknown
}

export const useSyncStore = defineStore('sync', () => {
  const conference = useConferenceStore()
  const drafts = useDraftStore()

  const supported = typeof BroadcastChannel !== 'undefined'
  const lastRemoteAt = ref(0)
  const now = ref(Date.now())
  const focusedView = ref<string>('/control/rollcall')
  const mainHandler = ref<((cmd: MainCommand) => void) | null>(null)
  /** 控制台是否已放行主屏进入（由控制台按钮决定，用于主屏开屏动画联动） */
  const mainEntered = ref(false)

  /*
   * 心跳时钟：驱动「主屏在线」的判断。
   * store 是单例、正常只执行一次；但 HMR / 极端场景下重复创建会叠加定时器，
   * 这里用模块级句柄保证只保留一个。
   */
  if (typeof window !== 'undefined') {
    const w = window as unknown as { __pkmSyncClock?: ReturnType<typeof setInterval> }
    if (w.__pkmSyncClock) clearInterval(w.__pkmSyncClock)
    w.__pkmSyncClock = setInterval(() => {
      now.value = Date.now()
    }, 2000)
  }

  const mainOnline = computed(() => supported && now.value - lastRemoteAt.value < 5000)

  syncHandlers.onMessage = () => {
    lastRemoteAt.value = Date.now()
  }

  /**
   * 话术库 / 小游戏 / 主屏等副窗口：不回应「请求状态」。
   * 否则副窗口会用自己默认的 focusedView 覆盖主屏的页面焦点，
   * 导致主屏取不到当前轮次、既不显示「当前发言 / 下一位」也不播报发言动画。
   */
  function sendProjectionSettings(): void {
    if (isAuxWindow()) return
    sendCommand('projection-settings', { mode: readMode(), boardStage: drafts.boardStage, p5Preview: drafts.p5Preview })
  }

  watch(() => [drafts.boardStage, drafts.p5Preview], sendProjectionSettings)

  function applyProjectionSettings(args: unknown): void {
    if (typeof window === 'undefined' || !/^#\/(main|main-screen)\b/.test(location.hash)) return
    if (!args || typeof args !== 'object') return
    const { mode, boardStage, p5Preview } = args as Record<string, unknown>
    if (mode === 'unsc' || mode === 'general') applyProjectedMode(mode)
    if (boardStage === null || boardStage === 'p5' || boardStage === 'vote') drafts.boardStage = boardStage
    if (p5Preview === null) drafts.p5Preview = null
    else if (Array.isArray(p5Preview) && p5Preview.every((name) => typeof name === 'string')) {
      drafts.p5Preview = [...p5Preview]
    }
  }

  syncHandlers.onCommand = (payload) => {
    if (payload.action === 'request-state') {
      if (isAuxWindow()) return
      conference.sendStateNow()
      // 主屏（重新）打开时可能错过 view:change，这里补一次当前页面，保证焦点轮次正确
      sendView(focusedView.value)
      sendProjectionSettings()
      return
    }
    if (payload.action === 'request-enter') {
      // 主屏询问：控制台若已放行则同步开屏状态
      if (!isAuxWindow() && mainEntered.value) sendCommand('system-enter')
      return
    }
    if (payload.action === 'projection-settings') {
      applyProjectionSettings(payload.args)
      return
    }
    if (payload.action === 'system-enter') {
      mainEntered.value = true
      return
    }
    if (payload.action === 'system-exit') {
      mainEntered.value = false
      return
    }
    mainHandler.value?.(payload)
  }

  syncHandlers.onView = (view) => {
    focusedView.value = view
  }

  /** 主屏注册命令处理器（离开时传 null 注销） */
  function setMainHandler(fn: ((cmd: MainCommand) => void) | null): void {
    mainHandler.value = fn
  }

  function pushAnnounce(status: DraftStatus, name: string): void {
    sendCommand('announce', { status, name })
  }

  function pushClear(): void {
    sendCommand('clear')
  }

  function pushFullscreen(): void {
    sendCommand('fullscreen')
  }

  function requestState(): void {
    sendCommand('request-state')
  }

  function broadcastView(view: string): void {
    focusedView.value = view
    sendView(view)
  }

  function heartbeat(): void {
    sendCommand('heartbeat')
  }

  /** 控制台放行主屏进入：本地标记并广播，主屏据此结束开屏动画 */
  function allowMainEnter(): void {
    mainEntered.value = true
    sendProjectionSettings()
    sendCommand('system-enter')
  }

  /** 主屏加载时询问控制台是否可以进入 */
  function requestSystemEnter(): void {
    sendCommand('request-enter')
  }

  /** 关闭主屏，使其回到开屏欢迎状态 */
  function closeMain(): void {
    mainEntered.value = false
    sendCommand('system-exit')
  }

  return {
    supported,
    lastRemoteAt,
    mainOnline,
    focusedView,
    mainEntered,
    allowMainEnter,
    closeMain,
    requestSystemEnter,
    setMainHandler,
    pushAnnounce,
    pushClear,
    pushFullscreen,
    requestState,
    broadcastView,
    heartbeat,
  }
})
