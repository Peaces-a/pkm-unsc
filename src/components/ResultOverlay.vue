<template>
  <Transition name="announce">
    <div v-if="announce" class="announce" :class="announce.status" @click="dismiss">
      <ResultStage v-if="isThree && announce" :status="announce.status" />

      <div class="announce-inner">
        <svg v-if="!isThree" class="mark" viewBox="0 0 220 220">
          <template v-if="announce.status === 'pass'">
            <circle cx="110" cy="110" r="100" pathLength="100" />
            <path d="M68 112 L98 148 L156 72" pathLength="100" />
          </template>
          <template v-else>
            <circle cx="110" cy="110" r="100" pathLength="100" />
            <line x1="72" y1="72" x2="148" y2="148" pathLength="100" />
            <line x1="148" y1="72" x2="72" y2="148" pathLength="100" />
          </template>
        </svg>
        <div class="title">{{ title }}</div>
        <div class="sub">{{ sub }}</div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, onUnmounted, watch } from 'vue'
import { useDraftStore } from '@/stores/useDraftStore'
import { useThreeStage } from '@/three/useThreeStage'
import ResultStage from '@/components/ThreeStage/ResultStage.vue'

const draft = useDraftStore()
const { isThree } = useThreeStage()
const announce = computed(() => draft.lastAnnounce)

let timer: ReturnType<typeof setTimeout> | null = null

watch(announce, (v) => {
  if (timer) clearTimeout(timer)
  if (v) timer = setTimeout(() => draft.dismissAnnounce(), 3000)
})

onUnmounted(() => {
  if (timer) clearTimeout(timer)
})

/*
 * 通用主持系统不设一票否决：status 只会是 pass / fail。
 * 'veto' 仅保留给旧存档与顶栏的「否决」快捷推送，
 * 但标题一律用中性说法 —— 会场上不该当众投出「五常」二字。
 */
const title = computed(() => {
  if (!announce.value) return ''
  if (announce.value.status === 'pass') return '该决议草案通过'
  return '决议草案未获通过'
})

const sub = computed(() => {
  if (!announce.value) return ''
  return announce.value.name
})

function dismiss(): void {
  draft.dismissAnnounce()
}
</script>

<style scoped>
.announce {
  position: fixed;
  inset: 0;
  z-index: 9998;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: rgba(10, 12, 15, 0.94);
}

.announce-inner {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 40px;
}

.mark {
  width: 220px;
  height: 220px;
  display: block;
  overflow: visible;
}

/* 结论：大字号衬线，颜色只表达结果，不加发光 */
.title {
  margin-top: 28px;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 52px;
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: 0.06em;
}
.sub {
  margin-top: 14px;
  font-size: 15px;
  letter-spacing: 0.04em;
  color: var(--stage-text-3);
}

.pass .title { color: var(--stage-ok); }
.veto .title { color: var(--stage-brass); }
.fail .title { color: var(--stage-text-2); }

.announce-enter-active {
  transition: opacity 420ms var(--ease);
}
.announce-leave-active {
  transition: opacity 340ms var(--ease);
}
.announce-enter-from,
.announce-leave-to {
  opacity: 0;
}

.mark circle {
  fill: none;
  stroke-width: 6;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation: draw 1.05s var(--ease) forwards;
}
.mark path,
.mark line {
  fill: none;
  stroke-width: 14;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  animation: draw 650ms var(--ease) 860ms forwards;
}
@keyframes draw {
  to {
    stroke-dashoffset: 0;
  }
}
.pass .mark circle,
.pass .mark path { stroke: var(--stage-ok); }
.fail .mark circle,
.fail .mark line { stroke: var(--stage-bad); }
.veto .mark circle,
.veto .mark line { stroke: var(--stage-brass); }

@media (prefers-reduced-motion: reduce) {
  .mark circle,
  .mark path,
  .mark line {
    stroke-dashoffset: 0;
    animation: none;
  }
}
</style>
