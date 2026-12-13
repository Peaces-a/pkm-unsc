/* ============================================================
 * 会议进行态重置
 * ------------------------------------------------------------
 * 点名签到是「本场会议开始」的入口：一旦重新点名，
 * 上一场的议程表决、发言名单、文件投票、纪要继续留着就是错的——
 * 主席会在正式辩论页看到上一场的票数和提案国。
 *
 * 之前只有「重置会议」（整站清空）和「结束本轮」会清局部状态，
 * 点名完成这条最常见的路径完全没有清理，所以两场会议之间会串。
 * ============================================================ */
import type { AppState } from './types'
import { createDraft, createRound } from './factory'

/**
 * 清空「会议进行态」，保留会议基础信息（委员会 / 会期 / 议题 / 席位 / 话术）。
 *
 * 保留项：committee、session、topic、countries、scripts
 * 清空项：议程表决、发言轮次、动议、文件表决、草案、纪要、结果广播
 */
/**
 * 重置会议进行态。
 *
 * @param state 会议状态
 * @param onSideEffects 可选：清理不在 AppState 里的运行态
 *        （计时器、投屏看板等）。由调用方注入，避免 core 反向依赖 stores。
 */
export function resetMeetingProgress(
  state: AppState,
  onSideEffects?: () => void
): void {
  // 议程表决：票数与提案国一并归零，否则正式辩论页会显示上一场的结果
  state.gslVote = { yea: 0, nay: 0, abstain: 0, passed: false, sponsor: '' }

  // 发言轮次：回到各自「第 1 轮」空白名单
  const gsl = createRound('gsl', { name: '第 1 轮' })
  const mod = createRound('mod', { name: '第 1 轮' })
  const unmod = createRound('unmod', { name: '第 1 轮' })
  state.gslRounds = [gsl]
  state.activeGslRoundId = gsl.id
  state.modRounds = [mod]
  state.activeModRoundId = mod.id
  state.unmodRounds = [unmod]
  state.activeUnmodRoundId = unmod.id

  // 动议与文件表决
  state.motions = []
  const draft = createDraft(1)
  state.drafts = [draft]
  state.activeDraftId = draft.id
  state.activeMotion = { gsl: null, mod: null, unmod: null }

  // 会议纪要属于「本场会议」，重新开始就该是空的
  state.minutes = []

  // 计时器、投屏看板等运行态由调用方清理
  onSideEffects?.()
}

/**
 * 是否还有值得保留的「会议进行态」。
 * 用于点名完成时判断要不要询问主席（有内容才提示，空会议直接清）。
 */
export function hasMeetingProgress(state: AppState): boolean {
  const v = state.gslVote
  if (v.yea || v.nay || v.abstain || v.sponsor) return true
  if (state.motions.length) return true
  if (state.minutes.length) return true
  const rounds = [...state.gslRounds, ...state.modRounds, ...state.unmodRounds]
  if (rounds.some((r) => r.speakers.length || r.participants.length)) return true
  const hasVotes = state.drafts.some(
    (d) =>
      Object.keys(d.votes).length > 0 ||
      Object.keys(d.round2Votes).length > 0 ||
      (d.clauses ?? []).some((c) => Object.keys(c.votes).length > 0)
  )
  return hasVotes
}