<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">
          <span class="seat-rule">03b</span>
          有主持核心磋商
        </h1>
        <p class="page-note">
          动议通过后需征询发言名单。联合国官员亦可加入发言名单，每轮磋商独立留档。
        </p>
      </div>
      <ScriptHintButton cat="mod" />
    </div>

    <RoundTabs kind="mod" @switch="onRoundSwitch" />

    <div class="panel setup">
      <div class="field-row">
        <label class="field-cell grow">
          <span class="field-label">磋商主题</span>
          <input v-model="topic" class="field" placeholder="议题" />
        </label>
        <label class="field-cell num">
          <span class="field-label">总时长（秒）</span>
          <input v-model="totalInput" type="number" min="1" class="field" @change="commitTotal" @blur="commitTotal" />
        </label>
        <label class="field-cell num">
          <span class="field-label">单人时长（秒）</span>
          <input v-model="perInput" type="number" min="5" class="field" @change="commitPer" @blur="commitPer" />
        </label>
      </div>
    </div>

    <div class="panel clock-panel">
      <div class="clock-label">{{ modTimer.label }}</div>
      <TimerRing :rem="modTimer.rem" :total="modTimer.total" :size="190" :font-size="54" :running="modTimer.running" />
      <div class="clock-actions">
        <button class="btn btn-primary" type="button" @click="startCurrent">开始</button>
        <button class="btn" type="button" @click="pauseAll">暂停</button>
        <button class="btn" type="button" @click="resetAll">重置</button>
        <button class="btn" type="button" @click="advance">下一位</button>
      </div>
      <div class="total-row">
        <span class="total-label">总时长</span>
        <span class="total-value" :class="{ done: totalTimer.rem <= 0 && totalTimer.total > 0 }">
          {{ fmtTime(totalTimer.rem) }}
        </span>
        <span class="total-note">与个人计时同步启停</span>
      </div>
    </div>

    <div class="toolbar">
      <select v-model="selectName" class="field pick">
        <option value="">从已选席位中选择</option>
        <option v-for="s in seats.selectedNames" :key="s.name" :value="s.name">{{ s.label }}</option>
      </select>
      <button class="btn btn-sm" type="button" @click="addSelected">添加到名单</button>
      <SeatSuggestInput
        v-model="manualName"
        class="suggest"
        :taken="takenNames"
        @select="addManual"
      />
      <button class="btn btn-sm" type="button" @click="addManual()">手动添加</button>
      <span class="grow" />
      <button class="btn btn-sm" type="button" @click="onClearList">清空名单</button>
      <button class="btn btn-sm" type="button" @click="onFinishRound">结束本轮并开启新磋商</button>
    </div>

    <div v-if="!active" class="empty">暂无磋商轮次</div>
    <div v-else-if="active.speakers.length === 0" class="empty">
      {{ active.finished ? '本轮已结束，无发言记录' : '暂无发言人' }}
    </div>
    <VueDraggable v-else v-model="speakerList" :animation="150" handle=".drag-handle" class="speaker-list">
      <div v-for="(s, i) in active.speakers" :key="s.id" class="sp-row" :class="{ active: s.id === active.curId, spoken: s.spoken }">
        <span class="drag-handle" title="拖动排序">⋮⋮</span>
        <span class="sp-idx">{{ String(i + 1).padStart(2, '0') }}</span>
        <span class="sp-name">{{ s.name }}</span>
        <span v-if="s.spoken" class="sp-done">已发言</span>
        <template v-if="!active.finished">
          <button class="btn btn-sm btn-primary" type="button" @click="speak(s.id)">发言</button>
          <button class="btn btn-sm btn-quiet" type="button" @click="rounds.removeItem('mod', s.id)">移除</button>
        </template>
      </div>
    </VueDraggable>
  </section>
</template>


