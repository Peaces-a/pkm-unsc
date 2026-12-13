/* GET /api/ping → 最小存活检查（不 import 任何本地模块与第三方依赖） */
export default function handler(req: any, res: any) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(
    JSON.stringify({
      ok: true,
      node: process.version,
      hasRedisUrl: !!process.env.REDIS_URL,
      hasPkmSecret: !!process.env.PKM_SECRET,
      time: new Date().toISOString(),
    })
  )
}
