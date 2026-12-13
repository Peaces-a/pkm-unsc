<template>
  <div class="stage" :class="{ narrow: isNarrow }" :style="rootStyle" @dblclick="toggleFullscreen">
    <BackgroundStage v-if="isThree" class="stage-bg" />

    <!-- 动议与表决：主屏整屏显示动议结果（仅安理会模式） -->
    <template v-if="unscMode && motionFull">
      <div class="motion-full">
        <header class="motion-full-head">
          <div class="stage-label">动议与表决</div>
          <h1 class="motion-full-title">
            {{ latestMotion ? latestMotion.type : '暂无动议' }}
          </h1>
          <p v-if="latestMotion?.title" class="motion-full-sub">{{ latestMotion.title }}</p>
        </header>

        <div v-if="latestMotion" class="motion-full-body">
          <div class="motion-full-status">
            <span class="stage-tag" :class="latestMotion.pass ? 'stage-tag-ok' : 'stage-tag-bad'">
              {{ latestMotion.pass ? '通过' : '未通过' }}
            </span>
          </div>

          <div class="motion-full-votes">
            <div class="motion-vote">
              <span class="motion-vote-num ok">{{ latestMotion.yea }}</span>
              <span class="stage-label">赞成</span>
            </div>
            <div class="motion-vote">
              <span class="motion-vote-num bad">{{ latestMotion.nay }}</span>
              <span class="stage-label">反对</span>
            </div>
            <div class="motion-vote">
              <span class="motion-vote-num">{{ latestMotion.abstain }}</span>
              <span class="stage-label">弃权</span>
            </div>
          </div>

          <p class="motion-full-need">通过条件 · {{ latestMotion.needText }}</p>
        </div>
        <p v-else class="motion-full-empty">控制台暂未添加动议</p>

        <footer class="motion-full-foot">
          <span class="stage-label">离开动议与表决页后自动回到会议画面</span>
        </footer>
      </div>
    </template>

    <!-- 文件表决 · 点名看板 -->
    <template v-else-if="p5BoardVisible">
      <div class="board">
        <header class="board-head">
          <div class="board-title-wrap">
            <div class="stage-label">文件表决 · 常任理事国点名</div>
            <h1 class="board-title">{{ activeDraft?.name || '决议草案' }}</h1>
          </div>
          <div class="board-tally">
            <div class="tally tally-progress">
              <span class="tally-num">
                {{ p5PresentNow.length }}<small>/ {{ draftStore.rollcallSeats.length }}</small>
              </span>
              <span class="stage-label">出席理事国</span>
            </div>
          </div>
        </header>

        <div class="board-body p5-body">
          <div class="p5-sections">
            <div class="p5-section">
              <div class="stage-label p5-section-label">常任理事国</div>
              <div class="p5-grid">
                <div
                  v-for="c in draftStore.p5Seats"
                  :key="c.id"
                  class="p5-card"
                  :class="{ on: p5PresentNow.includes(c.name) }"
                >
                  <img :src="flagOf(c.code)" class="p5-flag" alt="" />
                  <span class="p5-card-name">{{ c.name }}</span>
                  <span class="p5-state">{{ p5PresentNow.includes(c.name) ? '出席' : '未出席' }}</span>
                </div>
              </div>
            </div>

            <div class="p5-section">
              <div class="stage-label p5-section-label">非常任 / 其他理事国</div>
              <div class="p5-grid p5-grid-member">
                <div
                  v-for="c in draftStore.memberSeats"
                  :key="c.id"
                  class="p5-card p5-card-sm"
                  :class="{ on: p5PresentNow.includes(c.name) }"
                >
                  <img :src="flagOf(c.code)" class="p5-flag" alt="" />
                  <span class="p5-card-name">{{ c.name }}</span>
                  <span class="p5-state">{{ p5PresentNow.includes(c.name) ? '出席' : '未出席' }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <footer class="board-foot">
          <span class="stage-tag stage-tag-brass">点名中</span>
          <span class="board-hint">点名完成后由控制台确认，主屏才会切换到投票界面</span>
        </footer>
      </div>
    </template>

    <!-- 点名完成、尚未选择表决方式：主屏给出明确等待提示，不退回计时页 -->
    <template v-else-if="awaitModeVisible">
      <div class="await-mode-stage">
        <div class="stage-label">文件表决</div>
        <h1 class="await-mode-title">{{ activeDraft?.name || '决议草案' }}</h1>
        <div class="await-mode-body">
          <div class="await-mode-dots">
            <span /><span /><span />
          </div>
          <p class="await-mode-text">正在选取表决方式</p>
          <p class="await-mode-sub">请主席在此决定「整份表决」或「逐条表决」</p>
        </div>
        <footer class="await-mode-foot">
          <!-- 安理会才分常任 / 非常任；通用会议只有「参与表决的席位」 -->
          <span v-if="unscMode" class="stage-tag stage-tag-brass">
            已点名 {{ activeDraft?.p5Present?.length ?? 0 }} 常任 · {{ activeDraft?.memberPresent?.length ?? 0 }} 非常任
          </span>
          <span v-else class="stage-tag stage-tag-brass">
            参与表决 {{ draftStore.votingSeats.length }} 个席位
          </span>
        </footer>
      </div>
    </template>

    <!-- 逐条表决全部完成：主屏显示汇总（哪条通过、哪条未通过） -->
    <template v-else-if="clauseSummaryVisible">
      <div class="board">
        <header class="board-head">
          <div class="board-title-wrap">
            <div class="stage-label">文件表决 · 逐条表决完成</div>
            <h1 class="board-title">{{ activeDraft?.name || '决议草案' }}</h1>
          </div>
          <div class="board-tally">
            <div class="tally">
              <span class="tally-num ok">{{ clauseSummary!.passed.length }}</span>
              <span class="stage-label">通过</span>
            </div>
            <div class="tally">
              <span class="tally-num bad">{{ clauseSummary!.failed.length + clauseSummary!.vetoed.length }}</span>
              <span class="stage-label">未获通过</span>
            </div>
            <div class="tally tally-progress">
              <span class="tally-num">
                {{ clauseSummary!.passed.length }}<small>/ {{ clauseSummary!.total }}</small>
              </span>
              <span class="stage-label">通过条款</span>
            </div>
          </div>
        </header>

        <div class="board-body">
          <div class="main-clause-summary">
            <div
              v-for="c in activeDraft?.clauses ?? []"
              :key="c.id"
              class="main-summary-row"
              :class="'is-' + draftStore.clauseStatus(c)"
            >
              <span class="main-summary-index">第 {{ c.index }} 条</span>
              <span v-if="c.text" class="main-summary-text">{{ c.text }}</span>
              <span class="main-summary-votes">
                {{ draftStore.clauseStats(c).yea }} 赞成 ·
                {{ draftStore.clauseStats(c).nay }} 反对 ·
                {{ draftStore.clauseStats(c).abstain }} 弃权
              </span>
              <span class="main-summary-tag">
                {{ draftStore.clauseStatus(c) === 'pass' ? '通过' : draftStore.clauseStatus(c) === 'veto' ? '被否决' : '未获通过' }}
              </span>
            </div>
          </div>
        </div>

        <footer class="board-foot">
          <span class="stage-tag stage-tag-brass">逐条表决已完成</span>
          <span class="board-hint">双击画面切换全屏</span>
        </footer>
      </div>
    </template>

    <!-- 文件表决进行中：只显示国家投票看板（整份 / 逐条自动切换数据源） -->
    <template v-else-if="voteBoardFull">
      <div class="board">
        <header class="board-head">
          <div class="board-title-wrap">
            <div class="stage-label">
              <template v-if="clauseMode">
                文件表决 · 逐条表决 · 第 {{ activeClause?.index ?? '—' }} 条
                <span class="board-clause-of">（共 {{ activeDraft?.clauses?.length ?? 0 }} 条）</span>
              </template>
              <template v-else>
                文件表决 · {{ activeDraft?.round === 2 ? '第二轮' : '第一轮' }}
              </template>
            </div>
            <h1 class="board-title">
              {{ activeDraft?.name || '决议草案' }}
            </h1>
            <p v-if="clauseMode && activeClause?.text" class="board-clause-text">
              {{ activeClause.text }}
            </p>
          </div>

          <div class="board-tally">
            <div class="tally">
              <span class="tally-num ok">{{ boardStats.yea }}</span>
              <span class="stage-label">赞成</span>
            </div>
            <div class="tally">
              <span class="tally-num bad">{{ boardStats.nay }}</span>
              <span class="stage-label">反对</span>
            </div>
            <div class="tally">
              <span class="tally-num">{{ boardStats.abstain }}</span>
              <span class="stage-label">弃权</span>
            </div>
            <div class="tally tally-progress">
              <span class="tally-num">
                {{ boardStats.votedCount }}<small>/ {{ boardStats.total }}</small>
              </span>
              <span class="stage-label">已投票 · 赞成多于反对即通过</span>
            </div>
          </div>
        </header>

        <div class="board-body">
          <VoteGrid :items="boardSeats" :votes="boardVotes" :large="!isNarrow" />
        </div>

        <!-- 逐条表决：条款进度 -->
        <div v-if="clauseMode" class="board-clause-progress">
          <span
            v-for="c in activeDraft?.clauses ?? []"
            :key="c.id"
            class="clause-dot"
            :class="{
              done: c.done,
              now: c.id === activeClause?.id,
              pass: c.done && draftStore.clauseStatus(c) === 'pass',
              fail: c.done && draftStore.clauseStatus(c) === 'fail',
              veto: c.done && draftStore.clauseStatus(c) === 'veto',
            }"
          >{{ c.index }}</span>
        </div>

        <footer class="board-foot">
          <span class="stage-tag" :class="boardBadgeTone">{{ boardStatusText }}</span>
          <template v-if="!clauseMode">
            <span class="legend"><i class="swatch ok" />赞成</span>
            <span class="legend"><i class="swatch bad" />反对</span>
            <span class="legend"><i class="swatch idle" />弃权</span>
            <span class="legend"><i class="swatch brass" />过</span>
          </template>
          <template v-else>
            <span class="legend"><i class="swatch ok" />赞成</span>
            <span class="legend"><i class="swatch bad" />反对</span>
            <span class="legend"><i class="swatch idle" />弃权</span>
          </template>
          <span class="board-hint">双击画面切换全屏</span>
        </footer>
      </div>
    </template>

    <template v-else>
      <header class="top">
        <div class="top-context">
          <h1 class="committee">{{ conference.state.committee || '未命名委员会' }}</h1>
          <div v-if="!isNarrow" class="session">
            {{ conference.state.session || '未填写会期' }}
            <span v-if="conference.state.topic"> · {{ conference.state.topic }}</span>
          </div>
        </div>
        <div class="top-meta">
          <span v-if="!isNarrow" class="link-state">
            <i class="dot" :class="syncTone" />
            {{ syncLabel }}
          </span>
          <span class="clock">{{ clock }}</span>
          <button class="fs-btn" type="button" @click.stop="toggleFullscreen">全屏</button>
        </div>
      </header>

      <template v-if="seats.rollcallDone">
        <div class="grid">
          <!-- 左：议程 / 计时 / 当前发言 / 主题 -->
          <section class="col-main">
            <div v-if="currentAgenda" class="agenda">
              <span class="stage-label">当前议程</span>
              <span class="agenda-name">{{ currentAgenda }}</span>
              <span v-if="currentSponsor" class="agenda-sponsor">提交方 {{ currentSponsor }}</span>
            </div>

            <div class="timer-block">
              <template v-if="timerKey === 'mod'">
                <div class="timer-pair">
                  <div class="timer-cell">
                    <span class="stage-label">总时长</span>
                    <span class="stage-figure timer-figure timer-figure-sm" :class="{ danger: modTotalDone }">
                      {{ fmtTime(smoothModTotalRem) }}
                    </span>
                  </div>
                  <div class="timer-cell">
                    <span class="stage-label">个人时长</span>
                    <TimerStage
                      v-if="isThree"
                      ref="pairStage"
                      :rem="ring.rem"
                      :total="ring.total"
                      :size="pairRingSize"
                      :running="ring.running"
                    >
                      <span class="stage-figure timer-figure timer-figure-sm">{{ fmtTime(smoothPairRem) }}</span>
                    </TimerStage>
                    <TimerRing v-else :rem="ring.rem" :total="ring.total" :size="pairRingSize" :font-size="pairRingFont" :running="ring.running" dark />
                  </div>
                </div>
              </template>

              <template v-else>
                <span class="timer-label">{{ ring.label }}</span>
                <TimerStage v-if="isThree" ref="mainStage" :rem="ring.rem" :total="ring.total" :size="ringSize" :running="ring.running">
                  <span class="stage-figure timer-figure">{{ fmtTime(smoothMainRem) }}</span>
                </TimerStage>
                <TimerRing v-else :rem="ring.rem" :total="ring.total" :size="ringSize" :font-size="ringFont" :running="ring.running" dark />
              </template>
            </div>

            <div v-if="speakingName || nextName" class="speakers">
              <div class="speaker">
                <span class="stage-label">当前发言</span>
                <div class="speaker-row">
                  <img v-if="speakingName" :src="speakingFlagSrc" class="flag-lg" alt="" @error="onSpeakingFlagError" />
                  <span class="speaker-name">{{ speakingName || '—' }}</span>
                </div>
              </div>
              <div class="speaker next">
                <span class="stage-label">下一位</span>
                <div class="speaker-row">
                  <img v-if="nextName" :src="nextFlagSrc" class="flag-sm" alt="" @error="onNextFlagError" />
                  <span class="speaker-next">{{ nextName || '—' }}</span>
                </div>
              </div>
            </div>

            <div v-if="currentTopic" class="topic">
              <span class="stage-label">主题</span>
              <p class="topic-text">{{ currentTopic }}</p>
            </div>
          </section>

          <!-- 右：点名统计 -->
          <aside class="col-side">
            <section class="stage-panel side-card">
              <div class="stage-label">点名统计</div>
              <div class="stat-row">
                <div class="stat">
                  <span class="stage-figure stat-num">{{ attend.attend }}</span>
                  <span class="stage-label">出席</span>
                </div>
                <div class="stat">
                  <span class="stage-figure stat-num" :class="{ muted: !attend.absent }">{{ attend.absent }}</span>
                  <span class="stage-label">缺席</span>
                </div>
                <div class="stat">
                  <span class="stage-figure stat-num">{{ attend.late }}</span>
                  <span class="stage-label">迟到</span>
                </div>
                <div class="stat">
                  <span class="stage-figure stat-num" :class="{ muted: !attend.unattended }">{{ attend.unattended }}</span>
                  <span class="stage-label">未点名</span>
                </div>
              </div>

              <div class="quorum">
                <div class="quorum-cell">
                  <span class="stage-label">法定人数</span>
                  <span class="quorum-value" :class="attend.quorum ? 'ok' : 'warn'">
                    {{ attend.quorum ? '已达' : '未达' }}（{{ attend.councilAttend }}）
                  </span>
                </div>
                <div class="quorum-cell">
                  <span class="stage-label">简单多数</span>
                  <span class="stage-figure quorum-num">{{ attend.councilMajority }}</span>
                </div>
                <div class="quorum-cell">
                  <span class="stage-label">三分之二</span>
                  <span class="stage-figure quorum-num">{{ attend.councilTwoThirds }}</span>
                </div>
              </div>
            </section>

            <!-- 动议结果（仅安理会模式） -->
            <section v-if="unscMode" class="stage-panel side-card side-card-grow">
              <div class="stage-label">动议结果</div>
              <template v-if="latestMotion">
                <div class="motion-head">
                  <span class="stage-tag" :class="latestMotion.pass ? 'stage-tag-ok' : ''">
                    {{ latestMotion.pass ? '通过' : '未通过' }}
                  </span>
                  <span class="motion-type">{{ latestMotion.type }}</span>
                </div>
                <p class="motion-title">{{ latestMotion.title || '（未填写内容）' }}</p>
                <div class="motion-votes">
                  <div class="stat">
                    <span class="stage-figure stat-num ok">{{ latestMotion.yea }}</span>
                    <span class="stage-label">赞成</span>
                  </div>
                  <div class="stat">
                    <span class="stage-figure stat-num bad">{{ latestMotion.nay }}</span>
                    <span class="stage-label">反对</span>
                  </div>
                  <div class="stat">
                    <span class="stage-figure stat-num">{{ latestMotion.abstain }}</span>
                    <span class="stage-label">弃权</span>
                  </div>
                </div>
                <p class="motion-need">通过条件 · {{ latestMotion.needText }}</p>
              </template>
              <p v-else class="motion-empty">暂无动议</p>
            </section>
          </aside>
        </div>
      </template>

      <MainRollCallView v-else :narrow="isNarrow" />
    </template>

    <SeatFlash
      :open="!!seatFlash"
      :name="seatFlash?.name ?? ''"
      :code="seatFlash?.code ?? ''"
      :custom="seatFlash?.custom ?? false"
      :official="seatFlash?.official ?? false"
      :status="seatFlash?.status ?? null"
      :status-label="seatFlash?.label ?? ''"
    />

    <SpeechEndAlert
      :open="speechEndOpen"
      :name="speechEndName"
      :label="speechEndLabel"
      :hint="speechEndHint"
      @close="speechEndOpen = false"
    />

    <SpeakingAlert
      :seq="speakSeq"
      :open="alertOpen"
      :name="speakingName"
      :code="speakingSeat?.code"
      :custom="speakingSeat?.custom"
      :official="speakingSeat?.type === 'official'"
      :next-name="nextName"
      :next-code="nextSeat?.code"
      @close="alertOpen = false"
    />

    <ResultOverlay />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import TimerRing from '@/components/TimerRing.vue'
