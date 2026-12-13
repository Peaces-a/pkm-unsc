/* ============================================================
 * 主副屏同步
 * - 跨设备：开发服务器中转（SSE 下行 + fetch 上行，`/api/sync`）
 * - 单机兜底：BroadcastChannel（频道 `pkm-unsc-sync`）
 * Transport 接口已抽象，后续可替换为 WebSocket / Yjs
 * ============================================================ */
import type { AppState, DraftStatus, SyncMessage, TimerState } from './types'

export const SYNC_CHANNEL = 'pkm-unsc-sync'
export const CLIENT_ID = Math.random().toString(36).slice(2, 10)

export interface Transport {
  post(msg: SyncMessage): void
  subscribe(cb: (msg: SyncMessage) => void): void
  close(): void
}

function createBroadcastTransport(name = SYNC_CHANNEL): Transport | null {
  if (typeof BroadcastChannel === 'undefined') return null
  const bc = new BroadcastChannel(name)
  const cbs = new Set<(msg: SyncMessage) => void>()
  bc.onmessage = (e: MessageEvent) => {
    const msg = e.data as SyncMessage
    if (!msg || msg.sender === CLIENT_ID) return
    cbs.forEach((cb) => cb(msg))
  }
  return {
    post(msg) {
      try {
        bc.postMessage(msg)
      } catch {
        /* payload not cloneable — ignore */
      }
    },
    subscribe(cb) {
      cbs.add(cb)
    },
    close() {
      try {
        bc.close()
      } catch {
        /* ignore */
      }
      cbs.clear()
    },
  }
}

/**
 * 跨设备传输：由开发服务器中转（SSE 下行 + fetch 上行）。
 * 同一局域网内的多台电脑可共享状态；生产静态部署无此接口时自动回退 BroadcastChannel。
 */
function createHttpTransport(): Transport {
  const cbs = new Set<(msg: SyncMessage) => void>()
  const es = new EventSource('/api/sync')
  es.onmessage = (e: MessageEvent) => {
    try {
      const msg = JSON.parse(e.data) as SyncMessage
      if (!msg || msg.sender === CLIENT_ID) return
      cbs.forEach((cb) => cb(msg))
    } catch {
      /* ignore malformed frame */
    }
  }
  return {
    post(msg) {
      void fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg),
      }).catch(() => {})
    },
    subscribe(cb) {
      cbs.add(cb)
    },
    close() {
      try {
        es.close()
      } catch {
        /* ignore */
      }
      cbs.clear()
    },
  }
}

async function pickTransport(): Promise<Transport | null> {
  try {
    const res = await fetch('/api/sync', { method: 'HEAD' })
    if (res.ok) return createHttpTransport()
  } catch {
    /* server not reachable — fall back */
  }
  return createBroadcastTransport()
}

let transport: Transport | null = null
let started = false
const pendingPosts: SyncMessage[] = []

const handlers: {
  onMessage?: (msg: SyncMessage) => void
  onState?: (state: AppState) => void
  onPatch?: (patch: Partial<AppState>) => void
  onTimer?: (timer: TimerState) => void
  onAnnounce?: (payload: { status: DraftStatus; name: string }) => void
  onCommand?: (payload: { action: string; args?: unknown }) => void
  onView?: (view: string) => void
} = {}

/** 消息类型白名单：只放行确实定义过的 6 种 */
const MESSAGE_TYPES = new Set<string>([
  'state:full',
  'state:patch',
  'timer:update',
  'announce:result',
  'command',
  'view:change',
])

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * 同步消息的运行时校验。
 *
 * 通道收到的是外部数据：同一源下的任意页面、或局域网内任何能 POST /api/sync 的设备
 * 都能往这里塞消息。原先 dispatch 直接把 payload 当 SyncMessage 用，
 * 一条 {"type":"state:full","payload":{}} 就能让所有窗口的白屏
 * （state.value 变成 {} 后 drafts/countries 读取即抛错）。
 * 本地存档路径有 isRecognizableSave + migrate 双重防护，网络路径不该没有。
 */
