<template>
  <div ref="el" class="absolute inset-0 pointer-events-none"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { BackgroundScene } from '@/three/scenes/BackgroundScene'
import { useThreeStage } from '@/three/useThreeStage'

const { degradeToCss } = useThreeStage()
const el = ref<HTMLElement | null>(null)
let scene: BackgroundScene | null = null
let disposed = false

onMounted(async () => {
  if (!el.value) return
  try {
    const { BackgroundScene: Scene } = await import('@/three/scenes/BackgroundScene')
    if (disposed || !el.value) return
    scene = new Scene(el.value)
    scene.onError = (err) => {
      console.error('[BackgroundStage] 3D 背景异常', err)
      degradeToCss()
    }
    scene.start()
  } catch (err) {
    console.error('[BackgroundStage] 3D 背景初始化失败', err)
    degradeToCss()
  }
})

onUnmounted(() => {
  disposed = true
  scene?.dispose()
  scene = null
})
</script>
