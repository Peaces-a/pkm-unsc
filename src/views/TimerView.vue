<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">
          <span class="seat-rule">06</span>
          独立计时器
        </h1>
        <p class="page-note">会议中随时可用，不影响任何议程进程与发言顺序。</p>
      </div>
    </div>

    <div class="timer-layout">
      <div class="panel clock-panel">
        <div class="clock-label">{{ freeTimer.label }}</div>
        <TimerRing :rem="freeTimer.rem" :total="freeTimer.total" :size="200" :font-size="58" :running="freeTimer.running" />
        <div class="clock-actions">
          <button class="btn btn-primary" type="button" @click="timers.start('free')">开始</button>
          <button class="btn" type="button" @click="timers.pause('free')">暂停</button>
          <button class="btn" type="button" @click="timers.reset('free')">重置</button>
        </div>
      </div>

      <div class="side">
        <div class="panel">
          <div class="panel-title">设定时长</div>
          <div class="duration-row">
            <label class="field-cell">
              <span class="field-label">分钟</span>
              <input v-model.number="freeMin" type="number" min="0" max="180" class="field" />
            </label>
            <label class="field-cell">
              <span class="field-label">秒</span>
              <input v-model.number="freeSec" type="number" min="0" max="59" class="field" />
            </label>
            <button class="btn btn-primary" type="button" @click="onSet">应用</button>
          </div>
        </div>

        <div class="panel">
          <div class="panel-title">常用时长</div>
          <div class="presets">
            <button v-for="p in presets" :key="p.sec" class="preset" type="button" @click="onPreset(p.sec)">
              {{ p.label }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useMessage } from 'naive-ui'
import TimerRing from '@/components/TimerRing.vue'
import { useTimerStore } from '@/stores/useTimerStore'
import { sendCommand } from '@/core/sync'

const timers = useTimerStore()
const message = useMessage()
const freeTimer = computed(() => timers.timers.free)

const freeMin = ref(5)
const freeSec = ref(0)

const presets = [
  { sec: 30, label: '30 秒' },
  { sec: 60, label: '1 分钟' },
  { sec: 120, label: '2 分钟' },
  { sec: 180, label: '3 分钟' },
  { sec: 300, label: '5 分钟' },
  { sec: 600, label: '10 分钟' },
  { sec: 900, label: '15 分钟' },
  { sec: 1800, label: '30 分钟' },
]

onMounted(() => {
  timers.activeKey = 'free'
  timers.register('free', {
    onEnd: () => {
      timers.setLabel('free', '独立计时器 · 时间到')
      sendCommand('speech-end', {
        name: '',
        label: '时间到',
        hint: '独立计时器已归零',
      })
      message.info('独立计时器时间到')
    },
  })
})

function onSet(): void {
  const m = Math.max(0, Number(freeMin.value) || 0)
  const s = Math.max(0, Math.min(59, Number(freeSec.value) || 0))
  timers.setTotal('free', m * 60 + s)
  timers.setLabel('free', `独立计时器 · ${m} 分 ${s} 秒`)
  message.success('时长已设定')
}

function onPreset(sec: number): void {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  freeMin.value = m
  freeSec.value = s
  timers.setTotal('free', sec)
  timers.setLabel('free', `独立计时器 · ${m > 0 ? m + ' 分 ' : ''}${s} 秒`)
  message.success('时长已设定')
}
</script>

<style scoped>
.timer-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 12px;
  align-items: start;
}
.clock-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 36px 20px;
}
.clock-label {
  font-size: 13px;
  color: var(--text-secondary);
  min-height: 20px;
}
.clock-actions {
  display: flex;
  gap: 8px;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.duration-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.field-cell {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
.presets {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}
.preset {
  height: 32px;
  font-family: inherit;
  font-size: 12.5px;
  color: var(--text-secondary);
  background: var(--surface-sunken);
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  transition: color 140ms var(--ease), background-color 140ms var(--ease),
    border-color 140ms var(--ease);
}
.preset:hover {
  color: var(--text-primary);
  background: var(--surface-card);
  border-color: var(--hairline-strong);
}
</style>

