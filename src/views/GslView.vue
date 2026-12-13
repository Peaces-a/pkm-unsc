<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">
          <span class="seat-rule">03</span>
          正式辩论
        </h1>
        <p class="page-note">
          {{ unscMode ? '议程表决需至少 9 个理事国赞成方可通过。' : '议程表决不设规则，投完票后由主席手动选择是否通过。' }}
          每轮发言结束后自动留档，可随时回看历史轮次。
        </p>
      </div>
      <ScriptHintButton cat="gsl-speech" />
    </div>

    <div class="pkm-card">
      <div class="pkm-card-title">议程表决 · {{ unscMode ? '需 9 个理事国赞成' : '由主席判定' }}</div>
      <p class="text-[13.5px] text-neutral-500 leading-relaxed mb-4">
        <b class="text-neutral-800">规则：</b>议程的通过按
        <template v-if="unscMode">
          按《暂行议事规则》，<b class="text-neutral-800">至少 9 个理事国赞成</b>方可通过（议程表决不适用五常否决）。
        </template>
        <template v-else>
          本系统<b class="text-neutral-800">不设表决规则</b>，投完票后请在下方手动选择是否通过。
        </template>
      </p>
      <div class="flex flex-wrap gap-3 items-end mb-4">
        <div class="flex-1 min-w-[200px]">
          <label class="pkm-label">议程提交方 / 提案国</label>
          <input v-model="sponsor" class="pkm-input" placeholder="例如：美国代表团 / 主席团" list="seatDatalist" />
        </div>
      </div>

      <div class="grid grid-cols-3 gap-2.5 my-3.5">
        <div v-for="cell in voteCells" :key="cell.key" class="bg-neutral-50 border border-neutral-200 rounded-[5px] px-3 py-3.5 text-center">
          <div class="text-[10.5px] font-extrabold text-neutral-400 tracking-widest uppercase mb-2">{{ cell.label }}</div>
          <div class="flex items-center justify-center gap-2.5">
            <button class="vote-round" @click="motion.incGslVote(cell.key, -1)">−</button>
            <span class="font-serif text-[28px] font-bold min-w-[44px] leading-none">{{ motion.gslVote[cell.key] }}</span>
            <button
              class="vote-round"
              :class="{ 'vote-round-disabled': gslFull }"
              :disabled="gslFull"
              :title="gslFull ? '已达出席理事国总数上限' : ''"
              @click="motion.incGslVote(cell.key, 1)"
            >
              ＋
            </button>
          </div>
        </div>
      </div>

      <p class="text-center text-[12px] text-neutral-400 mb-1">
        已投 <b class="text-neutral-700">{{ motion.gslVoteTotal }}</b> / {{ motion.gslVoteMax }} 票
        <span v-if="motion.gslVoteMax === 0" class="text-amber-600 ml-1">（尚未点名出席，无法投票）</span>
        <span v-else-if="gslFull" class="text-amber-600 ml-1">（已达出席理事国总数）</span>
      </p>

      <div class="flex items-center gap-3 pt-3.5 border-t border-neutral-200 flex-wrap">
        <span class="result-badge" :class="voteResult.cls">{{ voteResult.badge }}</span>
        <span class="text-[13.5px] text-neutral-600">{{ voteResult.desc }}</span>
      </div>

      <!-- 通用模式：不设规则，由主席手动判定 -->
      <div
        v-if="!unscMode"
        class="flex gap-2.5 items-center mt-4 pt-4 border-t border-neutral-200 flex-wrap"
      >
        <span class="text-[12.5px] text-neutral-500">表决结果（由主席判定）：</span>
        <button
          class="pkm-btn pkm-btn-sm"
          :class="motion.gslPassed ? 'pkm-btn-primary' : ''"
          @click="onSetPassed(true)"
        >
          通过
        </button>
        <button
          class="pkm-btn pkm-btn-sm"
          :class="!motion.gslPassed && motion.gslVoteTotal > 0 ? 'pkm-btn-danger' : ''"
          @click="onSetPassed(false)"
        >
          未通过
        </button>
      </div>

      <div class="flex gap-2.5 items-center mt-4 pt-4 border-t border-neutral-200 flex-wrap">
        <button class="pkm-btn pkm-btn-sm pkm-btn-danger" @click="onResetVote">重置议程表决</button>
        <span class="flex-1"></span>
        <span class="text-[12.5px] font-semibold" :class="motion.gslPassed ? 'text-neutral-700' : 'text-neutral-400'">
          {{ motion.gslPassed ? '✓ 议程已通过，发言名单可用' : '议程尚未通过，发言名单暂不可用' }}
        </span>
      </div>
    </div>

    <RoundTabs kind="gsl" @switch="onRoundSwitch" />

    <div class="pkm-card">
      <div class="flex flex-wrap gap-3 items-end">
        <div class="flex-[2] min-w-[220px]">
          <label class="pkm-label">议程 / 轮次标题（同步显示在主屏）</label>
          <input
            :value="active?.name ?? ''"
            class="pkm-input"
            placeholder="例如：议程 1.1"
            @input="onRenameRound"
          />
        </div>
        <div class="flex-1 min-w-[200px]">
          <label class="pkm-label">本议程主题（可选）</label>
          <input
            :value="active?.topic ?? ''"
            class="pkm-input"
            placeholder="例如：波斯尼亚和黑塞哥维那地区局势"
            @input="onEditTopic"
          />
        </div>
      </div>
    </div>

    <div :class="motion.gslPassed ? '' : 'opacity-40 pointer-events-none'">
      <div class="pkm-card text-center">
        <div class="text-[13.5px] font-semibold text-neutral-600 mb-2.5 min-h-[18px]">{{ gslTimer.label }}</div>
        <TimerRing :rem="gslTimer.rem" :total="gslTimer.total" :running="gslTimer.running" />
        <div class="flex gap-2 justify-center mt-3.5 flex-wrap">
          <button class="pkm-btn pkm-btn-primary" @click="startCurrent">开始</button>
          <button class="pkm-btn" @click="timers.pause('gsl')">暂停</button>
          <button class="pkm-btn" @click="timers.reset('gsl')">重置</button>
          <button
            class="btn btn-next"
            :class="awaitingNext ? 'btn-await' : ''"
            :title="awaitingNext ? '当前发言已结束，点击切换到下一位' : ''"
            @click="advance"
          >
            下一个
          </button>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 items-end mb-3.5">
        <select v-model="selectName" class="pkm-select flex-1 min-w-[180px]">
          <option value="">— 从已选席位中选择 —</option>
          <option v-for="s in seats.selectedNames" :key="s.name" :value="s.name">{{ s.label }}</option>
        </select>
        <button class="pkm-btn pkm-btn-primary" @click="addSelected">添加到名单</button>
        <SeatSuggestInput
          v-model="manualName"
          class="flex-1 min-w-[160px]"
          :taken="takenNames"
          @select="addManual"
        />
        <button class="pkm-btn" @click="addManual()">手动添加</button>
        <label class="text-[12px] text-neutral-400 self-center">时长(秒)</label>
        <input v-model.number="duration" type="number" min="10" class="pkm-input !w-20" />
        <button class="pkm-btn pkm-btn-danger" @click="onClearList">清空名单</button>
      </div>
      <div class="mb-3.5">
        <button class="pkm-btn pkm-btn-primary" @click="onFinishRound">✓ 结束本轮 · 开启新名单</button>
      </div>

      <datalist id="seatDatalist">
        <option v-for="s in seats.selectedNames" :key="s.name" :value="s.name" />
      </datalist>

      <div v-if="!active" class="text-center italic text-neutral-400 py-8 bg-neutral-50 border border-dashed border-neutral-300 rounded-lg font-serif">
        暂无发言轮次
      </div>
      <div v-else-if="active.speakers.length === 0" class="text-center italic text-neutral-400 py-8 bg-neutral-50 border border-dashed border-neutral-300 rounded-lg font-serif">
        {{ active.finished ? '本轮已结束，无发言记录' : '主发言名单为空，请在上方添加代表团' }}
      </div>
      <VueDraggable
        v-else
        v-model="speakerList"
        :animation="150"
        handle=".drag-handle"
        class="flex flex-col gap-1.5"
      >
        <div
          v-for="(s, i) in active.speakers"
          :key="s.id"
          class="sp-row"
          :class="{ active: s.id === active.curId, spoken: s.spoken }"
        >
          <span class="drag-handle cursor-grab text-neutral-300 select-none px-1">⠿</span>
          <span class="sp-idx">{{ i + 1 }}</span>
          <span class="flex-1 font-semibold text-[13.5px] truncate">{{ s.name }}</span>
          <span v-if="s.spoken" class="text-[9.5px] font-extrabold text-neutral-400 border border-neutral-200 px-1.5 py-0.5 rounded">已发言</span>
          <template v-if="!active.finished">
            <button class="pkm-btn pkm-btn-sm pkm-btn-primary" @click="speak(s.id)">发言</button>
            <button class="pkm-btn pkm-btn-sm" @click="toggleSpoken(s.id)">{{ s.spoken ? '取消标记' : '标记完成' }}</button>
            <button class="pkm-btn pkm-btn-sm pkm-btn-danger" @click="rounds.removeItem('gsl', s.id)">移除</button>
          </template>
        </div>
      </VueDraggable>
    </div>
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
import { useAgendaStore } from '@/stores/useAgendaStore'
import { useTimerStore } from '@/stores/useTimerStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useMinutesStore } from '@/stores/useMinutesStore'
import { isUnsc } from '@/core/mode'
import { sendCommand } from '@/core/sync'
import type { Round, Speaker } from '@/core/types'

