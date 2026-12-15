/* ============================================================
 * 登录状态
 * ------------------------------------------------------------
 * 两种运行环境：
 *   1. Electron 客户端 —— 走 preload 暴露的 window.pkm，Token 由主进程用
 *      系统密钥加密后存本地（safeStorage），管理页的令牌仅在渲染进程内存保留。
 *   2. 浏览器（Vercel 网页版）—— 走 localStorage，仅作体验一致性。
 *
 * 断网策略：Token 有效期 10 小时。
 *   · 桌面端：凭证由系统密钥加密，断网期间可凭本地有效期继续开会；
 *     但管理员角色必须由服务端确认 —— 离线时主进程会降级为普通用户。
 *   · 网页版：localStorage 由页面脚本控制，不可作为身份凭据，
 *     断网 / 校验失败时一律视为未登录（fail-closed）。
 * ============================================================ */
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { apiUrl, isElectron as isElectronEnv } from '@/core/api'

export type AuthRole = 'admin' | 'user'

export interface AuthUser {
  username: string
  role: AuthRole
  /** Token 过期时间戳（ms） */
  exp: number
}

/** Electron preload 暴露的桥 */
interface PkmBridge {
  login: (
    u: string,
    p: string
  ) => Promise<{ ok: boolean; user?: AuthUser; error?: string; token?: string }>
  checkAuth: () => Promise<{ valid: boolean; user?: AuthUser; token?: string; offline?: boolean }>
  logout: () => Promise<void>
  openMainScreen: () => Promise<void>
}

declare global {
  interface Window {
    pkm?: PkmBridge
  }
}

/** 是否运行在 Electron 客户端里（统一实现见 @/core/api） */
export const isElectron = isElectronEnv

const LS_TOKEN = 'pkm-auth-token'
const LS_USER = 'pkm-auth-user'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  let desktopToken = ''
  const checking = ref(true)
  /** 网络不可用（断网时仍放行，只是提示一下） */
  const offline = ref(false)

  const authed = computed(() => !!user.value)
  const isAdmin = computed(() => user.value?.role === 'admin')

  /** 本地缓存的 Token 是否仍在有效期内（断网时用它判断） */
  function localTokenValid(): boolean {
    if (isElectron()) return !!desktopToken && (user.value?.exp ?? 0) > Date.now()
    try {
      const raw = localStorage.getItem(LS_USER)
      if (!raw || !localStorage.getItem(LS_TOKEN)) return false
      const u = JSON.parse(raw) as AuthUser
      return typeof u.exp === 'number' && u.exp > Date.now()
    } catch {
      return false
    }
  }

  function saveLocal(u: AuthUser, token: string): void {
    try {
      localStorage.setItem(LS_TOKEN, token)
      localStorage.setItem(LS_USER, JSON.stringify(u))
    } catch {
      /* 隐私模式忽略 */
    }
  }

  function clearLocal(): void {
    try {
      localStorage.removeItem(LS_TOKEN)
      localStorage.removeItem(LS_USER)
    } catch {
      /* ignore */
    }
  }

  /** 启动时检查登录状态 */
  async function check(): Promise<void> {
    checking.value = true
    offline.value = false
    try {
      if (isElectron()) {
        // 清理旧版留在渲染进程磁盘缓存中的令牌。
        clearLocal()
        const r = await window.pkm!.checkAuth()
        user.value = r.valid ? (r.user ?? null) : null
        desktopToken = r.valid ? (r.token ?? '') : ''
        // 主进程在断网/服务端异常时会降级去掉管理员角色并标记 offline
        offline.value = !!r.offline
        return
      }

      if (!localTokenValid()) {
        clearLocal()
        user.value = null
        return
      }
      // 先不把本地缓存写进 user：校验通过前，任何界面都不得认为已登录
      const token = localStorage.getItem(LS_TOKEN)!
      try {
        const res = await fetch(apiUrl('/api/verify'), {
          method: 'POST',
          signal: AbortSignal.timeout(8000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        })
        if (res.status === 401) {
          clearLocal()
          user.value = null
        } else if (res.ok) {
          const verified = await res.json()
          if (verified.valid && (verified.role === 'admin' || verified.role === 'user')) {
            const next = { username: verified.username, role: verified.role, exp: verified.exp }
            user.value = next
            saveLocal(next, token)
          } else {
            // 服务端返回了无法识别的应答：同样不授予登录状态，但保留 token 以便联网后重试
            user.value = null
            offline.value = true
          }
        } else {
          /*
           * 服务端异常（5xx/503）：不能凭 localStorage 就放行。
           *
           * localStorage 完全由页面脚本控制，任何人都能写入一条
           * 「{role:'admin', exp: 未来}」+ 任意 token。若这里选择信任本地状态，
           * 只要让 /api/verify 不可达（断网、拦截请求、服务端故障），
           * 就能直接进入控制台甚至账号管理界面 —— 这就是前端登录绕过。
           * 网页版没有可信的本地密钥，无法离线证明身份，因此失败即视为未登录。
           * 只清掉内存中的登录态，保留 token：网络恢复后 online 事件会重新校验并自动恢复，
           * 避免一次抖动就把用户踢回登录页重输密码。
           */
          user.value = null
          offline.value = true
        }
      } catch {
        // 网络不可用 / 超时：同样不能信任本地伪造状态（fail-closed），保留 token 待重试
        user.value = null
        offline.value = true
      }
    } catch {
      user.value = null
      desktopToken = ''
      clearLocal()
    } finally {
      checking.value = false
    }
  }

  /** 登录 */
  async function login(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
    try {
      if (isElectron()) {
        const r = await window.pkm!.login(username, password)
        if (!r.ok) return { ok: false, error: r.error ?? '登录失败' }
        const u = r.user ?? null
        user.value = u
        desktopToken = r.token ?? ''
        return { ok: true }
      }

      const res = await fetch(apiUrl('/api/login'), {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) return { ok: false, error: body?.error ?? '登录失败' }

      const u: AuthUser = { username: body.username, role: body.role, exp: body.exp }
      user.value = u
      offline.value = false
      saveLocal(u, body.token)
      return { ok: true }
    } catch {
      return { ok: false, error: '无法连接服务器，请检查网络' }
    }
  }

  /** 退出登录 */
  async function logout(): Promise<void> {
    desktopToken = ''
    if (isElectron()) await window.pkm!.logout().catch(() => {})
    clearLocal()
    user.value = null
    offline.value = false
  }

  /**
   * 网络恢复后自动复检一次登录状态。
   *
   * 校验失败时我们只清内存、保留 token（避免抖动踢人）。
   * 若没有这一步，用户得手动刷新页面才能恢复登录。
   */
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      // 网页版：保留的 token 在联网后自动复检；桌面端：重新向主进程确认（含管理员角色）
      if (isElectron() ? !user.value || offline.value : !user.value && localStorage.getItem(LS_TOKEN)) void check()
    })
  }

  /** 取 Token（管理后台请求要带） */
  function token(): string {
    if (isElectron()) return desktopToken
    try {
      return localStorage.getItem(LS_TOKEN) ?? ''
    } catch {
      return ''
    }
  }

  return {
    user,
    checking,
    offline,
    authed,
    isAdmin,
    check,
    login,
    logout,
    token,
    localTokenValid,
  }
})
