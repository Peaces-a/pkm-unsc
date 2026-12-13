/* POST /api/verify — 完全自包含 */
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
  if (req.method !== 'POST') return json(res, 405, { error: '仅支持 POST' })

  const { token } = req.body ?? {}
  const payload = token ? verifyToken(String(token)) : null
  if (!payload) return json(res, 401, { valid: false })

  try {
    const acc = await getAccount(payload.u)
    if (!acc || acc.disabled) return json(res, 401, { valid: false })
    return json(res, 200, { valid: true, username: payload.u, role: acc.role, exp: payload.exp })
  } catch {
    return json(res, 200, { valid: true, username: payload.u, role: payload.role, exp: payload.exp })
  }
}
