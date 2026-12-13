/* POST /api/login  { username, password } → { token, exp, role, username } */
import bcrypt from 'bcryptjs'
import { getAccount, signToken, TOKEN_TTL_MS, handlePreflight, json } from './_lib/auth'

export default async function handler(req: any, res: any) {
  if (handlePreflight(req, res)) return
  if (req.method !== 'POST') return json(res, 405, { error: '仅支持 POST' })

  const { username, password } = req.body ?? {}
  if (!username || !password) return json(res, 400, { error: '请输入账号和密码' })

  try {
    const acc = await getAccount(String(username))
    /*
     * 账号不存在 / 已禁用 / 密码错误，一律返回同一句提示，
     * 避免被用来探测「哪些用户名存在」。
     */
    if (!acc || acc.disabled) {
      return json(res, 401, { error: '账号或密码错误' })
    }

    const ok = await bcrypt.compare(String(password), acc.hash)
    if (!ok) return json(res, 401, { error: '账号或密码错误' })

    const exp = Date.now() + TOKEN_TTL_MS
    const token = signToken({ u: String(username), exp, role: acc.role })
    return json(res, 200, { token, exp, role: acc.role, username })
  } catch (err) {
    /*
     * 把真实原因同时写进日志和响应（响应里也带，便于没有日志权限时排查）。
     * 这些是配置类错误，不含用户敏感信息。
     */
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[login]', msg)
    return json(res, 500, { error: msg })
  }
}
