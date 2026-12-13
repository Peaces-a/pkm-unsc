import { isUnsc } from '../core/mode'

/**
 * 会议控制功能的前置条件：必须先完成点名签到。
 * 未完成点名时，以下页面全部锁定（不可进入 / 不可操作）。
 */
export const GATED_SEGMENTS = new Set(['gsl', 'mod', 'unmod', 'draft', 'timer'])

/** 「动议与表决」仅在安理会模式下存在，故单独判断 */
export const GATED_OPTIONAL = new Set(['motion'])

export function isGatedRoute(path: string): boolean {
  const clean = path.split('?')[0].split('#')[0]
  const seg = clean.split('/').filter(Boolean).pop() ?? ''
  return GATED_SEGMENTS.has(seg) || (GATED_OPTIONAL.has(seg) && isUnsc())
}
