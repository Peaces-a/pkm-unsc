<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">
          <span class="seat-rule">03c</span>
          自由辩论
        </h1>
        <p class="page-note">
          代表针对议程中某一内容的具体、密集讨论。每轮自由辩论独立留档。
        </p>
      </div>
      <ScriptHintButton cat="unmod" />
    </div>

    <RoundTabs kind="unmod" @switch="onRoundSwitch" />

    <div class="panel">
      <div class="field-row">
        <label class="field-cell grow">
          <span class="field-label">辩论主题</span>
          <input v-model="topic" class="field" placeholder="议题" />
        </label>
        <label class="field-cell num">
          <span class="field-label">总时长（秒）</span>
          <input v-model.number="total" type="number" min="1" class="field" />
        </label>
        <button class="btn btn-primary" type="button" @click="onSetDuration">设定时长</button>
      </div>
    </div>

    <div class="panel clock-panel">
      <div class="clock-label">自由辩论倒计时</div>
      <TimerRing :rem="unmodTimer.rem" :total="unmodTimer.total" :size="190" :font-size="54" :running="unmodTimer.running" />
      <div class="clock-actions">
        <button class="btn btn-primary" type="button" @click="startTimer">开始</button>
        <button class="btn" type="button" @click="timers.pause('unmod')">暂停</button>
        <button class="btn" type="button" @click="timers.reset('unmod')">重置</button>
      </div>
    </div>

    <div class="toolbar">
      <select v-model="selectName" class="field pick">
        <option value="">从已选席位中选择</option>
        <option v-for="s in seats.selectedNames" :key="s.name" :value="s.name">{{ s.label }}</option>
      </select>
      <button class="btn btn-sm" type="button" @click="addSelected">添加参与国家</button>
      <SeatSuggestInput
        v-model="manualName"
        class="suggest"
        :taken="takenNames"
        @select="addManual"
      />
      <button class="btn btn-sm" type="button" @click="addManual()">手动添加</button>
      <span class="grow" />
      <button class="btn btn-sm" type="button" @click="onClearList">清空列表</button>
      <button class="btn btn-sm" type="button" @click="onFinishRound">结束本轮并开启新辩论</button>
    </div>

    <div v-if="!active" class="empty">暂无辩论轮次</div>
    <div v-else-if="active.participants.length === 0" class="empty">
      {{ active.finished ? '本轮已结束，无参与记录' : '尚未添加参与国家' }}
    </div>
    <div v-else class="speaker-list">
      <div v-for="(p, i) in active.participants" :key="p.id" class="sp-row">
        <span class="sp-idx">{{ String(i + 1).padStart(2, '0') }}</span>
        <span class="sp-name">{{ p.name }}</span>
        <button v-if="!active.finished" class="btn btn-sm btn-quiet" type="button" @click="rounds.removeItem('unmod', p.id)">
          移除
        </button>
      </div>
    </div>
  </section>
</template>


<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useMessage } from 'naive-ui'
import ScriptHintButton from '@/components/ScriptHintButton.vue'
import RoundTabs from '@/components/RoundTabs.vue'
import TimerRing from '@/components/TimerRing.vue'
import SeatSuggestInput from '@/components/SeatSuggestInput.vue'
import { useRoundStore } from '@/stores/useRoundStore'
import { useTimerStore } from '@/stores/useTimerStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useMinutesStore } from '@/stores/useMinutesStore'
import { sendCommand } from '@/core/sync'
import type { Round } from '@/core/types'

const rounds = useRoundStore()
const timers = useTimerStore()
const seats = useSeatsStore()
const minutes = useMinutesStore()
const message = useMessage()

const selectName = ref('')
const manualName = ref('')

const active = computed<Round | null>(() => rounds.activeUnmod)
/** 已在名单中的名称：联想时下沉显示并标记 */
const takenNames = computed(() => (active.value?.participants ?? []).map((p) => p.name))
const unmodTimer = computed(() => timers.timers.unmod)

const topic = computed({
  get: () => active.value?.topic ?? '',
  set: (v: string) => {
    if (active.value) active.value.topic = v
  },
})
const total = computed({
  get: () => active.value?.total ?? 600,
  set: (v: number) => {
    if (active.value) active.value.total = Math.max(1, Number(v) || 1)
  },
})