import VoteGrid from '@/components/VoteGrid.vue'
import ResultOverlay from '@/components/ResultOverlay.vue'
import SpeakingAlert from '@/components/SpeakingAlert.vue'
import SpeechEndAlert from '@/components/SpeechEndAlert.vue'
import SeatFlash from '@/components/SeatFlash.vue'
import MainRollCallView from '@/components/MainRollCallView.vue'
import BackgroundStage from '@/components/ThreeStage/BackgroundStage.vue'
import TimerStage from '@/components/ThreeStage/TimerStage.vue'

import { useThreeStage } from '@/three/useThreeStage'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useRoundStore } from '@/stores/useRoundStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { useMotionStore } from '@/stores/useMotionStore'
import { isUnsc, modeVersion } from '@/core/mode'
import { useTimerStore } from '@/stores/useTimerStore'
import { useSyncStore } from '@/stores/useSyncStore'
import type { DraftStatus, DraftVote, Seat, TimerKey } from '@/core/types'
import { flagUrl, fmtTime, pad2 } from '@/core/utils'
import { useFlagImage } from '@/composables/useFlagImage'
import { useMainZoomApplied } from '@/composables/useMainZoom'
import { useSmoothRem } from '@/composables/useSmoothRem'

const conference = useConferenceStore()
const seats = useSeatsStore()
const rounds = useRoundStore()
const draftStore = useDraftStore()
const timers = useTimerStore()
const sync = useSyncStore()
const { isThree } = useThreeStage()

