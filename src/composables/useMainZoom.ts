import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { setStageZoomScale } from '@/three/stageZoom'

/**
 * 主屏缩放。
 *
 * 浏览器自带的缩放是按站点（origin）保存的，一放大所有窗口（控制台、鸣谢、小游戏）都会跟着变。
 * 这里改用「主屏窗口自己套一层 CSS zoom」的方式：数值存 localStorage（同源共享），
 * **只有主屏窗口读取并应用**，所以控制台等其他窗口完全不受影响。
 */
export const MAIN_ZOOM_KEY = 'pkm-main-zoom'
export const MAIN_ZOOM_STEPS = [1, 1.15, 1.3, 1.5, 1.75, 2] as const
export const MAIN_ZOOM_MIN = 1
export const MAIN_ZOOM_MAX = 2

/** 把任意输入夹取到合法档位（保留两位小数），非法值回落到 1 */
export function clampMainZoom(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isFinite(n)) return MAIN_ZOOM_MIN
  const rounded = Math.round(n * 100) / 100
  return Math.min(MAIN_ZOOM_MAX, Math.max(MAIN_ZOOM_MIN, rounded))
}

/** 读取当前倍率（读不到 / 非法 → 1） */
export function readMainZoom(): number {
  try {
    const raw = localStorage.getItem(MAIN_ZOOM_KEY)
    return raw === null ? MAIN_ZOOM_MIN : clampMainZoom(raw)
  } catch {
    return MAIN_ZOOM_MIN
  }
}

/** 写入倍率，返回实际写入值（夹取后的） */
export function writeMainZoom(value: unknown): number {
  const safe = clampMainZoom(value)
  try {
    localStorage.setItem(MAIN_ZOOM_KEY, String(safe))
  } catch {
    /* 隐私模式等场景忽略 */
  }
  return safe
}

/**
 * 主屏窗口使用：读取并跟随 localStorage 变化（storage 事件只在「其他窗口」触发，正好用于控制台 → 主屏）。
 * 同时把倍率同步给 3D 舞台，保证画布不发虚。
 */
export function useMainZoomApplied(): Ref<number> {
  const zoom = ref(readMainZoom())

  const apply = (): void => {
    zoom.value = readMainZoom()
    setStageZoomScale(zoom.value)
  }

  const onStorage = (e: StorageEvent): void => {
    if (!e.key || e.key === MAIN_ZOOM_KEY) apply()
  }

  onMounted(() => {
    apply()
    window.addEventListener('storage', onStorage)
    // 兜底：同窗口写入 / 事件丢失时，窗口重新获得焦点也会重新读取
    window.addEventListener('focus', apply)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('focus', apply)
    setStageZoomScale(1)
  })

  return zoom
}

/** 控制台使用：读写倍率（本窗口立即反映，主屏通过 storage 事件跟随） */
export function useMainZoomControl(): { zoom: Ref<number>; setZoom: (value: unknown) => void } {
  const zoom = ref(readMainZoom())

  const setZoom = (value: unknown): void => {
    zoom.value = writeMainZoom(value)
  }

  const onStorage = (e: StorageEvent): void => {
    if (!e.key || e.key === MAIN_ZOOM_KEY) zoom.value = readMainZoom()
  }

  onMounted(() => window.addEventListener('storage', onStorage))
  onBeforeUnmount(() => window.removeEventListener('storage', onStorage))

  return { zoom, setZoom }
}
