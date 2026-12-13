/* ============================================================
 * 通用工具（迁移自旧版全局 helper）
 * ============================================================ */

/** 生成短 id，与旧版 uid() 行为一致（8 位 base36） */
export function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** 秒 → mm:ss */
export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec))
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`
}

/** 时间戳 → HH:mm */
export function fmtTs(ts: number): string {
  const d = new Date(ts)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/** 时间戳 → YYYY-MM-DD */
export function fmtDate(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/**
 * 静态资源基址。
 *
 * 浏览器里用 '/'（绝对路径）；
 * Electron 打包后页面以 file:// 加载，'/flags/...' 会被解析成磁盘根目录
 * 而全部 404 —— 这是「软件里看不到国旗」的直接原因。
 * Electron 构建时 vite 的 base 是 './'，用 import.meta.env.BASE_URL 就能拿到。
 */
const ASSET_BASE = import.meta.env.BASE_URL || '/'

/** 把站内绝对路径转成当前基址下的相对路径 */
function asset(p: string): string {
  const rel = p.replace(/^\//, '')
  return ASSET_BASE === '/' ? '/' + rel : ASSET_BASE + rel
}

/** 联合国旗（本地资源：无国旗时统一兜底，现场断网也能显示） */
export const UN_FLAG_URL = asset('flag-un.svg')

/** 本地国旗尺寸档位：public/flags/w{40,80,160,320}/<码>.png */
export const FLAG_SIZES = [40, 80, 160, 320] as const

/**
 * 国家码 → 国旗地址（**本地文件**，构建后随 dist 一起发布，断网也能显示）。
 * - 空码（自定义席位 / 联合国官员如「秘书长」）直接给联合国旗
 * - 尺寸按档位向上取整，避免小图被放大导致模糊
 * - 没有对应文件时（例如临时输入的自定义码）由 <img @error> 回退到联合国旗
 * @param width 期望宽度档位（26×18 图标用 40，投屏大图用 320）
 */
export function flagUrl(code: string, width = 40): string {
  const raw = (code || '').trim()
  if (!raw) return UN_FLAG_URL

  // 自定义图片（自定义席位可从本地选图）：DataURL / BlobURL / 远程地址直接使用
  if (/^(data:|blob:|https?:)/i.test(raw)) return raw

  const c = raw.toLowerCase()
  const size = FLAG_SIZES.find((s) => s >= width) ?? 320

  // 用户从 public/flags 里挑的文件（带路径或扩展名）
  if (c.includes('/') || /\.(png|jpe?g|svg|webp|gif)$/i.test(c)) {
    return asset(c.startsWith('/') ? c.slice(1) : `flags/${c}`)
  }

  return asset(`flags/w${size}/${c}.png`)
}

/**
 * HTML 转义：用于把用户输入（如文件名称）拼进 v-html 片段前的清洗。
 * 只需覆盖 & < > " ' 五个字符，足以阻止标签与属性注入。
 */
export function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 文件名安全化（备份 / 导出用） */
export function safeFileName(s: string): string {
  return s.replace(/[\\/:*?"<>|]/g, '')
}

/**
 * 在新窗口打开应用内路由（hash 路由），避免打断当前会议控制页面。
 * @param routePath 形如 `/scripts?cat=mod&from=%2Fmod`
 */
export function openAppWindow(
  routePath: string,
  features = 'popup=yes,width=1180,height=840',
  target = '_blank'
): Window | null {
  const hash = routePath.startsWith('#') ? routePath : `#${routePath}`

  /*
   * Electron 环境：交给主进程开原生窗口。
   *
   * 打包后页面是 file://，window.open 会走 Electron 的
   * setWindowOpenHandler —— 那里只放行外链到系统浏览器，
   * 站内路由一律 deny，所以「打开主屏」在客户端里没有任何反应。
   * 主屏又必须是独立全屏窗口，只能由主进程创建。
   */
  const bridge = (window as unknown as { pkm?: { openWindow?: (h: string) => Promise<void> } }).pkm
  if (bridge?.openWindow) {
    void bridge.openWindow(hash)
    return null
  }

  const base = `${window.location.origin}${window.location.pathname}`
  return window.open(`${base}${hash}`, target, features)
}

/** 主屏幕窗口名（同名 target 会被浏览器复用，避免重复开窗） */
export const MAIN_WINDOW_TARGET = 'pkm-main-screen'

/** 主席话术库窗口名 */
export const SCRIPTS_WINDOW_TARGET = 'pkm-scripts'

/** 小游戏窗口名 */
export const GAME_WINDOW_TARGET = 'pkm-dino-game'

/** 2048 窗口名 */
export const GAME2048_WINDOW_TARGET = 'pkm-game-2048'

/** 鸣谢名单窗口名 */
export const THANKS_WINDOW_TARGET = 'pkm-thanks'

/** 触发浏览器下载 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
