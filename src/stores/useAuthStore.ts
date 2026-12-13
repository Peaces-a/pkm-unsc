/* ============================================================
 * 登录状态
 * ------------------------------------------------------------
 * 两种运行环境：
 *   1. Electron 客户端 —— 走 preload 暴露的 window.pkm，Token 由主进程用
 *      系统密钥加密后存本地（safeStorage），前端拿不到明文。
 *   2. 浏览器（Vercel 网页版）—— 走 localStorage，仅作体验一致性。
 *
 * 断网策略：Token 有效期 10 小时，期间断网也能继续用；
 * 有网时每次启动会向云端复核一次（后台禁用账号可立即生效）。
 * ============================================================ */
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export type AuthRole = 'admin' | 'user'

export interface AuthUser {
  username: string
  role: AuthRole
  /** Token 过期时间戳（ms） */
  exp: number
}

/** Electron preload 暴露的桥 */
interface PkmBridge {
  login: (u: string, p: string) => Promise<{ ok: boolean; user?: AuthUser; error?: string }>
  checkAuth: () => Promise<{ valid: boolean; user?: AuthUser }>
  logout: () => Promise<void>
  openMainScreen: () => Promise<void>
}

declare global {
  interface Window {
    pkm?: PkmBridge
  }
}

/** 是否运行在 Electron 客户端里 */
export const isElectron = (): boolean => typeof window !== 'undefined' && !!window.pkm

const LS_TOKEN = 'pkm-auth-token'
const LS_USER = 'pkm-auth-user'

/** API 基址：Electron 需要绝对地址，浏览器用同源相对路径 */
const API_BASE = (): string => {
  const fromEnv = import.meta.env.VITE_API_BASE as string | undefined
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  // Electron 下 file:// 协议没有同源，必须指向线上地址
  return isElectron() ? 'https://pkm-unsc.vercel.app' : ''
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const checking = ref(true)
  /** 网络不可用（断网时仍放行，只是提示一下） */
  const offline = ref(false)

  const authed = computed(() => !!user.value)
  const isAdmin = computed(() => user.value?.role === 'admin')

  /** 本地缓存的 Token 是否仍在有效期内（断网时用它判断） */
  function localTokenValid(): boolean {
    try {
      const raw = localStorage.getItem(LS_USER)
      if (!raw) return false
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
    try {
      if (isElectron()) {
        // Electron：主进程持有加密 Token，并会向云端复核
        const r = await window.pkm!.checkAuth()
        user.value = r.valid ? (r.user ?? null) : null
        if (!r.valid) clearLocal()
        return
      }

      // 浏览器：有本地 Token 就先信它（10 小时内有效）
      const raw = localStorage.getItem(LS_USER)
      if (!raw) {
        user.value = null
        return
      }
      const u = JSON.parse(raw) as AuthUser
      if (typeof u.exp !== 'number' || u.exp <= Date.now()) {
        clearLocal()
        user.value = null
        return
      }
      user.value = u

      // 有网时异步复核一次，失败不踢人（断网友好）
      const token = localStorage.getItem(LS_TOKEN)
      if (token) {
        try {
          const res = await fetch(`${API_BASE()}/api/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
          })
          if (res.status === 401) {
            // 明确被拒（账号被禁用/删除）才下线
            clearLocal()
            user.value = null
          }
        } catch {
          offline.value = true
        }
      }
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
        user.value = r.user ?? null
        return { ok: true }
      }

      const res = await fetch(`${API_BASE()}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) return { ok: false, error: body?.error ?? '登录失败' }

      const u: AuthUser = { username: body.username, role: body.role, exp: body.exp }
      user.value = u
      saveLocal(u, body.token)
      return { ok: true }
    } catch {
      return { ok: false, error: '无法连接服务器，请检查网络' }
    }
  }

  /** 退出登录 */
  async function logout(): Promise<void> {
    if (isElectron()) await window.pkm!.logout().catch(() => {})
    clearLocal()
    user.value = null
  }

  /** 取 Token（管理后台请求要带） */
  function token(): string {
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
