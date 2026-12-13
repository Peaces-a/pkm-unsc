<template>
  <canvas ref="canvasRef" class="petal-canvas"></canvas>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

interface Petal {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vrot: number
  w: number
  h: number
  color: string
  life: number
  max: number
  sway: number
  phase: number
}

const COLORS = ['#f9c8d4', '#f4a7b9', '#ef8fa8', '#fbdde4', '#e88aa0', '#fce7ec', '#f6b6c6']

const canvasRef = ref<HTMLCanvasElement | null>(null)
let ctx: CanvasRenderingContext2D | null = null
let petals: Petal[] = []
let raf = 0
let last = 0
let W = 0
let H = 0
let dpr = 1

function prefersReduced(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function resize(): void {
  const el = canvasRef.value
  if (!el) return
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  W = window.innerWidth
  H = window.innerHeight
  el.width = Math.floor(W * dpr)
  el.height = Math.floor(H * dpr)
  el.style.width = `${W}px`
  el.style.height = `${H}px`
  ctx = el.getContext('2d')
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

/** 从 (x, y) 处绽放花瓣 */
function burst(x: number, y: number, count = 18): void {
  if (prefersReduced()) return
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const speed = 1.4 + Math.random() * 3.6
    const w = 8 + Math.random() * 8
    petals.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 1.8 - Math.random() * 1.8,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.24,
      w,
      h: w * 1.45,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      life: 0,
      max: 95 + Math.random() * 55,
      sway: 0.5 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
    })
  }
  if (!raf) {
    last = 0
    raf = requestAnimationFrame(frame)
  }
}

function drawPetal(p: Petal, alpha: number): void {
  if (!ctx) return
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(p.rot)
  ctx.globalAlpha = alpha
  ctx.fillStyle = p.color
  ctx.beginPath()
  ctx.moveTo(0, -p.h / 2)
  ctx.bezierCurveTo(p.w / 2, -p.h / 2, p.w / 2, p.h / 2, 0, p.h / 2)
  ctx.bezierCurveTo(-p.w / 2, p.h / 2, -p.w / 2, -p.h / 2, 0, -p.h / 2)
  ctx.fill()
  ctx.globalAlpha = alpha * 0.5
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(0, -p.h / 2)
  ctx.lineTo(0, p.h / 2)
  ctx.stroke()
  ctx.restore()
}

function frame(now: number): void {
  const dt = Math.min(3, (now - (last || now)) / 16.667)
  last = now
  if (!ctx) {
    raf = 0
    return
  }
  ctx.clearRect(0, 0, W, H)

  petals = petals.filter((p) => {
    p.life += dt
    p.vy += 0.075 * dt
    p.vx *= 0.986
    p.vy *= 0.992
    p.x += p.vx * dt + Math.sin(p.life * 0.13 + p.phase) * p.sway * dt * 0.7
    p.y += p.vy * dt
    p.rot += p.vrot * dt

    const t = p.life / p.max
    if (t >= 1 || p.y > H + 80) return false
    const alpha = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45
    drawPetal(p, Math.max(0, alpha))
    return true
  })

  if (petals.length) {
    raf = requestAnimationFrame(frame)
  } else {
    raf = 0
    ctx.clearRect(0, 0, W, H)
  }
}

onMounted(() => {
  resize()
  window.addEventListener('resize', resize)
})

onUnmounted(() => {
  window.removeEventListener('resize', resize)
  if (raf) cancelAnimationFrame(raf)
  petals = []
})

defineExpose({ burst })
</script>

<style scoped>
.petal-canvas {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 60;
}
</style>
