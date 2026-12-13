<template>
  <div class="wait-amb" :class="{ 'is-active': active, 'is-strong': strong }" aria-hidden="true">
    <!-- 呼吸光晕：缓慢地"吸气 / 呼气" -->
    <div class="amb-breathe"></div>
    <!-- 水波：三层同心涟漪，从中心一圈圈荡开 -->
    <div class="amb-ripples">
      <span class="rip r1"></span>
      <span class="rip r2"></span>
      <span class="rip r3"></span>
    </div>
    <!-- 水面反光：极缓慢地横向荡过 -->
    <div class="amb-surface"></div>
  </div>
</template>

<script setup lang="ts">
/* ============================================================
 * 等待氛围层（纯 CSS，铺在背景最底层）
 * ------------------------------------------------------------
 * 主屏等待时（未点名 / 无发言安排 / 等待控制台）呈现：
 *   · 呼吸：中心光晕缓慢明暗 + 缩放
 *   · 水波：三层同心涟漪依次荡开
 *   · 水面：极缓慢横向流动的微光
 * 只使用 transform / opacity，交给合成层；prefers-reduced-motion 时由全局样式停掉动画。
 * 3D 背景画布是透明的，因此本层在 WebGL 与降级两种情况下都在同一位置生效。
 * ============================================================ */
withDefaults(defineProps<{ active?: boolean; strong?: boolean }>(), {
  active: true,
  strong: false,
})
</script>

<style scoped>
.wait-amb {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.8s ease;
  --amb-hue: 158, 196, 232;
}
.wait-amb.is-active {
  opacity: 1;
}
.wait-amb.is-strong {
  --amb-hue: 178, 210, 240;
}

/* ---------- 呼吸 ---------- */
.amb-breathe {
  position: absolute;
  left: 50%;
  top: 38%;
  width: min(130vw, 1500px);
  aspect-ratio: 1 / 1;
  opacity: 0.6;
  transform: translate(-50%, -50%) scale(0.94);
  background: radial-gradient(
    circle,
    rgba(var(--amb-hue), 0.13) 0%,
    rgba(var(--amb-hue), 0.06) 34%,
    rgba(var(--amb-hue), 0.02) 52%,
    transparent 68%
  );
  animation: amb-breathe 7.6s ease-in-out infinite;
  will-change: transform, opacity;
}
@keyframes amb-breathe {
  0%,
  100% {
    transform: translate(-50%, -50%) scale(0.93);
    opacity: 0.45;
  }
  50% {
    transform: translate(-50%, -50%) scale(1.07);
    opacity: 1;
  }
}

/* ---------- 水波 ---------- */
.amb-ripples {
  position: absolute;
  left: 50%;
  top: 38%;
  width: 0;
  height: 0;
}
.rip {
  position: absolute;
  width: min(44vh, 400px);
  aspect-ratio: 1 / 1;
  margin-left: calc(min(44vh, 400px) / -2);
  margin-top: calc(min(44vh, 400px) / -2);
  border: 1px solid rgba(var(--amb-hue), 0.55);
  border-radius: 50%;
  opacity: 0;
  transform: scale(0.26);
  animation: amb-ripple 7.2s cubic-bezier(0.25, 0.6, 0.35, 1) infinite;
  will-change: transform, opacity;
}
.rip.r1 {
  animation-delay: 0s;
}
.rip.r2 {
  animation-delay: 2.4s;
}
.rip.r3 {
  animation-delay: 4.8s;
}
@keyframes amb-ripple {
  0% {
    transform: scale(0.26);
    opacity: 0;
  }
  10% {
    opacity: 0.4;
  }
  70% {
    opacity: 0.12;
  }
  100% {
    transform: scale(2.5);
    opacity: 0;
  }
}

/* ---------- 水面反光 ---------- */
.amb-surface {
  position: absolute;
  inset: -25% -60%;
  background: repeating-linear-gradient(
    90deg,
    transparent 0 118px,
    rgba(var(--amb-hue), 0.045) 118px 126px,
    transparent 126px 244px
  );
  transform: rotate(-6deg);
  opacity: 0.9;
  animation: amb-drift 34s linear infinite;
  -webkit-mask-image: radial-gradient(circle at 50% 40%, #000 0%, rgba(0, 0, 0, 0.35) 46%, transparent 74%);
  mask-image: radial-gradient(circle at 50% 40%, #000 0%, rgba(0, 0, 0, 0.35) 46%, transparent 74%);
  will-change: transform;
}
@keyframes amb-drift {
  to {
    transform: rotate(-6deg) translateX(244px);
  }
}
</style>
