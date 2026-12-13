/* ============================================================
 * Three.js 装载策略：能力探测 + 降级
 * 低端设备 / prefers-reduced-motion → 'css'（纯 CSS/SVG 动画）
 * 运行期 3D 出错 → degradeToCss()，所有舞台一起切回 CSS 回退层
 * ============================================================ */
import { computed, readonly, ref } from 'vue'

export type AnimationTier = 'three' | 'css'

const prefersReduced = ref(false)
/** 全局共享：任一舞台降级，所有 isThree 同步变 false */
const tierRef = ref<AnimationTier>('css')
let detected = false

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

export function detectTier(): AnimationTier {
  if (detected) return tierRef.value
  detected = true
  if (typeof window === 'undefined') {
    tierRef.value = 'css'
    return tierRef.value
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  prefersReduced.value = mq.matches
  mq.addEventListener?.('change', (e) => {
    prefersReduced.value = e.matches
  })
  const cores = navigator.hardwareConcurrency ?? 4
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  tierRef.value = mq.matches || !canUseWebGL() || cores <= 2 || mem <= 2 ? 'css' : 'three'
  return tierRef.value
}

/** 运行期 3D 异常时调用：整页回退到 CSS / SVG 版本，避免投屏卡死 */
export function degradeToCss(): void {
  detected = true
  tierRef.value = 'css'
}

export function useThreeStage() {
  detectTier()
  return {
    tier: readonly(tierRef),
    prefersReduced: readonly(prefersReduced),
    isThree: computed(() => tierRef.value === 'three'),
    degradeToCss,
  }
}