// 主屏缩放：只在主屏窗口生效（控制台 / 鸣谢 / 小游戏不受影响，见 useMainZoom.ts）
const mainZoom = useMainZoomApplied()

// 窄视口自适应兜底：放大后 CSS 布局宽度 = 100vw / 倍数（1600 屏放大 2 倍 → 实际上只有 800px 可用），
// 布局过窄时自动收紧内边距、缩小计时环与字号，避免投票卡片、席位卡片等互相压叠。
const winW = ref(typeof window === 'undefined' ? 0 : window.innerWidth)
const layoutW = computed(() => {
  const z = mainZoom.value
  return z > 1 ? winW.value / z : winW.value
})
const isNarrow = computed(() => layoutW.value > 0 && layoutW.value < 1120)

function onWinResize(): void {
  winW.value = window.innerWidth
  viewportH.value = window.innerHeight
}
onMounted(() => window.addEventListener('resize', onWinResize))
onUnmounted(() => window.removeEventListener('resize', onWinResize))

const rootStyle = computed(() => {
  const style: Record<string, string> = {}
  const z = mainZoom.value
  if (z > 1) {
    // CSS zoom 会按倍数放大整块布局，必须同时把宽高除以倍数，否则内容会溢出被裁掉
    style.zoom = String(z)
    style.width = `calc(100vw / ${z})`
    // 与 .stage 的 100dvh 保持同一单位，否则缩放后高度对不上
    style.height = `calc(100dvh / ${z})`
  }
  if (isNarrow.value) {
    style.padding = '12px 16px'
    style.gap = '10px'
  }
  return style
})

