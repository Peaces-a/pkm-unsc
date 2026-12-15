/* /api/admin — 完全自包含 */
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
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

async function changeAccount(authKey, authValue, username, previous, next) {
  return redisCall('EVAL', [
    "if redis.call('GET', KEYS[1]) ~= ARGV[1] then return -1 end",
    "if (redis.call('GET', KEYS[2]) or '') ~= ARGV[2] then return 0 end",
    "if ARGV[3] == '' then redis.call('DEL', KEYS[2])",
    "else redis.call('SET', KEYS[2], ARGV[3]) end",
    'return 1',
  ].join('\n'), 2, authKey, 'user:' + username, authValue, previous ?? '', next ? JSON.stringify(next) : '')
}

async function listUsernames() {
  const keys = new Set()
  let cursor = '0'
  do {
    const [next, batch] = await redisCall('SCAN', cursor, 'MATCH', 'user:*', 'COUNT', 100)
    cursor = next
    for (const key of batch) keys.add(key.slice(5))
  } while (cursor !== '0')
  return [...keys].sort()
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
  const authName = payload.u

  try {
    /*
   * 受保护的账号：任何管理员都不能删除、禁用或降级。
   *
   * 用途是留一个「兜底管理员」—— 万一别的管理员误操作把自己或彼此
   * 删掉/禁用，至少还有一个账号能进后台收拾。
   *
   * 名单写死在代码里而不是存 Redis：存 Redis 的话，
   * 能改 Redis 的人也能把名单删掉，保护就形同虚设。
   */
  const PROTECTED = new Set(['Peace'])

  const authKey = 'user:' + authName
    const authValue = await redisCall('GET', authKey)
    const current = authValue ? JSON.parse(authValue) : null
    if (!current || current.disabled || !payload.session || current.session !== payload.session) {
      return json(res, 401, { error: '登录已过期，请重新登录' })
    }
    if (current.role !== 'admin') return json(res, 403, { error: '仅管理员可访问' })

    async function update(name, previous, next, success) {
      const result = await changeAccount(authKey, authValue, name, previous, next)
      if (result === -1) return json(res, 401, { error: '登录已过期，请重新登录' })
      if (result === 0) return json(res, 409, { error: '账号已被其他操作修改，请重试' })
      return json(res, 200, success)
    }

    if (req.method === 'GET') {
      const names = await listUsernames()
      const list = await Promise.all(
        names.map(async (n) => {
          const a = await getAccount(n)
          if (!a) return null
          return {
            username: n,
            role: a.role,
            created: a.created,
            disabled: !!a.disabled,
            /* 前端据此禁用删除/停用按钮并显示锁标记 */
            protected: PROTECTED.has(n),
          }
        })
      )
      return json(res, 200, { accounts: list.filter(Boolean) })
    }

    if (req.method === 'POST') {
      const { username, password, role } = req.body ?? {}
      const name = typeof username === 'string' ? username.trim() : ''
      if (!/^[a-zA-Z0-9_-]{2,32}$/.test(name)) {
        return json(res, 400, { error: '用户名只能用字母、数字、下划线、连字符（2-32 位）' })
      }
      if (typeof password !== 'string' || password.length < 6 || Buffer.byteLength(password) > 72) {
        return json(res, 400, { error: '密码至少 6 位且最多 72 字节' })
      }
      if (role !== 'admin' && role !== 'user') return json(res, 400, { error: '账号角色无效' })
      if (PROTECTED.has(name) && role !== 'admin') {
        return json(res, 403, { error: `${name} 是受保护的账号，不能降为普通用户` })
      }
      if (name === authName && role !== 'admin') return json(res, 400, { error: '不能取消自己的管理员角色' })
      const rawAccount = await redisCall('GET', 'user:' + name)
      const existing = rawAccount ? JSON.parse(rawAccount) : null
      const hash = await bcrypt.hash(password, 10)
      return await update(name, rawAccount, {
        hash, role, created: existing?.created ?? Date.now(),
        disabled: existing?.disabled ?? false, session: randomUUID(),
      }, { ok: true, created: !existing, username: name, role })
    }

    if (req.method === 'DELETE') {
      const name = typeof req.query?.username === 'string' ? req.query.username.trim() : ''
      if (!name) return json(res, 400, { error: '缺少用户名' })
      if (PROTECTED.has(name)) {
        return json(res, 403, { error: `${name} 是受保护的账号，不能删除` })
      }
      if (name === authName) return json(res, 400, { error: '不能删除当前登录的账号' })
      const rawAccount = await redisCall('GET', 'user:' + name)
      return await update(name, rawAccount, null, { ok: true })
    }

    if (req.method === 'PATCH') {
      const { username, disabled } = req.body ?? {}
      const name = typeof username === 'string' ? username.trim() : ''
      if (!name || typeof disabled !== 'boolean') return json(res, 400, { error: '缺少用户名或账号状态无效' })
      if (PROTECTED.has(name) && disabled) {
        return json(res, 403, { error: `${name} 是受保护的账号，不能停用` })
      }
      if (name === authName && disabled) return json(res, 400, { error: '不能禁用当前登录的账号' })
      const rawAccount = await redisCall('GET', 'user:' + name)
      if (!rawAccount) return json(res, 404, { error: '账号不存在' })
      const acc = JSON.parse(rawAccount)
      if (!!acc.disabled === disabled) return json(res, 200, { ok: true, disabled })
      return await update(name, rawAccount, { ...acc, disabled, session: randomUUID() }, { ok: true, disabled })
    }

    return json(res, 405, { error: '不支持的方法' })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[admin]', msg)
    return json(res, 500, { error: '账号服务暂不可用' })
  }
}
