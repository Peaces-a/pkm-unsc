/* GET /api/health → 环境诊断（不查 Redis，只报告配置是否存在） */
import { handlePreflight, json } from './_lib/auth'

export default async function handler(req: any, res: any) {
  if (handlePreflight(req, res)) return

  const envKeys = Object.keys(process.env)
    .filter((k) => /REDIS|KV_|UPSTASH|PKM_|VERCEL|NODE/i.test(k))
    .sort()

  let ioredisVersion = 'unknown'
  let ioredisError = ''
  try {
    const Redis = (await import('ioredis')).default
    ioredisVersion = typeof Redis === 'function' ? 'loaded' : 'bad-export'
  } catch (e) {
    ioredisError = e instanceof Error ? e.message : String(e)
  }

  return json(res, 200, {
    ok: !ioredisError,
    node: process.version,
    ioredis: ioredisVersion,
    ioredisError: ioredisError || undefined,
    hasRedisUrl: !!process.env.REDIS_URL,
    hasPkmSecret: !!process.env.PKM_SECRET,
    redisUrlScheme: process.env.REDIS_URL ? process.env.REDIS_URL.split(':')[0] : null,
    envKeys,
  })
}
