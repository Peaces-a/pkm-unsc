/* ============================================================
 * PKMUN · 通用会议主持系统 —— 核心数据模型
 * 兼容旧版 ST 结构（见 migration.ts）
 * ============================================================ */

/* ---------- 席位 ---------- */
export type SeatType = 'permanent' | 'member' | 'observer' | 'official' | 'other'
export type AttendStatus = 'present' | 'voting' | 'absent' | null

export interface Seat {
  id: string
  name: string
  /** flagcdn 国家码；自定义 / 联合国官员席位为空字符串（渲染时统一回退联合国旗） */
  code: string
  type: SeatType
  selected: boolean
  status: AttendStatus
  late: boolean
  custom: boolean
}

/* ---------- 轮次（正式辩论 / 有主持 / 自由辩论） ---------- */
export type RoundKind = 'gsl' | 'mod' | 'unmod'

export interface Speaker {
  id: string
  name: string
  spoken: boolean
}

export interface Participant {
  id: string
  name: string
}

export interface Round {
  id: string
  name: string
  topic: string
  sponsor: string
  /** gsl 单人发言时长（秒） */
  dur: number
  /** mod 单人发言时长（秒） */
  per: number
  /** mod / unmod 总时长（秒） */
  total: number
  speakers: Speaker[]
  participants: Participant[]
  curId: string | null
  created: number
  finished: boolean
  finishedAt: number | null
  motionId: string | null
}

/* ---------- 动议 ----------
 * 安理会模式（unsc）下使用完整动议功能；
 * 通用模式（general）不显示「动议与表决」页，但类型保留以兼容旧存档。 */
/** 动议类型元信息 */
export interface MotionInfo {
  baseType: 'council' | 'all'
  threshold: 'fixed9' | 'simple'
  proposer: string
  target: string
  view?: RoundKind
}

export interface Motion {
  id: string
  type: string
  title: string
  sponsor: string
  yea: number
  nay: number
  abstain: number
  totalSec: number
  perSec: number
}

/* ---------- 文件表决 ---------- */
export type DraftVote = 'yea' | 'nay' | 'abstain' | 'pass'
export type DraftStatus = 'pending' | 'pass' | 'fail' | 'veto'

export interface Draft {
  id: string
  name: string
  type: 'resolution' | 'amendment'
  round: 1 | 2
  votes: Record<string, DraftVote>
  round2Votes: Record<string, DraftVote>
  voteOrder: Record<string, number>
  voteOrder2: Record<string, number>
  /**
   * 本次表决开始时点名的常任理事国（null = 尚未点名，按全体常任处理）。
   * 未点名的常任理事国不参与本次投票，也不出现在投票选项中。
   */
  p5Present?: string[] | null

  /**
   * 本次表决出席的非常任理事国（与 p5Present 一起构成完整点名名单）。
   * null = 尚未点名。用于逐条表决时判定谁有投票权。
   */
  memberPresent?: string[] | null

  /**
   * 表决模式：null = 还没选；'whole' = 整份表决（原有流程）；
   * 'clause' = 逐条表决（先选条款，再逐条投）。
   */
  voteMode?: DraftVoteMode | null

  /** 逐条表决的条款列表（仅 voteMode === 'clause' 时使用） */
  clauses?: DraftClause[]

  /**
   * 主席手动判定的结果（通用模式用）。
   * null / undefined = 尚未判定；'pass' / 'fail' / 'veto' = 已宣布。
   * 通用模式不设规则，票数只做记录，最终结果由这里决定。
   */
  manualResult?: DraftStatus | null
  /** 旧版纪要去重标记，保留兼容 */
  _lv: boolean | null
  _lp: boolean | null
  _lf: boolean | null
  /**
   * 上一次已记录到纪要的「结果指纹」（状态 + 票数）。
   * 只有指纹变化时才允许重写纪要，防止改正一票就多出一条互相矛盾的结论。
   */
  _rk?: string | null
  _announced?: DraftStatus | null
  created: number
}

/* ---------- 逐条表决 ---------- */

