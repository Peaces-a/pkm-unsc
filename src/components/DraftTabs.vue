<template>
  <div v-if="drafts.length" class="flex gap-1 flex-wrap mb-3.5 p-1 bg-neutral-100 rounded-[5px] border border-neutral-200">
    <div
      v-for="d in drafts"
      :key="d.id"
      class="draft-tab"
      :class="{ active: d.id === activeId }"
      @click="emit('select', d.id)"
    >
      <span>{{ d.name || '未命名' }}</span>
      <span class="tab-status" :class="statusOf(d)">{{ statusText(statusOf(d)) }}</span>
      <span class="tab-del" title="删除" @click.stop="emit('remove', d.id)">✕</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDraftStore } from '@/stores/useDraftStore'
import type { Draft, DraftStatus } from '@/core/types'

const emit = defineEmits<{ select: [id: string]; remove: [id: string] }>()
const draft = useDraftStore()

const drafts = computed(() => draft.drafts)
const activeId = computed(() => draft.activeDraft?.id)

function statusOf(d: Draft): DraftStatus {
  return draft.statusOf(d)
}

function statusText(st: DraftStatus): string {
  return st === 'pass' ? '通过' : st === 'fail' ? '未通过' : st === 'veto' ? '否决' : '投票中'
}
</script>

<style scoped>
.draft-tab {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border: 1px solid transparent;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: #555;
  white-space: nowrap;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.draft-tab:hover {
  background: #e8e8e8;
  color: #262626;
}
.draft-tab.active {
  background: #fff;
  border-color: #d4d4d4;
  color: #262626;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
}
.tab-status {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 3px;
  font-weight: 800;
}
.tab-status.pass {
  background: #4d7c5b;
  color: #fff;
}
.tab-status.fail,
.tab-status.veto {
  background: #a13535;
  color: #fff;
}
.tab-status.pending {
  background: rgba(75, 146, 219, 0.15);
  color: #4b92db;
}
.tab-del {
  width: 16px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  color: #888;
  font-size: 11px;
  opacity: 0.6;
}
.tab-del:hover {
  opacity: 1;
  background: #a13535;
  color: #fff;
}
</style>