<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useMessage } from 'naive-ui'
import { VueDraggable } from 'vue-draggable-plus'
import ScriptHintButton from '@/components/ScriptHintButton.vue'
import RoundTabs from '@/components/RoundTabs.vue'
import TimerRing from '@/components/TimerRing.vue'
import SeatSuggestInput from '@/components/SeatSuggestInput.vue'
import { useRoundStore } from '@/stores/useRoundStore'
import { useTimerStore } from '@/stores/useTimerStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useMinutesStore } from '@/stores/useMinutesStore'
import { sendCommand } from '@/core/sync'
import type { Round, Speaker } from '@/core/types'
import { fmtTime } from '@/core/utils'

const rounds = useRoundStore()
const timers = useTimerStore()
const seats = useSeatsStore()
const minutes = useMinutesStore()
const message = useMessage()

const selectName = ref('')
const manualName = ref('')

const active = computed<Round | null>(() => rounds.activeMod)
/** 已在名单中的名称：联想时下沉显示并标记 */
const takenNames = computed(() => (active.value?.speakers ?? []).map((s) => s.name))
const modTimer = computed(() => timers.timers.mod)

const topic = computed({
  get: () => active.value?.topic ?? '',
  set: (v: string) => {
    if (active.value) active.value.topic = v
  },
})
/**
 * 秒数输入使用本地字符串状态：输入过程中不回填，允许自由删除；
 * 失焦 / 回车提交时才解析并夹取范围。
 */
const totalInput = ref('')
const perInput = ref('')

function syncNumberInputs(): void {
  totalInput.value = String(active.value?.total ?? 600)
  perInput.value = String(active.value?.per ?? 60)
}

function currentPer(): number {
  return Math.max(5, Number(active.value?.per) || 60)
}

function commitTotal(): void {
  const r = active.value
  if (!r) return
  const raw = Number(totalInput.value)
  const v = Number.isFinite(raw) && raw >= 1 ? Math.round(raw) : r.total || 600
  r.total = v
  totalInput.value = String(v)
  if (!timers.timers['mod-total'].running) {
    timers.setTotal('mod-total', v)
    timers.setLabel('mod-total', `磋商总时长 · ${v} 秒`)
  }
}

function commitPer(): void {
  const r = active.value
  if (!r) return
  const raw = Number(perInput.value)
  const v = Number.isFinite(raw) && raw >= 5 ? Math.round(raw) : r.per || 60
  r.per = v
  perInput.value = String(v)
  if (!timers.timers.mod.running) timers.setTotal('mod', v)
}

const speakerList = computed<Speaker[]>({
  get: () => active.value?.speakers ?? [],
  set: (v) => {
    if (active.value) active.value.speakers = v
  },
})

function logSpeech(name: string, dur: number, roundName: string): void {
  minutes.addMinute('speech', `${name} · 有主持核心磋商 发言`, `发言时长 ${dur} 秒（${roundName}）`, {
    speaker: name,
  })
}

function advance(): void {
  const r = active.value
  if (!r) {
    message.warning('暂无磋商轮次')
    return
  }
  if (r.finished) {
    message.warning('该轮次已结束')
    return
  }
  if (!r.speakers.length) {
    message.warning('发言人名单为空')
    return
  }
  const cur = r.speakers.find((x) => x.id === r.curId)
  if (cur) cur.spoken = true
  // 与主屏「下一位」共用同一规则（含回绕），避免主屏显示的下一人与实际开始的人不一致
  const next = rounds.nextSpeaker(r)
  if (next) {
    r.curId = next.id
    const p = currentPer()
    r.per = p
    timers.setTotal('mod', p)
    timers.setLabel('mod', `当前发言：${next.name}`)
    ensureSessionTimer()
    timers.start('mod')
    logSpeech(next.name, p, r.name)
  } else {
    // 全部发言结束：个人计时与总时长一并暂停
    r.curId = null
    timers.pause('mod')
    timers.pause('mod-total')
    timers.setLabel('mod', '发言名单已全部结束')
    timers.setLabel('mod-total', '磋商总时长（发言已全部结束）')
    message.info('发言名单已全部结束，计时已暂停')
  }
}

/** 名单出现发言时启动总时长倒计时（幂等） */
function ensureSessionTimer(): void {
  if (!timers.timers['mod-total'].running) timers.start('mod-total')
}

/** 总时长显示值 */
const totalTimer = computed(() => timers.timers['mod-total'])

