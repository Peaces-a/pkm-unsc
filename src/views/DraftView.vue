<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">
          <span class="seat-rule">04</span>
          文件表决
        </h1>
        <p class="page-note">
          可同时管理多份文件，每份独立投票。通过条件：赞成票多于反对票；投票完成后该国自动后置。
        </p>
      </div>
      <ScriptHintButton cat="draft" />
    </div>

    <div class="toolbar">
      <button class="btn btn-primary" type="button" @click="onNew">新增文件</button>
      <!-- 「重新点名」只对安理会模式有意义；通用模式没有常任理事国 -->
      <button
        v-if="active && unscMode && draft.p5RollcallDone"
        class="btn"
        type="button"
        @click="onRedoRollcall"
      >
        重新点名
      </button>
      <button
        v-if="active"
        class="btn"
        :class="draft.boardVisible ? 'btn-await' : ''"
        type="button"
        @click="onToggleBoard"
      >
        {{ draft.boardVisible ? '退出表决界面' : '进入表决界面' }}
      </button>
      <span class="grow" />
      <span class="count">共 {{ drafts.length }} 份文件</span>
    </div>

    <!-- 本次表决点名：范围 = 点名签到中出席的全体理事国 -->
    <div v-if="active && !draft.p5RollcallDone" class="panel p5-panel">
      <div class="panel-head">
        <div class="panel-title">本次表决 · 理事国点名</div>
        <div class="meta">范围：点名签到中出席的全体理事国 · 未勾选者不参与本次投票</div>
      </div>

      <div class="p5-group-label">常任理事国</div>
      <div class="p5-list">
        <label v-for="c in draft.p5Seats" :key="c.id" class="p5-item" :class="{ on: p5Draft.includes(c.name) }">
          <input type="checkbox" :checked="p5Draft.includes(c.name)" @change="onP5Toggle(c.name, $event)" />
          <FlagIcon :code="c.code" :name="c.name" :custom="c.custom" />
          <span class="p5-name">{{ c.name }}</span>
        </label>
      </div>

      <div class="p5-group-label spaced">非常任 / 其他理事国</div>
      <div class="p5-list">
        <label v-for="c in draft.memberSeats" :key="c.id" class="p5-item" :class="{ on: p5Draft.includes(c.name) }">
          <input type="checkbox" :checked="p5Draft.includes(c.name)" @change="onP5Toggle(c.name, $event)" />
          <FlagIcon :code="c.code" :name="c.name" :custom="c.custom" />
          <span class="p5-name">{{ c.name }}</span>
        </label>
      </div>

      <div class="p5-actions">
        <button class="btn btn-sm p5-all" type="button" @click="p5All">全部出席</button>
        <button class="btn btn-sm p5-none" type="button" @click="p5None">全部未出席</button>
        <span class="grow" />
        <span class="meta">已勾选 {{ p5Draft.length }} / {{ draft.rollcallSeats.length }}</span>
        <button class="btn btn-sm btn-primary" type="button" @click="confirmP5">确认本次点名</button>
      </div>
    </div>

    <DraftTabs @select="draft.setActive" @remove="onRemove" />

    <div v-if="!active" class="empty">暂无文件，先新增一份</div>

    <template v-else>
      <div class="panel">
        <div class="field-row">
          <label class="field-cell grow">
            <span class="field-label">文件名称 / 编号</span>
            <input :value="active.name" class="field" placeholder="例如：决议草案 1.1" @input="onRename" />
          </label>
          <label class="field-cell type">
            <span class="field-label">文件类型</span>
            <select :value="active.type" class="field" @change="onTypeChange">
              <option value="resolution">决议草案</option>
              <option value="amendment">修正案草案</option>
            </select>
          </label>
        </div>
      </div>

      <!-- 点名完成 → 选择表决方式（整份 / 逐条） -->
      <div v-if="showModePicker" class="panel mode-picker">
        <div class="panel-head">
          <div class="panel-title">选择表决方式</div>
          <div class="meta">本次点名已确认 {{ draft.votingMembers.length }} 个理事国</div>
        </div>
        <div class="mode-grid">
          <button class="mode-card" type="button" @click="chooseMode('whole')">
            <span class="mode-title">整份表决</span>
            <span class="mode-note">对整份决议草案投一次票，赞成多于反对即通过</span>
          </button>
          <button class="mode-card" type="button" @click="chooseMode('clause')">
            <span class="mode-title">逐条表决</span>
            <span class="mode-note">按第一条、第二条…分别表决，每条完成后自动进入下一条</span>
          </button>
        </div>
      </div>

      <div v-if="!draft.p5RollcallDone" class="panel gate">
        <div class="gate-title">尚未完成常任理事国点名</div>
        <p class="gate-note">
          本轮表决需要先在上方逐一点名常任理事国。点名完成后才会出现投票按钮，
          未出席的常任理事国不参与本次投票。
        </p>
        <button class="btn btn-sm btn-primary" type="button" @click="scrollToP5">前往点名</button>
      </div>

      <!-- 逐条表决 -->
      <!-- 还没选表决方式：只显示「正在选取表决方式」，不给出任何投票入口 -->
      <div v-else-if="active.voteMode === null || active.voteMode === undefined" class="panel await-mode">
        <div class="gate-title">正在选取表决方式</div>
        <p class="gate-note">
          请在上方选择「整份表决」或「逐条表决」，选定后才会出现投票界面。
        </p>
      </div>

      <div v-else-if="active.voteMode === 'clause'" class="clause-wrap">
        <!-- 尚未生成条款：先填条数 -->
        <div v-if="!active.clauses?.length" class="panel">
          <div class="panel-head">
            <div class="panel-title">逐条表决 · 设置条款</div>
          </div>
          <div class="field-row">
            <label class="field-cell num">
              <span class="field-label">条款数量</span>
              <input v-model.number="clauseCount" type="number" min="1" max="99" class="field" />
            </label>
            <button class="btn btn-primary" type="button" @click="onInitClauses">生成条款</button>
          </div>
        </div>

        <template v-else>
          <!-- 条款进度条 -->
          <div class="clause-progress">
            <span
              v-for="c in active.clauses"
              :key="c.id"
              class="clause-dot"
              :class="{
                done: c.done,
                now: c.id === draft.activeClause?.id,
                pass: c.done && draft.clauseStatus(c) === 'pass',
                fail: c.done && draft.clauseStatus(c) === 'fail',
                veto: c.done && draft.clauseStatus(c) === 'veto',
                viewing: reviewClauseId === c.id,
              }"
              :title="c.done ? '点击回看本条投票' : ''"
              @click="c.done ? onReviewClause(c.id) : undefined"
            >
              {{ c.index }}
            </span>
          </div>

          <!-- 回看历史条款的投票结果 -->
          <div v-if="reviewClause" class="panel clause-review">
            <div class="clause-review-head">
              <div class="clause-review-title">
                回看 · 第 {{ reviewClause.index }} 条
                <span class="clause-of">（共 {{ active.clauses.length }} 条）</span>
              </div>
              <div class="meta">
                {{ draft.clauseStats(reviewClause).votedCount }} /
                {{ draft.clauseStats(reviewClause).total }} 已投
              </div>
            </div>
            <p v-if="reviewClause.text" class="gate-note" style="margin: 0">{{ reviewClause.text }}</p>

            <div class="vote-list">
              <div
                v-for="c in reviewList"
                :key="c.name"
                class="vote-row"
                :class="{ voted: !!reviewVoteOf(c.name) }"
              >
                <FlagIcon :code="c.code" :name="c.name" :custom="c.custom" />
                <span class="vote-name" :class="{ done: !!reviewVoteOf(c.name) }">{{ c.name }}</span>
                <div class="vote-actions">
                  <button
                    v-for="opt in clauseVoteOptions"
                    :key="opt"
                    type="button"
                    class="vote-btn"
                    :class="{ on: reviewVoteOf(c.name) === opt }"
                    :data-v="opt"
                    disabled
                  >
                    {{ optLabel(opt) }}
                  </button>
                </div>
              </div>
            </div>

            <div class="result-line">
              <span class="result-tag" :class="reviewResultClass">{{ reviewResultBadge }}</span>
              <span class="result-desc">{{ reviewResultDesc }}</span>
            </div>

            <div class="panel-footer">
              <button class="btn btn-sm" type="button" @click="reviewClauseId = null">关闭回看</button>
            </div>
          </div>

          <!-- 当前条 -->
          <div v-if="draft.activeClause" class="panel">
            <div class="panel-head">
              <div class="panel-title">
                第 {{ draft.activeClause.index }} 条
                <span class="clause-of">（共 {{ active.clauses.length }} 条）</span>
              </div>
              <div class="meta">
                {{ draft.clauseStats(draft.activeClause).votedCount }} /
                {{ draft.clauseStats(draft.activeClause).total }} 已投
              </div>
            </div>

            <label class="field-cell mb-3">
              <span class="field-label">条款正文（可选）</span>
              <input
                class="field"
                :value="draft.activeClause.text"
                placeholder="例如：设立特别调查委员会"
                @input="onClauseText"
              />
            </label>

            <div class="vote-list">
              <div
                v-for="(c, idx) in clauseVoteList"
                :key="c.name"
                class="vote-row"
                :class="{ voted: !!clauseVoteOf(c.name) }"
              >
                <FlagIcon :code="c.code" :name="c.name" :custom="c.custom" />
                <span class="vote-name" :class="{ done: !!clauseVoteOf(c.name) }">{{ c.name }}</span>
                <span v-if="idx === 0 && !clauseVoteOf(c.name)" class="next-tag">下一位</span>
                <div class="vote-actions">
                  <button
                    v-for="opt in clauseVoteOptions"
                    :key="opt"
                    type="button"
                    class="vote-btn"
                    :class="{ on: clauseVoteOf(c.name) === opt }"
                    :data-v="opt"
                    @click="onClauseVote(c.name, opt)"
                  >
                    {{ optLabel(opt) }}
                  </button>
                </div>
              </div>
            </div>

            <div class="result-line">
              <span class="result-tag" :class="clauseResultClass">{{ clauseResultBadge }}</span>
              <span class="result-desc">{{ clauseResultDesc }}</span>
            </div>

            <!-- 通用模式：本条结果由主席手动宣布 -->
            <div v-if="!unscMode" class="manual-result">
              <span class="manual-label">本条结果（由主席宣布）：</span>
              <button
                class="btn btn-sm"
                :class="draft.activeClause.manualResult === 'pass' ? 'btn-primary' : ''"
                type="button"
                @click="draft.setClauseResult(draft.activeClause.id, 'pass')"
              >
                通过
              </button>
              <button
                class="btn btn-sm"
                :class="draft.activeClause.manualResult === 'fail' ? 'btn-primary' : ''"
                type="button"
                @click="draft.setClauseResult(draft.activeClause.id, 'fail')"
              >
                未通过
              </button>
              <button
                class="btn btn-sm"
                :class="draft.activeClause.manualResult === 'veto' ? 'btn-primary' : ''"
                type="button"
                @click="draft.setClauseResult(draft.activeClause.id, 'veto')"
              >
                否决
              </button>
            </div>

            <div class="panel-footer">
              <span class="grow" />
              <button
                class="btn btn-primary"
                type="button"
                :disabled="!draft.clauseStats(draft.activeClause).allVoted || clauseBusy"
                @click="onFinishClause"
              >
                {{ clauseBusy ? '正在推送结果…' : '本条表决完成 · 进入下一条' }}
              </button>
            </div>
          </div>

          <!-- 全部完成 → 总结论 -->
          <div v-else-if="draft.clauseSummary?.allDone" class="panel verdict verdict-summary">
            <div class="verdict-status">{{ clauseSummaryTitle }}</div>
            <p class="verdict-reason">{{ clauseSummaryDetail }}</p>

            <!-- 逐条明细：每一条单独一行，结果一目了然 -->
            <div class="clause-result-list">
              <div
                v-for="c in active.clauses ?? []"
                :key="c.id"
                class="clause-result-row"
                :class="'is-' + draft.clauseStatus(c)"
              >
                <span class="clause-result-index">第 {{ c.index }} 条</span>
                <span v-if="c.text" class="clause-result-text">{{ c.text }}</span>
                <span class="clause-result-tag">
                  {{
                    draft.clauseStatus(c) === 'pass'
                      ? '通过'
                      : draft.clauseStatus(c) === 'veto'
                        ? '被否决'
                        : '未获通过'
                  }}
                </span>
              </div>
            </div>

            <div class="verdict-tally">
              <div class="tally-cell">
                <span class="tally-num">{{ draft.clauseSummary.passed.length }}</span>
                <span class="tally-label">通过</span>
              </div>
              <div class="tally-cell">
                <span class="tally-num">{{ draft.clauseSummary.failed.length }}</span>
                <span class="tally-label">未获通过</span>
              </div>
              <div v-if="draft.clauseSummary.vetoed.length" class="tally-cell">
                <span class="tally-num">{{ draft.clauseSummary.vetoed.length }}</span>
                <span class="tally-label">被否决</span>
              </div>
            </div>
            <div class="panel-footer">
              <button class="btn btn-sm" type="button" @click="onResetClauses">重新开始逐条表决</button>
            </div>
          </div>
        </template>
      </div>

      <div v-else class="panel">
        <div class="panel-head">
          <div class="panel-title">
            {{ active.round === 2 ? '第二轮投票 · 针对第一轮选「过」的国家' : '第一轮投票' }}
          </div>
          <div class="meta">{{ stats.votedCount }} / {{ voteList.length }} 已投</div>
        </div>

        <div class="vote-list">
          <div v-if="voteList.length === 0" class="empty-inline">暂无可投票的理事国</div>
          <div
            v-for="(c, idx) in voteList"
            :key="c.name"
            class="vote-row"
            :class="{ voted: !!voteOf(c.name) }"
          >
            <FlagIcon :code="c.code" :name="c.name" :custom="c.custom" :official="c.type === 'official'" />
            <span class="vote-name" :class="{ done: !!voteOf(c.name) }">{{ c.name }}</span>
            <span v-if="idx === 0 && !voteOf(c.name)" class="next-tag">下一位</span>
            <div class="vote-actions">
              <button
                v-for="opt in voteOptions"
                :key="opt"
                type="button"
                class="vote-btn"
                :class="{ on: voteOf(c.name) === opt }"
                :data-v="opt"
                @click="draft.vote(active?.id ?? '', c.name, opt)"
              >
                {{ optLabel(opt) }}
              </button>
            </div>
          </div>
        </div>

        <div class="result-line">
          <span class="result-tag" :class="resultCls">{{ resultBadge }}</span>
          <span class="result-desc">{{ resultDesc }}</span>
        </div>

        <div v-if="!stats.allVoted && stats.pendingNames.length" class="hint hint-warn">
          尚有 {{ stats.pendingNames.length }} 国未投票：{{ stats.pendingNames.join('、') }}
        </div>
        <div v-if="stats.vetoed && status === 'pending'" class="hint hint-bad">
          常任理事国 {{ stats.vetoers.map(escapeHtml).join('、') }} 已投出反对票，需完成全部投票{{
            stats.passCount > 0 ? '并开启第二轮' : ''
          }}后再公布最终结果
        </div>
        <div v-if="excludedAbsent > 0" class="hint">
          {{ excludedAbsent }} 个缺席理事国不参与投票，可回点名页调整出席状态
        </div>

        <!-- 通用模式：不设规则，由主席手动宣布结果 -->
        <div v-if="!unscMode" class="manual-result">
          <span class="manual-label">表决结果（由主席宣布）：</span>
          <button
            class="btn btn-sm"
            :class="active.manualResult === 'pass' ? 'btn-primary' : ''"
            type="button"
            @click="draft.setDraftResult('pass')"
          >
            通过
          </button>
          <button
            class="btn btn-sm"
            :class="active.manualResult === 'fail' ? 'btn-primary' : ''"
            type="button"
            @click="draft.setDraftResult('fail')"
          >
            未通过
          </button>
          <button
            class="btn btn-sm"
            :class="active.manualResult === 'veto' ? 'btn-primary' : ''"
            type="button"
            @click="draft.setDraftResult('veto')"
          >
            否决
          </button>
          <button
            v-if="active.manualResult"
            class="btn btn-sm"
            type="button"
            @click="draft.setDraftResult(null)"
          >
            撤销宣布
          </button>
        </div>

        <div class="panel-footer">
          <button v-if="showSecond" class="btn btn-sm btn-primary" type="button" @click="onSecondRound">
            开启第二轮投票
          </button>
          <span class="grow" />
          <button class="btn btn-sm" type="button" @click="onResetVotes">重置本文件投票</button>
        </div>
      </div>

      <div v-if="final.show" class="panel verdict" :class="'verdict-' + resultCls">
        <div class="verdict-status">{{ final.statusText }}</div>
        <div class="verdict-title" v-html="final.title" />
        <div v-if="final.reason" class="verdict-reason" v-html="final.reason" />
        <div class="verdict-tally">
          <div class="tally-cell">
            <span class="tally-num">{{ stats.yea }}</span>
            <span class="tally-label">赞成</span>
          </div>
          <div class="tally-cell">
            <span class="tally-num">{{ stats.nay }}</span>
            <span class="tally-label">反对</span>
          </div>
          <div class="tally-cell">
            <span class="tally-num">{{ stats.abstain }}</span>
            <span class="tally-label">弃权</span>
          </div>
          <div v-if="active.round === 1 && stats.passCount > 0" class="tally-cell">
            <span class="tally-num">{{ stats.passCount }}</span>
            <span class="tally-label">过</span>
          </div>
        </div>
      </div>
    </template>

    <ResultOverlay />
  </section>
