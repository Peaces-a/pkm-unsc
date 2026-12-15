/* POST /api/login — 完全自包含（Vercel 不打包本地 import） */
import { createHash, createHmac, randomUUID } from 'node:crypto'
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

function json(res, status, data, headers = {}) {
  res.writeHead(status, { ...CORS, ...headers, 'Access-Control-Expose-Headers': 'Retry-After', 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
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

  const { username, password } = req.body ?? {}
  if (typeof username !== 'string' || !username || Buffer.byteLength(username) > 128 ||
      typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
    return json(res, 400, { error: '请输入有效的账号和密码（密码最多 72 字节）' })
  }

  try {
    const acc = await getAccount(username)
    if (!acc || acc.disabled) return json(res, 401, { error: '账号或密码错误' })

    const key = 'login-attempts:' + createHash('sha256').update(username).digest('hex')
    const [attempts, ttl] = await redisCall('EVAL', [
      "local n = redis.call('INCR', KEYS[1])",
      "if n == 1 then redis.call('EXPIRE', KEYS[1], 60) end",
      "return {n, redis.call('TTL', KEYS[1])}",
    ].join('\n'), 1, key)
    if (attempts > 10) {
      return json(res, 429, { error: '登录尝试过多，请稍后重试' }, { 'Retry-After': String(Math.max(1, ttl)) })
    }
    const ok = await bcrypt.compare(password, acc.hash)
    if (!ok) return json(res, 401, { error: '账号或密码错误' })

    /*
     * 会话标识：账号被禁用、改密、降级时都会轮换。
     *
     * 旧账号里没有 session 字段 —— 若不补，token 里就没有 session，
     * 而校验端拿 undefined 与 undefined 比较会「相等」，
     * 等于「凭证轮换后旧会话立即失效」这条保护对旧账号完全不生效。
     * 这里首次登录时补一个并写回，以后每次改密都会换新的。
     */
    let session = typeof acc.session === 'string' && acc.session ? acc.session : ''
    if (!session) {
      session = randomUUID()
      acc.session = session
      await redisCall('SET', 'user:' + username, JSON.stringify(acc))
    }

    const exp = Date.now() + TOKEN_TTL_MS
    const token = signToken({ u: username, exp, role: acc.role, session })
    return json(res, 200, { token, exp, role: acc.role, username })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[login]', msg)
    return json(res, 500, { error: '登录服务暂不可用' })
  }
}