export function isValidSyncMessage(msg: unknown): msg is SyncMessage {
  if (!isPlainObject(msg)) return false
  if (typeof msg.type !== 'string' || !MESSAGE_TYPES.has(msg.type)) return false
  if (typeof msg.sender !== 'string') return false
  if (typeof msg.ts !== 'number' || !Number.isFinite(msg.ts)) return false
  const p = msg.payload
  switch (msg.type) {
    case 'state:full':
    case 'state:patch':
      return isPlainObject(p)
    case 'timer:update':
      return (
        isPlainObject(p) &&
        typeof p.key === 'string' &&
        Number.isFinite(p.total) &&
        Number.isFinite(p.rem)
      )
    case 'announce:result':
      return (
        isPlainObject(p) &&
        typeof p.name === 'string' &&
        (p.status === 'pass' || p.status === 'fail' || p.status === 'veto')
      )
    case 'command':
      return isPlainObject(p) && typeof p.action === 'string'
    case 'view:change':
      return isPlainObject(p) && typeof p.view === 'string'
    default:
      return false
  }
}

function dispatch(msg: SyncMessage): void {
  if (!isValidSyncMessage(msg)) return
  handlers.onMessage?.(msg)
  switch (msg.type) {
    case 'state:full':
      handlers.onState?.(msg.payload)
      break
    case 'state:patch':
      handlers.onPatch?.(msg.payload)
      break
    case 'timer:update':
      handlers.onTimer?.(msg.payload)
      break
    case 'announce:result':
      handlers.onAnnounce?.(msg.payload)
      break
    case 'command':
      handlers.onCommand?.(msg.payload)
      break
    case 'view:change':
      handlers.onView?.(msg.payload.view)
      break
  }
}

function attach(t: Transport): void {
  transport = t
  t.subscribe(dispatch)
  const queued = pendingPosts.splice(0)
  queued.forEach((m) => t.post(m))
}

export function startSync(): void {
  if (started) return
  started = true
  void pickTransport().then((t) => {
    if (t) attach(t)
  })
}

export function stopSync(): void {
  transport?.close()
  transport = null
  started = false
}

function post(msg: SyncMessage): void {
  if (!transport) {
    if (pendingPosts.length < 100) pendingPosts.push(msg)
    return
  }
  transport.post(msg)
}

/** 去除 Vue Proxy，保证可结构化克隆；广播 payload 用 */
export function snapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/* ---------- 状态广播（节流，保证 <100ms 感知） ----------
 * 只保存状态引用，序列化延迟到节流窗口结束，避免每次按键/点击都全量克隆。 */
let pendingState: AppState | null = null
let stateTimer: ReturnType<typeof setTimeout> | null = null

export function sendState(state: AppState): void {
  pendingState = state
  if (stateTimer) return
  stateTimer = setTimeout(() => {
    stateTimer = null
    if (!pendingState) return
    const payload = snapshot(pendingState)
    pendingState = null
    post({ type: 'state:full', payload, sender: CLIENT_ID, ts: Date.now() })
  }, 60)
}

export function sendStateNow(state: AppState): void {
  pendingState = null
  if (stateTimer) {
    clearTimeout(stateTimer)
    stateTimer = null
  }
  post({ type: 'state:full', payload: snapshot(state), sender: CLIENT_ID, ts: Date.now() })
}

export function sendPatch(patch: Partial<AppState>): void {
  post({ type: 'state:patch', payload: snapshot(patch), sender: CLIENT_ID, ts: Date.now() })
}

export function sendTimer(timer: TimerState): void {
  post({ type: 'timer:update', payload: snapshot(timer), sender: CLIENT_ID, ts: Date.now() })
}

export function sendAnnounce(status: DraftStatus, name: string): void {
  post({ type: 'announce:result', payload: { status, name }, sender: CLIENT_ID, ts: Date.now() })
}

export function sendCommand(action: string, args?: unknown): void {
  post({ type: 'command', payload: { action, args }, sender: CLIENT_ID, ts: Date.now() })
}

export function sendView(view: string): void {
  post({ type: 'view:change', payload: { view }, sender: CLIENT_ID, ts: Date.now() })
}

export { handlers as syncHandlers }