</template>


<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import ScriptHintButton from '@/components/ScriptHintButton.vue'
import DraftTabs from '@/components/DraftTabs.vue'
import FlagIcon from '@/components/FlagIcon.vue'
import ResultOverlay from '@/components/ResultOverlay.vue'
import { useDraftStore } from '@/stores/useDraftStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { escapeHtml } from '@/core/utils'
import { isUnsc } from '@/core/mode'
import type { Draft, DraftVote } from '@/core/types'

const draft = useDraftStore()
const seats = useSeatsStore()
const message = useMessage()
const dialog = useDialog()

const drafts = computed(() => draft.drafts)

const active = computed<Draft | null>(() => draft.activeDraft)
const stats = computed(() => draft.statsOf(active.value))

/** 当前是否为安理会模式：通用模式下手动宣布表决结果 */
const unscMode = computed(() => isUnsc())

/** 常任理事国点名的本地草稿（确认后才写入本次表决） */
const p5Draft = ref<string[]>([])

watch(
  () => [active.value?.id, draft.p5RollcallDone] as const,
  () => {
    // 已点名 → 回显确认过的名单；未点名 → 默认全不勾选（必须逐一点名）
    const d = active.value
    // 已点名 → 回显确认过的完整名单（常任 + 非常任）；未点名 → 默认全不勾选
    p5Draft.value = d?.p5Present ? [...d.p5Present, ...(d.memberPresent ?? [])] : []
  },
  { immediate: true }
)