const rounds = useRoundStore()
const motion = useAgendaStore()

/** 当前是否为安理会模式：通用模式下手动判定议程通过与否 */
const unscMode = isUnsc()

/**
 * 手动判定议程是否通过（通用模式）。
 *
 * 通用会议不设议事规则，票数仅供参考，
 * 最终结果由主席根据会场情况决定。
 */
function onSetPassed(passed: boolean): void {
  motion.setGslPassed(passed)
  message.success(passed ? '已标记为通过' : '已标记为未通过')
}
const timers = useTimerStore()
const seats = useSeatsStore()
const minutes = useMinutesStore()
const message = useMessage()

const selectName = ref('')
const manualName = ref('')
const duration = ref(120)

const active = computed<Round | null>(() => rounds.activeGsl)
/** 已在名单中的名称：联想时下沉显示并标记 */
const takenNames = computed(() => (active.value?.speakers ?? []).map((s) => s.name))
const gslTimer = computed(() => timers.timers.gsl)

/**
 * 发言计时已归零、且当前仍停在某位发言人上 → 等待主席切换下一位。
 * 用于高亮「下一个」按钮，提示该推进会议了。
 */
const awaitingNext = computed(() => {
  const r = active.value
  if (!r || !r.curId || r.finished) return false
  const t = gslTimer.value
  return t.total > 0 && t.rem <= 0 && !t.running
})

