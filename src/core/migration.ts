/* ============================================================
 * 旧数据迁移：任意版本 JSON / localStorage → AppState
 * 兼容旧版 localStorage key `pkm-unsc-v41`
 * ============================================================ */
import type {
  AppState,
  AttendStatus,
  Draft,
  DraftClause,
  DraftStatus,
  DraftVote,
  Minute,
  MinuteType,
  Motion,
  Round,
  RoundKind,
  Seat,
  SeatType,
  ScriptItem,
} from './types'
import { uid } from './utils'
import { COUNTRY_DATA } from '../data/countries'
import { createDraft, createEmptyState, createRound } from './factory'

export const LEGACY_STORAGE_KEY = 'pkm-unsc-v41'
export const LEGACY_BACKUP_KEY = 'pkm-unsc-v41-backup'

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)

const asArray = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])

const asString = (v: unknown, fallback = ''): string =>
  typeof v === 'string' ? v : v == null ? fallback : String(v)

const asNumber = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return Number.isFinite(n) ? n : fallback
}

const asBool = (v: unknown): boolean => v === true || v === 'true'

function normalizeSeatType(v: unknown): SeatType {
  return v === 'permanent' || v === 'member' || v === 'observer' || v === 'official' || v === 'other'
    ? v
    : 'member'
}

function normalizeStatus(v: unknown): AttendStatus {
  return v === 'present' || v === 'voting' || v === 'absent' ? v : null
}

function normalizeSeats(raw: unknown): Seat[] {
  const saved = asArray<Record<string, unknown>>(raw)
  const savedMap = new Map<string, Record<string, unknown>>()
  saved.forEach((c) => {
    if (c && typeof c.name === 'string') savedMap.set(c.name, c)
  })

  const base: Seat[] = COUNTRY_DATA.map(([name, code]) => {
    const s = savedMap.get(name)
    if (s) {
      return {
        id: uid(),
        name,
        code: asString(s.code, code),
        type: normalizeSeatType(s.type),
        selected: asBool(s.selected),
        status: normalizeStatus(s.status),
        late: asBool(s.late),
        custom: false,
      }
    }
    return {
      id: uid(),
      name,
      code,
      type: 'member',
      selected: false,
      status: null,
      late: false,
      custom: false,
    }
  })

  const customs: Seat[] = saved
    .filter((c) => asBool(c.custom))
    .map((c) => ({
      id: uid(),
      name: asString(c.name),
      code: asString(c.code, ''),
      type: normalizeSeatType(c.type ?? 'observer'),
      selected: asBool(c.selected),
      status: normalizeStatus(c.status),
      late: asBool(c.late),
      custom: true,
    }))

  return base.concat(customs)
}

function normalizeSpeaker(raw: unknown): { id: string; name: string; spoken: boolean } | null {
  if (!isObject(raw)) return null
  const name = asString(raw.name).trim()
  if (!name) return null
  return { id: asString(raw.id) || uid(), name, spoken: asBool(raw.spoken) }
}

function normalizeParticipant(raw: unknown): { id: string; name: string } | null {
  if (!isObject(raw)) return null
  const name = asString(raw.name).trim()
  if (!name) return null
  return { id: asString(raw.id) || uid(), name }
}

function normalizeRound(raw: unknown, kind: RoundKind, index: number): Round {
  const r = isObject(raw) ? raw : {}
  const base = createRound(kind, {
    name: asString(r.name, `第 ${index + 1} 轮`),
    topic: asString(r.topic),
    sponsor: asString(r.sponsor),
    dur: asNumber(r.dur, kind === 'gsl' ? 120 : 60),
    per: asNumber(r.per, 60),
    total: asNumber(r.total, 600),
    curId: r.curId ? asString(r.curId) : null,
    created: asNumber(r.created, Date.now()),
    finished: asBool(r.finished),
    finishedAt: r.finishedAt == null ? null : asNumber(r.finishedAt),
    motionId: r.motionId ? asString(r.motionId) : null,
  })
  base.id = asString(r.id) || base.id
  base.speakers = asArray(raw && (raw as Round).speakers)
    .map(normalizeSpeaker)
    .filter((s): s is { id: string; name: string; spoken: boolean } => !!s)
  base.participants = asArray(raw && (raw as Round).participants)
    .map(normalizeParticipant)
    .filter((p): p is { id: string; name: string } => !!p)
  return base
}

function loadRounds(data: Record<string, unknown>, kind: RoundKind): Round[] {
  const arr = asArray<unknown>(
    kind === 'gsl' ? data.gslRounds : kind === 'mod' ? data.modRounds : data.unmodRounds
  )
  if (arr.length) return arr.map((r, i) => normalizeRound(r, kind, i))

  // 更老版本：单名单散落在 data.gsl / data.modSpeakers / data.unmodList
  const r = createRound(kind, { name: '第 1 轮' })
  if (kind === 'gsl') {
    const legacy = asArray<unknown>(data.gsl).map(normalizeSpeaker).filter(Boolean)
    r.speakers = legacy as Round['speakers']
  } else if (kind === 'mod') {
    const legacy = asArray<unknown>(data.modSpeakers).map(normalizeSpeaker).filter(Boolean)
    r.speakers = legacy as Round['speakers']
  } else {
    const legacy = asArray<unknown>(data.unmodList).map(normalizeParticipant).filter(Boolean)
    r.participants = legacy as Round['participants']
  }
  return [r]
}

