<template>
  <div class="relative mx-auto" :style="{ width: size + 'px', height: size + 'px' }">
    <div ref="el" class="absolute inset-0 pointer-events-none"></div>
    <div class="absolute inset-0 flex items-center justify-center">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import type { TimerScene } from '@/three/scenes/TimerScene'
import { useThreeStage } from '@/three/useThreeStage'
import { useSmoothRem } from '@/composables/useSmoothRem'

const props = withDefaults(
  defineProps<{ rem: number; total: number; size?: number; warnAt?: number; running?: boolean }>(),
  { size: 330, warnAt: 10, running: false }
)

const { degradeToCss } = useThreeStage()

/**
 * 数字与圆环共用同一条平滑时间线。
 * 用 expose 把「按时间外推的剩余秒数」交给父组件渲染数字，
 * 避免 3D 弧逐帧平滑、数字却每 50ms 跳一次造成的"环与数字不同步"。
 */
const smoothRem = useSmoothRem(() => props.rem, () => props.running)
defineExpose({ smoothRem })

const el = ref<HTMLElement | null>(null)
let scene: TimerScene | null = null
let disposed = false

function fail(err: unknown): void {
  console.error('[TimerStage] 3D 计时环异常，回退 SVG 圆环', err)
  scene?.dispose()
  scene = null
  degradeToCss()
}

function sync(): void {
  if (!scene) return
  try {
    const progress = props.total > 0 ? Math.max(0, Math.min(1, smoothRem.value / props.total)) : 0
    const done = smoothRem.value <= 0 && props.total > 0
    const warn = !done && smoothRem.value <= props.warnAt
    scene.updateUI(progress, warn, done)
  } catch (err) {
    fail(err)
  }
}

onMounted(async () => {
  if (!el.value) return
  try {
    const { TimerScene: Scene } = await import('@/three/scenes/TimerScene')
    if (disposed || !el.value) return
    scene = new Scene(el.value)
    scene.onError = fail
    scene.start()
    sync()
    // 仅用于开发期自动化核对（读取 3D 环实际进度），生产无副作用
    ;(window as unknown as Record<string, unknown>).__timerScene = scene
  } catch (err) {
    console.error('[TimerStage] 3D 初始化失败，回退 SVG 圆环', err)
    degradeToCss()
  }
})

// 平滑秒数每帧变化都驱动一次环，数字由父组件用同一个值渲染
watch(smoothRem, sync)

onUnmounted(() => {
  disposed = true
  scene?.dispose()
  scene = null
})
</script>
