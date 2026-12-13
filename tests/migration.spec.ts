import { describe, expect, it } from 'vitest'
import { isRecognizableSave, migrate } from '@/core/migration'

/** 旧版 v41 存档（含自定义席位 / 轮次 / 动议 / 文件 / 纪要） */
const legacyV41 = {
  committee: '测试安理会',
  session: '第一会期',
  topic: '测试议题',
  countries: [
    { name: '中国', code: 'cn', type: 'permanent', selected: true, status: 'present', late: false },
    { name: '美国', code: 'us', type: 'permanent', selected: true, status: null, late: true },
    { name: '自定义国', code: '', type: 'observer', selected: true, status: null, late: false, custom: true },
  ],
  gslVote: { yea: 10, nay: 1, abstain: 2, passed: true, sponsor: '美国代表团' },
  gslRounds: [
    {
      id: 'g1',
      name: '第 1 轮',
      topic: '议程一',
      sponsor: '中国',
      dur: 120,
      per: 60,
      total: 600,
      speakers: [{ id: 's1', name: '美国', spoken: true }],
      participants: [],
      curId: 's1',
      created: 1,
      finished: true,
      finishedAt: 2,
      motionId: null,
    },
  ],
  activeGslRoundId: 'g1',
  modRounds: [],
  activeModRoundId: null,
  unmodRounds: [],
  activeUnmodRoundId: null,
  motions: [
    { id: 'm1', type: '休会', title: '休会五小时', sponsor: '法国', yea: 9, nay: 0, abstain: 1, totalSec: 600, perSec: 60 },
  ],
  drafts: [
    {
      id: 'd1',
      name: '决议草案 1.1',
      type: 'resolution',
      round: 1,
      votes: { 中国: 'yea', 美国: 'nay' },
      round2Votes: {},
      voteOrder: { 中国: 1, 美国: 2 },
      voteOrder2: {},
      _lv: null,
      _lp: null,
      _lf: null,
      created: 3,
    },
  ],
  activeDraftId: 'd1',
  activeMotion: { gsl: null, mod: null, unmod: null },
  minutes: [
    { id: 'mi1', ts: 1000, type: 'speech', title: '美国 · 正式辩论 发言', detail: '', meta: { speaker: '美国' } },
  ],
  lastBackupTime: null,
  _savedAt: '2024-01-01T00:00:00.000Z',
}

describe('migrate · 旧版 JSON 兼容', () => {
  it('识别合法存档', () => {
    expect(isRecognizableSave(legacyV41)).toBe(true)
    expect(isRecognizableSave({ foo: 1 })).toBe(false)
    expect(isRecognizableSave(null)).toBe(false)
  })

  it('基础字段与席位迁移（197 基础 + 自定义）', () => {
    const st = migrate(legacyV41)
    expect(st.version).toBe(2)
    expect(st.committee).toBe('测试安理会')
    expect(st.session).toBe('第一会期')
    expect(st.topic).toBe('测试议题')
    expect(st.countries.length).toBe(198)

    const cn = st.countries.find((c) => c.name === '中国')
    expect(cn?.selected).toBe(true)
    expect(cn?.type).toBe('permanent')
    expect(cn?.status).toBe('present')

    const us = st.countries.find((c) => c.name === '美国')
    expect(us?.late).toBe(true)

    const custom = st.countries.find((c) => c.name === '自定义国')
    expect(custom?.custom).toBe(true)
    expect(custom?.type).toBe('observer')
  })

  it('议程表决/轮次/动议/文件/纪要迁移', () => {
    const st = migrate(legacyV41)
    expect(st.gslVote).toEqual({ yea: 10, nay: 1, abstain: 2, passed: true, sponsor: '美国代表团' })
    expect(st.gslRounds).toHaveLength(1)
    expect(st.gslRounds[0].speakers[0]).toMatchObject({ name: '美国', spoken: true })
    expect(st.activeGslRoundId).toBe('g1')
    expect(st.modRounds).toHaveLength(1)
    expect(st.unmodRounds).toHaveLength(1)
    expect(st.motions).toHaveLength(1)
    expect(st.drafts).toHaveLength(1)
    expect(st.drafts[0].votes.中国).toBe('yea')
    expect(st.activeDraftId).toBe('d1')
    expect(st.minutes).toHaveLength(1)
    expect(st.minutes[0].type).toBe('speech')
    expect(st.scripts).toEqual({ favorites: [], recent: [], custom: [] })
  })

  it('更老的单名单结构兜底（gsl / draft）', () => {
    const old = {
      committee: '旧版',
      countries: [{ name: '英国', type: 'permanent', selected: true }],
      gsl: [{ id: 'x', name: '法国', spoken: true }],
      draft: { name: '旧草案', type: 'resolution' },
    }
    const st = migrate(old)
    expect(st.gslRounds[0].speakers[0]).toMatchObject({ name: '法国', spoken: true })
    expect(st.drafts).toHaveLength(1)
    expect(st.drafts[0].name).toBe('旧草案')
  })

  it('空/损坏数据回退为默认状态', () => {
    const st = migrate({ hello: 'world' })
    // 通用会议系统不再把委员会名默认成「联合国安全理事会」，留空由界面回退为「未命名委员会」
    expect(st.committee).toBe('')
    expect(st.countries.length).toBe(197)
  })

  it('activeRoundId 失效时回退到首个轮次', () => {
    const st = migrate({ ...legacyV41, activeGslRoundId: 'missing-id' })
    expect(st.activeGslRoundId).toBe(st.gslRounds[0].id)
  })
})