/** 个人计时与总时长联动：暂停 / 重置 */
function pauseAll(): void {
  timers.pause('mod')
  timers.pause('mod-total')
}
function resetAll(): void {
  timers.reset('mod')
  timers.reset('mod-total')
}

/** 开始计时：必须先有发言名单；若尚未指定当前发言者，则自动取名单中第一位未发言者 */
function startCurrent(): void {
  const r = active.value
  if (!r) {
    message.warning('暂无磋商轮次')
    return
  }
  if (!r.speakers.length) {
    message.warning('请先添加发言名单，再开启发言计时')
    return
  }
  if (r.finished) {
    message.warning('本轮已结束，请点击「结束本轮」开启新磋商')
    return
  }
  if (!r.curId) {
    const next = rounds.nextSpeaker(r)
    if (!next) {
      message.warning('发言名单已全部结束')
      return
    }
    const p = currentPer()
    r.curId = next.id
    r.per = p
    timers.setTotal('mod', p)
    timers.setLabel('mod', `当前发言：${next.name}`)
    logSpeech(next.name, p, r.name)
    ensureSessionTimer()
    timers.start('mod')
    return
  }
  ensureSessionTimer()
  timers.start('mod')
}

function speak(id: string): void {
  const r = active.value
  if (!r) return
  const s = r.speakers.find((x) => x.id === id)
  if (!s) return
  // 换人：上一位视为发言结束，避免名单出现「空洞」让「下一位」跳回前面的人
  if (r.curId && r.curId !== id) {
    const prev = r.speakers.find((x) => x.id === r.curId)
    if (prev) prev.spoken = true
  }
  r.curId = id
  const p = currentPer()
  r.per = p
  timers.setTotal('mod', p)
  timers.setLabel('mod', `当前发言：${s.name}`)
  ensureSessionTimer()
  timers.start('mod')
  logSpeech(s.name, p, r.name)
}

function addSelected(): void {
  if (!selectName.value) {
    message.warning('请先选择席位')
    return
  }
  if (!rounds.addItem('mod', selectName.value)) {
    message.warning('本轮已结束，请点击「结束本轮」开启新磋商')
    return
  }
  message.success(`已添加：${selectName.value}`)
  selectName.value = ''
}

function addManual(name?: string): void {
  const n = (typeof name === 'string' ? name : manualName.value).trim()
  if (!n) return
  if (!rounds.addItem('mod', n)) {
    message.warning('本轮已结束，请点击「结束本轮」开启新磋商')
    return
  }
  manualName.value = ''
}

function onClearList(): void {
  const r = active.value
  if (!r || !r.speakers.length) return
  if (!confirm('确定要清空本轮发言名单吗？')) return
  timers.pause('mod')
  timers.setLabel('mod', '当前无发言代表')
  rounds.clearItems('mod')
}

function onFinishRound(): void {
  const r = active.value
  if (!r) return
  const totalCount = r.speakers.length
  const spoken = r.speakers.filter((s) => s.spoken).length
  let msg = `确定要结束「${r.name}」并自动开启新的一轮磋商吗？\n（本轮发言名单将完整留档，不会被删除）`
  if (r.topic) msg += `\n主题：${r.topic}`
  if (totalCount > 0) msg += `\n本轮共 ${totalCount} 位，已发言 ${spoken} 位。`
  if (!confirm(msg)) return
  const detail = `${r.topic ? `主题：${r.topic}\n` : ''}${
    totalCount > 0 ? `本轮共 ${totalCount} 位，已发言 ${spoken} 位` : ''
  }（已留档）`
  minutes.addMinute('stage', `有主持核心磋商 · ${r.name} 结束`, detail)
  timers.pause('mod')
  timers.pause('mod-total')
  const nr = rounds.finish('mod')
  timers.setTotal('mod', nr.per)
  timers.setTotal('mod-total', nr.total || 600)
  timers.setLabel('mod-total', `磋商总时长 · ${nr.total || 600} 秒`)
  timers.setLabel('mod', '当前无发言代表')
  message.success(`已留档，自动开启 ${nr.name}`)
}