function normalizeMotion(raw: unknown): Motion | null {
  if (!isObject(raw)) return null
  const type = asString(raw.type)
  if (!type) return null
  return {
    id: asString(raw.id) || uid(),
    type,
    title: asString(raw.title),
    sponsor: asString(raw.sponsor),
    yea: Math.max(0, asNumber(raw.yea)),
    nay: Math.max(0, asNumber(raw.nay)),
    abstain: Math.max(0, asNumber(raw.abstain)),
    totalSec: Math.max(1, asNumber(raw.totalSec, 600)),
    perSec: Math.max(1, asNumber(raw.perSec, 60)),
  }
}

function normalizeDraft(raw: unknown): Draft | null {
  if (!isObject(raw)) return null
  const base = createDraft(1, {
    id: asString(raw.id) || uid(),
    name: asString(raw.name, '决议草案'),
    type: raw.type === 'amendment' ? 'amendment' : 'resolution',
    round: asNumber(raw.round, 1) === 2 ? 2 : 1,
    created: asNumber(raw.created, Date.now()),
    _lv: raw._lv ? true : null,
    _lp: raw._lp ? true : null,
    _lf: raw._lf ? true : null,
    _announced: (raw._announced as DraftStatus) ?? null,
  })
  base.votes = isObject(raw.votes) ? (raw.votes as Draft['votes']) : {}
  base.round2Votes = isObject(raw.round2Votes) ? (raw.round2Votes as Draft['votes']) : {}
  base.voteOrder = isObject(raw.voteOrder) ? (raw.voteOrder as Draft['voteOrder']) : {}
  base.voteOrder2 = isObject(raw.voteOrder2) ? (raw.voteOrder2 as Draft['voteOrder']) : {}
  /*
   * 逐条表决字段（2026-12 新增）：旧存档没有这些字段，
   * 一律补成「未选择模式、无条款」，保持原整份表决行为不变。
   */
  base.p5Present = Array.isArray(raw.p5Present)
    ? (raw.p5Present as unknown[]).filter((x): x is string => typeof x === 'string')
    : null
  base.memberPresent = Array.isArray(raw.memberPresent)
    ? (raw.memberPresent as unknown[]).filter((x): x is string => typeof x === 'string')
    : null
  base.voteMode =
    raw.voteMode === 'whole' || raw.voteMode === 'clause' ? raw.voteMode : null
  base.manualResult =
    raw.manualResult === 'pass' || raw.manualResult === 'fail' || raw.manualResult === 'veto'
      ? raw.manualResult
      : null
  base.clauses = Array.isArray(raw.clauses)
    ? (raw.clauses as unknown[]).map(normalizeClause).filter((c): c is DraftClause => !!c)
    : []
  return base
}

/** 单条条款的兼容处理：缺字段补默认值，票型非法则丢弃 */
function normalizeClause(raw: unknown): DraftClause | null {
  if (!isObject(raw)) return null
  const votes: Record<string, DraftVote> = {}
  if (isObject(raw.votes)) {
    for (const [k, v] of Object.entries(raw.votes)) {
      if (v === 'yea' || v === 'nay' || v === 'abstain' || v === 'pass') votes[k] = v
    }
  }
  const voteOrder: Record<string, number> = {}
  if (isObject(raw.voteOrder)) {
    for (const [k, v] of Object.entries(raw.voteOrder)) voteOrder[k] = asNumber(v)
  }
  return {
    id: asString(raw.id) || uid(),
    index: Math.max(1, Math.round(asNumber(raw.index, 1))),
    text: asString(raw.text),
    votes,
    voteOrder,
    done: !!raw.done,
    manualResult:
      raw.manualResult === 'pass' || raw.manualResult === 'fail' || raw.manualResult === 'veto'
        ? raw.manualResult
        : null,
  }
}

const MINUTE_TYPES: MinuteType[] = [
  'speech',
  'motion',
  'draft',
  'rollcall',
  'stage',
  'doc',
  'custom',
]

function normalizeMinute(raw: unknown): Minute | null {
  if (!isObject(raw)) return null
  const type = MINUTE_TYPES.includes(raw.type as MinuteType)
    ? (raw.type as MinuteType)
    : 'custom'
  return {
    id: asString(raw.id) || uid(),
    ts: asNumber(raw.ts, Date.now()),
    type,
    title: asString(raw.title),
    detail: asString(raw.detail),
    meta: isObject(raw.meta) ? (raw.meta as Minute['meta']) : null,
  }
}

