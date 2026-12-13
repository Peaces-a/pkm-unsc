<template>
  <div v-if="list.length" class="tabs">
    <button
      v-for="r in list"
      :key="r.id"
      type="button"
      class="tab"
      :class="{ active: r.id === activeId }"
      @click="select(r.id)"
    >
      <span class="tab-name">{{ r.name }}</span>
      <span v-if="count(r)" class="tab-count">{{ count(r) }}</span>
      <span class="tab-status" :class="r.finished ? 'done' : 'live'">
        {{ r.finished ? '已结束' : '进行中' }}
      </span>
      <span class="tab-del" title="删除该轮次" @click.stop="askRemove(r)">×</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import { useRoundStore } from '@/stores/useRoundStore'
import type { Round, RoundKind } from '@/core/types'

const props = defineProps<{ kind: RoundKind }>()
const emit = defineEmits<{ switch: [id: string] }>()

const rounds = useRoundStore()
const message = useMessage()
const dialog = useDialog()

const list = computed(() =>
  props.kind === 'gsl'
    ? rounds.gslRounds
    : props.kind === 'mod'
      ? rounds.modRounds
      : rounds.unmodRounds
)
const activeId = computed(() =>
  props.kind === 'gsl'
    ? rounds.activeGsl?.id
    : props.kind === 'mod'
      ? rounds.activeMod?.id
      : rounds.activeUnmod?.id
)

function count(r: Round): number {
  return props.kind === 'unmod' ? r.participants.length : r.speakers.length
}

function select(id: string): void {
  if (id === activeId.value) return
  rounds.setActiveId(props.kind, id)
  emit('switch', id)
}

function askRemove(r: Round): void {
  dialog.warning({
    title: '删除轮次',
    content: `确定要删除「${r.name}」的全部记录吗？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: () => {
      if (rounds.remove(props.kind, r.id)) {
        emit('switch', activeId.value ?? '')
        message.success('已删除')
      } else {
        message.warning('至少保留一个轮次')
      }
    },
  })
}
</script>

<style scoped>
/* 轮次切换：底下一道细线，选中的用黄铜细线 + 深色字，不做药丸 */
.tabs {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  margin: 20px 0 12px;
  border-bottom: 1px solid var(--hairline);
}
.tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 12px;
  font-family: inherit;
  font-size: 13px;
  color: var(--text-secondary);
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  cursor: pointer;
  white-space: nowrap;
  transition: color 140ms var(--ease), border-color 140ms var(--ease);
}
.tab:hover {
  color: var(--text-primary);
}
.tab.active {
  color: var(--text-primary);
  border-bottom-color: var(--brass);
}
.tab-name {
  font-weight: 500;
}
.tab-count {
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}
.tab-status {
  font-size: 11px;
  color: var(--text-muted);
}
.tab-status.live {
  color: var(--ok);
}
.tab-del {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  font-size: 13px;
  line-height: 1;
  color: var(--text-muted);
  border-radius: 3px;
  opacity: 0;
  transition: opacity 140ms var(--ease), background-color 140ms var(--ease);
}
.tab:hover .tab-del {
  opacity: 0.7;
}
.tab-del:hover {
  opacity: 1;
  color: #fff;
  background: var(--bad);
}
</style>