/** 开始计时：必须先有参与国家列表 */
function startTimer(): void {
  const r = active.value
  if (!r) {
    message.warning('暂无辩论轮次')
    return
  }
  if (!r.participants.length) {
    message.warning('请先添加参与国家，再开启发言计时')
    return
  }
  timers.start('unmod')
}

function onSetDuration(): void {
  const r = active.value
  if (!r) {
    message.warning('暂无辩论轮次')
    return
  }
  const sec = Math.max(1, Number(total.value) || 600)
  r.total = sec
  timers.setTotal('unmod', sec)
  minutes.addMinute('stage', `自由辩论 · ${r.name} 设定时长 ${sec} 秒`, r.topic ? `主题：${r.topic}` : '')
  message.success(`自由辩论时长已设为 ${sec} 秒`)
}

function addSelected(): void {
  if (!selectName.value) {
    message.warning('请先选择席位')
    return
  }
  const r = active.value
  if (!r) return
  if (r.finished) {
    message.warning('本轮已结束，请点击「结束本轮」开启新辩论')
    return
  }
  if (!rounds.addItem('unmod', selectName.value)) {
    message.warning('该席位已在列表中')
    return
  }
  message.success(`已添加：${selectName.value}`)
  selectName.value = ''
}

function addManual(name?: string): void {
  const n = (typeof name === 'string' ? name : manualName.value).trim()
  if (!n) return
  const r = active.value
  if (!r) return
  if (r.finished) {
    message.warning('本轮已结束，请点击「结束本轮」开启新辩论')
    return
  }
  if (!rounds.addItem('unmod', n)) {
    message.warning('该席位已在列表中')
    return
  }
  manualName.value = ''
}

function onClearList(): void {
  const r = active.value
  if (!r || !r.participants.length) return
  if (!confirm('确定要清空本轮参与列表吗？')) return
  rounds.clearItems('unmod')
}

function onFinishRound(): void {
  const r = active.value
  if (!r) return
  const count = r.participants.length
  let msg = `确定要结束「${r.name}」并自动开启新的一轮辩论吗？\n（本轮参与记录将完整留档，不会被删除）`
  if (r.topic) msg += `\n主题：${r.topic}`
  if (count > 0) msg += `\n参与共 ${count} 位。`
  if (!confirm(msg)) return
  const detail = `${r.topic ? `主题：${r.topic}\n` : ''}${count > 0 ? `参与共 ${count} 位` : ''}（已留档）`
  minutes.addMinute('stage', `自由辩论 · ${r.name} 结束`, detail)
  timers.pause('unmod')
  const nr = rounds.finish('unmod')
  timers.setTotal('unmod', nr.total)
  message.success(`已留档，自动开启 ${nr.name}`)
}

function onRoundSwitch(): void {
  timers.pause('unmod')
  const r = active.value
  if (r) timers.setTotal('unmod', r.total || 600)
}

onMounted(() => {
  timers.activeKey = 'unmod'
  const r = active.value
  if (r) timers.setTotal('unmod', r.total || 600)
  timers.register('unmod', {
    onEnd: () => {
      sendCommand('speech-end', {
        name: '',
        label: '自由辩论时间到',
        hint: '本轮辩论计时已结束',
      })
      message.info('自由辩论时间到')
    },
  })
})

watch(
  () => active.value?.id,
  () => onRoundSwitch()
)
</script>

<style scoped>
.field-row { display: flex; gap: 12px; align-items: flex-end; }
.field-cell { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.field-cell.grow { flex: 2.2; }
.field-cell.num { flex: 1; max-width: 180px; }

.clock-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 30px 20px;
  margin-top: 12px;
}
.clock-label { font-size: 13px; color: var(--text-secondary); }
.clock-actions { display: flex; gap: 8px; }

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin: 20px 0 12px;
}
.grow { flex: 1; }
.pick { width: 240px; }
.suggest { flex: 1; min-width: 200px; }

.speaker-list { display: flex; flex-direction: column; gap: 4px; }
.sp-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  padding: 4px 12px 4px 10px;
  background: var(--surface-card);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-control);
}
.sp-idx {
  min-width: 28px;
  padding-right: 8px;
  border-right: 1px solid var(--hairline);
  font-size: 12px;
  color: var(--text-muted);
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.sp-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-primary);
}

.empty {
  padding: 40px 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
  border: 1px dashed var(--hairline-strong);
  border-radius: var(--radius-card);
}
</style>

