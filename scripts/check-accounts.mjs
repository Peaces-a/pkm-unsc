import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Redis from 'ioredis'

const envFile = resolve(process.cwd(), '.env.local')
const NL = String.fromCharCode(10)
for (const line of readFileSync(envFile, 'utf8').split(NL)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}

const client = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2, connectTimeout: 8000 })

try {
  const keys = await client.keys('user:*')
  console.log('账号数:', keys.length)
  for (const k of keys) {
    const raw = await client.get(k)
    const a = JSON.parse(raw)
    console.log('  ' + k + ' role=' + a.role + ' disabled=' + !!a.disabled)
  }
} catch (e) {
  console.error('连接失败:', e.message)
} finally {
  client.disconnect()
}