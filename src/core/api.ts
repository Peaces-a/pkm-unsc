/* ============================================================
 * 云端 API 地址
 * ------------------------------------------------------------
 * 只在这里配置一次，其他地方统一 import，避免改域名时漏改。
 *
 * 优先级：
 *   1. 构建时注入的 VITE_API_BASE（换域名/临时指向测试环境时用）
 *   2. Electron 客户端默认地址（file:// 协议没有同源，必须用绝对地址）
 *   3. 网页版留空 → 用同源相对路径
 * ============================================================ */

/** 生产环境云端地址（换域名只改这一行） */
export const DEFAULT_API_BASE = 'https://peace8.dpdns.org'

/** 是否运行在 Electron 客户端里 */
export const isElectron = (): boolean => typeof window !== 'undefined' && !!window.pkm

/**
 * 取 API 基址。
 * 返回值不带结尾斜杠；网页版返回空串（表示同源）。
 */
export function apiBase(): string {
  const fromEnv = import.meta.env.VITE_API_BASE as string | undefined
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  return isElectron() ? DEFAULT_API_BASE : ''
}

/** 拼接完整 URL */
export function apiUrl(path: string): string {
  const base = apiBase()
  const p = path.startsWith('/') ? path : '/' + path
  return base + p
}
