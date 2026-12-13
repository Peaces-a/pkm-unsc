/* ============================================================
 * 席位 / 国家联想匹配
 * ------------------------------------------------------------
 * 支持三种输入方式命中同一批候选：
 *   1. 汉字     —— 输入「日」「日本」「尼日」等子串
 *   2. 全拼     —— 输入「riben」「zhongguo」（多音字按全部读音命中，如「chongqing」）
 *   3. 首字母   —— 输入「rb」「zg」「cq」
 * 另外兼容 ISO 国家码（jp / cn / us）与英文名前缀。
 * 数据来源：src/data/pinyinDict.ts（构建期由 pinyin-pro 生成，运行时零依赖）
 *
 * 打分：先按「命中方式」分档，同一档内按「匹配覆盖率」微调
 *      （查询串占拼音全长的比例越高越靠前，如 zhong → 中国 先于 重庆），
 *      仍相同则按候选池顺序，保证结果稳定可复现。
 * ============================================================ */
import { COUNTRY_DATA } from '../data/countries'
import { charReadings } from '../data/pinyinDict'
import type { Seat, SeatType } from './types'

/** 每类读音最多展开的组合数（多音字密集时截断，保证确定性） */
const MAX_COMBOS = 48
const CJK_RE = /[\u3400-\u9fff]/

export type SuggestKind = 'seat' | 'country' | 'raw'

/** 候选池条目（含预计算的拼音索引） */
export interface PoolItem {
  name: string
  code: string
  /** null 表示未列入本次会议席位（仅来自国家库） */
  type: SeatType | null
  selected: boolean
  custom: boolean
  inSeatList: boolean
  /** 候选池中的顺序，用于同级稳定排序 */
  idx: number
  pinyinCombos: string[]
  initialCombos: string[]
  pinyinShow: string
  initialShow: string
  latinName: string
}

/** 联想结果行 */
export interface SuggestRow {
  kind: SuggestKind
  /** 确认该行时写入名单的名称 */
  name: string
  label: string
  code: string
  custom: boolean
  official: boolean
  tag: string
  hint: string
  taken: boolean
}

interface NameIndex {
  pinyinCombos: string[]
  initialCombos: string[]
  pinyinShow: string
  initialShow: string
  latinName: string
}

const TYPE_LABEL: Record<SeatType, string> = {
  permanent: '常任理事国',
  member: '非常任理事国',
  observer: '观察员国',
  official: '联合国官员',
  other: '其他',
}

/** 未列入本次会议席位的国家库条目 */
const EXTRA_LABEL = '未列入席位'

/** 名称 → 拼音索引 的缓存（名称总数有限，避免每次输入重复计算） */
const nameIndexCache = new Map<string, NameIndex>()

/** 把每个字的读音集合展开成全部组合 */
function buildCombos(parts: string[][]): string[] {
  if (!parts.length) return []
  let out: string[] = ['']
  for (const options of parts) {
    if (out.length * options.length <= MAX_COMBOS) {
      const next: string[] = []
      for (const prefix of out) for (const option of options) next.push(prefix + option)
      out = next
    } else {
      // 组合过多：只保留首选读音，避免组合爆炸
      out = out.map((prefix) => prefix + options[0])
    }
  }
  return out
}

function buildNameIndex(name: string): NameIndex {
  const readings: string[][] = []
  for (const ch of name) {
    const r = charReadings(ch)
    if (r.length) readings.push(r)
  }
  const pinyinCombos = buildCombos(readings)
  const initialCombos = buildCombos(readings.map((r) => [...new Set(r.map((s) => s[0]))]))
  const latinName = name.toLowerCase().replace(/[^a-z0-9]+/g, '')
  return {
    pinyinCombos,
    initialCombos,
    pinyinShow: pinyinCombos[0] ?? '',
    initialShow: initialCombos[0] ?? '',
    latinName,
  }
}

function nameIndex(name: string): NameIndex {
  let hit = nameIndexCache.get(name)
  if (!hit) {
    hit = buildNameIndex(name)
    nameIndexCache.set(name, hit)
  }
  return hit
}

/** 全部可选国家/地区（席位 + 国家库），按名称去重，席位优先 */
export function buildPool(seats: readonly Seat[]): PoolItem[] {
  const pool: PoolItem[] = []
  const seen = new Set<string>()
  const push = (item: Omit<PoolItem, 'idx'>): void => {
    pool.push({ ...item, idx: pool.length })
  }
  for (const seat of seats) {
    if (!seat.name || seen.has(seat.name)) continue
    seen.add(seat.name)
    push({
      name: seat.name,
      code: seat.code,
      type: seat.type,
      selected: seat.selected,
      custom: seat.custom,
      inSeatList: true,
      ...nameIndex(seat.name),
    })
  }
  for (const [name, code] of COUNTRY_DATA) {
    if (seen.has(name)) continue
    seen.add(name)
    push({
      name,
      code,
      type: null,
      selected: false,
      custom: false,
      inSeatList: false,
      ...nameIndex(name),
    })
  }
  return pool
}

