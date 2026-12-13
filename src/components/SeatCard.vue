<template>
  <div class="seat" :class="{ set: !!seat.status, late: seat.late }">
    <div class="seat-top">
      <FlagIcon :code="seat.code" :name="seat.name" :custom="seat.custom" :official="seat.type === 'official'" />
      <span class="seat-name">{{ seat.name }}</span>
      <span class="seat-kind">{{ badgeText }}</span>
    </div>
    <div class="seat-actions">
      <button
        v-for="opt in options"
        :key="opt.value"
        type="button"
        class="act"
        :class="[opt.cls, { on: seat.status === opt.value }]"
        @click="onSetStatus(opt.value, opt.label)"
      >
        {{ opt.label }}
      </button>
      <span v-if="seat.late" class="late-flag">迟到</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import FlagIcon from '@/components/FlagIcon.vue'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { sendCommand } from '@/core/sync'
import type { Seat } from '@/core/types'

const props = withDefaults(defineProps<{ seat: Seat; official?: boolean }>(), {
  official: false,
})
const seats = useSeatsStore()

/** 点名签到：在主屏闪烁显示该国的国旗、国名与出席状态 */
function onSetStatus(value: 'present' | 'voting' | 'absent', label: string): void {
  seats.setStatus(props.seat.id, value)
  const seat = seats.find(props.seat.id)
  if (!seat?.status) return
  sendCommand('rollcall-show', {
    name: seat.name,
    code: seat.code,
    custom: seat.custom,
    official: seat.type === 'official',
    status: seat.status,
    label,
  })
}

const options = computed(() => {
  const votingLabel = props.official ? '出席并发言' : '出席并投票'
  return [
    { value: 'present' as const, label: '出席', cls: 'present' },
    { value: 'voting' as const, label: votingLabel, cls: 'voting' },
    { value: 'absent' as const, label: '缺席', cls: 'absent' },
  ]
})

const badgeText = computed(() => {
  switch (props.seat.type) {
    case 'permanent':
      return '常任'
    case 'member':
      return '非常任'
    case 'observer':
      return '观察员'
    case 'other':
      return '其他'
    default:
      return '联合国'
  }
})
</script>

<style scoped>
.seat {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  background: var(--surface-card);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-control);
  transition: border-color 140ms var(--ease), background-color 140ms var(--ease);
}
.seat:hover {
  border-color: rgba(22, 25, 29, 0.2);
}
.seat.set {
  background: var(--surface-sunken);
}
.seat.late {
  border-color: rgba(154, 107, 37, 0.4);
  background: var(--warn-wash);
}

.seat-top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.seat-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-primary);
}

/* 席位性质：安静的文本，不做彩色药丸 */
.seat-kind {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--text-muted);
}

.seat-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 三档状态：等宽，选中态用底部细线而非整块上色 */
.act {
  flex: 1;
  height: 26px;
  padding: 0;
  font-family: inherit;
  font-size: 12px;
  color: var(--text-secondary);
  background: transparent;
  border: 1px solid var(--hairline);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 140ms var(--ease), color 140ms var(--ease),
    border-color 140ms var(--ease);
}
.act:hover {
  color: var(--text-primary);
  background: var(--surface-sunken);
}
.act.on.present {
  color: var(--ok);
  background: var(--ok-wash);
  border-color: rgba(47, 125, 85, 0.35);
}
.act.on.voting {
  color: var(--brass-strong);
  background: var(--brass-wash);
  border-color: rgba(138, 106, 52, 0.36);
}
.act.on.absent {
  color: var(--bad);
  background: var(--bad-wash);
  border-color: rgba(157, 59, 59, 0.35);
}

.late-flag {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--warn);
}
</style>

