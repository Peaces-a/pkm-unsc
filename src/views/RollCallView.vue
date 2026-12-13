<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">
          <span class="seat-rule">01</span>
          点名签到
        </h1>
        <p class="page-note">
          法定人数为应到理事国的过半数。未点名的席位可标记为迟到，后续补点；完成点名后会议控制才会解锁。
        </p>
      </div>
      <ScriptHintButton cat="rollcall" />
    </div>

    <div class="notice mb-4" :class="seats.rollcallDone ? 'notice-ok' : 'notice-warn'">
      <span>{{ seats.rollcallDone ? '点名已完成，会议控制已解锁' : '点名未完成，正式辩论、磋商、动议、文件表决与计时器均被锁定' }}</span>
    </div>

    <div class="toolbar">
      <input v-model="seats.rcSearch" class="field search" placeholder="按国家名筛选" />
      <div class="seg">
        <button class="seg-btn" type="button" @click="seats.bulkSet('present')">全部出席</button>
        <button class="seg-btn" type="button" @click="seats.bulkSet('voting')">出席并投票</button>
        <button class="seg-btn" type="button" @click="seats.bulkSet('absent')">全部缺席</button>
        <button class="seg-btn" type="button" @click="onReset">重置</button>
      </div>
      <span class="grow" />
      <button class="btn btn-sm" type="button" @click="onMarkLate">未点名者记为迟到</button>
      <button class="btn btn-sm btn-primary" type="button" @click="onFinish">完成点名</button>
    </div>

    <div class="stat-strip">
      <div class="stat-cell">
        <span class="stat-label">已出席</span>
        <span class="stat-cell-num">{{ attend.attend }}<small class="total"> / {{ attend.total }}</small></span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">出席</span>
        <span class="stat-cell-num">{{ attend.present }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">出席并投票</span>
        <span class="stat-cell-num">{{ attend.voting }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">缺席</span>
        <span class="stat-cell-num" :class="attend.absent ? 'bad' : 'muted'">{{ attend.absent }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">迟到</span>
        <span class="stat-cell-num">{{ attend.late }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">未点名</span>
        <span class="stat-cell-num" :class="attend.unattended ? '' : 'muted'">{{ attend.unattended }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">法定人数</span>
        <span class="stat-cell-num" :class="attend.quorum ? 'ok' : 'muted'">
          {{ attend.councilAttend }}<small class="total"> / {{ attend.councilExpected }}</small>
        </span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">简单多数</span>
        <span class="stat-cell-num">{{ attend.councilMajority }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">三分之二</span>
        <span class="stat-cell-num">{{ attend.councilTwoThirds }}</span>
      </div>
      <div v-if="attend.officialsTotal > 0" class="stat-cell">
        <span class="stat-label">官员出席</span>
        <span class="stat-cell-num">{{ attend.officialsPresent }}<small class="total"> / {{ attend.officialsTotal }}</small></span>
      </div>
    </div>

    <div v-if="seats.selected.length === 0" class="empty">
      尚未勾选任何代表团，先到席位设置里选择参会国
    </div>
    <template v-else>
      <div v-if="nationalFiltered.length === 0 && seats.national.length > 0" class="empty">
        没有匹配的国家席位
      </div>
      <div v-else class="seat-grid">
        <SeatCard v-for="seat in nationalFiltered" :key="seat.id" :seat="seat" />
      </div>

      <template v-if="officialsFiltered.length > 0">
        <div class="group-head">
          <span class="group-rule" />
          <h2>联合国官员席位</h2>
          <span class="group-note">不计入法定人数</span>
        </div>
        <div class="seat-grid officials">
          <SeatCard v-for="seat in officialsFiltered" :key="seat.id" :seat="seat" official />
        </div>
      </template>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import ScriptHintButton from '@/components/ScriptHintButton.vue'
import SeatCard from '@/components/SeatCard.vue'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useMinutesStore } from '@/stores/useMinutesStore'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { hasMeetingProgress } from '@/core/meetingReset'
import type { Seat } from '@/core/types'

const seats = useSeatsStore()
const conference = useConferenceStore()
const dialog = useDialog()
const minutes = useMinutesStore()
const message = useMessage()

const attend = computed(() => seats.attendStats)

function matches(seat: Seat): boolean {
  const q = seats.rcSearch.trim().toLowerCase()
  return !q || seat.name.toLowerCase().includes(q)
}

const nationalFiltered = computed(() => seats.national.filter(matches))
const officialsFiltered = computed(() => seats.officials.filter(matches))

function onReset(): void {
  seats.resetRollCall()
  message.info('已重置点名，会议控制将重新锁定')
}

function onMarkLate(): void {
  const n = seats.markLate()
  message.info(`${n} 个席位已标记为迟到`)
}

function onFinish(): void {
  /*
   * 点名已完成时，「完成点名」的语义变成「开始新一场会议」。
   *
   * 原先直接 warning 返回：主席重新点名后仍停在上一场，
   * 正式辩论页还挂着上一场的投票结果，且没有任何办法从界面重启会议。
   * 这里改成走确认流程，由 resetMeetingProgress 清空会议进行态。
   */
  if (seats.rollcallDone) {
    askStartNewMeeting()
    return
  }
  const a = seats.attendStats
  if (a.councilAttend === 0) {
    message.warning('还没有任何理事国出席，无法完成点名')
    return
  }
  if (!a.quorum) {
    // 过半才算成立；不再写死 9 席，通用会议（如 6 席）也能正常开始
    message.warning(`出席理事国 ${a.councilAttend} 个，未达应到席位的过半数`)
    return
  }
  /*
   * 点名 = 本场会议开始。
   *
   * 若上一场已经积累了内容（发言名单 / 文件投票 / 纪要 / 议程表决），
   * 完成点名会把这些一并清空 —— 必须先让主席确认，
   * 否则「补点名」会变成无声地清掉一场会议。
   * 空会议（刚进系统、什么都没做）直接放行，不打扰。
   */
  if (hasMeetingProgress(conference.state)) {
    dialog.warning({
      title: '开始新一场会议',
      content:
        '完成点名会清空上一场的议程表决、发言名单、文件投票与会议纪要，' +
        '并重新开始一场会议。确定继续？',
      positiveText: '开始新会议',
      negativeText: '取消',
      onPositiveClick: () => {
        doCompleteRollCall()
      },
    })
    return
  }
  doCompleteRollCall()
}

/**
 * 点名已完成时再点「完成点名」= 开始新一场会议。
 * 必须二次确认：这会清空本场的表决、发言名单、文件投票与纪要。
 */
function askStartNewMeeting(): void {
  dialog.warning({
    title: '开始新一场会议',
    content:
      '当前点名已完成。继续将清空本场的议程表决、发言名单、文件投票与会议纪要，' +
      '并重新开始一场会议。确定继续？',
    positiveText: '开始新会议',
    negativeText: '取消',
    onPositiveClick: () => {
      doCompleteRollCall()
    },
  })
}

/** 确认弹窗逻辑：真正执行点名完成 */
function doCompleteRollCall(): void {
  const a = seats.attendStats
  seats.completeRollCall()
  const detail = [
    `应出席 ${a.total} 个国家代表团`,
    `出席并投票 ${a.voting} · 出席 ${a.present} · 缺席 ${a.absent}`,
    `理事国出席 ${a.councilAttend} 个`,
    a.late > 0 ? `迟到未点 ${a.late} 个` : '',
    a.unattended > 0 ? `未点名 ${a.unattended} 个` : '',
    a.officialsTotal > 0 ? `联合国官员出席 ${a.officialsPresent} / ${a.officialsTotal} 个` : '',
  ]
    .filter(Boolean)
    .join('\n')
  minutes.addMinute('rollcall', '点名完成', detail)
  message.success(
    `点名完成：理事国 ${a.councilAttend} 个出席${a.late > 0 ? `（${a.late} 个迟到）` : ''}，会议控制已解锁`
  )
}
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 4px;
}
.search {
  width: 260px;
}
.grow {
  flex: 1;
}

.total {
  font-family: inherit;
  font-size: 13px;
  color: var(--text-muted);
}

.seat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(228px, 1fr));
  gap: 8px;
  margin-top: 20px;
}
.seat-grid.officials {
  margin-top: 10px;
}

.group-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 28px 0 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--hairline);
}
.group-rule {
  width: 2px;
  height: 14px;
  background: var(--brass);
  border-radius: 1px;
}
.group-head h2 {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}
.group-note {
  font-size: 12px;
  color: var(--text-muted);
}

.empty {
  margin-top: 20px;
  padding: 40px 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
  border: 1px dashed var(--hairline-strong);
  border-radius: var(--radius-card);
}
</style>

