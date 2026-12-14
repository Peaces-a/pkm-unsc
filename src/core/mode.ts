/* ============================================================
 * 会议模式（二合一核心）
 * ------------------------------------------------------------
 * 同一套代码支持两种会议类型，差别只在"有没有议事规则"：
 *
 *   unsc    —— 联合国安全理事会：9 票门槛 + 五常否决 + 动议与表决
 *   general —— 通用主持系统：无规则限制（简单多数），无动议与表决，
 *              席位可设「其他」类别并自选国旗（含本地图片）
 *
 * 模式存在 localStorage，整站按模式渲染；切换后需要重载页面，
 * 因为导航项、路由、看板结构都随模式变化。
 * ============================================================ */

export type MeetingMode = 'unsc' | 'general'

const MODE_KEY = 'pkm-meeting-mode'
let projectedMode: MeetingMode | undefined

/** 模式元信息（开屏页选择卡片用） */
export interface ModeInfo {
  key: MeetingMode
  title: string
  subtitle: string
  /** 三条特征，展示在卡片上 */
  features: string[]
}

export const MODE_LIST: ModeInfo[] = [
  {
    key: 'unsc',
    title: '安理会模式',
    subtitle: '联合国安全理事会',
    features: ['9 票门槛 + 五常否决', '含动议与表决', '常任 / 非常任 / 观察员'],
  },
  {
    key: 'general',
    title: '通用模式',
    subtitle: '通用会议主持',
    features: ['简单多数，无规则限制', '无动议与表决', '可设「其他」席位与自定义国旗'],
  },
]

/** 读取当前模式；未设置时默认安理会模式（老用户升级后行为不变） */
/**
 * 读取模式；未选择过返回 null。
 *
 * 与 readMode() 的区别：readMode() 会把"没选过"当成安理会模式（兼容老用户），
 * 而开屏页需要知道"用户到底选过没有"，才能在重置后不预选任何一项。
 */
export function readModeOrNull(): MeetingMode | null {
  try {
    const v = localStorage.getItem(MODE_KEY)
    return v === 'unsc' || v === 'general' ? v : null
  } catch {
    return null
  }
}

export function readMode(): MeetingMode {
  if (projectedMode) return projectedMode
  try {
    const v = localStorage.getItem(MODE_KEY)
    return v === 'general' ? 'general' : 'unsc'
  } catch {
    return 'unsc'
  }
}

/** 写入模式 */
export function writeMode(mode: MeetingMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    /* 隐私模式忽略 */
  }
}

export function clearMode(): void {
  localStorage.removeItem(MODE_KEY)
}

/** 是否已选过模式（首次启动需要让用户选） */
export function hasMode(): boolean {
  try {
    const v = localStorage.getItem(MODE_KEY)
    return v === 'unsc' || v === 'general'
  } catch {
    return false
  }
}

/**
 * 当前是否为安理会模式。
 *
 * 这是全站最常调用的判断，做成函数而非响应式 ref：
 * 模式在页面加载时确定，切换需要 reload，不存在运行中变化的情况。
 */
export function isUnsc(): boolean {
  return readMode() === 'unsc'
}

/** 当前是否为通用模式 */
export function isGeneral(): boolean {
  return readMode() === 'general'
}

/**
 * 模式切换后整页重载时的一次性标记。
 *
 * 写入 sessionStorage：重载完成后 App 读到就跳过开屏直接进入平台，
 * 避免用户点「进入平台」后看到界面闪一下又回到选择页。
 */
export const AUTO_ENTER_KEY = 'pkm-auto-enter'

/**
 * 「刚刚重置过」标记。
 *
 * 重置会议时写入，用于让 App 在重载后跳过所有初始化写入
 * （否则 useDraftStore 初始化、validateBoardStage 等会立刻
 * 把 pkm-draft-board / pkm-meeting-mode 又写回去，重置等于没做）。
 * 读一次即清除。
 */
const RESET_FLAG = 'pkm-just-reset'

export function markJustReset(): void {
  try {
    sessionStorage.setItem(RESET_FLAG, '1')
  } catch {
    /* 隐私模式忽略 */
  }
}

/** 读取并清除「刚重置」标记 */
export function consumeJustReset(): boolean {
  try {
    const v = sessionStorage.getItem(RESET_FLAG) === '1'
    if (v) sessionStorage.removeItem(RESET_FLAG)
    return v
  } catch {
    return false
  }
}

/* ---------- 跨窗口模式变化通知 ---------- */

import { ref } from 'vue'

/**
 * 模式版本号。
 *
 * 主屏 / 话术库等副窗口是独立页面，控制台切换模式后它们不会自动重载，
 * 界面仍按旧模式渲染（典型表现：通用模式的主屏右下角还挂着安理会的动议结果）。
 *
 * 这里用 localStorage 的 storage 事件（只在「其他窗口」触发）驱动一个版本号，
 * 副窗口 watch 它即可在模式变化时重新读取并刷新界面。
 */
export const modeVersion = ref(0)

/** 主屏接收的模式仅用于当前窗口。 */
export function applyProjectedMode(mode: MeetingMode): void {
  if (mode === projectedMode) return
  projectedMode = mode
  modeVersion.value++
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    /*
     * e.key === null 表示 localStorage 被整体清空（重置会议就是调 clear()）。
     * 不处理这个分支的话，重置之后已打开的主屏仍按旧模式渲染 ——
     * 它还挂着旧的 modeVersion，直到用户重新选一次模式才会刷新。
     */
    if (e.key === MODE_KEY || e.key === null) modeVersion.value++
  })
}
