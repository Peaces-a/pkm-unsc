#!/usr/bin/env node
/* ============================================================
 * 初始化管理员账号（本地运行，写入云端 Redis）
 * ------------------------------------------------------------
 * 用法：
 *   node scripts/init-admin.mjs <用户名> <密码>
 *
 * 需要的环境变量（在 .env.local 里写，或直接 export）：
 *   REDIS_URL            ← Vercel Redis 集成提供的连接串（推荐）
 *   或
 *   KV_REST_API_URL + KV_REST_API_TOKEN   ← Upstash REST
 *
 * 脚本会用 bcrypt 哈希密码，然后把账号写进 Redis。
 * ============================================================ */
import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

/* 读 .env.local（简单实现，避免额外依赖 dotenv） */
const envFile = resolve(process.cwd(), '.env.local')
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  }
}

const [username, password] = process.argv.slice(2)

if (!username || !password) {
  console.error('用法: node scripts/init-admin.mjs <用户名> <密码>')
  process.exit(1)
}
if (password.length < 6 || Buffer.byteLength(password) > 72) {
  console.error('密码至少 6 位且最多 72 字节')
  process.exit(1)
}

const REDIS_URL = process.env.REDIS_URL
const REST_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const REST_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN

if (!REDIS_URL && (!REST_URL || !REST_TOKEN)) {
  console.error('缺少存储配置。请设置：')
  console.error('  REDIS_URL                        （Vercel Redis 集成）')
  console.error('或')
  console.error('  KV_REST_API_URL + KV_REST_API_TOKEN  （Upstash REST）')
  process.exit(1)
}

/** 写入一条账号 */
async function setAccount(name, account) {
  const key = 'user:' + name
  const value = JSON.stringify(account)

  if (REDIS_URL) {
    const { default: Redis } = await import('ioredis')
    const client = new Redis(REDIS_URL, { maxRetriesPerRequest: 2 })
    try {
      await client.set(key, value)
    } finally {
      client.disconnect()
    }
    return
  }

  const path = ['SET', key, value].map((c) => encodeURIComponent(String(c))).join('/')
  const res = await fetch(REST_URL + '/' + path, {
    headers: { Authorization: 'Bearer ' + REST_TOKEN },
  })
  if (!res.ok) throw new Error('存储请求失败: ' + res.status + ' ' + (await res.text()))
}

const hash = await bcrypt.hash(password, 10)
await setAccount(username, {
  hash,
  role: 'admin',
  created: Date.now(),
  disabled: false,
  session: randomUUID(),
})

console.log('✓ 管理员账号已创建: ' + username)
console.log('  现在可以用它登录客户端 / 网页版了')