const clock = ref('')
let clockTimer: ReturnType<typeof setInterval> | null = null
let beatTimer: ReturnType<typeof setInterval> | null = null

function updateClock(): void {
  const d = new Date()
  clock.value = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}

const timerKey = computed<TimerKey>(() => {
  const v = sync.focusedView
  if (v.includes('/gsl')) return 'gsl'
  if (v.includes('/mod')) return 'mod'
  if (v.includes('/unmod')) return 'unmod'
  return 'free'
})
const ring = computed(() => timers.timers[timerKey.value])

/**
 * 计时环与数字尺寸：按视口高度自适应放大，投屏上更醒目。
 *
 * 约束 1：环的内径 = size × 0.786 − tube*2，必须 ≥ 数字宽 + 两侧间隙，
 *         数字宽 ≈ 字号 × 2.6（实测 "02:00" 58px → 151px）。
 * 约束 2：计入议程行、当前发言行、主题行后，仍要能塞进左栏。
 * 于是以「视口高度」为基准给 size，字号按 size 反推，两者永远匹配。
 */
const viewportH = ref(typeof window === 'undefined' ? 0 : window.innerHeight)
const layoutH = computed(() => {
  const z = mainZoom.value
  return z > 1 ? viewportH.value / z : viewportH.value
})

/** 单计时环：约占可用高度的 40%，夹在 260–430px */
const ringSize = computed(() => {
  const h = layoutH.value || 900
  const base = isNarrow.value ? h * 0.34 : h * 0.4
  return Math.round(Math.min(430, Math.max(260, base)))
})
/** 字号由环内径反推，保证数字与环始终留 18px 间隙 */
const ringFont = computed(() => {
  const inner = ringSize.value * 0.786 - 10
  return Math.round(Math.min(96, Math.max(34, (inner - 36) / 2.6)))
})

/** 有主持核心磋商是并排两个计时，环与字号同步收一档 */
const pairRingSize = computed(() => Math.round(ringSize.value * 0.78))
const pairRingFont = computed(() => {
  const inner = pairRingSize.value * 0.786 - 10
  return Math.round(Math.min(72, Math.max(28, (inner - 30) / 2.6)))
})

/** 顶部同步状态灯与文案 */
const syncTone = computed(() => {
  if (!sync.supported) return 'bad'
  return sync.mainOnline ? 'ok' : 'warn'
})
const syncLabel = computed(() => {
  if (!sync.supported) return '同步不可用'
  return sync.mainOnline ? '控制台在线' : '等待控制台'
})

/** 有主持核心磋商的「总时长」倒计时 */
const modTotal = computed(() => timers.timers['mod-total'])
const modTotalDone = computed(() => modTotal.value.rem <= 0 && modTotal.value.total > 0)

/*
 * 数字与圆环共用同一条平滑时间线（必须放在 ring / modTotal 之后，避免 TDZ）。
 * 3D 路径取 TimerStage 暴露的外推值；SVG 路径由 TimerRing 内部自行外推。
 */
const mainStage = ref<{ smoothRem: number } | null>(null)
const pairStage = ref<{ smoothRem: number } | null>(null)
const smoothMainRem = computed(() => mainStage.value?.smoothRem ?? ring.value.rem)
const smoothPairRem = computed(() => pairStage.value?.smoothRem ?? ring.value.rem)
const smoothModTotalRem = useSmoothRem(
  () => modTotal.value.rem,
  () => modTotal.value.running
)

/** 当前焦点轮次（正式辩论 / 有主持核心磋商） */
const focusRound = computed(() => {
  if (timerKey.value === 'gsl') return rounds.activeGsl
  if (timerKey.value === 'mod') return rounds.activeMod
  return null
})

/** 当前议程 / 轮次标题（可在控制台自定义） */
const currentAgenda = computed(() => focusRound.value?.name ?? '')

