<template>
  <div ref="el" class="absolute inset-0 pointer-events-none"></div>
</template>

<script setup lang="ts">
import { onUnmounted, onMounted, ref, watch } from 'vue'
import type { ResultScene } from '@/three/scenes/ResultScene'
import type { DraftStatus } from '@/core/types'
import { useThreeStage } from '@/three/useThreeStage'

const props = defineProps<{ status: DraftStatus }>()
const { degradeToCss } = useThreeStage()

const el = ref<HTMLElement | null>(null)
let scene: ResultScene | null = null
let disposed = false

/** 3D 异常就地吞掉，交给 2D 回退层 */
function fail(err: unknown): void {
  console.error('[ResultStage] 3D 结果动画异常，回退 2D', err)
  scene?.dispose()
  scene = null
  degradeToCss()
}

onMounted(async () => {
  if (!el.value) return
  try {
    const { ResultScene: Scene } = await import('@/three/scenes/ResultScene')
    if (disposed || !el.value) return
    scene = new Scene(el.value)
    scene.onError = fail
    scene.play(props.status)
  } catch (err) {
    console.error('[ResultStage] 3D 初始化失败，由 2D 回退层承担', err)
    degradeToCss()
  }
})

watch(
  () => props.status,
  (s) => {
    if (!scene) return
    try {
      scene.play(s)
    } catch (err) {
      fail(err)
    }
  }
)

onUnmounted(() => {
  disposed = true
  scene?.dispose()
  scene = null
})
</script>
