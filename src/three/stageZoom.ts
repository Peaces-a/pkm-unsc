/**
 * 主屏整体缩放倍率对 Three.js 画布的影响。
 *
 * 主屏用 CSS `zoom` 放大时，画布位图会被整体拉伸，3D 元素（计时环、背景粒子）会发虚。
 * 主屏把当前倍率写到这里，Stage 会同步提高 renderer.pixelRatio，保持放大后依然清晰。
 */

type Listener = (scale: number) => void

/** 与主屏缩放上限保持一致（见 composables/useMainZoom.ts） */
const MAX_SCALE = 2

let scale = 1
const listeners = new Set<Listener>()

export function getStageZoomScale(): number {
  return scale
}

export function setStageZoomScale(next: number): void {
  const safe = Number.isFinite(next) && next > 0 ? Math.min(next, MAX_SCALE) : 1
  if (safe === scale) return
  scale = safe
  listeners.forEach((fn) => {
    try {
      fn(scale)
    } catch {
      /* 单个舞台异常不影响其他舞台 */
    }
  })
}

/** 订阅倍率变化，返回取消订阅函数 */
export function onStageZoomChange(fn: Listener): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