/** 议程提交方（正式辩论 · 议程表决的提案国） */
const currentSponsor = computed(() =>
  timerKey.value === 'gsl' ? conference.state.gslVote.sponsor || '' : ''
)

/** 当前发言国家 */
const speakingName = computed(() => rounds.currentSpeaker(focusRound.value)?.name ?? '')

/** 下一位发言国家 */
const nextName = computed(() => rounds.nextSpeaker(focusRound.value)?.name ?? '')

const speakingSeat = computed(() => seats.all.find((s) => s.name === speakingName.value))
const nextSeat = computed(() => seats.all.find((s) => s.name === nextName.value))

/* 国旗：当前发言大图（160 档）、下一位小图（40 档），无国旗时回退联合国旗 */
const { src: speakingFlagSrc, onFlagError: onSpeakingFlagError } = useFlagImage(
  () => speakingSeat.value?.code,
  160
)
const { src: nextFlagSrc, onFlagError: onNextFlagError } = useFlagImage(
  () => nextSeat.value?.code,
  40
)

/** 点名签到闪烁（1 秒） */
const seatFlash = ref<{
  name: string
  code: string
  custom: boolean
  official: boolean
  status: 'present' | 'voting' | 'absent'
  label: string
} | null>(null)
let seatFlashTimer: ReturnType<typeof setTimeout> | null = null
/** 启动期的延时任务（清理残留看板 / 补请求状态），卸载时要一并取消 */
const startupTimers: number[] = []
/** 是否已经收到过控制台的实时状态：没收到过就不能擅自清看板，否则会关掉控制台正在用的看板 */
let receivedRemoteView = false

function showSeatFlash(payload: {
  name: string
  code: string
  custom: boolean
  official: boolean
  status: 'present' | 'voting' | 'absent'
  label: string
}): void {
  seatFlash.value = payload
  if (seatFlashTimer) clearTimeout(seatFlashTimer)
  seatFlashTimer = setTimeout(() => {
    seatFlash.value = null
  }, 1000)
}

/** 计时归零：只播一次结束动画，不改变当前发言人 */
const speechEndLabel = ref('时间到')
const speechEndHint = ref('')
const speechEndName = ref('')
const speechEndOpen = ref(false)
let speechEndTimer: ReturnType<typeof setTimeout> | null = null

function showSpeechEnd(name: string, label = '时间到', hint = ''): void {
  speechEndName.value = name
  speechEndLabel.value = label
  speechEndHint.value = hint
  speechEndOpen.value = true
  if (speechEndTimer) clearTimeout(speechEndTimer)
  speechEndTimer = setTimeout(() => {
    speechEndOpen.value = false
  }, 3600)
}

/** 发言开始时的全屏提示 */
const alertOpen = ref(false)
let alertTimer: ReturnType<typeof setTimeout> | null = null
/**
 * 每次换人自增：作为 SpeakingAlert 的 key，
 * 使「上一位动画还没结束时又换人」也能重新播一遍入场动画
 * （单靠 open 的 false→true 不会重放）。
 */
const speakSeq = ref(0)

watch(
  () => focusRound.value?.curId ?? '',
  (val, old) => {
    if (!val || val === old || !speakingName.value) return
    speakSeq.value++
    alertOpen.value = true
    if (alertTimer) clearTimeout(alertTimer)
    alertTimer = setTimeout(() => {
      alertOpen.value = false
    }, 4200)
  }
)

const currentTopic = computed(() => {
  if (timerKey.value === 'gsl') return rounds.activeGsl?.topic || ''
  if (timerKey.value === 'mod') return rounds.activeMod?.topic || ''
  if (timerKey.value === 'unmod') return rounds.activeUnmod?.topic || ''
  return ''
})

const attend = computed(() => seats.attendStats)

/* ---------------- 动议（仅安理会模式） ---------------- */

/** 当前是否为安理会模式：通用模式无动议功能 */
/**
 * 当前是否为安理会模式。
 * 用 computed 而不是 setup 时求值一次：模式可能因整页重载而变，
 * 且主屏是独立窗口，刷新后要按当时的模式判断。
 */
const unscMode = computed(() => {
  // 依赖 modeVersion：控制台切换模式后，副窗口靠 storage 事件递增它，
  // 这里的 computed 才会重新求值，界面随之刷新。
  void modeVersion.value
  return isUnsc()
})

const motionStore = useMotionStore()

/** 最近一条动议的结果摘要 */
const latestMotion = computed(() => {
  if (!unscMode.value) return null
  const m = motionStore.motions[0]
  if (!m) return null
  const res = motionStore.result(m)
  const needText =
    res.thr.threshold === 'fixed9'
      ? '至少 9 票赞成'
      : `${res.thr.label} ${res.thr.base} 个，简单多数需 ${res.thr.need} 票`
  return {
    type: m.type,
    title: m.title,
    pass: res.pass,
    desc: res.desc,
    yea: m.yea,
    nay: m.nay,
    abstain: m.abstain,
    needText,
  }
})

/** 动议整屏：控制台停在 /motion 页时生效 */
const motionFull = computed(() => unscMode.value && sync.focusedView.includes('/motion'))

const activeDraft = computed(() => draftStore.activeDraft)
const draftStats = computed(() => draftStore.statsOf(activeDraft.value))
/*
 * 表决结果判定内部读的是 isUnsc()（core/rules.ts），它不是响应式依赖。
 * 控制台切换模式后若不同步重建，主屏会继续按旧模式给出「通过 / 被否决」。
 * 这里显式依赖 modeVersion，让模式变化能驱动重算。
 */
const draftStatus = computed<DraftStatus>(() => {
  void modeVersion.value
  return draftStore.statusOf(activeDraft.value)
})

/** 文件表决状态徽标配色（沿用控制台语义色） */
const draftBadgeTone = computed(() => {
  const s = draftStatus.value
  return s === 'pass' ? 'stage-tag-ok' : s === 'veto' || s === 'fail' ? 'stage-tag-bad' : 'stage-tag-brass'
})

/** 出结果后，控制台切到其它会议控制页 → 主屏自动隐藏文件表决板块 */