function onP5Toggle(name: string, e: Event): void {
  const on = (e.target as HTMLInputElement).checked
  p5Draft.value = on ? [...p5Draft.value, name] : p5Draft.value.filter((n) => n !== name)
  // 只更新"点名预览"（主屏逐国点亮），**不**写入 p5Present。
  // 写入只发生在「确认本次点名」，否则勾一下就被判定为点名完成。
  draft.setP5Preview(p5Draft.value)
}

function p5All(): void {
  // 点名范围 = 常任 + 非常任（rollcallSeats 已排除签到缺席者）
  p5Draft.value = draft.rollcallSeats.map((c) => c.name)
  draft.setP5Preview(p5Draft.value)
}

function p5None(): void {
  p5Draft.value = []
  draft.setP5Preview(p5Draft.value)
}

/** 「前往点名」：把视图滚到点名面板 */
function scrollToP5(): void {
  const el = document.querySelector('.p5-panel')
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

/** 确认点名：未出席的常任理事国不参与本次投票 */
/**
 * 确认常任理事国点名。
 *
 * 点名完成即进入投票界面：主屏从「点名看板」直接切到「投票看板」，
 * 不再要求主席额外点一次「进入表决界面」，否则容易漏点，
 * 导致投票时主屏还卡在点名界面上。
 */
function confirmP5(): void {
  if (p5Draft.value.length === 0) {
    // 本系统无否决权，"缺少否决方"的理由已不成立；这里只是防止空名单无法投票
    message.warning('请至少勾选一个出席的理事国参与本次表决')
    return
  }
  draft.setP5Present(p5Draft.value)
  // 预览使命结束：之后一律以 p5Present（已确认结果）为准
  draft.setP5Preview(null)
  /*
   * 点名完成后先进「选择表决方式」（整份 / 逐条），
   * 选择后才真正投屏到投票界面。主屏此时停在会议画面。
   */
  draft.setVoteMode(null)
  draft.setBoardStage(null)

  const missing = draft.p5Seats.filter((c) => !p5Draft.value.includes(c.name))
  const memMissing = draft.memberSeats.filter((c) => !p5Draft.value.includes(c.name))
  const parts: string[] = []
  if (missing.length) parts.push(`${missing.length} 个常任未出席`)
  if (memMissing.length) parts.push(`${memMissing.length} 个非常任未出席`)
  message.success(
    parts.length
      ? `点名完成（${parts.join('、')}）；请选择表决方式`
      : '点名完成，全体理事国出席；请选择表决方式'
  )
}

/**
 * 进入 / 退出表决界面。
 * 进入前必须完成常任理事国点名并二次确认，避免副屏误触导致主屏乱跳。
 */
/* ============================================================
 * 逐条表决
 * ============================================================ */

/** 条款数量输入 */
const clauseCount = ref(6)

/** 正在回看的条款 id（null = 未回看） */
const reviewClauseId = ref<string | null>(null)

const reviewClause = computed(() => {
  if (!reviewClauseId.value) return null
  return active.value?.clauses?.find((c) => c.id === reviewClauseId.value) ?? null
})

function onReviewClause(id: string): void {
  reviewClauseId.value = reviewClauseId.value === id ? null : id
}

/** 回看列表：按当初的投票顺序排列 */
const reviewList = computed(() => {
  const c = reviewClause.value
  if (!c) return []
  const order = c.voteOrder
  return draft.votingMembers.slice().sort((a, b) => {
    const av = !!c.votes[a.name]
    const bv = !!c.votes[b.name]
    if (av && !bv) return -1
    if (!av && bv) return 1
    if (av && bv) return (order[a.name] || 0) - (order[b.name] || 0)
    return 0
  })
})

function reviewVoteOf(name: string): string {
  return reviewClause.value?.votes[name] || ''
}

const reviewResultBadge = computed(() => {
  const c = reviewClause.value
  if (!c) return ''
  const st = draft.clauseStatus(c)
  return st === 'pass' ? '本条通过' : st === 'veto' ? '本条被否决' : st === 'fail' ? '本条未获通过' : '等待投票'
})

const reviewResultClass = computed(() => {
  const c = reviewClause.value
  if (!c) return 'pending'
  const st = draft.clauseStatus(c)
  return st === 'pass' ? 'pass' : st === 'veto' ? 'veto' : st === 'fail' ? 'fail' : 'pending'
})

const reviewResultDesc = computed(() => {
  const c = reviewClause.value
  if (!c) return ''
  const s = draft.clauseStats(c)
  const base = `赞成 ${s.yea} · 反对 ${s.nay} · 弃权 ${s.abstain}`
  if (s.vetoed) return `${base} · 常任理事国否决（${s.vetoers.join('、')}）`
  if (s.yea > s.nay) return `${base} · 赞成多于反对，通过`
  return `${base} · 赞成未超过反对，未获通过`
})

/** 切换条款 / 重置时关闭回看 */
watch(
  () => [active.value?.id, draft.activeClause?.id] as const,
  () => {
    reviewClauseId.value = null
  }
)

function onInitClauses(): void {
  draft.initClauses(clauseCount.value)
  message.success(`已生成 ${clauseCount.value} 条，开始第 1 条表决`)
}

/** 当前条的可投票席位（与整份表决同一份点名名单） */
const clauseVoteList = computed(() => {
  const c = draft.activeClause
  if (!c) return []
  const order = c.voteOrder
  return draft.votingMembers.slice().sort((a, b) => {
    const av = !!c.votes[a.name]
    const bv = !!c.votes[b.name]
    if (av && !bv) return 1
    if (!av && bv) return -1
    if (av && bv) return (order[a.name] || 0) - (order[b.name] || 0)
    return 0
  })
})

const clauseVoteOptions = ['yea', 'nay', 'abstain'] as const

function clauseVoteOf(name: string): string {
  return draft.activeClause?.votes[name] || ''
}

function onClauseVote(name: string, value: 'yea' | 'nay' | 'abstain'): void {
  const c = draft.activeClause
  if (!c) return
  draft.voteClause(c.id, name, value)
}

function onClauseText(e: Event): void {
  const c = draft.activeClause
  if (!c) return
  draft.setClauseText(c.id, (e.target as HTMLInputElement).value)
}

const clauseResultBadge = computed(() => {
  const c = draft.activeClause
  if (!c) return ''
  const st = draft.clauseStatus(c)
  if (st === 'pass') return '本条通过'
  if (st === 'veto') return '本条被否决'
  if (st === 'fail') return '本条未获通过'
  return '等待投票'
})

const clauseResultClass = computed(() => {
  const c = draft.activeClause
  if (!c) return 'pending'
  const st = draft.clauseStatus(c)
  return st === 'pass' ? 'pass' : st === 'veto' ? 'veto' : st === 'fail' ? 'fail' : 'pending'
})

const clauseResultDesc = computed(() => {
  const c = draft.activeClause
  if (!c) return ''
  const s = draft.clauseStats(c)
  const base = `赞成 ${s.yea} · 反对 ${s.nay} · 弃权 ${s.abstain}`
  if (!s.allVoted) return `已投 ${s.votedCount}/${s.total} 国 · ${base}`
  if (s.vetoed) return `常任理事国否决（${s.vetoers.join('、')}）`
  if (s.yea > s.nay) return `${base} · 赞成多于反对，通过`
  return `${base} · 赞成未超过反对，未获通过`
})

/**
 * 本条完成 → 推送本条结果动画 → 动画播完后自动进入下一条；
 * 全部完成后推送总结论动画，并显示汇总界面。
 *
 * 动画期间按钮禁用，避免连点导致跳条。
 */
const clauseBusy = ref(false)
/** 结果动画时长（与 ResultOverlay 的自动关闭保持一致） */
const CLAUSE_RESULT_MS = 3000

async function onFinishClause(): Promise<void> {
  if (clauseBusy.value) return
  clauseBusy.value = true
  try {
    // 固化身份：3 秒动画期间主席可能切换文件标签，提交时必须认准同一条
    const targetId = draft.activeClause?.id
    const targetDraftId = active.value?.id

    /*
     * 先确认本条已出结论。
     * 未投完时 clauseStatus 是 pending，不会播动画；
     * 这里直接提示还差几票，而不是让主席空等 3 秒。
     */
    const st = draft.clauseStatus(draft.activeClause)
    if (st === 'pending') {
      const s = draft.clauseStats(draft.activeClause)
      message.warning(`本条还有 ${s.total - s.votedCount} 个理事国未投票，无法出结果`)
      return
    }

    // 第一步：只播动画，界面仍停在本条，主副屏同时看动画
    draft.announceClauseResult()
    await new Promise((r) => setTimeout(r, CLAUSE_RESULT_MS))

    // 第二步：动画结束后才标记完成、进入下一条
    const after = draft.commitClause(targetId, targetDraftId)
    if (after.hasNext) {
      message.success('已记录本条，进入下一条')
      return
    }

    // 最后一条：再播一次总结论动画
    message.info('全部条款完成，正在推送总结论…')
    draft.announceSummaryNow()
    await new Promise((r) => setTimeout(r, CLAUSE_RESULT_MS))
  } finally {
    clauseBusy.value = false
  }
}

/** 总结论文案 */
const clauseSummaryTitle = computed(() => {
  const sum = draft.clauseSummary
  if (!sum) return ''
  if (!sum.failed.length && !sum.vetoed.length) return '全部条款通过'
  if (!sum.passed.length) return '全部条款未获通过'
  return `${sum.passed.length} 条通过 · ${sum.failed.length + sum.vetoed.length} 条未获通过`
})

const clauseSummaryDetail = computed(() => {
  const sum = draft.clauseSummary
  const d = active.value
  if (!sum || !d) return ''
  // d.name 本身已含「决议草案 N」，不要再拼前缀，否则会变成「决议草案 决议草案 2」
  const docName = d.name || '决议草案'
  const parts: string[] = []
  if (sum.passed.length) parts.push(`${docName} 第 ${sum.passed.join('、')} 条获得通过`)
  if (sum.vetoed.length) parts.push(`第 ${sum.vetoed.join('、')} 条被常任理事国否决`)
  if (sum.failed.length) parts.push(`第 ${sum.failed.join('、')} 条未获通过`)
  return parts.join('；') + '。'
})

/** 重新开始逐条表决 */
function onResetClauses(): void {
  dialog.warning({
    title: '重新开始逐条表决',
    content: '将清空所有条款的表决记录，是否继续？',
    positiveText: '重新开始',
    negativeText: '取消',
    onPositiveClick: () => {
      draft.initClauses(clauseCount.value)
      message.success('已重置逐条表决')
    },
  })
}

/** 选择表决方式 */
function chooseMode(mode: 'whole' | 'clause'): void {
  draft.setVoteMode(mode)
  // 选定方式后才把主屏切到投票界面
  draft.setBoardStage('vote')
  if (mode === 'whole') message.success('已选择整份表决，主屏已进入投票界面')
  else message.success('已选择逐条表决，请先设置条款数量')
}

/**
 * 重新点名：每次表决（整份或逐条）都应重新确认出席名单，
 * 避免沿用上一份草案遗留的名单（那样会漏掉非常任理事国）。
 */
function onRedoRollcall(): void {
  draft.beginP5Rollcall()
  p5Draft.value = []
  draft.setP5Preview([])
  message.info('已重新开始点名，请逐一点名理事国')
}

/**
 * 是否显示「选择表决方式」。
 * 只在点名完成、且本次表决还没选择过模式时出现。
 */
const showModePicker = computed(() => {
  const d = active.value
  if (!d) return false
  if (!draft.p5RollcallDone) return false
  return d.voteMode === null || d.voteMode === undefined
})

function onToggleBoard(): void {
  if (draft.boardVisible) {
    draft.setBoardVisible(false)
    message.info('已退出表决界面，主屏回到会议画面')
    return
  }
  if (!active.value) return
  if (!draft.p5RollcallDone) {
    // 还没点名：直接开始点名（主屏切到点名看板），而不是只弹一句警告
    draft.beginP5Rollcall()
    message.info('已开始常任理事国点名，点名完成后才能进入投票')
    return
  }
  const d = active.value
  const present = d.p5Present ?? []
  const missing = draft.p5Seats.filter((c) => !present.includes(c.name)).map((c) => c.name)
  dialog.warning({
    title: '进入表决界面',
    content:
      `主屏将切换到「${d.name}」的投票界面。` +
      (missing.length ? `\n未出席的常任理事国：${missing.join('、')}（不参与投票）` : '\n全体常任理事国出席。') +
      '\n确定要投屏吗？',
    positiveText: '进入表决界面',
    negativeText: '取消',
    onPositiveClick: () => {
      draft.setBoardVisible(true)
      message.success('主屏已切换到表决界面')
    },
  })
}


const status = computed(() => draft.statusOf(active.value))
/** 被排除在投票之外的缺席理事国数量 */
const excludedAbsent = computed(() => seats.council.length - draft.votingSeats.length)

const voteOptions = computed<DraftVote[]>(() =>
  active.value?.round === 2 ? ['yea', 'nay', 'abstain'] : ['yea', 'nay', 'abstain', 'pass']
)

const voteList = computed(() => {
  const d = active.value
  if (!d) return []
  let list = draft.votingSeats
  if (d.round === 2) list = list.filter((c) => d.votes[c.name] === 'pass')
  const vo = d.round === 2 ? d.round2Votes : d.votes
  const order = d.round === 2 ? d.voteOrder2 : d.voteOrder
  return list.slice().sort((a, b) => {
    const av = !!vo[a.name]
    const bv = !!vo[b.name]
    if (av && !bv) return 1
    if (!av && bv) return -1
    if (av && bv) return (order[a.name] || 0) - (order[b.name] || 0)
    return 0
  })
})

function voteOf(name: string): DraftVote | '' {
  return active.value ? draft.voteOf(active.value, name) : ''
}

function optLabel(v: DraftVote): string {
  return v === 'yea' ? '赞成' : v === 'nay' ? '反对' : v === 'abstain' ? '弃权' : '过'
}

const resultCls = computed(() => {
  const st = status.value
  return st === 'veto' ? 'veto' : st === 'pass' ? 'pass' : st === 'fail' ? 'fail' : 'pending'
})

const resultBadge = computed(() => {
  const s = stats.value
  // 全部投票完成前一律「等待投票」，不提前公布结果
  if (!s.allVoted) return active.value?.round === 2 ? '投票进行中' : '等待投票'
  // 通用模式：票数只做记录，结果由主席宣布
  if (!unscMode.value) {
    const r = active.value?.manualResult
    if (!r) return '待主席宣布'
    return r === 'pass' ? '通过' : r === 'veto' ? '否决' : '未通过'
  }
  if (s.yea > s.nay) return '通过'
  return '未通过'
})

const resultDesc = computed(() => {
  const s = stats.value
  const base = `赞成 ${s.yea} · 反对 ${s.nay} · 弃权 ${s.abstain}`
  if (active.value?.round === 1) {
    const withPass = `${base} · 过 ${s.passCount}`
    if (!s.allVoted) return `已投 ${s.votedCount}/${s.total} 国 · ${withPass}`
    if (s.passCount > 0) return `有 ${s.passCount} 国投「过」，请开启第二轮后公布结果 · ${withPass}`
    if (s.vetoed) return `常任理事国否决（${s.vetoers.map(escapeHtml).join('、')}）`
    if (s.yea > s.nay) return `赞成 ${s.yea} · 反对 ${s.nay} · 通过`
    return `赞成 ${s.yea} · 反对 ${s.nay} · 未获通过`
  }
  if (!s.allVoted) return `第二轮已投 ${s.r2Done}/${s.r2Total} 国 · ${base}`
  if (s.yea > s.nay) return `赞成 ${s.yea} · 反对 ${s.nay} · 通过`
  return `赞成 ${s.yea} · 反对 ${s.nay} · 未获通过`
})

/** 需要时可手动开启第二轮（本系统不强制） */
const showSecond = computed(
  () => active.value?.round === 1 && stats.value.allVoted && stats.value.passCount > 0
)

const final = computed(() => {
  const d = active.value
  if (!d) return { show: false, borderClass: '', statusClass: '', statusText: '', title: '', reason: '' }
  const s = stats.value
  const safeName = escapeHtml(d.name)
  const nm = `${safeName ? `<b>${safeName}</b> · ` : ''}${d.type === 'resolution' ? '决议草案' : '修正案草案'}`
  if (s.votedCount === 0) return { show: false, borderClass: '', statusClass: '', statusText: '', title: '', reason: '' }
  if (d.round === 2 && !s.allVoted) {
    return {
      show: true,
      borderClass: '!border-t-[3px] !border-t-neutral-300',
      statusClass: 'text-neutral-400',
      statusText: '投票进行中',
      title: `${nm} · 第二轮已投 <b>${s.r2Done}</b> / ${s.r2Total}`,
      reason: `第一轮有 ${s.passCount} 个理事国投「过」。请等待第二轮投票全部完成后公布最终结果。`,
    }
  }
  if (d.round === 1 && !s.allVoted) {
    return {
      show: true,
      borderClass: '!border-t-[3px] !border-t-neutral-300',
      statusClass: 'text-neutral-400',
      statusText: '投票进行中',
      title: `${nm} · 已投 <b>${s.votedCount}</b> / ${s.total}`,
      reason: '所有理事国投票完成后才会公布表决结果。',
    }
  }


  if (s.yea > s.nay) {
    return {
      show: true,
      borderClass: '!border-t-[3px] !border-t-flag-green',
      statusClass: 'text-flag-green',
      statusText: '通过',
      title: nm,
      reason: `赞成 ${s.yea} 票 · 反对 ${s.nay} 票 · 弃权 ${s.abstain} 票。赞成票多于反对票，该文件获得通过。`,
    }
  }
  return {
    show: true,
    borderClass: '!border-t-[3px] !border-t-flag-red',
    statusClass: 'text-flag-red',
    statusText: '未通过',
    title: nm,
    reason: `赞成 ${s.yea} 票 · 反对 ${s.nay} 票 · 弃权 ${s.abstain} 票。赞成票未超过反对票，该文件未获通过。`,
  }
})

function onNew(): void {
  const d = draft.addDraft()
  message.success(`已新增：${d.name}`)
}

function onRemove(id: string): void {
  const d = drafts.value.find((x) => x.id === id)
  if (!d) return
  dialog.warning({
    title: '删除文件',
    content: `确定要删除文件「${d.name}」吗？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: () => {
      draft.removeDraft(id)
      message.success('已删除')
    },
  })
}

function onRename(e: Event): void {
  const d = active.value
  if (!d) return
  d.name = (e.target as HTMLInputElement).value
}

function onTypeChange(e: Event): void {
  const d = active.value
  if (!d) return
  d.type = (e.target as HTMLSelectElement).value as Draft['type']
}

function onSecondRound(): void {
  const d = active.value
  if (!d) return
  if (draft.startSecondRound(d.id)) message.success('已开启第二轮')
  else message.warning('第一轮无人投「过」')
}

function onResetVotes(): void {
  const d = active.value
  if (!d) return
  dialog.warning({
    title: '重置投票',
    content: '确定要重置本文件的所有投票吗？',
    positiveText: '重置',
    negativeText: '取消',
    onPositiveClick: () => {
      draft.resetVotes(d.id)
      message.success('已重置')
    },
  })
}
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
.grow { flex: 1; }
.count { font-size: 12.5px; color: var(--text-muted); }

.field-row { display: flex; gap: 12px; }
.field-cell { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.field-cell.grow { flex: 2; }
.field-cell.type { flex: 1; max-width: 220px; }

.meta {
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.vote-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 4px;
}

/* 投票行：一条细线分开，选中态是安静的表面层级，不做通栏上色 */
.vote-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  transition: background-color 140ms var(--ease), border-color 140ms var(--ease);
}
.vote-row:hover {
  background: var(--surface-sunken);
}
.vote-row.voted {
  background: var(--surface-sunken);
  border-color: var(--hairline);
}
.vote-row.veto {
  background: var(--bad-wash);
  border-color: rgba(157, 59, 59, 0.28);
}

.vote-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-primary);
}
.vote-name.done {
  font-weight: 400;
  color: var(--text-secondary);
}

.next-tag {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--brass-strong);
}

.vote-actions {
  display: flex;
  gap: 3px;
  flex-shrink: 0;
}

.vote-btn {
  height: 26px;
  padding: 0 8px;
  font-family: inherit;
  font-size: 12px;
  color: var(--text-secondary);
  background: var(--surface-card);
  border: 1px solid var(--hairline);
  border-radius: 5px;
  cursor: pointer;
  transition: color 140ms var(--ease), background-color 140ms var(--ease),
    border-color 140ms var(--ease);
}
.vote-btn:hover {
  color: var(--text-primary);
  border-color: var(--hairline-strong);
}
.vote-btn.on[data-v='yea'] {
  color: var(--ok);
  background: var(--ok-wash);
  border-color: rgba(47, 125, 85, 0.38);
}
.vote-btn.on[data-v='nay'] {
  color: var(--bad);
  background: var(--bad-wash);
  border-color: rgba(157, 59, 59, 0.38);
}
.vote-btn.on[data-v='abstain'] {
  color: var(--text-primary);
  background: var(--surface-raised);
  border-color: var(--hairline-strong);
}
.vote-btn.on[data-v='pass'] {
  color: var(--warn);
  background: var(--warn-wash);
  border-color: rgba(154, 107, 37, 0.34);
}

.result-line {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--hairline);
}
.result-tag {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid var(--hairline);
  color: var(--text-secondary);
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
.result-tag.veto {
  color: var(--bad);
  background: var(--bad-wash);
  border-color: rgba(157, 59, 59, 0.28);
}
.result-desc {
  font-size: 13px;
  color: var(--text-secondary);
}

.hint {
  margin-top: 10px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-muted);
}
.hint-warn { color: var(--warn); }
.hint-bad { color: var(--bad); }

.panel-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--hairline);
}

/* 最终结论：大字号衬线，左侧一道语义色细线 */
.verdict {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 28px 24px;
  border-left: 3px solid var(--hairline-strong);
}
.verdict-pass { border-left-color: var(--ok); }
.verdict-veto { border-left-color: var(--bad); }
.verdict-fail { border-left-color: var(--text-muted); }
.verdict-pending { border-left-color: var(--hairline-strong); }

.verdict-status {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 40px;
  font-weight: 500;
  line-height: 1.1;
  color: var(--text-primary);
}
.verdict-pass .verdict-status { color: var(--ok); }
.verdict-veto .verdict-status { color: var(--bad); }
.verdict-fail .verdict-status { color: var(--text-secondary); }
.verdict-pending .verdict-status { color: var(--text-muted); }

.verdict-title {
  font-size: 13.5px;
  color: var(--text-secondary);
}
.verdict-reason {
  margin-top: 4px;
  max-width: 68ch;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--text-secondary);
}

.verdict-tally {
  display: flex;
  gap: 0;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--hairline);
}
.tally-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 24px;
  border-left: 1px solid var(--hairline);
}
.tally-cell:first-child {
  padding-left: 0;
  border-left: none;
}
.tally-num {
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 24px;
  font-weight: 500;
  line-height: 1.1;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}
.tally-label {
  font-size: 12px;
  color: var(--text-muted);
}

.empty {
  padding: 40px 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
  border: 1px dashed var(--hairline-strong);
  border-radius: var(--radius-card);
}
.empty-inline {
  grid-column: 1 / -1;
  padding: 24px 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}
</style>

