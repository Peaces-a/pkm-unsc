<template>
  <div class="rollcall">
    <header class="rc-head">
      <div>
        <h1 class="rc-title">点名签到</h1>
        <p class="rc-note">等待主席完成点名签到，完成后自动进入会议主界面</p>
      </div>
      <div class="quorum" :class="attend.quorum ? 'ok' : 'warn'">
        <i class="dot" />
        {{ attend.quorum ? '已达法定人数' : '未达法定人数' }}（{{ attend.councilAttend }} / {{ attend.councilExpected }}）
      </div>
    </header>

    <div class="strip">
      <div class="cell">
        <span class="num">{{ attend.attend }}</span>
        <span class="lbl">已出席</span>
      </div>
      <div class="cell">
        <span class="num ok">{{ attend.present }}</span>
        <span class="lbl">出席</span>
      </div>
      <div class="cell">
        <span class="num brass">{{ attend.voting }}</span>
        <span class="lbl">出席并投票</span>
      </div>
      <div class="cell">
        <span class="num" :class="{ bad: attend.absent }">{{ attend.absent }}</span>
        <span class="lbl">缺席</span>
      </div>
      <div class="cell">
        <span class="num" :class="{ warn: attend.late }">{{ attend.late }}</span>
        <span class="lbl">迟到</span>
      </div>
      <div class="cell">
        <span class="num" :class="{ muted: !attend.unattended }">{{ attend.unattended }}</span>
        <span class="lbl">未点名</span>
      </div>
    </div>

    <div class="rc-body">
      <div class="group-label">理事国 · {{ councilSeats.length }} 席</div>
      <div v-if="councilSeats.length === 0" class="empty">尚未勾选任何代表团</div>
      <div v-else class="seat-grid" :style="seatGridStyle">
        <div v-for="seat in councilSeats" :key="seat.id" class="seat" :class="cellClass(seat)">
          <FlagIcon :code="seat.code" :name="seat.name" :custom="seat.custom" />
          <span class="seat-name">{{ seat.name }}</span>
          <span class="seat-state" :class="labelClass(seat)">{{ statusLabel(seat) }}</span>
        </div>
      </div>

      <template v-if="officialSeats.length">
        <div class="group-label spaced">联合国官员 · {{ officialSeats.length }} 席（不计入法定人数）</div>
        <div class="seat-grid" :style="seatGridStyle">
          <div v-for="seat in officialSeats" :key="seat.id" class="seat" :class="cellClass(seat)">
            <FlagIcon :code="seat.code" :name="seat.name" :custom="seat.custom" official />
            <span class="seat-name">{{ seat.name }}</span>
            <span class="seat-state" :class="labelClass(seat)">{{ statusLabel(seat) }}</span>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import FlagIcon from '@/components/FlagIcon.vue'
import { useSeatsStore } from '@/stores/useSeatsStore'
import type { Seat } from '@/core/types'

const props = withDefaults(
  defineProps<{
    /** 窄视口（缩放放大 / 小分辨率）时收紧席位卡片，避免溢出压到别的板块 */
    narrow?: boolean
  }>(),
  { narrow: false }
)

const seats = useSeatsStore()

const seatGridStyle = computed(() => ({
  gridTemplateColumns: `repeat(auto-fill, minmax(${props.narrow ? 150 : 208}px, 1fr))`,
}))

const attend = computed(() => seats.attendStats)
const councilSeats = computed(() => seats.council)
const officialSeats = computed(() => seats.officials)

function statusLabel(seat: Seat): string {
  if (seat.status === 'present') return '出席'
  if (seat.status === 'voting') return seat.type === 'official' ? '出席并发言' : '出席并投票'
  if (seat.status === 'absent') return '缺席'
  if (seat.late) return '迟到'
  return '未点名'
}

function cellClass(seat: Seat): string {
  if (seat.status === 'present') return 'is-present'
  if (seat.status === 'voting') return 'is-voting'
  if (seat.status === 'absent') return 'is-absent'
  if (seat.late) return 'is-late'
  return 'is-idle'
}

function labelClass(seat: Seat): string {
  if (seat.status === 'present') return 'ok'
  if (seat.status === 'voting') return 'brass'
  if (seat.status === 'absent') return 'bad'
  if (seat.late) return 'warn'
  return 'muted'
}
</script>

<style scoped>
.rollcall {
  position: relative;
  z-index: 10;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 20px;
  min-height: 0;
}

.rc-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  flex-shrink: 0;
}
.rc-title {
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 27px;
  font-weight: 500;
  line-height: 1.25;
  color: var(--stage-text);
}
.rc-note {
  margin: 6px 0 0;
  font-size: 13.5px;
  color: var(--stage-text-3);
}
.quorum {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  flex-shrink: 0;
}
.quorum .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.quorum.ok { color: var(--stage-ok); }
.quorum.warn { color: var(--stage-warn); }

/* 统计：一条细线分栏 */
.strip {
  display: flex;
  flex-wrap: wrap;
  padding: 16px 0;
  border-top: 1px solid var(--stage-line);
  border-bottom: 1px solid var(--stage-line);
  flex-shrink: 0;
}
.cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 104px;
  padding: 0 24px;
  border-left: 1px solid var(--stage-line);
}
.cell:first-child { padding-left: 0; border-left: none; }
.num {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 30px;
  font-weight: 500;
  line-height: 1;
  color: var(--stage-text);
  font-variant-numeric: tabular-nums;
}
.num.ok { color: var(--stage-ok); }
.num.bad { color: var(--stage-bad); }
.num.warn { color: var(--stage-warn); }
.num.brass { color: var(--stage-brass); }
.num.muted { color: var(--stage-text-3); }
.lbl { font-size: 12.5px; color: var(--stage-text-3); }

.rc-body {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}
.group-label {
  margin-bottom: 10px;
  font-size: 12.5px;
  color: var(--stage-text-3);
}
.group-label.spaced { margin-top: 24px; }

.seat-grid {
  display: grid;
  gap: 8px;
}

/* 席位卡：一层淡面 + 左侧语义色细线 */
.seat {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  border-radius: 8px;
  border: 1px solid var(--stage-line);
  border-left-width: 2px;
  border-left-color: var(--stage-line);
  background: var(--stage-panel);
}
.seat-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  font-weight: 500;
  color: var(--stage-text);
}
.seat-state {
  flex-shrink: 0;
  font-size: 12.5px;
  color: var(--stage-text-3);
}
.seat-state.ok { color: var(--stage-ok); }
.seat-state.brass { color: var(--stage-brass); }
.seat-state.bad { color: var(--stage-bad); }
.seat-state.warn { color: var(--stage-warn); }
.seat-state.muted { color: var(--stage-text-3); }

.seat.is-present { border-left-color: var(--stage-ok); background: rgba(92, 187, 135, 0.08); }
.seat.is-voting { border-left-color: var(--stage-brass); background: rgba(201, 164, 105, 0.08); }
.seat.is-absent { border-left-color: var(--stage-bad); background: rgba(217, 105, 107, 0.08); }
.seat.is-late { border-left-color: var(--stage-warn); background: rgba(210, 164, 92, 0.08); }
.seat.is-idle { opacity: 0.62; }

.empty {
  padding: 32px 0;
  text-align: center;
  font-size: 14px;
  color: var(--stage-text-3);
}
</style>
