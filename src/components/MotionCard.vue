<template>
  <div class="motion">
    <div class="motion-head">
      <select class="field type" :value="motion.type" @change="onType">
        <option v-for="(_, t) in MOTION_TYPES" :key="t" :value="t">{{ t }}</option>
      </select>
      <input
        class="field grow"
        placeholder="动议具体内容"
        :value="motion.title"
        @input="update('title', ($event.target as HTMLInputElement).value)"
      />
      <input
        class="field sponsor"
        placeholder="提案国"
        list="seatDatalist"
        :value="motion.sponsor"
        @input="update('sponsor', ($event.target as HTMLInputElement).value)"
      />
      <button class="btn btn-sm btn-quiet" type="button" @click="emit('remove', motion.id)">删除</button>
    </div>

    <div v-if="motion.type === '有主持核心磋商'" class="field-row">
      <label class="field-cell num">
        <span class="field-label">总时长（秒）</span>
        <input type="number" min="1" class="field" :value="motion.totalSec" @change="num('totalSec', $event)" @blur="num('totalSec', $event)" />
      </label>
      <label class="field-cell num">
        <span class="field-label">单人时长（秒）</span>
        <input type="number" min="5" class="field" :value="motion.perSec" @change="num('perSec', $event)" @blur="num('perSec', $event)" />
      </label>
    </div>
    <div v-else-if="motion.type === '自由辩论' || motion.type === '推迟对当前议程的讨论'" class="field-row">
      <label class="field-cell num">
        <span class="field-label">{{ motion.type === '推迟对当前议程的讨论' ? '推迟时长（秒）' : '总时长（秒）' }}</span>
        <input type="number" min="1" class="field" :value="motion.totalSec" @input="num('totalSec', $event)" />
      </label>
    </div>

    <dl class="facts">
      <div><dt>提案国</dt><dd>{{ motion.sponsor || '未填写' }}</dd></div>
      <div><dt>可提出</dt><dd>{{ info?.proposer || '—' }}</dd></div>
      <div><dt>通过条件</dt><dd>{{ thrText }}</dd></div>
      <div><dt>目标阶段</dt><dd>{{ info?.target || '—' }}</dd></div>
    </dl>

    <div class="tally">
      <div v-for="cell in voteCells" :key="cell.key" class="tally-cell">
        <span class="tally-label">{{ cell.label }}</span>
        <div class="tally-control">
          <button class="step" type="button" @click="motionStore.incMotionVote(motion.id, cell.key, -1)">−</button>
          <span class="tally-num">{{ motion[cell.key] }}</span>
          <button
            class="step"
            type="button"
            :disabled="voteFull"
            :title="voteFull ? '已达可投票人数上限' : ''"
            @click="motionStore.incMotionVote(motion.id, cell.key, 1)"
          >
            ＋
          </button>
        </div>
      </div>
      <div class="tally-meta">
        已投 {{ voteTotal }} / {{ voteMax }}
        <span v-if="voteMax === 0">· 无可投票人数，请先完成点名</span>
        <span v-else-if="voteFull">· 已达可投票人数</span>
      </div>
    </div>

    <div class="motion-foot">
      <span class="result-tag" :class="result.pass ? 'pass' : 'fail'">{{ result.pass ? '通过' : '未通过' }}</span>
      <span class="result-desc">{{ result.desc }}</span>
      <span class="grow" />
      <button v-if="canExecute" class="btn btn-sm btn-primary" type="button" @click="emit('execute', motion.id)">
        执行动议并跳转
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { MOTION_TYPES } from '@/data/motionTypes'
import { useMotionStore } from '@/stores/useMotionStore'
import type { Motion } from '@/core/types'

const props = defineProps<{ motion: Motion }>()
const emit = defineEmits<{ remove: [id: string]; execute: [id: string] }>()

const motionStore = useMotionStore()

const info = computed(() => MOTION_TYPES[props.motion.type])
const result = computed(() => motionStore.result(props.motion))
const canExecute = computed(() => motionStore.canExecute(props.motion))

