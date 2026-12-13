import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import bcrypt from 'bcryptjs'
import Redis from 'ioredis'

const NL = String.fromCharCode(10)
for (const line of readFileSync(resolve(process.cwd(), '.env.local'), 'utf8').split(NL)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}

const client = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2, connectTimeout: 10000 })

const accounts = [
  { username: 'Peace', password: 'Peace060805', role: 'admin' },
  { username: 'PKMUN', password: 'PKMUN1213', role: 'user' },
]

try {
  for (const a of accounts) {
    const hash = await bcrypt.hash(a.password, 10)
    const existed = await client.get('user:' + a.username)
    const created = existed ? JSON.parse(existed).created : Date.now()
    await client.set('user:' + a.username, JSON.stringify({
      hash, role: a.role, created, disabled: false
    }))
    console.log((existed ? '更新' : '创建') + ': ' + a.username + ' (' + a.role + ')')
  }

  console.log('--- 当前账号 ---')
  const keys = await client.keys('user:*')
  for (const k of keys) {
    const a = JSON.parse(await client.get(k))
    const name = k.replace('user:', '')
    const test = accounts.find(x => x.username === name)
    const ok = test ? await bcrypt.compare(test.password, a.hash) : null
    console.log('  ' + name + '  role=' + a.role + '  disabled=' + !!a.disabled + (ok === null ? '' : '  密码校验=' + (ok ? 'OK' : 'FAIL')))
  }
} catch (e) {
  console.error('失败:', e.message)
} finally {
  client.disconnect()
}