/** 表决模式：整份 / 逐条 */
export type DraftVoteMode = 'whole' | 'clause'

/** 单条条款的表决结果 */
export type ClauseStatus = 'pending' | 'pass' | 'fail' | 'veto'

/** 逐条表决中的一条（决议草案第 N 条） */
export interface DraftClause {
  id: string
  /** 条款序号，从 1 开始 */
  index: number
  /** 条款正文（可留空，仅按序号表决） */
  text: string
  /** 本条的表决记录，键为国家名 */
  votes: Record<string, DraftVote>
  /** 投票先后顺序，用于「已投后置」排序 */
  voteOrder: Record<string, number>
  /** 是否已被主席确认完成（确认后自动进入下一条） */
  done: boolean
  /**
   * 主席手动判定的单条结果（通用模式用）。
   * null / undefined = 尚未判定。
   */
  manualResult?: ClauseStatus | null
}

/* ---------- 会议纪要 ---------- */
export type MinuteType =
  | 'speech'
  | 'motion'
  | 'draft'
  | 'rollcall'
  | 'stage'
  | 'doc'
  | 'custom'

export interface MinuteMeta {
  speaker?: string
  status?: DraftStatus
  [key: string]: unknown
}

export interface Minute {
  id: string
  ts: number
  type: MinuteType
  title: string
  detail: string
  meta: MinuteMeta | null
}

/* ---------- 主席话术 ---------- */
export type ScriptCategory =
  | 'rollcall'
  | 'gsl-vote'
  | 'gsl-speech'
  | 'mod'
  | 'unmod'
  | 'motion'
  | 'draft'
  | 'common'

export interface ScriptItem {
  id: string
  category: ScriptCategory
  title: string
  tags: string[]
  lines: string[]
  variables: string[]
  favorite?: boolean
  lastUsedAt?: number
}

/* ---------- 议程表决 ---------- */
export interface GslVote {
  yea: number
  nay: number
  abstain: number
  passed: boolean
  sponsor: string
}

/* ---------- 计时器 ---------- */
/** mod-total：有主持核心磋商的「总时长」倒计时（独立于单人发言计时） */
export type TimerKey = 'gsl' | 'mod' | 'mod-total' | 'unmod' | 'free'

export interface TimerState {
  key: TimerKey
  total: number
  rem: number
  running: boolean
  endTime: number
  label: string
}

/* ---------- 当前动议快照 ---------- */
export interface ActiveMotion {
  type: string
  title: string
  sponsor: string
}

/* ---------- 全局持久化状态 ---------- */
export interface AppState {
  version: 2
  committee: string
  session: string
  topic: string
  /** 是否已完成点名签到（未完成时会议控制相关功能全部锁定） */
  rollcallDone: boolean
  rollcallDoneAt: number | null
  countries: Seat[]
  gslVote: GslVote
  gslRounds: Round[]
  activeGslRoundId: string | null
  modRounds: Round[]
  activeModRoundId: string | null
  unmodRounds: Round[]
  activeUnmodRoundId: string | null
  motions: Motion[]
  drafts: Draft[]
  activeDraftId: string | null
  activeMotion: {
    gsl: ActiveMotion | null
    mod: ActiveMotion | null
    unmod: ActiveMotion | null
  }
  minutes: Minute[]
  lastBackupTime: number | null
  _savedAt?: string
  scripts: {
    favorites: string[]
    recent: string[]
    custom: ScriptItem[]
  }
}

/* ---------- 主副屏同步消息 ---------- */
export type SyncMessage =
  | { type: 'state:full'; payload: AppState; sender: string; ts: number }
  | { type: 'state:patch'; payload: Partial<AppState>; sender: string; ts: number }
  | { type: 'timer:update'; payload: TimerState; sender: string; ts: number }
  | {
      type: 'announce:result'
      payload: { status: DraftStatus; name: string }
      sender: string
      ts: number
    }
  | { type: 'command'; payload: { action: string; args?: unknown }; sender: string; ts: number }
  | { type: 'view:change'; payload: { view: string }; sender: string; ts: number }

export type SyncMessageType = SyncMessage['type']
