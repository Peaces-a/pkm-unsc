<template>
  <div class="grid" :style="gridStyle">
    <div v-for="item in items" :key="item.name" class="cell" :class="[voteClass(item.name), large ? 'lg' : '']">
      <span class="flag" :class="{ lg: large }">
        <FlagIcon :code="item.code" :name="item.name" :custom="item.custom" :official="item.type === 'official'" />
      </span>
      <span class="name">{{ item.name }}</span>
      <span class="state">{{ voteLabel(item.name) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import FlagIcon from '@/components/FlagIcon.vue'
import type { DraftVote, Seat } from '@/core/types'

const props = withDefaults(
  defineProps<{
    items: Seat[]
    votes: Record<string, DraftVote | ''>
    large?: boolean
  }>(),
  { large: false }
)

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(auto-fill, minmax(${props.large ? 232 : 168}px, 1fr))`,
}))

function voteClass(name: string): string {
  const v = props.votes[name]
  if (v === 'yea') return 'is-yea'
  if (v === 'nay') return 'is-nay'
  if (v === 'abstain') return 'is-abstain'
  if (v === 'pass') return 'is-pass'
  return 'is-none'
}

function voteLabel(name: string): string {
  const v = props.votes[name]
  if (v === 'yea') return '赞成'
  if (v === 'nay') return '反对'
  if (v === 'abstain') return '弃权'
  if (v === 'pass') return '过'
  return '未投'
}
</script>

<style scoped>
.grid {
  display: grid;
  gap: 8px;
}

/* 国家名牌：一层极淡的表面 + 细线；已投的用左侧语义色细线，未投的压暗 */
.cell {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  border-radius: 8px;
  border: 1px solid var(--stage-line);
  border-left-width: 2px;
  border-left-color: var(--stage-line);
  background: var(--stage-panel);
  transition: background-color 140ms var(--ease), border-color 140ms var(--ease);
}
.cell.lg {
  gap: 12px;
  padding: 14px 16px;
  border-radius: 9px;
}

.flag { display: inline-flex; flex-shrink: 0; }
.flag.lg {
  transform: scale(1.35);
  transform-origin: left center;
  margin-right: 8px;
}

.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  font-weight: 500;
  color: var(--stage-text);
}
.lg .name { font-size: 18px; }

.state {
  flex-shrink: 0;
  font-size: 12.5px;
  font-weight: 400;
  color: var(--stage-text-3);
}
.lg .state { font-size: 13.5px; }

.is-yea {
  border-left-color: var(--stage-ok);
  background: rgba(92, 187, 135, 0.1);
}
.is-yea .state { color: var(--stage-ok); }

.is-nay {
  border-left-color: var(--stage-bad);
  background: rgba(217, 105, 107, 0.1);
}
.is-nay .state { color: var(--stage-bad); }

.is-abstain {
  border-left-color: var(--stage-line-strong);
  background: var(--stage-panel-strong);
}
.is-abstain .state { color: var(--stage-text-2); }

.is-pass {
  border-left-color: var(--stage-brass);
  background: rgba(201, 164, 105, 0.1);
}
.is-pass .state { color: var(--stage-brass); }

.is-none { opacity: 0.62; }
</style>
