/* POST /api/verify — 完全自包含 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import Redis from 'ioredis'

const TOKEN_TTL_MS = 10 * 60 * 60 * 1000
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
}

function secret() {
  const s = process.env.PKM_SECRET
  if (!s || s.length < 16) throw new Error('PKM_SECRET 未配置或过短（至少 16 字符）')
  return s
}

function verifyToken(token) {
  try {
    if (typeof token !== 'string' || token.length > 2048) return null
    const parts = token.split('.')
    if (parts.length !== 2) return null
    const body = parts[0]
    const sig = parts[1]
    if (!body || !sig) return null
    const expect = createHmac('sha256', secret()).update(body).digest('base64url')
    const a = Buffer.from(sig)
    const b = Buffer.from(expect)
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString())
    if (typeof payload?.u !== 'string' || !payload.u || !Number.isFinite(payload.exp)) return null
    if (payload.exp <= Date.now()) return null
    return payload
  } catch {
    return null
  }
}

function json(res, status, data) {
  res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

function redisUrl() {
  const url = process.env.REDIS_URL
  if (!url) throw new Error('REDIS_URL 未配置')
  return url
}

let client = null
let connecting = null

function connect() {
  return new Promise((resolve, reject) => {
    const c = new Redis(redisUrl(), {
      connectTimeout: 4500,
      commandTimeout: 2500,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
      keepAlive: 10000,
      enableReadyCheck: true,
    })
    c.on('error', (e) => console.error('[redis]', e.message))
    const finish = (err) => {
      clearTimeout(timer)
      c.removeListener('ready', ready)
      c.removeListener('error', finish)
      if (err) {
        c.disconnect()
        reject(err)
      } else resolve(c)
    }
    const ready = () => finish(null)
    const timer = setTimeout(() => finish(new Error('Redis 连接超时')), 5000)
    c.once('ready', ready)
    c.once('error', finish)
  })
}

async function getClient() {
  if (client?.status === 'ready') return client
  if (!connecting) {
    client?.disconnect()
    client = null
    connecting = connect().then((connection) => {
      client = connection
      return connection
    }).finally(() => { connecting = null })
  }
  return connecting
}

async function redisCall(command, ...args) {
  const c = await getClient()
  return c.call(command, ...args)
}

async function getAccount(username) {
  const raw = await redisCall('GET', 'user:' + username)
  if (!raw) return null
  try {
    return JSON.parse(String(raw))
  } catch {
    return null
  }
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS)
    return res.end()
  }
  if (req.method !== 'POST') return json(res, 405, { error: '仅支持 POST' })

  const { token } = req.body ?? {}
  const payload = verifyToken(token)
  if (!payload) return json(res, 401, { valid: false })

  try {
    const acc = await getAccount(payload.u)
    /*
     * 必须同时满足：账号存在、未停用、token 的会话标识与账号当前一致。
     * 用 !payload.session 挡掉「没有 session 的旧 token」，
     * 否则新旧字段都缺省时 undefined === undefined 会被误判为通过。
     */
    if (!acc || acc.disabled || !payload.session || acc.session !== payload.session) {
      return json(res, 401, { valid: false })
    }
    return json(res, 200, { valid: true, username: payload.u, role: acc.role, exp: payload.exp })
  } catch (err) {
    console.error('[verify]', err instanceof Error ? err.message : String(err))
    return json(res, 503, { error: '登录服务暂不可用' })
  }
}
