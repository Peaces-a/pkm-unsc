/* GET /api/health */
import Redis from 'ioredis'

export default async function handler(req, res) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, headers).end()
    return
  }

  let ok = false
  let client
  try {
    if (process.env.REDIS_URL && (process.env.PKM_SECRET?.length ?? 0) >= 16) {
      client = new Redis(process.env.REDIS_URL, {
        connectTimeout: 2000,
        commandTimeout: 2500,
        maxRetriesPerRequest: 0,
        retryStrategy: () => null,
      })
      client.on('error', () => {})
      ok = (await client.ping()) === 'PONG'
    }
  } catch (err) {
    console.error('[health]', err instanceof Error ? err.message : String(err))
  } finally {
    client?.disconnect()
  }

  res.writeHead(ok ? 200 : 503, headers)
  res.end(JSON.stringify({ ok }))
}