/**
 * 文件表决板块是否显示：
 * - 当前文件投票数为 0 → 隐藏
 * - 任意一国投票后 → 显示
 * - 已出结果且控制台已切走 → 隐藏（回到文件表决页会重新显示）
 */
/**
 * 文件表决看板是否全屏显示。
 *
 * 改为「控制台显式投屏」：控制台确认「进入表决界面」后才置 boardVisible，
 * 避免在副屏误点文件表决页就立刻抢占主屏。
 * 兼容未确认即投票的情形：已投出选票且仍在表决中，也照样显示。
 */
watch(
  () => draftStore.boardVisible,
  () => {
    /* 控制台切换投屏时保持同步；投屏关闭且已出结果则收起看板 */
  }
)

/**
 * 控制台当前是否停留在「文件表决」页。
 * 这是看板显示的必要条件：只要主席切走了，无论 localStorage 里残留什么，
 * 主屏都不会继续卡在表决界面上（避免"一进主屏就是投票页"的死锁）。
 */
const onDraftPage = computed(() => sync.focusedView.includes('/draft'))

/**
 * 主屏是否显示「常任理事国点名」看板。
 *
 * 必须带 unscMode：通用模式没有常任理事国这个概念，
 * 但 boardStage 仍会被写成 'p5'（新增文件 / 进入表决界面都会），
 * 通用会议的投屏上就会整屏弹出「常任理事国点名」。
 */
const p5BoardVisible = computed(() => {
  if (!unscMode.value) return false
  if (!activeDraft.value) return false
  if (!onDraftPage.value) return false
  return draftStore.boardStage === 'p5'
})

/**
 * 「正在选取表决方式」看板。
 * 点名已完成、但主席还没选整份/逐条时，主屏停在这里，
 * 而不是退回计时页面（控制台此时确实停在文件表决页）。
 */
const awaitModeVisible = computed(() => {
  const d = activeDraft.value
  if (!d) return false
  if (!onDraftPage.value) return false
  if (!draftStore.p5RollcallDone) return false
  return d.voteMode === null || d.voteMode === undefined
})

/**
 * 当前点亮（出席）的常任理事国。
 * 点名进行中读预览值，已确认则读结果；两者都没有时显示为「全部未出席」的初始态。
 */
const p5PresentNow = computed(() => {
  const preview = draftStore.p5Preview
  if (preview) return preview
  return activeDraft.value?.p5Present ?? []
})

/** 常任理事国国旗（与席位同一套本地资源） */
function flagOf(code: string): string {
  return flagUrl(code || '', 160)
}


/**
 * 逐条表决全部完成 → 主屏改为显示汇总看板。
 * 与投票看板同样要求控制台停在文件表决页，避免残留。
 */
const clauseSummary = computed(() => draftStore.clauseSummary)

const clauseSummaryVisible = computed(() => {
  const d = activeDraft.value
  if (!d || !onDraftPage.value) return false
  if (d.voteMode !== 'clause') return false
  const sum = clauseSummary.value
  if (!sum || !sum.allDone) return false
  // 全部条款完成后才切汇总；仍在投票中则显示投票看板
  return true
})

const voteBoardFull = computed(() => {
  if (!activeDraft.value) return false
  /*
   * 显示条件是「控制台确认进入表决界面」+「控制台确实停在文件表决页」。
   * 后者是关键兜底：即使 boardStage 因异常残留为 'vote'，
   * 只要主席切到别的页面，主屏就回到会议画面，不会卡死。
   */
  if (!onDraftPage.value) return false
  return draftStore.boardVisible
})

watch(
  () => [sync.focusedView, activeDraft.value?.id, draftStatus.value] as const,
  () => {
    if (sync.focusedView.includes('/draft')) {
      return
    }
    /*
     * 只做只读窗口该做的事：记录"看板已被离开"。
     * 真正的状态清理由控制台（ControlPanelView）在离开文件表决页时写 localStorage，
     * 主屏只通过 storage 事件跟随，避免两个窗口互相覆盖。
     */
  }
)

const draftStatusText = computed(() => {
  switch (draftStatus.value) {
    case 'pass':
      return '通过'
    case 'veto':
      return '被否决'
    case 'fail':
      return '未通过'
    default:
      return '投票中'
  }
})
/* ---------------- 投票看板数据（整份 / 逐条共用一套渲染） ---------------- */

/** 当前是否处于逐条表决模式 */
const clauseMode = computed(() => activeDraft.value?.voteMode === 'clause')

/** 逐条模式下的当前条款 */
const activeClause = computed(() => draftStore.activeClause)

/** 看板显示的席位：逐条模式用点名确认的投票成员，整份模式用原 votingSeats */
const boardSeats = computed<Seat[]>(() =>
  clauseMode.value ? draftStore.votingMembers : draftStore.votingSeats
)

/** 看板显示的票：逐条读 clause.votes，整份读 draft.votes */
const boardVotes = computed<Record<string, DraftVote | ''>>(() => {
  if (clauseMode.value) {
    const c = activeClause.value
    const out: Record<string, DraftVote | ''> = {}
    if (!c) return out
    for (const s of draftStore.votingMembers) out[s.name] = c.votes[s.name] || ''
    return out
  }
  return draftVotes.value
})

/** 看板的统计数字：逐条用本条统计 */
const boardStats = computed(() => {
  if (clauseMode.value) return draftStore.clauseStats(activeClause.value)
  return draftStats.value
})

/** 看板状态文案 */
const boardStatusText = computed(() => {
  if (clauseMode.value) {
    const c = activeClause.value
    if (!c) {
      const sum = draftStore.clauseSummary
      return sum?.allDone ? '逐条表决已完成' : '等待开始'
    }
    const st = draftStore.clauseStatus(c)
    return st === 'pass'
      ? '本条通过'
      : st === 'veto'
        ? '本条被否决'
        : st === 'fail'
          ? '本条未通过'
          : '投票中'
  }
  return draftStatusText.value
})

/** 看板状态徽标配色 */
const boardBadgeTone = computed(() => {
  if (!clauseMode.value) return draftBadgeTone.value
  const c = activeClause.value
  if (!c) return 'stage-tag-brass'
  const st = draftStore.clauseStatus(c)
  return st === 'pass'
    ? 'stage-tag-ok'
    : st === 'veto' || st === 'fail'
      ? 'stage-tag-bad'
      : 'stage-tag-brass'
})

