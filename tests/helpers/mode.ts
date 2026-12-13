/* ============================================================
 * 测试辅助：会议模式
 * ------------------------------------------------------------
 * 合并后同一套代码支持两种模式，判定逻辑随模式变化。
 * 需要「简单多数」语义的用例，必须先切到通用模式；
 * 需要「9 票 + 五常否决」语义的用例，切回安理会模式。
 * ============================================================ */
import { writeMode, type MeetingMode } from '@/core/mode'

/** 设置当前测试的会议模式 */
export function setMode(mode: MeetingMode): void {
  writeMode(mode)
}

/** 切到安理会模式（9 票门槛 + 五常否决） */
export function useUnscMode(): void {
  writeMode('unsc')
}

/** 切到通用模式（简单多数，无规则） */
export function useGeneralMode(): void {
  writeMode('general')
}
