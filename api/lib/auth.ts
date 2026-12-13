/* ============================================================
 * 鉴权核心工具（Vercel Serverless 共用）
 * ------------------------------------------------------------
 * · 账号存 Redis（REDIS_URL，标准 TCP）
 * · 密码用 bcrypt 哈希，绝不存明文
 * · 登录成功签发 HMAC-SHA256 Token，默认 10 小时有效
 * ============================================================ */
import { createHmac, timingSafeEqual } from 'node:crypto'

/** Token 有效期：10 小时（客户端断网时按此判断） */
export const TOKEN_TTL_MS = 10 * 60 * 60 * 1000

function secret(): string {
  const s = process.env.PKM_SECRET
  if (!s || s.length < 16) {
    throw new Error('PKM_SECRET 未配置或过短（至少 16 字符）')
  }
  return s
}

export interface TokenPayload {
  u: string
  exp: number
  role: 'admin' | 'user'
}

export function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', secret()).update(body).digest('base64url')
  return body + '.' + sig
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = String(token).split('.')
    const body = parts[0]
    const sig = parts[1]
    if (!body || !sig) return null

    const expect = createHmac('sha256', secret()).update(body).digest('base64url')
    const a = Buffer.from(sig)
    const b = Buffer.from(expect)
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null

    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as TokenPayload
    if (!payload?.u || typeof payload.exp !== 'number') return null
    if (payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
}

export function handlePreflight(req: any, res: any): boolean {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS)
    res.end()
    return true
  }
  return false
}

export function json(res: any, status: number, data: unknown): void {
  res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

/* ---------- Redis 连接 ---------- */
/*
 * Vercel Serverless 的关键点：
 *   1. 函数实例会被冻结，长连接需要能自动重连
 *   2. 冷启动时连接是异步的，命令必须等 ready
 *   3. 必须显式设超时，否则会挂到函数的 10s 上限
 *   4. 'error' 事件必须监听，否则 ioredis 会抛未捕获异常直接崩掉函数
 *
 * 原实现没监听 error、也没等 ready —— 这正是
 * FUNCTION_INVOCATION_FAILED 的直接原因。
 */

function redisUrl(): string {
  const url = process.env.REDIS_URL
  if (!url) {
    const present = Object.keys(process.env)
      .filter((k) => /REDIS|KV_|UPSTASH/i.test(k))
      .sort()
    throw new Error(
      'REDIS_URL 未配置。当前相关变量: ' + (present.length ? present.join(', ') : '（无）')
    )
  }
  return url
}

let client: Redis | null = null

async function connect(): Promise<any> {
  const mod = await import("ioredis")
  const Redis = (mod as any).default ?? mod
  return new Promise((resolve, reject) => {
    const c = new Redis(redisUrl(), {
      connectTimeout: 6000,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
      keepAlive: 10000,
      enableReadyCheck: true,
    })

    c.on('error', (e: Error) => console.error('[redis]', e.message))

    const timer = setTimeout(() => reject(new Error('Redis 连接超时（6 秒）')), 6000)

    c.once('ready', () => {
      clearTimeout(timer)
      resolve(c)
    })
    c.once('error', (e: Error) => {
      clearTimeout(timer)
      reject(e)
    })
  })
}

async function getClient(): Promise<Redis> {
  if (client && client.status === 'ready') return client
  if (client) {
    try {
      client.disconnect()
    } catch {
      /* 忽略 */
    }
    client = null
  }
  client = await connect()
  return client
}

async function redisCall(command: string, ...args: string[]): Promise<any> {
  const c = await getClient()
  return c.call(command, ...args)
}

/* ---------- 账号存储 ---------- */

export interface Account {
  hash: string
  role: 'admin' | 'user'
  created: number
  disabled?: boolean
}

export async function getAccount(username: string): Promise<Account | null> {
  const raw = await redisCall('GET', 'user:' + username)
  if (!raw) return null
  try {
    return JSON.parse(String(raw)) as Account
  } catch {
    return null
  }
}

export async function setAccount(username: string, account: Account): Promise<void> {
  await redisCall('SET', 'user:' + username, JSON.stringify(account))
}

export async function deleteAccount(username: string): Promise<void> {
  await redisCall('DEL', 'user:' + username)
}

export async function listUsernames(): Promise<string[]> {
  const keys = await redisCall('KEYS', 'user:*')
  if (!Array.isArray(keys)) return []
  return keys.map((k) => String(k).replace(/^user:/, '')).sort()
}