/** 投票上限 = 该动议的投票主体人数；已投 = 赞成 + 反对 + 弃权 */
const voteMax = computed(() => motionStore.motionVoteMax(props.motion))
const voteTotal = computed(() => motionStore.motionVoteTotal(props.motion))
const voteFull = computed(() => voteTotal.value >= voteMax.value)

const motion = computed(() => props.motion)

const thrText = computed(() =>
  result.value.thr.threshold === 'fixed9'
    ? '至少 9 票赞成'
    : `简单多数（${result.value.thr.label} ${result.value.thr.base} 个，需 ${result.value.thr.need} 票）`
)

const voteCells = [
  { key: 'yea' as const, label: '赞成' },
  { key: 'nay' as const, label: '反对' },
  { key: 'abstain' as const, label: '弃权' },
]

function update(field: 'title' | 'sponsor', value: string): void {
  motionStore.updateMotion(props.motion.id, { [field]: value })
}

function num(field: 'totalSec' | 'perSec', e: Event): void {
  const el = e.target as HTMLInputElement
  const raw = Number(el.value)
  const fallback = field === 'perSec' ? 60 : 600
  const min = field === 'perSec' ? 5 : 1
  const value = Number.isFinite(raw) && raw >= min ? Math.round(raw) : fallback
  motionStore.updateMotion(props.motion.id, { [field]: value })
  el.value = String(value)
}

function onType(e: Event): void {
  motionStore.updateMotion(props.motion.id, { type: (e.target as HTMLSelectElement).value })
}
</script>

<style scoped>
.motion {
  padding: 18px 20px;
  margin-bottom: 10px;
  background: var(--surface-card);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-card);
}

.motion-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.type { width: 200px; flex-shrink: 0; }
.grow { flex: 1; min-width: 160px; }
.sponsor { width: 170px; flex-shrink: 0; }

.field-row { display: flex; gap: 12px; margin-bottom: 12px; }
.field-cell { display: flex; flex-direction: column; min-width: 0; }
.field-cell.num { flex: 1; max-width: 180px; }

/* 动议信息：标签与值成对，用细线分隔，不用 pill */
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0;
  margin: 0 0 14px;
  padding: 12px 0;
  border-top: 1px solid var(--hairline);
  border-bottom: 1px solid var(--hairline);
}
.facts > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 16px;
  border-left: 1px solid var(--hairline);
}
.facts > div:first-child { padding-left: 0; border-left: none; }
.facts dt { font-size: 11.5px; color: var(--text-muted); }
.facts dd {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-primary);
  max-width: 22ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tally {
  display: flex;
  align-items: flex-end;
  gap: 0;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.tally-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0 20px;
  border-left: 1px solid var(--hairline);
}
.tally-cell:first-child { padding-left: 0; border-left: none; }
.tally-label { font-size: 11.5px; color: var(--text-muted); }
.tally-control { display: flex; align-items: center; gap: 8px; }

.step {
  width: 26px;
  height: 26px;
  font-family: inherit;
  font-size: 14px;
  line-height: 1;
  color: var(--text-secondary);
  background: var(--surface-card);
  border: 1px solid var(--hairline-strong);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 140ms var(--ease), color 140ms var(--ease);
}
.step:hover:not(:disabled) { background: var(--surface-sunken); color: var(--text-primary); }
.step:disabled { opacity: 0.4; cursor: not-allowed; }

.tally-num {
  min-width: 32px;
  text-align: center;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 22px;
  font-weight: 500;
  line-height: 1;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

.tally-meta {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.motion-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 14px;
  border-top: 1px solid var(--hairline);
}
.result-tag {
  flex-shrink: 0;
  padding: 3px 8px;
  font-size: 12px;
  font-weight: 500;
  border-radius: 4px;
  border: 1px solid var(--hairline);
}
.result-tag.pass {
  color: var(--ok);
  background: var(--ok-wash);
  border-color: rgba(47, 125, 85, 0.28);
}
.result-tag.fail {
  color: var(--text-secondary);
  background: var(--surface-sunken);
}
.result-desc { font-size: 13px; color: var(--text-secondary); }
</style>