/** 最短的「以 q 开头」的组合（用于计算匹配覆盖率） */
function shortestPrefix(combos: readonly string[], q: string): string | null {
  let best: string | null = null
  for (const combo of combos) {
    if (combo.startsWith(q) && (!best || combo.length < best.length)) best = combo
  }
  return best
}

/** 最短的「包含 q」的组合 */
function shortestContains(combos: readonly string[], q: string): string | null {
  let best: string | null = null
  for (const combo of combos) {
    if (combo.includes(q) && (!best || combo.length < best.length)) best = combo
  }
  return best
}

/** 覆盖率微调：同一档内，占拼音全长比例越高越靠前（最多 +9，不跨档） */
function coverage(q: string, combo: string): number {
  return (q.length / combo.length) * 9
}

function scoreOf(item: PoolItem, q: string): number {
  if (CJK_RE.test(q)) {
    if (item.name === q) return 1000
    if (item.name.startsWith(q)) return 900
    if (item.name.includes(q)) return 700
    return 0
  }
  const { pinyinCombos, initialCombos, latinName, code } = item
  if (latinName && latinName === q) return 1000
  if (pinyinCombos.includes(q)) return 980
  if (initialCombos.includes(q)) return 950
  if (code && code === q) return 900
  if (latinName && latinName.startsWith(q)) return 880
  const pyPrefix = shortestPrefix(pinyinCombos, q)
  if (pyPrefix) return 860 + coverage(q, pyPrefix)
  const iniPrefix = shortestPrefix(initialCombos, q)
  if (iniPrefix) return 830 + coverage(q, iniPrefix)
  if (code && code.startsWith(q)) return 800 + coverage(q, code)
  // 1~2 个字母只做前缀匹配，避免「rb → 阿尔巴尼亚（aerb…）」这类噪音命中
  if (q.length < 3) return 0
  const pyAny = shortestContains(pinyinCombos, q)
  if (pyAny) return 700 + coverage(q, pyAny)
  const iniAny = shortestContains(initialCombos, q)
  if (iniAny) return 640 + coverage(q, iniAny)
  if (latinName && latinName.includes(q)) return 620 + coverage(q, latinName)
  return 0
}

function tagOf(item: PoolItem): string {
  if (!item.inSeatList) return EXTRA_LABEL
  return item.type ? TYPE_LABEL[item.type] : EXTRA_LABEL
}

function hintOf(item: PoolItem): string {
  const parts: string[] = []
  if (item.pinyinShow) parts.push(item.pinyinShow)
  if (item.initialShow && item.initialShow !== item.pinyinShow) parts.push(item.initialShow)
  return parts.join(' · ')
}

export interface SuggestOptions {
  limit?: number
  /** 已在当前名单中的名称（会下沉显示并标记） */
  taken?: ReadonlySet<string>
}

/** 主入口：按查询串返回联想行（末行恒为「直接添加」） */
export function suggest(
  pool: readonly PoolItem[],
  query: string,
  options: SuggestOptions = {}
): SuggestRow[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, '')
  if (!q) return []
  const limit = options.limit ?? 8
  const taken = options.taken

  const hits: { item: PoolItem; score: number }[] = []
  for (const item of pool) {
    const score = scoreOf(item, q)
    if (!score) continue
    let final = score
    if (item.selected && item.inSeatList) final += 8
    else if (item.inSeatList) final += 4
    if (taken?.has(item.name)) final -= 30
    hits.push({ item, score: final })
  }
  hits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (a.item.name.length !== b.item.name.length) return a.item.name.length - b.item.name.length
    return a.item.idx - b.item.idx
  })

  const rows: SuggestRow[] = hits.slice(0, limit).map(({ item }) => ({
    kind: item.inSeatList ? 'seat' : 'country',
    name: item.name,
    label: item.name,
    code: item.code,
    custom: item.custom,
    official: item.type === 'official',
    tag: tagOf(item),
    hint: hintOf(item),
    taken: taken?.has(item.name) ?? false,
  }))

  // 输入内容本身还不是候选项时，附一条「直接添加」，保证自定义名称仍可入名单
  const raw = query.trim()
  if (raw && !rows.some((r) => r.name === raw)) {
    rows.push({
      kind: 'raw',
      name: raw,
      label: `直接添加「${raw}」`,
      code: '',
      custom: true,
      official: false,
      tag: '自定义',
      hint: '',
      taken: false,
    })
  }
  return rows
}
