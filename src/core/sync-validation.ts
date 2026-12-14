import type { SyncMessage } from './types.ts'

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

/** 校验网络及窗口间同步消息的结构。 */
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