function onRoundSwitch(): void {
  timers.pause('mod')
  timers.pause('mod-total')
  const r = active.value
  if (r) {
    timers.setTotal('mod', r.per || 60)
    timers.setTotal('mod-total', r.total || 600)
    timers.setLabel('mod-total', `磋商总时长 · ${r.total || 600} 秒`)
  }
  timers.setLabel('mod', '当前无发言代表')
  syncNumberInputs()
}

onMounted(() => {
  timers.activeKey = 'mod'
  const r = active.value
  if (r) {
    timers.setTotal('mod', r.per || 60)
    timers.setTotal('mod-total', r.total || 600)
    timers.setLabel('mod-total', `磋商总时长 · ${r.total || 600} 秒`)
  }
  syncNumberInputs()
  timers.register('mod', {
    onEnd: () => {
      const rr = active.value
      const cur = rr?.speakers.find((x) => x.id === rr?.curId)
      const name = cur?.name ?? rounds.currentSpeaker(rr ?? null)?.name ?? ''

      // 个人发言计时结束：总时长同步暂停，等待主席点「下一个 / 开始」。
      // 无论名单后面还有没有人，都按「发言时间到」播报；只有全部发言完毕时提示文案不同。
      timers.pause('mod-total')
      const allDone = !!rr && rr.speakers.every((x) => x.spoken || x.id === rr.curId)
      const hasNext = !!rounds.nextSpeaker(rr ?? null)

      if (allDone && !hasNext && rr) {
        rr.curId = null
        timers.setLabel('mod', '发言名单已全部结束')
        timers.setLabel('mod-total', '磋商总时长（发言已全部结束）')
        sendCommand('speech-end', {
          name,
          label: '发言时间到',
          hint: '本轮发言名单已全部结束',
        })
        message.info(name ? name + ' 发言时间到，名单已全部结束' : '发言名单已全部结束')
        return
      }

      timers.setLabel('mod', name ? '发言结束：' + name : '发言时间已结束')
      sendCommand('speech-end', {
        name,
        label: '发言时间到',
        hint: '已暂停计时，等待主席切换下一位',
      })
      message.info(name ? name + ' 发言时间到（总时长已同步暂停）' : '发言时间到（总时长已同步暂停）')
    },
    onNext: advance,
  })
  timers.register('mod-total', {
    onEnd: () => {
      timers.setLabel('mod-total', '磋商总时长已结束')
      // 总时长结束：主屏播结束动画，不带国名
      sendCommand('speech-end', {
        name: '',
        label: '磋商时间到',
        hint: '总时长已结束，由主席决定是否结束本轮',
      })
      message.info('有主持核心磋商总时长已结束')
    },
  })
})

watch(
  () => active.value?.id,
  () => onRoundSwitch()
)
</script>

<style scoped>
.field-row { display: flex; gap: 12px; }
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
.clock-label {
  min-height: 20px;
  font-size: 13px;
  color: var(--text-secondary);
}
.clock-actions { display: flex; gap: 8px; }

.total-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid var(--hairline);
  font-size: 12.5px;
  color: var(--text-muted);
}
.total-label { color: var(--text-secondary); }
.total-value {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 20px;
  font-weight: 500;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}
.total-value.done { color: var(--bad); }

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

/* 发言名单行：40px 高，序号用两位数字带竖线，与标题的席位刻线呼应 */
.sp-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 4px 12px 4px 6px;
  background: var(--surface-card);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-control);
  transition: border-color 140ms var(--ease), background-color 140ms var(--ease);
}
.sp-row:hover { border-color: rgba(22, 25, 29, 0.2); }
.sp-row.active {
  border-color: rgba(138, 106, 52, 0.42);
  background: var(--brass-wash);
}
.sp-row.spoken { opacity: 0.5; }

.drag-handle {
  color: #c3c9d0;
  font-size: 12px;
  letter-spacing: -2px;
  cursor: grab;
  user-select: none;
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
.sp-done { font-size: 11px; color: var(--text-muted); }

.empty {
  padding: 40px 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
  border: 1px dashed var(--hairline-strong);
  border-radius: var(--radius-card);
}
</style>