const draftVotes = computed<Record<string, DraftVote | ''>>(() => {
  const d = activeDraft.value
  const out: Record<string, DraftVote | ''> = {}
  if (!d) return out
  for (const c of draftStore.votingSeats) {
    const v1 = d.votes[c.name] || ''
    const v2 = d.round2Votes[c.name] || ''
    out[c.name] = d.round === 2 ? (v1 === 'pass' ? v2 : v1) : v1
  }
  return out
})

function toggleFullscreen(): void {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
  else document.documentElement.requestFullscreen?.().catch(() => {})
}

onMounted(() => {
  // 控制台切换「进入/退出表决界面」时，通过 storage 事件即时同步到主屏
  const onStorage = (e: StorageEvent): void => {
    // 两个跨窗口状态：看板阶段 + 点名预览（主屏据此逐国点亮）
    if (!e.key || e.key === 'pkm-draft-board') draftStore.syncBoardFromStorage()
    if (!e.key || e.key === 'pkm-p5-preview') draftStore.syncP5Preview()
  }
  window.addEventListener('storage', onStorage)
  onUnmounted(() => window.removeEventListener('storage', onStorage))

  // 只要收到过控制台的实时状态，就允许判断并清理残留看板
  const stopWatchView = watch(
    () => sync.focusedView,
    () => {
      receivedRemoteView = true
    }
  )
  onUnmounted(stopWatchView)

  updateClock()
  clockTimer = setInterval(updateClock, 1000)
  beatTimer = setInterval(() => sync.heartbeat(), 3000)
  sync.requestState()
  /*
   * 清理残留看板状态。
   *
   * 注意这里有个启动竞态：focusedView 的初值就是 '/control/rollcall'，
   * 只有收到控制台的 view:change 才会更新。若控制台此刻正停在 /draft（已投屏），
   * 而主屏刷新后 1.2s 内没收到 view:change（SSE 重连 / BroadcastChannel 首帧丢失），
   * 旧实现会主动 setBoardStage(null) 写 localStorage ——
   * 把控制台正在用的投票看板关掉，主席看到的就是"刚点进去又被弹出来"。
   * 因此只有在「确认收到过控制台状态」之后才允许清理。
   */
  startupTimers.push(
    window.setTimeout(() => {
      if (receivedRemoteView && !sync.focusedView.includes('/draft') && draftStore.boardStage) {
        draftStore.setBoardStage(null)
      }
    }, 1200)
  )
  // 控制台可能此刻还没建立同步通道，稍后再要一次
  startupTimers.push(
    window.setTimeout(() => {
      if (!receivedRemoteView) sync.requestState()
    }, 1500)
  )
  sync.setMainHandler((cmd) => {
    if (cmd.action === 'announce') {
      const a = cmd.args as { status: DraftStatus; name: string }
      draftStore.receiveAnnounce(a)
    } else if (cmd.action === 'clear') {
      draftStore.dismissAnnounce()
    } else if (cmd.action === 'fullscreen') {
      toggleFullscreen()
    } else if (cmd.action === 'speech-end') {
      const a = cmd.args as { name?: string; label?: string; hint?: string }
      showSpeechEnd(a?.name ?? '', a?.label, a?.hint)
    } else if (cmd.action === 'rollcall-show') {
      showSeatFlash(
        cmd.args as {
          name: string
          code: string
          custom: boolean
          official: boolean
          status: 'present' | 'voting' | 'absent'
          label: string
        }
      )
    }
  })
})

onUnmounted(() => {
  // 启动期延时任务必须清掉：主屏关掉后它们仍会跑，会去写共享的 localStorage
  startupTimers.forEach((t) => window.clearTimeout(t))
  startupTimers.length = 0
  if (clockTimer) clearInterval(clockTimer)
  if (beatTimer) clearInterval(beatTimer)
  if (alertTimer) clearTimeout(alertTimer)
  if (speechEndTimer) clearTimeout(speechEndTimer)
  if (seatFlashTimer) clearTimeout(seatFlashTimer)
  sync.setMainHandler(null)
})
</script>

<style scoped>
/* ==========================================================================
 * 主屏（投影）：深色场，一层极淡的面板 + 细线，字号按 1920×1080 校定
 * ========================================================================== */
.stage {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 20px;
  /*
   * 用 dvh 而不是 vh：与控制台布局保持一致。
   * 浏览器 UI 变化 / 平板地址栏伸缩时，vh 不等于实际可视高度，
   * 会让画面被裁。宽高的缩放补偿在 rootStyle 里同步用 dvh 除倍数。
   */
  height: 100dvh;
  padding: 28px 32px;
  overflow: hidden;
  color: var(--stage-text);
  background: var(--stage-deep);
  /* 主屏任何时刻都不允许出现白底（含 WebGL 上下文丢失、切窗口重绘瞬间） */
  color-scheme: dark;
  user-select: none;
}
.stage.narrow {
  gap: 12px;
  padding: 14px 18px;
}

.stage-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  /* 保底底色：WebGL 上下文丢失时 canvas 会变透明，若没有这层就会露出浅色页面背景（看着像"全白"） */
  background: var(--stage-deep);
}

