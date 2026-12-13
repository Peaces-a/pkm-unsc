/* POST /api/verify  { token } → { valid, username, role, exp } */
import { verifyToken, handlePreflight, json, getAccount } from './_lib/auth'

export default async function handler(req: any, res: any) {
  if (handlePreflight(req, res)) return
  if (req.method !== 'POST') return json(res, 405, { error: '仅支持 POST' })

  const { token } = req.body ?? {}
  const payload = token ? verifyToken(String(token)) : null
  if (!payload) return json(res, 401, { valid: false })

  try {
    /*
     * 额外查一次账号：这样在后台「禁用 / 删除」某个账号后，
     * 该账号手里的旧 Token 会立刻失效，不必等 10 小时自然过期。
     */
    const acc = await getAccount(payload.u)
    if (!acc || acc.disabled) return json(res, 401, { valid: false })
    return json(res, 200, {
      valid: true,
      username: payload.u,
      role: acc.role,
      exp: payload.exp,
    })
  } catch {
    /*
     * KV 查询失败（网络抖动）时，不因为查不到就踢人下线 ——
     * 只要 Token 本身签名有效且未过期就放行。
     * 这是「会场网络不稳也要能用」的关键。
     */
    return json(res, 200, { valid: true, username: payload.u, role: payload.role, exp: payload.exp })
  }
}
