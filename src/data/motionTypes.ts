import type { MotionInfo } from '../core/types'

// 迁移自旧版 MOTION_TYPES（9 类）
export const MOTION_TYPES: Record<string, MotionInfo> = {
  "休会": { baseType: "council", threshold: "fixed9", proposer: "理事国代表", target: "非辩论阶段" },
  "改变会议形式为闭门会议": { baseType: "council", threshold: "fixed9", proposer: "理事国代表", target: "闭门会议" },
  "改变会议形式为公开会议": { baseType: "council", threshold: "fixed9", proposer: "理事国代表", target: "公开会议" },
  "结束对当前议程的讨论": { baseType: "council", threshold: "simple", proposer: "理事国代表", target: "非辩论阶段" },
  "推迟对当前议程的讨论": { baseType: "all", threshold: "simple", proposer: "参会代表", target: "独立计时器" },
  "重新点名": { baseType: "all", threshold: "simple", proposer: "参会代表", target: "当前阶段" },
  "有主持核心磋商": { baseType: "all", threshold: "simple", proposer: "参会代表", target: "非正式辩论阶段", view: "mod" },
  "自由辩论": { baseType: "all", threshold: "simple", proposer: "参会代表", target: "非正式辩论阶段", view: "unmod" },
  "回到正式辩论阶段": { baseType: "all", threshold: "simple", proposer: "参会代表", target: "正式辩论阶段", view: "gsl" },
}