const sponsor = computed({
  get: () => motion.gslVote.sponsor,
  set: (v: string) => motion.setGslSponsor(v),
})

const voteCells = [
  { key: 'yea' as const, label: '赞成' },
  { key: 'nay' as const, label: '反对' },
  { key: 'abstain' as const, label: '弃权' },
]

/** 议程表决已达可投上限（出席理事国数） */
const gslFull = computed(() => motion.gslVoteTotal >= motion.gslVoteMax)

const voteResult = computed(() => {
  const v = motion.gslVote
  // 安理会模式自动判定；通用模式由主席手动选择
  if (motion.gslPassed) {
    return {
      cls: 'pass',
      badge: '议程通过',
      desc: `${v.sponsor ? `提案国：${v.sponsor} · ` : ''}赞成 ${v.yea} 票 · 反对 ${v.nay} 票 · 议程通过`,
    }
  }
  return {
    cls: 'pending',
    badge: '等待表决',
    desc: unscMode
      ? `${v.sponsor ? `提案国：${v.sponsor} · ` : ''}赞成 ${v.yea} · 反对 ${v.nay} · 弃权 ${v.abstain}`
      : `${v.sponsor ? `提案国：${v.sponsor} · ` : ''}赞成 ${v.yea} · 反对 ${v.nay} · 弃权 ${v.abstain} · 待主席判定`,
  }
})

const speakerList = computed<Speaker[]>({
  get: () => active.value?.speakers ?? [],
  set: (v) => {
    if (active.value) active.value.speakers = v
  },
})

function logSpeech(name: string, dur: number, roundName: string): void {
  minutes.addMinute('speech', `${name} · 正式辩论 发言`, `发言时长 ${dur} 秒（${roundName}）`, {
    speaker: name,
  })
}

/** 下一位未发言者：与主屏「下一位」共用同一条规则（含回绕） */
function findNext(r: Round): Speaker | null {
  return rounds.nextSpeaker(r)
}

function startSpeaker(name: string, dur: number): void {
  const r = active.value
  if (!r) return
  r.dur = dur
  timers.setTotal('gsl', dur)
  timers.setLabel('gsl', `当前发言：${name}`)
  timers.start('gsl')
  logSpeech(name, dur, r.name)
}

/**
 * 当前发言者计时归零：停在这位发言者上，不自动跳到下一位。
 * - 计时已经由 store 置为 rem=0 / running=false（相当于暂停）
 * - 通知主屏播放「发言结束」动画
 * - 主席在控制台点「下一个 / 发言」才切换发言人（走原来的发言动画）
 */
