<template>
  <Transition name="end">
    <div v-if="open" class="end" @click="emit('close')">
      <div class="end-inner">
        <div class="mark">
          <span class="bar" />
          <span class="bar" />
        </div>
        <div class="label">{{ labelText }}</div>
        <div v-if="name" class="name">{{ name }}</div>
        <div v-if="hintText" class="hint">{{ hintText }}</div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/**
 * 计时结束动画（主屏全屏）。
 *
 * 正式辩论 / 有主持核心磋商：label「发言时间到」+ 国名 + 等待切换提示
 * 自由辩论 / 独立计时器：只显示对应场景的 label，不带国名
 *
 * 注意：不要用 withDefaults 为 label/hint 兜底——父组件显式传 '' 时，
 * withDefaults 会把它当成「未提供」而回落到默认文案，导致所有场景文案都一样。
 */
const props = defineProps<{
  open: boolean
  /** 国名；为空则不显示这一行 */
  name?: string
  /** 顶部小标签 */
  label?: string
  /** 底部提示；为空则不显示 */
  hint?: string
}>()

const labelText = computed(() => props.label || '时间到')
const hintText = computed(() => props.hint || '')

const emit = defineEmits<{ close: [] }>()
</script>

<style scoped>
/* 结束态用「双竖线」停顿符，与开始动画的国旗/国名形成对照，一眼可辨 */
.end {
  position: fixed;
  inset: 0;
  z-index: 9996;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(12, 14, 17, 0.94);
  cursor: pointer;
  user-select: none;
}

.end-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.mark {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 30px;
}
.bar {
  display: block;
  width: 14px;
  height: 76px;
  border-radius: 2px;
  background: var(--stage-brass);
}

.label {
  font-size: 13px;
  letter-spacing: 0.08em;
  color: var(--stage-text-3);
}
.name {
  margin-top: 12px;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: clamp(44px, 6vw, 92px);
  font-weight: 500;
  line-height: 1.15;
  color: var(--stage-text);
}
.hint {
  margin-top: 26px;
  padding-top: 20px;
  border-top: 1px solid var(--stage-line);
  font-size: 13px;
  color: var(--stage-text-3);
}

.end-enter-active {
  transition: opacity 300ms var(--ease);
}
.end-leave-active {
  transition: opacity 240ms var(--ease);
}
.end-enter-from,
.end-leave-to {
  opacity: 0;
}
.end-enter-active .mark { animation: barIn 420ms var(--ease) both; }
.end-enter-active .name { animation: riseIn 460ms var(--ease) 90ms both; }
@keyframes barIn {
  from { transform: scaleY(0.4); opacity: 0; }
  to { transform: scaleY(1); opacity: 1; }
}
@keyframes riseIn {
  from { transform: translateY(10px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .end-enter-active .mark,
  .end-enter-active .name {
    animation: none;
  }
}
</style>
