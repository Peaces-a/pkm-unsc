<template>
  <Transition name="speak" mode="out-in">
    <div :key="seq" v-if="open && name" class="speak" @click="emit('close')">
      <div class="speak-inner">
        <div class="flag-hold">
          <img :src="flagSrc" alt="" class="flag" @error="onFlagError" />
        </div>

        <div class="label">当前发言</div>
        <div class="name">{{ name }}</div>

        <div class="next">
          <span class="next-label">下一位</span>
          <span class="rule" />
          <img v-if="nextName" :src="nextFlagSrc" alt="" class="next-flag" @error="onNextFlagError" />
          <span class="next-name">{{ nextName || '—' }}</span>
        </div>
      </div>    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useFlagImage } from '@/composables/useFlagImage'

const props = withDefaults(
  defineProps<{
    open: boolean
    name: string
    /** 每次换人自增，用于强制重放入场动画 */
    seq?: number
    code?: string
    custom?: boolean
    official?: boolean
    nextName?: string
    nextCode?: string
  }>(),
  { code: '', custom: false, official: false, nextName: '', nextCode: '', seq: 0 }
)

/* 国旗：大图用 320 档（投屏清晰），下一位小图用 80 档；没有国旗时统一回退联合国旗 */
const { src: flagSrc, onFlagError } = useFlagImage(() => props.code, 320)
const { src: nextFlagSrc, onFlagError: onNextFlagError } = useFlagImage(() => props.nextCode, 80)

const emit = defineEmits<{ close: [] }>()
</script>

<style scoped>
/* 深色场，不做径向重彩；国旗与国名是唯一的主角 */
.speak {
  position: fixed;
  inset: 0;
  z-index: 9997;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(12, 14, 17, 0.965);
  cursor: pointer;
  user-select: none;
}
.speak-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.flag-hold {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 32vh;
  margin-bottom: 3vh;
}
.flag {
  width: 28vw;
  max-width: 400px;
  max-height: 30vh;
  object-fit: contain;
  border-radius: 4px;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.5);
}

.label {
  font-size: 13px;
  letter-spacing: 0.08em;
  color: var(--stage-text-3);
}
.name {
  margin-top: 10px;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: clamp(52px, 7.4vw, 116px);
  font-weight: 500;
  line-height: 1.12;
  letter-spacing: 0.02em;
  color: var(--stage-text);
}

.next {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 5vh;
  padding-top: 20px;
  border-top: 1px solid var(--stage-line);
  color: var(--stage-text-2);
}
.next-label {
  font-size: 13px;
  color: var(--stage-text-3);
}
.rule {
  width: 1px;
  height: 18px;
  background: var(--stage-line-strong);
}
.next-flag {
  width: 38px;
  height: 26px;
  object-fit: cover;
  border-radius: 2px;
}
.next-name {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 22px;
  color: var(--stage-text-2);
}

.speak-enter-active {
  transition: opacity 300ms var(--ease);
}
.speak-leave-active {
  transition: opacity 260ms var(--ease);
}
.speak-enter-from,
.speak-leave-to {
  opacity: 0;
}
</style>
