<template>
  <div class="ring" :style="{ width: size + 'px', height: size + 'px' }">
    <svg viewBox="0 0 224 224" class="ring-svg">
      <circle cx="112" cy="112" :r="R" fill="none" :stroke="trackColor" :stroke-width="tube" />
      <circle
        cx="112"
        cy="112"
        :r="R"
        fill="none"
        :stroke="strokeColor"
        :stroke-width="tube * 1.2"
        stroke-linecap="round"
        :stroke-dasharray="`${arcLen} ${restLen}`"
        stroke-dashoffset="0"
        class="arc"
      />
    </svg>
    <div class="value" :class="[tone, { 'on-dark': dark }]" :style="{ fontSize: fontSize + 'px' }">
      {{ display }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { fmtTime } from '@/core/utils'
import { useSmoothRem } from '@/composables/useSmoothRem'

const props = withDefaults(
  defineProps<{
    rem: number
    total: number
    size?: number
    warnAt?: number
    fontSize?: number
    dark?: boolean
    /** 计时是否在跑：用于帧间外推，让圆环逐帧线性移动 */
    running?: boolean
  }>(),
  { size: 170, warnAt: 10, fontSize: 52, dark: false, running: false }
)

/** 按时间外推的剩余秒数：与 3D 路径共用 useSmoothRem，两条渲染路径行为一致 */
const smoothRem = useSmoothRem(
  () => props.rem,
  () => props.running
)

const progress = computed(() =>
  props.total > 0 ? Math.max(0, Math.min(1, smoothRem.value / props.total)) : 0
)

/* ---- 几何：环半径由可用内径反推，保证永远落在数字外侧 ---- */
const tube = computed(() => Math.max(3, props.size * 0.018))
const gap = computed(() => Math.max(10, props.size * 0.07))
const R = computed(() => {
  const usable = props.size / 2 - tube.value - gap.value
  return Math.min(104, Math.max(48, (usable / props.size) * 224))
})
const circumference = computed(() => 2 * Math.PI * R.value)

/** 用「可视弧长 + 剩余弧长」的双值 dasharray（比大数值 dashoffset 精度更稳） */
const arcLen = computed(() => (circumference.value * progress.value).toFixed(3))
const restLen = computed(() =>
  Math.max(0, circumference.value * (1 - progress.value)).toFixed(3)
)

const display = computed(() => fmtTime(Math.ceil(smoothRem.value - 0.001)))
const isDone = computed(() => smoothRem.value <= 0 && props.total > 0)
const isWarn = computed(() => !isDone.value && smoothRem.value <= props.warnAt)

const trackColor = computed(() =>
  props.dark ? 'rgba(238, 241, 244, 0.14)' : 'rgba(22, 25, 29, 0.1)'
)
const strokeColor = computed(() => {
  if (isDone.value) return '#d9696b'
  if (isWarn.value) return '#c9a469'
  return props.dark ? '#d5dbe2' : '#3a3a3a'
})
const tone = computed(() => {
  if (isDone.value) return 'is-done'
  if (isWarn.value) return 'is-warn'
  return ''
})
</script>

<style scoped>
.ring {
  position: relative;
  margin: 0 auto;
  flex-shrink: 0;
}
.ring-svg {
  display: block;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
/* 不用 CSS transition：弧长每帧直接由时间算出，加过渡反而造成追赶感 */
.arc {
  transition: none;
  will-change: stroke-dasharray;
}
.value {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-weight: 500;
  letter-spacing: 0;
  line-height: 1;
  color: #16191d;
  font-variant-numeric: tabular-nums;
}
/* 主屏（深色场）必须换浅色字：否则无 WebGL 走 CSS 回退时，
   近黑色的倒计时压在深色底上，投影里根本看不见 */
.value.on-dark { color: var(--stage-text, #eef1f4); }
.value.is-done { color: #d9696b; }
.value.is-warn { color: #c9a469; }
</style>