function handleSpeechTimeout(): void {
  const r = active.value
  const cur = r?.speakers.find((x) => x.id === r.curId)
  const name = cur?.name ?? rounds.currentSpeaker(r)?.name ?? ''
  timers.setLabel('gsl', name ? `发言结束：${name}` : '发言时间到')
  if (name) {
    sendCommand('speech-end', {
      name,
      label: '发言时间到',
      hint: '已暂停计时，等待主席切换下一位',
    })
    minutes.addMinute('speech', `${name} · 发言时间到`, '计时归零，已暂停等待主席切换', {
      speaker: name,
    })
  }
  message.info(name ? `${name} 发言时间到，已暂停计时` : '发言时间到，已暂停计时')
}

function advance(): void {
  const r = active.value
  if (!r) {
    message.warning('暂无发言轮次')
    return
  }
  if (r.finished) {
    message.warning('该轮次已结束')
    return
  }
  if (!r.speakers.length) {
    message.warning('发言名单为空')
    return
  }
  const cur = r.speakers.find((x) => x.id === r.curId)
  if (cur) cur.spoken = true
  const next = findNext(r)
  if (next) {
    r.curId = next.id
    startSpeaker(next.name, Math.max(10, Number(duration.value) || 120))
  } else {
    r.curId = null
    timers.pause('gsl')
    timers.setLabel('gsl', '发言名单已全部结束')
    message.info('发言名单已全部结束')
  }
}

/** 开始计时：若尚未指定当前发言者，则自动取名单中第一位未发言者 */
function startCurrent(): void {
  const r = active.value
  /*
   * 议程未通过 / 名单为空时必须拒绝，而不是「照样开始计时」。
   * 原实现把条件写成「不通过就 start」，条件不满足反而启动计时，
   * 等于让议程锁定形同虚设：主屏会出现一个没有任何发言人的倒计时。
   */
  if (!motion.gslPassed) {
    message.warning('议程尚未通过，无法开始正式辩论')
    return
  }
  if (!r || r.finished || !r.speakers.length) {
    message.warning('暂无可用发言轮次')
    return
  }
  if (!r.curId) {
    const next = findNext(r)
    if (!next) {
      message.warning('发言名单已全部结束')
      return
    }
    const dur = Math.max(10, Number(duration.value) || 120)
    r.curId = next.id
    r.dur = dur
    timers.setTotal('gsl', dur)
    timers.setLabel('gsl', `当前发言：${next.name}`)
    logSpeech(next.name, dur, r.name)
    timers.start('gsl')
    return
  }
  timers.start('gsl')
}

function speak(id: string): void {
  const r = active.value
  if (!r || !motion.gslPassed) return
  const s = r.speakers.find((x) => x.id === id)
  if (!s) return
  // 直接点某国「发言」= 换人：上一位视为发言结束，
  // 否则其未发言状态会在名单里留一个「空洞」，导致「下一位」跳回前面的人
  if (r.curId && r.curId !== id) {
    const prev = r.speakers.find((x) => x.id === r.curId)
    if (prev) prev.spoken = true
  }
  r.curId = id
  timers.setLabel('gsl', `当前发言：${s.name}`)
  timers.setTotal('gsl', Math.max(10, Number(duration.value) || 120))
  timers.start('gsl')
  logSpeech(s.name, Math.max(10, Number(duration.value) || 120), r.name)
}

function toggleSpoken(id: string): void {
  const s = active.value?.speakers.find((x) => x.id === id)
  if (s) rounds.setSpoken('gsl', id, !s.spoken)
}

function addSelected(): void {
  if (!motion.gslPassed) {
    message.warning('议程尚未通过')
    return
  }
  if (!selectName.value) {
    message.warning('请先选择席位')
    return
  }
  const r = rounds.addItem('gsl', selectName.value)
  if (!r) {
    message.warning('本轮已结束，请点击「结束本轮」开启新名单')
    return
  }
  message.success(`已添加：${selectName.value}`)
  selectName.value = ''
}

function addManual(name?: string): void {
  if (!motion.gslPassed) {
    message.warning('议程尚未通过')
    return
  }
  const n = (typeof name === 'string' ? name : manualName.value).trim()
  if (!n) return
  const r = rounds.addItem('gsl', n)
  if (!r) {
    message.warning('本轮已结束，请点击「结束本轮」开启新名单')
    return
  }
  manualName.value = ''
}

