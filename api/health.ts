/* GET /api/health → 环境与依赖诊断（每步单独 try/catch，报告具体失败点） */

export default async function handler(req: any, res: any) {
  const steps: Record<string, string> = {}

  // 1) 原生模块
  try {
    const { createHmac } = await import('node:crypto')
    createHmac('sha256', 'x').update('y').digest('hex')
    steps.crypto = 'ok'
  } catch (e) {
    steps.crypto = 'FAIL: ' + (e instanceof Error ? e.message : String(e))
  }

  // 2) 本地模块
  let auth: any = null
  try {
    auth = await import('./lib/auth')
    steps.auth = 'ok'
  } catch (e) {
    steps.auth = 'FAIL: ' + (e instanceof Error ? e.message : String(e))
  }

  // 3) ioredis
  try {
    const m = await import('ioredis')
    steps.ioredis = typeof (m as any).default === 'function' ? 'ok' : 'bad-export'
  } catch (e) {
    steps.ioredis = 'FAIL: ' + (e instanceof Error ? e.message : String(e))
  }

  // 4) bcryptjs
  try {
    const m = await import('bcryptjs')
    steps.bcryptjs = typeof (m as any).default?.hash === 'function' ? 'ok' : 'bad-export'
  } catch (e) {
    steps.bcryptjs = 'FAIL: ' + (e instanceof Error ? e.message : String(e))
  }

  // 5) 签名/校验闭环
  if (auth) {
    try {
      const token = auth.signToken({ u: 'diag', exp: Date.now() + 60000, role: 'admin' })
      const payload = auth.verifyToken(token)
      steps.signToken = payload?.u === 'diag' ? 'ok' : 'FAIL: 校验不通过'
    } catch (e) {
      steps.signToken = 'FAIL: ' + (e instanceof Error ? e.message : String(e))
    }
  }

  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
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
