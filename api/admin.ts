/* /api/admin — 完全自包含 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcryptjs'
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

function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', secret()).update(body).digest('base64url')
  return body + '.' + sig
}

function verifyToken(token) {
  try {
    const parts = String(token).split('.')
    const body = parts[0]
    const sig = parts[1]
    if (!body || !sig) return null
    const expect = createHmac('sha256', secret()).update(body).digest('base64url')
    const a = Buffer.from(sig)
    const b = Buffer.from(expect)
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString())
    if (!payload || !payload.u || typeof payload.exp !== 'number') return null
    if (payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

function json(res, status, data) {
  res.writeHead(status, { ...CORS, 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

function redisUrl() {
  const url = process.env.REDIS_URL
  if (!url) {
    const present = Object.keys(process.env).filter((k) => /REDIS|KV_|UPSTASH/i.test(k)).sort()
    throw new Error('REDIS_URL 未配置。当前相关变量: ' + (present.length ? present.join(', ') : '无'))
  }
  return url
}

let client = null

function connect() {
  return new Promise((resolve, reject) => {
    const c = new Redis(redisUrl(), {
      connectTimeout: 6000,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
      keepAlive: 10000,
      enableReadyCheck: true,
    })
    c.on('error', (e) => console.error('[redis]', e.message))
    const timer = setTimeout(() => reject(new Error('Redis 连接超时（6 秒）')), 6000)
    c.once('ready', () => {
      clearTimeout(timer)
      resolve(c)
    })
    c.once('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
  })
}

async function getClient() {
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

async function setAccount(username, account) {
  await redisCall('SET', 'user:' + username, JSON.stringify(account))
}

async function deleteAccount(username) {
  await redisCall('DEL', 'user:' + username)
}

async function listUsernames() {
  const keys = await redisCall('KEYS', 'user:*')
  if (!Array.isArray(keys)) return []
  return keys.map((k) => String(k).replace(/^user:/, '')).sort()
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS)
    return res.end()
  }

  const raw = String(req.headers.authorization ?? '')
  const token = raw.startsWith('Bearer ') ? raw.slice(7) : ''
  const payload = verifyToken(token)
  if (!payload) return json(res, 401, { error: '登录已过期，请重新登录' })
  if (payload.role !== 'admin') return json(res, 403, { error: '仅管理员可访问' })

  const authName = payload.u

  try {
    if (req.method === 'GET') {
      const names = await listUsernames()
      const list = await Promise.all(
        names.map(async (n) => {
          const a = await getAccount(n)
          if (!a) return null
          return { username: n, role: a.role, created: a.created, disabled: !!a.disabled }
        })
      )
      return json(res, 200, { accounts: list.filter(Boolean) })
    }

    if (req.method === 'POST') {
      const { username, password, role } = req.body ?? {}
      const name = String(username ?? '').trim()
      if (!name) return json(res, 400, { error: '请输入用户名' })
      if (!/^[a-zA-Z0-9_-]{2,32}$/.test(name)) {
        return json(res, 400, { error: '用户名只能用字母、数字、下划线、连字符（2-32 位）' })
      }
      if (String(password ?? '').length < 6) {
        return json(res, 400, { error: '密码至少 6 位' })
      }
      const r = role === 'admin' ? 'admin' : 'user'
      const existing = await getAccount(name)
      const hash = await bcrypt.hash(String(password), 10)
      await setAccount(name, {
        hash,
        role: r,
        created: existing?.created ?? Date.now(),
        disabled: false,
      })
      return json(res, 200, { ok: true, created: !existing, username: name, role: r })
    }

    if (req.method === 'DELETE') {
      const name = String(req.query?.username ?? '').trim()
      if (!name) return json(res, 400, { error: '缺少用户名' })
      if (name === authName) return json(res, 400, { error: '不能删除当前登录的账号' })
      await deleteAccount(name)
      return json(res, 200, { ok: true })
    }

    if (req.method === 'PATCH') {
      const { username, disabled } = req.body ?? {}
      const name = String(username ?? '').trim()
      if (!name) return json(res, 400, { error: '缺少用户名' })
      if (name === authName && disabled) return json(res, 400, { error: '不能禁用当前登录的账号' })
      const acc = await getAccount(name)
      if (!acc) return json(res, 404, { error: '账号不存在' })
      acc.disabled = !!disabled
      await setAccount(name, acc)
      return json(res, 200, { ok: true, disabled: acc.disabled })
    }

    return json(res, 405, { error: '不支持的方法' })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[admin]', msg)
    return json(res, 500, { error: msg })
  }
}