function onClearList(): void {
  const r = active.value
  if (!r || !r.speakers.length) return
  if (!confirm('确定要清空本轮发言名单吗？')) return
  timers.pause('gsl')
  timers.setLabel('gsl', '当前无发言代表')
  rounds.clearItems('gsl')
}

function onFinishRound(): void {
  const r = active.value
  if (!r) return
  const total = r.speakers.length
  const spoken = r.speakers.filter((s) => s.spoken).length
  const hadVotes = motion.gslVoteTotal > 0
  let msg = `确定要结束「${r.name}」并自动开启新的一轮吗？\n（本轮发言名单将完整留档，不会被删除）`
  if (total > 0) msg += `\n本轮共 ${total} 位，已发言 ${spoken} 位。`
  if (hadVotes) msg += '\n\n开启新轮次后，本轮议程表决票数将自动归零。'
  if (!confirm(msg)) return

  const detail =
    (total > 0 ? `本轮共 ${total} 位，已发言 ${spoken} 位` : '本轮无发言记录') +
    '（已留档）' +
    (hadVotes ? `\n议程表决票数已自动归零（上轮赞成 ${motion.gslVote.yea}）` : '')
  minutes.addMinute('stage', `正式辩论 · ${r.name} 结束`, detail)
  timers.pause('gsl')
  // 结束本轮 → 议程表决归零，新议程重新表决
  if (hadVotes) motion.resetGslVote()
  const nr = rounds.finish('gsl')
  timers.setLabel('gsl', '当前无发言代表')
  message.success(`已留档，自动开启 ${nr.name}${hadVotes ? '（议程表决已归零）' : ''}`)
}

function onResetVote(): void {
  if (!confirm('确定要重置议程表决吗？')) return
  motion.resetGslVote()
  message.success('议程表决已重置')
}

/** 自定义议程 / 轮次标题（同步到主屏与轮次标签） */
function onRenameRound(e: Event): void {
  rounds.setRoundField('gsl', 'name', (e.target as HTMLInputElement).value)
}

function onEditTopic(e: Event): void {
  rounds.setRoundField('gsl', 'topic', (e.target as HTMLInputElement).value)
}

function onRoundSwitch(): void {
  timers.pause('gsl')
  const r = active.value
  if (r) {
    duration.value = r.dur || 120
    timers.setTotal('gsl', r.dur || 120)
  }
  timers.setLabel('gsl', '当前无发言代表')
}

onMounted(() => {
  timers.activeKey = 'gsl'
  const r = active.value
  duration.value = r?.dur || 120
  if (r) timers.setTotal('gsl', r.dur || 120)
  timers.register('gsl', { onEnd: handleSpeechTimeout, onNext: advance })
})

watch(
  () => active.value?.id,
  () => onRoundSwitch()
)
</script>

<style scoped>
.vote-round {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid #d4d4d4;
  background: #fff;
  color: #555;
  font-size: 17px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.18s cubic-bezier(0.4, 0, 0.2, 1);
}
.vote-round:hover {
  background: #f0f0f0;
  color: #262626;
  transform: translateY(-1px);
  box-shadow: 0 4px 14px -4px rgba(0, 0, 0, 0.08);
}
.vote-round:active {
  transform: translateY(0) scale(0.92);
}
.vote-round-disabled,
.vote-round:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.vote-round-disabled:hover,
.vote-round:disabled:hover {
  background: #fff;
  color: #555;
  transform: none;
  box-shadow: none;
}
.result-badge {
  padding: 5px 12px;
  border-radius: 3px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}
.result-badge.pass {
  background: #3a3a3a;
  color: #fff;
}
.result-badge.pending {
  background: #f0f0f0;
  color: #888;
  border: 1px solid #e6e6e6;
}
.sp-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  background: #fff;
  border: 1px solid #e6e6e6;
  border-radius: 5px;
  position: relative;
  transition: all 0.2s;
}
.sp-row:hover {
  border-color: #d4d4d4;
  box-shadow: 0 4px 14px -4px rgba(0, 0, 0, 0.08);
}
.sp-row.active {
  background: rgba(0, 0, 0, 0.04);
  border-color: #aaa;
}
.sp-row.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: #3a3a3a;
  border-radius: 3px 0 0 3px;
}
.sp-row.spoken {
  opacity: 0.45;
}
.sp-idx {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: Georgia, serif;
  font-weight: 700;
  font-size: 13px;
  color: #888;
  flex-shrink: 0;
}
.sp-row.active .sp-idx {
  background: #3a3a3a;
  color: #fff;
}
</style>
