/** @vitest-environment node */
import { createHmac } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import admin from '../api/admin'
import login from '../api/login'
import verify from '../api/verify'

const redis = vi.hoisted(() => vi.fn())
vi.mock('ioredis', () => ({
  default: class {
    status = 'ready'
    call = redis
    on() {}
    once(event: string, callback: () => void) {
      if (event === 'ready') queueMicrotask(callback)
    }
    removeListener() {}
    disconnect() {}
  },
}))

const secret = 'unit-test-session-signing-key'
function fixtureToken(session?: string) {
  const payload = { u: 'test-admin', role: 'admin', exp: Date.now() + 60_000, session }
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const mac = createHmac('sha256', secret).update(body).digest('base64url')
  return body + '.' + mac
}

function response() {
  return { writeHead: vi.fn(), end: vi.fn() }
}

describe('账号会话', () => {
  beforeEach(() => {
    vi.stubEnv('PKM_SECRET', secret)
    vi.stubEnv('REDIS_URL', 'redis://127.0.0.1:6379')
    redis.mockReset()
  })

  it('正常读取当前管理员的账号列表', async () => {
    redis.mockResolvedValueOnce(JSON.stringify({ role: 'admin', session: 'current' }))
    redis.mockResolvedValueOnce(['0', []])
    const res = response()
    await admin({ method: 'GET', headers: { authorization: 'Bearer ' + fixtureToken('current') } }, res)
    expect(res.writeHead).toHaveBeenCalledWith(200, expect.anything())
    expect(res.end).toHaveBeenCalledWith('{"accounts":[]}')
  })

  it('账号禁用后拒绝其原有管理员会话', async () => {
    redis.mockResolvedValueOnce(JSON.stringify({ role: 'admin', disabled: true }))
    const res = response()
    await admin({ method: 'GET', headers: { authorization: 'Bearer ' + fixtureToken() } }, res)
    expect(res.writeHead).toHaveBeenCalledWith(401, expect.anything())
  })

  it('凭证轮换后原有会话失效', async () => {
    redis.mockResolvedValueOnce(JSON.stringify({ role: 'admin', session: 'new' }))
    const res = response()
    await verify({ method: 'POST', body: { token: fixtureToken('previous') } }, res)
    expect(res.writeHead).toHaveBeenCalledWith(401, expect.anything())
  })

  it('登录超出服务端限额时返回重试时间', async () => {
    redis.mockResolvedValueOnce(JSON.stringify({ role: 'user' }))
    redis.mockResolvedValueOnce([11, 25])
    const res = response()
    await login({ method: 'POST', body: { username: 'fixture-user', password: 'fixture-password' } }, res)
    expect(res.writeHead).toHaveBeenCalledWith(429, expect.objectContaining({ 'Retry-After': '25' }))
  })
})
