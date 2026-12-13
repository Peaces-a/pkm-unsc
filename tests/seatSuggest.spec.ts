import { describe, expect, it } from 'vitest'
import { buildPool, suggest } from '@/core/seatSuggest'
import { charReadings } from '@/data/pinyinDict'
import { createSeat } from '@/core/factory'
import type { Seat } from '@/core/types'

function makePool(): ReturnType<typeof buildPool> {
  const seats: Seat[] = [
    createSeat('日本', 'member', 'jp'),
    createSeat('中国', 'permanent', 'cn'),
    createSeat('尼日尔', 'member', 'ne'),
    createSeat('重庆', 'member'),
    createSeat('日内瓦办事处', 'observer'),
    createSeat('秘书长', 'official'),
  ]
  return buildPool(seats)
}

const pool = makePool()
const names = (q: string, options?: Parameters<typeof suggest>[2]): string[] =>
  suggest(pool, q, options).map((r) => r.name)

describe('拼音字典', () => {
  it('收录常用字，导出多音字全部读音', () => {
    expect(charReadings('日')).toEqual(['ri'])
    expect(charReadings('本')).toEqual(['ben'])
    expect(charReadings('重')).toContain('chong')
    expect(charReadings('重')).toContain('zhong')
  })

  it('未收录字符返回空数组', () => {
    expect(charReadings('A')).toEqual([])
    expect(charReadings('，')).toEqual([])
  })
})

describe('席位 / 国家联想', () => {
  it('汉字子串匹配，前缀优先于包含', () => {
    const rows = names('日')
    expect(rows[0]).toBe('日本')
    expect(rows).toContain('日内瓦办事处')
    expect(rows).toContain('尼日尔')
  })

  it('全拼匹配', () => {
    expect(names('riben')[0]).toBe('日本')
    expect(names('zhongguo')[0]).toBe('中国')
    expect(names('zhong')[0]).toBe('中国')
    expect(names('rineiwa')[0]).toBe('日内瓦办事处')
  })

  it('首字母缩写匹配', () => {
    expect(names('rb')[0]).toBe('日本')
    expect(names('zg')[0]).toBe('中国')
    expect(names('r')).toContain('日本')
  })

  it('1~2 个字母只做前缀匹配，不产生子串噪音', () => {
    const rows = names('rb')
    expect(rows[0]).toBe('日本')
    expect(rows).not.toContain('阿尔巴尼亚')
    // 3 个字母以上仍支持子串（guo → 中国 / 美国 / 英国 …）
    expect(names('guo')).toContain('中国')
    expect(names('guo')).toContain('英国')
  })

  it('多音字按全部读音命中', () => {
    expect(names('cq')[0]).toBe('重庆')
    expect(names('chongqing')[0]).toBe('重庆')
  })

  it('兼容 ISO 国家码与大小写', () => {
    // 「jp」既是日本的 ISO 码，也是加蓬（jiā péng）的首字母，两者都给出，首字母优先
    const rows = names('jp')
    expect(rows).toContain('日本')
    expect(rows).toContain('加蓬')
    expect(names('cn')[0]).toBe('中国')
    expect(names('RB')[0]).toBe('日本')
  })

  it('必须完成点名后才可入名单的官方席位也可被联想', () => {
    expect(names('mishu')[0]).toBe('秘书长')
  })

  it('无候选时给出「直接添加」兜底行', () => {
    const rows = suggest(pool, '临时观察员')
    const last = rows[rows.length - 1]
    expect(last.kind).toBe('raw')
    expect(last.name).toBe('临时观察员')
  })

  it('已在名单中的名称下沉并标记', () => {
    expect(suggest(pool, 'rb')[0].name).toBe('日本')
    const taken = new Set(['日本'])
    const hit = suggest(pool, 'rb', { taken }).find((r) => r.name === '日本')
    expect(hit?.taken).toBe(true)
  })

  it('限制返回条数且空输入无候选', () => {
    const rows = suggest(pool, 'r', { limit: 3 })
    expect(rows.filter((r) => r.kind !== 'raw')).toHaveLength(3)
    expect(suggest(pool, '   ')).toEqual([])
  })

  it('候选不重复（国家库与席位同名只出现一次）', () => {
    const rows = names('中国')
    expect(rows.filter((n) => n === '中国')).toHaveLength(1)
  })
})
