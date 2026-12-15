/* ============================================================
 * 状态对象工厂（迁移自旧版 makeDefaultCountries / makeRound / newDraft）
 * ============================================================ */
import type {
  AppState,
  Draft,
  Motion,
  Round,
  RoundKind,
  Seat,
  SeatType,
} from './types'
import { uid } from './utils'
import { COUNTRY_DATA } from '../data/countries'
import { DEFAULT_SEATS } from '../data/defaultSeats'

/** 会议初始席位（由国家库生成；仅本模块初始化用） */
function createDefaultSeats(): Seat[] {
  return COUNTRY_DATA.map(([name, code]) => ({
    id: uid(),
    name,
    code,
    type: (DEFAULT_SEATS[name] ?? 'member') as SeatType,
    selected: !!DEFAULT_SEATS[name],
    status: null,
    late: false,
    custom: false,
  }))
}

export function createSeat(
  name: string,
  type: SeatType,
  code = '',
  selected = true
): Seat {
  return { id: uid(), name, code, type, selected, status: null, late: false, custom: true }
}

export function createRound(kind: RoundKind, opts: Partial<Round> = {}): Round {
  return {
    id: uid(),
    name: opts.name ?? '第 1 轮',
    topic: opts.topic ?? '',
    sponsor: opts.sponsor ?? '',
    dur: opts.dur ?? (kind === 'gsl' ? 120 : 60),
    per: opts.per ?? 60,
    total: opts.total ?? 600,
    speakers: opts.speakers ? opts.speakers.map((s) => ({ ...s })) : [],
    participants: opts.participants ? opts.participants.map((p) => ({ ...p })) : [],
    curId: opts.curId ?? null,
    created: opts.created ?? Date.now(),
    finished: opts.finished ?? false,
    finishedAt: opts.finishedAt ?? null,
    motionId: opts.motionId ?? null,
  }
}

export function createDraft(index = 1, overrides: Partial<Draft> = {}): Draft {
  return {
    id: uid(),
    name: `决议草案 ${index}`,
    type: 'resolution',
    round: 1,
    votes: {},
    round2Votes: {},
    voteOrder: {},
    voteOrder2: {},
    p5Present: null,
    memberPresent: null,
    voteMode: null,
    clauses: [],
    manualResult: null,
    _lv: null,
    _lp: null,
    _lf: null,
    _rk: null,
    _announced: null,
    created: Date.now(),
    ...overrides,
  }
}

export function createMotion(overrides: Partial<Motion> = {}): Motion {
  return {
    id: uid(),
    type: '有主持核心磋商',
    title: '',
    sponsor: '',
    yea: 0,
    nay: 0,
    abstain: 0,
    totalSec: 600,
    perSec: 60,
    ...overrides,
  }
}

export function createEmptyState(): AppState {
  const gsl = createRound('gsl', { name: '第 1 轮' })
  const mod = createRound('mod', { name: '第 1 轮' })
  const unmod = createRound('unmod', { name: '第 1 轮' })
  const draft = createDraft(1)
  return {
    version: 2,
    committee: '',
    session: '',
    topic: '',
    rollcallDone: false,
    rollcallDoneAt: null,
    countries: createDefaultSeats(),
    gslVote: { yea: 0, nay: 0, abstain: 0, passed: false, sponsor: '' },
    gslRounds: [gsl],
    activeGslRoundId: gsl.id,
    modRounds: [mod],
    activeModRoundId: mod.id,
    unmodRounds: [unmod],
    activeUnmodRoundId: unmod.id,
    motions: [],
    drafts: [draft],
    activeDraftId: draft.id,
    activeMotion: { gsl: null, mod: null, unmod: null },
    minutes: [],
    lastBackupTime: null,
    scripts: { favorites: [], recent: [], custom: [] },
  }
}