/* ---------------- 顶部 ---------------- */
.top {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  flex-shrink: 0;
}
.top-context { min-width: 0; }
.committee {
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 27px;
  font-weight: 500;
  line-height: 1.25;
  letter-spacing: 0.02em;
  color: var(--stage-text);
}
.narrow .committee { font-size: 20px; }
.session {
  margin-top: 5px;
  font-size: 13.5px;
  color: var(--stage-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.top-meta {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-shrink: 0;
}
.link-state {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  color: var(--stage-text-3);
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--stage-text-3);
}
.dot.ok { background: var(--stage-ok); }
.dot.warn { background: var(--stage-warn); }
.dot.bad { background: var(--stage-bad); }

.clock {
  font-size: 25px;
  font-weight: 400;
  color: var(--stage-text-2);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
}
.narrow .clock { font-size: 18px; }

.fs-btn {
  height: 30px;
  padding: 0 12px;
  font-family: inherit;
  font-size: 12.5px;
  color: var(--stage-text-2);
  background: transparent;
  border: 1px solid var(--stage-line);
  border-radius: 7px;
  cursor: pointer;
  transition: color 140ms var(--ease), border-color 140ms var(--ease),
    background-color 140ms var(--ease);
}
.fs-btn:hover {
  color: var(--stage-text);
  border-color: var(--stage-line-strong);
  background: var(--stage-panel-strong);
}

/* ---------------- 主网格 ---------------- */
.grid {
  position: relative;
  z-index: 10;
  display: grid;
  grid-template-columns: minmax(0, 1.72fr) minmax(0, 1fr);
  gap: 20px;
  flex: 1;
  min-height: 0;
}
.narrow .grid { gap: 12px; }

.col-main {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-height: 0;
  padding: 26px 28px;
  border: 1px solid var(--stage-line);
  border-radius: 14px;
  background: var(--stage-panel);
}
.narrow .col-main { gap: 12px; padding: 16px; }

/* 议程 */
.agenda {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.agenda-name {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 25px;
  font-weight: 500;
  color: var(--stage-text);
}
.narrow .agenda-name { font-size: 18px; }
.agenda-sponsor {
  font-size: 13px;
  color: var(--stage-text-3);
}

/* 计时 */
.timer-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex: 1 1 auto;
  min-height: 0;
}
/* 环放大后，主题行与发言行收紧，避免把左栏撑出滚动 */
.col-main > .topic { padding-top: 12px; }
.col-main > .speakers { padding-top: 12px; gap: 28px; }
.timer-label {
  font-size: 13px;
  color: var(--stage-text-3);
}
.timer-figure {
  font-size: 58px;
}
.narrow .timer-figure { font-size: 44px; }
.timer-figure-sm { font-size: 44px; }
.narrow .timer-figure-sm { font-size: 34px; }
.timer-figure.danger { color: var(--stage-bad); }

.timer-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 40px;
  width: 100%;
  align-items: center;
}
.timer-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

/* 当前发言 / 下一位 */
.speakers {
  display: flex;
  align-items: flex-end;
  gap: 40px;
  flex-wrap: wrap;
  flex-shrink: 0;
  padding-top: 18px;
  border-top: 1px solid var(--stage-line);
}
.speaker { display: flex; flex-direction: column; gap: 8px; }
.speaker-row { display: flex; align-items: center; gap: 14px; }
.flag-lg {
  width: 62px;
  height: 42px;
  object-fit: cover;
  border-radius: 3px;
}
.narrow .flag-lg { width: 44px; height: 30px; }
.flag-sm {
  width: 32px;
  height: 22px;
  object-fit: cover;
  border-radius: 2px;
  opacity: 0.9;
}
.speaker-name {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 38px;
  font-weight: 500;
  line-height: 1.1;
  color: var(--stage-text);
}
.narrow .speaker-name { font-size: 25px; }
.speaker-next {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 22px;
  font-weight: 400;
  color: var(--stage-text-2);
}
.narrow .speaker-next { font-size: 17px; }

/* 主题 */
.topic {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
  padding-top: 16px;
  border-top: 1px solid var(--stage-line);
}
.topic-text {
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 30px;
  font-weight: 500;
  line-height: 1.3;
  color: var(--stage-text);
  max-height: 3.9em;
  overflow: hidden;
}
.narrow .topic-text { font-size: 20px; }

/* ---------------- 右列 ---------------- */
.col-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
}
.narrow .col-side { gap: 10px; }

.side-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px 22px;
}
.side-card-grow {
  flex: 1;
  min-height: 0;
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.stat-num {
  font-size: 32px;
}
.narrow .stat-num { font-size: 24px; }
.stat-num.ok { color: var(--stage-ok); }
.stat-num.bad { color: var(--stage-bad); }
.stat-num.muted { color: var(--stage-text-3); }

.quorum {
  display: grid;
  grid-template-columns: 1.3fr 1fr 1fr;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--stage-line);
}
.quorum-cell { display: flex; flex-direction: column; gap: 4px; }
.quorum-value {
  font-size: 15px;
  font-weight: 500;
  color: var(--stage-text);
}
.quorum-value.ok { color: var(--stage-ok); }
.quorum-value.warn { color: var(--stage-warn); }
.quorum-num { font-size: 23px; }

/* ---------------- 文件表决看板 ---------------- */
.board {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 20px;
  flex: 1;
  min-height: 0;
}

.board-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 32px;
  flex-shrink: 0;
}
.board-title-wrap { min-width: 0; }
.board-title {
  margin: 4px 0 0;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 30px;
  font-weight: 500;
  line-height: 1.2;
  color: var(--stage-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.narrow .board-title { font-size: 21px; }

.board-tally {
  display: flex;
  align-items: flex-end;
  gap: 0;
  flex-shrink: 0;
}
.tally {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: center;
  padding: 0 22px;
  border-left: 1px solid var(--stage-line);
}
.tally:first-child { border-left: none; }
.tally-num {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 44px;
  font-weight: 500;
  line-height: 1;
  color: var(--stage-text);
  font-variant-numeric: tabular-nums;
}
.narrow .tally-num { font-size: 30px; }
.tally-num.ok { color: var(--stage-ok); }
.tally-num.bad { color: var(--stage-bad); }
.tally-num small {
  font-size: 0.44em;
  font-weight: 400;
  color: var(--stage-text-3);
}
.tally-progress { align-items: flex-end; }

.board-body {
  flex: 1;
  min-height: 0;
  padding: 22px 24px;
  overflow-x: hidden;
  overflow-y: auto;
  border: 1px solid var(--stage-line);
  border-radius: 14px;
  background: var(--stage-panel);
}

.board-foot {
  display: flex;
  align-items: center;
  gap: 22px;
  flex-wrap: wrap;
  flex-shrink: 0;
  font-size: 12.5px;
  color: var(--stage-text-3);
}
.legend { display: inline-flex; align-items: center; gap: 7px; }
.swatch {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: var(--stage-text-3);
}
.swatch.ok { background: var(--stage-ok); }
.swatch.bad { background: var(--stage-bad); }
.swatch.idle { background: var(--stage-text-3); }
.swatch.brass { background: var(--stage-brass); }
.board-hint { margin-left: auto; }
</style>
