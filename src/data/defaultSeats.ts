import type { SeatType } from '../core/types'

// 「安理会 15 席」预设模板（迁移自旧版 DEFAULT_SEATS）
// 通用会议系统里它是一个可选的便捷模板，不是强制初始状态
export const DEFAULT_SEATS: Record<string, SeatType> = {
  "中国": "permanent",
  "美国": "permanent",
  "俄罗斯": "permanent",
  "英国": "permanent",
  "法国": "permanent",
  "日本": "member",
  "德国": "member",
  "印度": "member",
  "巴西": "member",
  "南非": "member",
  "埃及": "member",
  "尼日利亚": "member",
  "肯尼亚": "member",
  "加拿大": "member",
  "澳大利亚": "member",
}
