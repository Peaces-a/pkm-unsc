/* ============================================================
 * 鉴权核心工具（Vercel Serverless 共用）
 * ------------------------------------------------------------
 * · 账号存 Redis（Vercel 集成 或 Upstash REST），key = user:<用户名>
 * · 密码用 bcrypt 哈希，绝不存明文
 * · 登录成功签发 HMAC-SHA256 Token，默认 10 小时有效
 *   （客户端断网时靠这个本地有效期判断，不联网也能继续用）
 * ============================================================ */
import { createHmac, timingSafeEqual } from 'node:crypto'

/** Token 有效期：10 小时（客户端断网时按此判断） */
export const TOKEN_TTL_MS = 10 * 60 * 60 * 1000

/** 从环境变量读密钥；未配置时直接报错，避免签发可伪造的 Token */
function secret(): string {
  const s = process.env.PKM_SECRET
  if (!s || s.length < 16) {
    throw new Error('PKM_SECRET 未配置或过短（至少 16 字符）')
  }
  return s
}

export interface TokenPayload {
  /** 用户名 */
  u: string
  /** 过期时间戳（ms） */
  exp: number
  /** 角色：admin 可进管理后台 */
  role: 'admin' | 'user'
}

/** 签发 Token：base64url(payload).base64url(hmac) */
export function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', secret()).update(body).digest('base64url')
  return body + '.' + sig
}

/** 校验 Token；返回 payload 或 null */
export function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = String(token).split('.')
    const body = parts[0]
    const sig = parts[1]
    if (!body || !sig) return null

    const expect = createHmac('sha256', secret()).update(body).digest('base64url')
    const a = Buffer.from(sig)
    const b = Buffer.from(expect)
    // 恒定时间比较，防时序攻击
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null

    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as TokenPayload
    if (!payload?.u || typeof payload.exp !== 'number') return null
    if (payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

/** 统一 CORS（Electron 是 file:// / app://，需要允许） */
export const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
}

/** 预检请求直接放行 */
export function handlePreflight(req: any, res: any): boolean {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS)
    res.end()
    return true
  }
  return false
}

/** 统一的 JSON 响应 */
export function json(res: any, status: number, data: unknown): void {
  res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

/* ---------- 账号存储 ---------- */
/*
 * 支持两种连接方式，自动探测：
 *
 *   1. REDIS_URL —— Vercel 的 Redis 集成（如 redis-bistre-battery）注入的
 *      标准 Redis 协议地址（redis:// 或 rediss://），用 ioredis 连接。
 *   2. KV_REST_API_URL + KV_REST_API_TOKEN —— Upstash 的 HTTP REST 接口。
 *
 * 两者都不可用时抛错，避免静默失败导致「登录总提示服务不可用」。
 */

export interface Account {
  /** bcrypt 哈希 */
  hash: string
  /** 角色 */
  role: 'admin' | 'user'
  /** 创建时间 */
  created: number
  /** 是否禁用 */
  disabled?: boolean
}

/** 标准 Redis 连接串（Vercel Redis 集成注入） */
const REDIS_URL = () => process.env.REDIS_URL
/** Upstash REST 凭据（自建 Upstash 时使用） */
const REST_URL = () => process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
const REST_TOKEN = () => process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN

/** ioredis 实例（Serverless 复用，避免每次冷启动都新建连接） */
let redisClient: any = null

async function getRedis(): Promise<any> {
  const url = REDIS_URL()
  if (!url) throw new Error('REDIS_URL 未配置')
  if (redisClient) return redisClient

  const mod = await import('ioredis')
  const Redis = mod.default
  redisClient = new Redis(url, {
    maxRetriesPerRequest: 2,
    connectTimeout: 5000,
  })
  redisClient.on('error', (e: Error) => console.error('[redis]', e.message))
  return redisClient
}

/** 统一命令入口：优先 REDIS_URL，其次 Upstash REST */
async function kv(command: (string | number)[]): Promise<any> {
  // 方式 1：标准 Redis 协议
  if (REDIS_URL()) {
    const client = await getRedis()
    const cmd = String(command[0])
    const args = command.slice(1).map(String)
    return client.call(cmd, ...args)
  }

  // 方式 2：Upstash REST
  const url = REST_URL()
  const token = REST_TOKEN()
  if (!url || !token) {
    throw new Error('未配置存储：请设置 REDIS_URL，或 KV_REST_API_URL + KV_REST_API_TOKEN')
  }
  const path = command.map((c) => encodeURIComponent(String(c))).join('/')
  const res = await fetch(url + '/' + path, {
    headers: { Authorization: 'Bearer ' + token },
  })
  if (!res.ok) throw new Error('存储请求失败: ' + res.status)
  const body = await res.json()
  return body.result
}

/** 读账号 */
export async function getAccount(username: string): Promise<Account | null> {
  const raw = await kv(['GET', 'user:' + username])
  if (!raw) return null
  try {
    return JSON.parse(String(raw)) as Account
  } catch {
    return null
  }
}

/** 写账号 */
export async function setAccount(username: string, account: Account): Promise<void> {
  await kv(['SET', 'user:' + username, JSON.stringify(account)])
}

/** 删账号 */
export async function deleteAccount(username: string): Promise<void> {
  await kv(['DEL', 'user:' + username])
}

/** 列出全部账号名 */
export async function listUsernames(): Promise<string[]> {
  const keys = (await kv(['KEYS', 'user:*'])) as string[] | null
  if (!Array.isArray(keys)) return []
  return keys.map((k) => String(k).replace(/^user:/, '')).sort()
}
