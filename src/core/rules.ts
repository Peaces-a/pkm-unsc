/* ============================================================
 * 安理会议事规则常量
 * ------------------------------------------------------------
 * 这些数字是《联合国安全理事会暂行议事规则》里的硬规则，
 * 散落在多个 store / 视图里就会出现「改了一处漏了另一处」，
 * 而且一旦某处写成 8 或 10，错误极其隐蔽（表决结果只在特定席位组合下才不对）。
 * 统一放在这里，任何规则调整只改这一处。
 * ============================================================ */

/** 法定出席：理事国出席满 9 个会议方能成立 */
export const COUNCIL_QUORUM = 9

/** 实质性问题通过门槛：至少 9 个理事国赞成，且无任何常任理事国反对 */
export const COUNCIL_PASS_VOTES = 9


/* ---------- 按模式切换的判定 ---------- */

import { isUnsc } from './mode'

/** 是否需要 9 票门槛与五常否决（仅安理会模式） */
export function usesCouncilRules(): boolean {
  return isUnsc()
}

/** 法定出席人数：安理会 9，通用模式 1（无门槛） */
export function quorumNeed(): number {
  return isUnsc() ? COUNCIL_QUORUM : 1
}

/**
 * 整份/单条表决结果判定。
 *
 * unsc    ：全投完 → 五常否决优先 → 赞成 ≥ 9 通过
 * general ：全投完 → 赞成 > 反对 通过
 */
export function judgeVote(input: {
  allVoted: boolean
  yea: number
  nay: number
  vetoed: boolean
}): 'pending' | 'pass' | 'fail' | 'veto' {
  if (!input.allVoted) return 'pending'
  if (isUnsc()) {
    if (input.vetoed) return 'veto'
    return input.yea >= COUNCIL_PASS_VOTES ? 'pass' : 'fail'
  }
  return input.yea > input.nay ? 'pass' : 'fail'
}

/** 动议结果判定：安理会按各自门槛，通用模式一律简单多数 */
export function judgeMotion(input: {
  yea: number
  nay: number
  /** 安理会模式下的门槛信息 */
  threshold: 'fixed9' | 'simple'
  need: number
  base: number
}): boolean {
  if (!isUnsc()) return input.yea > input.nay
  if (input.threshold === 'fixed9') return input.yea >= 9
  return input.base > 0 && input.yea >= input.need
}

