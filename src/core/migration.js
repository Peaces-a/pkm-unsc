import { uid } from './utils';
import { COUNTRY_DATA } from '../data/countries';
import { createDraft, createEmptyState, createRound } from './factory';
export const LEGACY_STORAGE_KEY = 'pkm-unsc-v41';
export const LEGACY_BACKUP_KEY = 'pkm-unsc-v41-backup';
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const asArray = (v) => (Array.isArray(v) ? v : []);
const asString = (v, fallback = '') => typeof v === 'string' ? v : v == null ? fallback : String(v);
const asNumber = (v, fallback = 0) => {
    const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
    return Number.isFinite(n) ? n : fallback;
};
const asBool = (v) => v === true || v === 'true';
function normalizeSeatType(v) {
    return v === 'permanent' || v === 'member' || v === 'observer' || v === 'official' || v === 'other'
        ? v
        : 'member';
}
function normalizeStatus(v) {
    return v === 'present' || v === 'voting' || v === 'absent' ? v : null;
}
function normalizeSeats(raw) {
    const saved = asArray(raw);
    const savedMap = new Map();
    saved.forEach((c) => {
        if (c && typeof c.name === 'string')
            savedMap.set(c.name, c);
    });
    const base = COUNTRY_DATA.map(([name, code]) => {
        const s = savedMap.get(name);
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
            };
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
        };
    });
    const customs = saved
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
    }));
    return base.concat(customs);
}
function normalizeSpeaker(raw) {
    if (!isObject(raw))
        return null;
    const name = asString(raw.name).trim();
    if (!name)
        return null;
    return { id: asString(raw.id) || uid(), name, spoken: asBool(raw.spoken) };
}
function normalizeParticipant(raw) {
    if (!isObject(raw))
        return null;
    const name = asString(raw.name).trim();
    if (!name)
        return null;
    return { id: asString(raw.id) || uid(), name };
}
function normalizeRound(raw, kind, index) {
    const r = isObject(raw) ? raw : {};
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
    });
    base.id = asString(r.id) || base.id;
    base.speakers = asArray(raw && raw.speakers)
        .map(normalizeSpeaker)
        .filter((s) => !!s);
    base.participants = asArray(raw && raw.participants)
        .map(normalizeParticipant)
        .filter((p) => !!p);
    return base;
}
function loadRounds(data, kind) {
    const arr = asArray(kind === 'gsl' ? data.gslRounds : kind === 'mod' ? data.modRounds : data.unmodRounds);
    if (arr.length)
        return arr.map((r, i) => normalizeRound(r, kind, i));
    // 更老版本：单名单散落在 data.gsl / data.modSpeakers / data.unmodList
    const r = createRound(kind, { name: '第 1 轮' });
    if (kind === 'gsl') {
        const legacy = asArray(data.gsl).map(normalizeSpeaker).filter(Boolean);
        r.speakers = legacy;
    }
    else if (kind === 'mod') {
        const legacy = asArray(data.modSpeakers).map(normalizeSpeaker).filter(Boolean);
        r.speakers = legacy;
    }
    else {
        const legacy = asArray(data.unmodList).map(normalizeParticipant).filter(Boolean);
        r.participants = legacy;
    }
    return [r];
}
function normalizeMotion(raw) {
    if (!isObject(raw))
        return null;
    const type = asString(raw.type);
    if (!type)
        return null;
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
    };
}
function normalizeDraft(raw) {
    if (!isObject(raw))
        return null;
    const base = createDraft(1, {
        id: asString(raw.id) || uid(),
        name: asString(raw.name, '决议草案'),
        type: raw.type === 'amendment' ? 'amendment' : 'resolution',
        round: asNumber(raw.round, 1) === 2 ? 2 : 1,
        created: asNumber(raw.created, Date.now()),
        _lv: raw._lv ? true : null,
        _lp: raw._lp ? true : null,
        _lf: raw._lf ? true : null,
        _announced: raw._announced ?? null,
    });
    base.votes = isObject(raw.votes) ? raw.votes : {};
    base.round2Votes = isObject(raw.round2Votes) ? raw.round2Votes : {};
    base.voteOrder = isObject(raw.voteOrder) ? raw.voteOrder : {};
    base.voteOrder2 = isObject(raw.voteOrder2) ? raw.voteOrder2 : {};
    /*
     * 逐条表决字段（2026-12 新增）：旧存档没有这些字段，
     * 一律补成「未选择模式、无条款」，保持原整份表决行为不变。
     */
    base.p5Present = Array.isArray(raw.p5Present)
        ? raw.p5Present.filter((x) => typeof x === 'string')
        : null;
    base.memberPresent = Array.isArray(raw.memberPresent)
        ? raw.memberPresent.filter((x) => typeof x === 'string')
        : null;
    base.voteMode =
        raw.voteMode === 'whole' || raw.voteMode === 'clause' ? raw.voteMode : null;
    base.manualResult =
        raw.manualResult === 'pass' || raw.manualResult === 'fail' || raw.manualResult === 'veto'
            ? raw.manualResult
            : null;
    base.clauses = Array.isArray(raw.clauses)
        ? raw.clauses.map(normalizeClause).filter((c) => !!c)
        : [];
    return base;
}
/** 单条条款的兼容处理：缺字段补默认值，票型非法则丢弃 */
function normalizeClause(raw) {
    if (!isObject(raw))
        return null;
    const votes = {};
    if (isObject(raw.votes)) {
        for (const [k, v] of Object.entries(raw.votes)) {
            if (v === 'yea' || v === 'nay' || v === 'abstain' || v === 'pass')
                votes[k] = v;
        }
    }
    const voteOrder = {};
    if (isObject(raw.voteOrder)) {
        for (const [k, v] of Object.entries(raw.voteOrder))
            voteOrder[k] = asNumber(v);
    }
    return {
        id: asString(raw.id) || uid(),
        index: Math.max(1, Math.round(asNumber(raw.index, 1))),
        text: asString(raw.text),
        votes,
        voteOrder,
        done: !!raw.done,
        manualResult: raw.manualResult === 'pass' || raw.manualResult === 'fail' || raw.manualResult === 'veto'
            ? raw.manualResult
            : null,
    };
}
const MINUTE_TYPES = [
    'speech',
    'motion',
    'draft',
    'rollcall',
    'stage',
    'doc',
    'custom',
];
function normalizeMinute(raw) {
    if (!isObject(raw))
        return null;
    const type = MINUTE_TYPES.includes(raw.type)
        ? raw.type
        : 'custom';
    return {
        id: asString(raw.id) || uid(),
        ts: asNumber(raw.ts, Date.now()),
        type,
        title: asString(raw.title),
        detail: asString(raw.detail),
        meta: isObject(raw.meta) ? raw.meta : null,
    };
}
function normalizeScripts(raw) {
    if (!isObject(raw))
        return { favorites: [], recent: [], custom: [] };
    const favorites = asArray(raw.favorites).filter((v) => typeof v === 'string');
    const recent = asArray(raw.recent).filter((v) => typeof v === 'string');
    const custom = asArray(raw.custom);
    return { favorites, recent, custom };
}
/** 判断原始数据是否为可识别的会议存档（旧版要求 countries 为数组） */
export function isRecognizableSave(raw) {
    return isObject(raw) && Array.isArray(raw.countries);
}
/** 主迁移入口 */
export function migrate(raw) {
    if (!isObject(raw) || !Array.isArray(raw.countries)) {
        return createEmptyState();
    }
    const st = createEmptyState();
    // 委员会名留空时由界面回退为「未命名委员会」，不再默认成安理会
    st.committee = asString(raw.committee);
    st.session = asString(raw.session);
    st.topic = asString(raw.topic);
    // 旧存档没有该字段：若出席理事国已达法定人数，视为已完成点名
    st.rollcallDoneAt = raw.rollcallDoneAt == null ? null : asNumber(raw.rollcallDoneAt);
    st.rollcallDone = asBool(raw.rollcallDone);
    st.countries = normalizeSeats(raw.countries);
    if (!raw.rollcallDone && raw.rollcallDone === undefined) {
        const attended = st.countries.filter((c) => c.selected &&
            (c.type === 'permanent' || c.type === 'member') &&
            (c.status === 'present' || c.status === 'voting')).length;
        st.rollcallDone = attended >= 9;
    }
    const gv = isObject(raw.gslVote) ? raw.gslVote : {};
    st.gslVote = {
        yea: Math.max(0, asNumber(gv.yea)),
        nay: Math.max(0, asNumber(gv.nay)),
        abstain: Math.max(0, asNumber(gv.abstain)),
        passed: asBool(gv.passed),
        sponsor: asString(gv.sponsor),
    };
    st.gslRounds = loadRounds(raw, 'gsl');
    st.modRounds = loadRounds(raw, 'mod');
    st.unmodRounds = loadRounds(raw, 'unmod');
    const pick = (id, rounds) => asString(id) && rounds.some((r) => r.id === id) ? asString(id) : rounds[0].id;
    st.activeGslRoundId = pick(raw.activeGslRoundId, st.gslRounds);
    st.activeModRoundId = pick(raw.activeModRoundId, st.modRounds);
    st.activeUnmodRoundId = pick(raw.activeUnmodRoundId, st.unmodRounds);
    st.motions = asArray(raw.motions)
        .map(normalizeMotion)
        .filter((m) => !!m);
    const rawDrafts = asArray(raw.drafts);
    if (rawDrafts.length) {
        st.drafts = rawDrafts.map(normalizeDraft).filter((d) => !!d);
    }
    else if (isObject(raw.draft)) {
        const d = normalizeDraft(raw.draft);
        st.drafts = d ? [d] : [];
    }
    else {
        st.drafts = [];
    }
    if (st.drafts.length) {
        st.activeDraftId =
            asString(raw.activeDraftId) &&
                st.drafts.some((d) => d.id === asString(raw.activeDraftId))
                ? asString(raw.activeDraftId)
                : st.drafts[0].id;
    }
    else {
        st.activeDraftId = null;
    }
    const am = isObject(raw.activeMotion) ? raw.activeMotion : {};
    const readActive = (v) => isObject(v) && asString(v.type)
        ? { type: asString(v.type), title: asString(v.title), sponsor: asString(v.sponsor) }
        : null;
    st.activeMotion = {
        gsl: readActive(am.gsl),
        mod: readActive(am.mod),
        unmod: readActive(am.unmod),
    };
    st.minutes = asArray(raw.minutes)
        .map(normalizeMinute)
        .filter((m) => !!m);
    st.lastBackupTime = raw.lastBackupTime == null ? null : asNumber(raw.lastBackupTime);
    st._savedAt = typeof raw._savedAt === 'string' ? raw._savedAt : undefined;
    st.scripts = normalizeScripts(raw.scripts);
    return st;
}
/** 读取旧 localStorage（主存档，失败回退备份） */
export function readLegacyLocalStorage() {
    if (typeof localStorage === 'undefined')
        return null;
    try {
        const main = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (main) {
            const parsed = JSON.parse(main);
            if (isRecognizableSave(parsed))
                return migrate(parsed);
        }
        const backup = localStorage.getItem(LEGACY_BACKUP_KEY);
        if (backup) {
            const parsed = JSON.parse(backup);
            if (isRecognizableSave(parsed))
                return migrate(parsed);
        }
    }
    catch {
        /* ignore corrupted storage */
    }
    return null;
}
