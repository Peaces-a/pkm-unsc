/* ============================================================
 * 管理后台 API（需 admin 身份）
 * ------------------------------------------------------------
 * GET    /api/admin              列出全部账号
 * POST   /api/admin              新建 / 重置密码 { username, password, role }
 * DELETE /api/admin?username=xxx 删除账号
 * PATCH  /api/admin              启用 / 禁用 { username, disabled }
 * ============================================================ */
import bcrypt from 'bcryptjs'
import {
  getAccount,
  setAccount,
  deleteAccount,
  listUsernames,
  verifyToken,
  handlePreflight,
  json,
  type Account,
} from './_lib/auth'

/** 从 Authorization: Bearer <token> 解析并校验管理员身份 */
function requireAdmin(req: any): { ok: true; username: string } | { ok: false; code: number; msg: string } {
  const raw = String(req.headers.authorization ?? '')
  const token = raw.startsWith('Bearer ') ? raw.slice(7) : ''
  const payload = verifyToken(token)
  if (!payload) return { ok: false, code: 401, msg: '登录已过期，请重新登录' }
  if (payload.role !== 'admin') return { ok: false, code: 403, msg: '仅管理员可访问' }
  return { ok: true, username: payload.u }
}

export default async function handler(req: any, res: any) {
  if (handlePreflight(req, res)) return

  const auth = requireAdmin(req)
  if (!auth.ok) return json(res, auth.code, { error: auth.msg })

  try {
    /* ---------- 列出账号 ---------- */
    if (req.method === 'GET') {
      const names = await listUsernames()
      const list = await Promise.all(
        names.map(async (n) => {
          const a = await getAccount(n)
          if (!a) return null
          return {
            username: n,
            role: a.role,
            created: a.created,
            disabled: !!a.disabled,
          }
        })
      )
      return json(res, 200, { accounts: list.filter(Boolean) })
    }

    /* ---------- 新建 / 重置密码 ---------- */
    if (req.method === 'POST') {
      const { username, password, role } = req.body ?? {}
      const name = String(username ?? '').trim()
      if (!name) return json(res, 400, { error: '请输入用户名' })
      if (!/^[a-zA-Z0-9_-]{2,32}$/.test(name)) {
        return json(res, 400, { error: '用户名只能用字母、数字、下划线、连字符（2-32 位）' })
      }
      if (String(password ?? '').length < 6) {
        return json(res, 400, { error: '密码至少 6 位' })
      }
      const r = role === 'admin' ? 'admin' : 'user'

      const existing = await getAccount(name)
      const hash = await bcrypt.hash(String(password), 10)
      const acc: Account = {
        hash,
        role: r,
        created: existing?.created ?? Date.now(),
        disabled: false,
      }
      await setAccount(name, acc)
      return json(res, 200, {
        ok: true,
        created: !existing,
        username: name,
        role: r,
      })
    }

    /* ---------- 删除账号 ---------- */
    if (req.method === 'DELETE') {
      const name = String(req.query?.username ?? '').trim()
      if (!name) return json(res, 400, { error: '缺少用户名' })
      if (name === auth.username) {
        // 防止管理员把自己删掉，导致再也进不了后台
        return json(res, 400, { error: '不能删除当前登录的账号' })
      }
      await deleteAccount(name)
      return json(res, 200, { ok: true })
    }

    /* ---------- 启用 / 禁用 ---------- */
    if (req.method === 'PATCH') {
      const { username, disabled } = req.body ?? {}
      const name = String(username ?? '').trim()
      if (!name) return json(res, 400, { error: '缺少用户名' })
      if (name === auth.username && disabled) {
        return json(res, 400, { error: '不能禁用当前登录的账号' })
      }
      const acc = await getAccount(name)
      if (!acc) return json(res, 404, { error: '账号不存在' })
      acc.disabled = !!disabled
      await setAccount(name, acc)
      return json(res, 200, { ok: true, disabled: acc.disabled })
    }

    return json(res, 405, { error: '不支持的方法' })
  } catch (err) {
    console.error('[admin]', err)
    return json(res, 500, { error: '服务暂时不可用' })
  }
}
