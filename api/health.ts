/* GET /api/health — 完全自包含的诊断 */
import { createHmac } from 'node:crypto'
import bcrypt from 'bcryptjs'
import Redis from 'ioredis'

const CORS = { 'Access-Control-Allow-Origin': '*' }

export default async function handler(req, res) {
  const steps = {}

  try {
    createHmac('sha256', 'x').update('y').digest('hex')
    steps.crypto = 'ok'
  } catch (e) {
    steps.crypto = 'FAIL: ' + (e instanceof Error ? e.message : String(e))
  }

  try {
    steps.ioredis = typeof Redis === 'function' ? 'ok' : 'bad-export'
  } catch (e) {
    steps.ioredis = 'FAIL: ' + (e instanceof Error ? e.message : String(e))
  }

  try {
    steps.bcryptjs = typeof bcrypt?.hash === 'function' ? 'ok' : 'bad-export'
  } catch (e) {
    steps.bcryptjs = 'FAIL: ' + (e instanceof Error ? e.message : String(e))
  }

  // 实际连一次 Redis
  try {
    if (!process.env.REDIS_URL) throw new Error('REDIS_URL 未配置')
    const c = new Redis(process.env.REDIS_URL, {
      connectTimeout: 6000,
      maxRetriesPerRequest: 1,
      retryStrategy: (t) => (t > 2 ? null : 500),
      keepAlive: 10000,
    })
    c.on('error', () => {})
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('连接超时')), 6000)
      c.once('ready', () => {
        clearTimeout(timer)
        resolve()
      })
      c.once('error', (e) => {
        clearTimeout(timer)
        reject(e)
      })
    })
    const keys = await c.keys('user:*')
    steps.redis = 'ok (' + keys.length + ' 个账号)'
    c.disconnect()
  } catch (e) {
    steps.redis = 'FAIL: ' + (e instanceof Error ? e.message : String(e))
  }

  res.writeHead(200, { ...CORS, 'Content-Type': 'application/json; charset=utf-8' })
  res.end(
    JSON.stringify(
      {
        node: process.version,
        hasRedisUrl: !!process.env.REDIS_URL,
        hasPkmSecret: !!process.env.PKM_SECRET,
        steps,
      },
      null,
      2
    )
  )
}