export function normalizeScripts(raw: unknown): AppState['scripts'] {
  if (!isObject(raw)) return { favorites: [], recent: [], custom: [] }
  const favorites = asArray<unknown>(raw.favorites).filter((v): v is string => typeof v === 'string')
  const recent = asArray<unknown>(raw.recent).filter((v): v is string => typeof v === 'string')
  const custom = asArray<unknown>(raw.custom).filter((item): item is ScriptItem =>
    isObject(item) && typeof item.id === 'string' && typeof item.title === 'string' &&
    typeof item.category === 'string' &&
    [item.lines, item.tags, item.variables].every((list) =>
      Array.isArray(list) && list.every((entry) => typeof entry === 'string'))
  )
  return { favorites, recent, custom }
}

/** 判断原始数据是否为可识别的会议存档（旧版要求 countries 为数组） */
export function isRecognizableSave(raw: unknown): boolean {
  return isObject(raw) && Array.isArray(raw.countries)
}

/** 主迁移入口 */
export function migrate(raw: unknown): AppState {
  if (!isObject(raw) || !Array.isArray(raw.countries)) {
    return createEmptyState()
  }

  const st = createEmptyState()

  // 委员会名留空时由界面回退为「未命名委员会」，不再默认成安理会
  st.committee = asString(raw.committee)
  st.session = asString(raw.session)
  st.topic = asString(raw.topic)
  // 旧存档没有该字段：若出席理事国已达法定人数，视为已完成点名
  st.rollcallDoneAt = raw.rollcallDoneAt == null ? null : asNumber(raw.rollcallDoneAt)
  st.rollcallDone = asBool(raw.rollcallDone)
  st.countries = normalizeSeats(raw.countries)
  if (!raw.rollcallDone && raw.rollcallDone === undefined) {
    const attended = st.countries.filter(
      (c) =>
        c.selected &&
        (c.type === 'permanent' || c.type === 'member') &&
        (c.status === 'present' || c.status === 'voting')
    ).length
    st.rollcallDone = attended >= 9
  }

  const gv = isObject(raw.gslVote) ? raw.gslVote : {}
  st.gslVote = {
    yea: Math.max(0, asNumber(gv.yea)),
    nay: Math.max(0, asNumber(gv.nay)),
    abstain: Math.max(0, asNumber(gv.abstain)),
    passed: asBool(gv.passed),
    sponsor: asString(gv.sponsor),
  }

  st.gslRounds = loadRounds(raw, 'gsl')
  st.modRounds = loadRounds(raw, 'mod')
  st.unmodRounds = loadRounds(raw, 'unmod')
  const pick = (id: unknown, rounds: Round[]) =>
    asString(id) && rounds.some((r) => r.id === id) ? asString(id) : rounds[0].id
  st.activeGslRoundId = pick(raw.activeGslRoundId, st.gslRounds)
  st.activeModRoundId = pick(raw.activeModRoundId, st.modRounds)
  st.activeUnmodRoundId = pick(raw.activeUnmodRoundId, st.unmodRounds)

  st.motions = asArray<unknown>(raw.motions)
    .map(normalizeMotion)
    .filter((m): m is Motion => !!m)

  const rawDrafts = asArray<unknown>(raw.drafts)
  if (rawDrafts.length) {
    st.drafts = rawDrafts.map(normalizeDraft).filter((d): d is Draft => !!d)
  } else if (isObject(raw.draft)) {
    const d = normalizeDraft(raw.draft)
    st.drafts = d ? [d] : []
  } else {
    st.drafts = []
  }
  if (st.drafts.length) {
    st.activeDraftId =
      asString(raw.activeDraftId) &&
      st.drafts.some((d) => d.id === asString(raw.activeDraftId))
        ? asString(raw.activeDraftId)
        : st.drafts[0].id
  } else {
    st.activeDraftId = null
  }

  const am = isObject(raw.activeMotion) ? raw.activeMotion : {}
  const readActive = (v: unknown): AppState['activeMotion']['gsl'] =>
    isObject(v) && asString(v.type)
      ? { type: asString(v.type), title: asString(v.title), sponsor: asString(v.sponsor) }
      : null
  st.activeMotion = {
    gsl: readActive(am.gsl),
    mod: readActive(am.mod),
    unmod: readActive(am.unmod),
  }

  st.minutes = asArray<unknown>(raw.minutes)
    .map(normalizeMinute)
    .filter((m): m is Minute => !!m)

  st.lastBackupTime = raw.lastBackupTime == null ? null : asNumber(raw.lastBackupTime)
  st._savedAt = typeof raw._savedAt === 'string' ? raw._savedAt : undefined
  st.scripts = normalizeScripts(raw.scripts)

  return st
}

/** 读取旧 localStorage（主存档，失败回退备份） */
export function readLegacyLocalStorage(): AppState | null {
  if (typeof localStorage === 'undefined') return null
  for (const key of [LEGACY_STORAGE_KEY, LEGACY_BACKUP_KEY]) {
    try {
      const candidate = localStorage.getItem(key)
      if (!candidate) continue
      const parsed = JSON.parse(candidate)
      if (isRecognizableSave(parsed)) return migrate(parsed)
    } catch {
      /* 继续尝试下一份镜像 */
    }
  }
  return null
}
