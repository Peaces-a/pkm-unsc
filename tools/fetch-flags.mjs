#!/usr/bin/env node
/* ============================================================
 * 抓取国旗到本地（离线可用）
 * ------------------------------------------------------------
 * 从 flagcdn.com 下载 countries.ts 里全部国家码的四个尺寸档位，
 * 保存到 public/flags/w{40,80,160,320}/，与 src/core/utils.ts 的
 * flagUrl() 一一对应（构建后随 dist/ 一起发布，会场断网也能显示）。
 *
 * 用法：node tools/fetch-flags.mjs [--force]
 *   --force  重新下载已存在的文件（默认跳过，可断点续传）
 *
 * 说明：苏联 su / 南斯拉夫 yu / 民主德国 dd 在 flagcdn 上没有国旗，
 *       这三个码直接存联合国旗（会场里显示为联合国旗，不留空白）。
 * ============================================================ */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** 统计已落盘的国旗数量与占用（直接读磁盘，避免计时器/计数器误差） */
function dirStats() {
  let files = 0
  let size = 0
  for (const sizeKey of SIZES) {
    const dir = path.join(root, 'public', 'flags', `w${sizeKey}`)
    if (!fs.existsSync(dir)) continue
    for (const name of fs.readdirSync(dir)) {
      const stat = fs.statSync(path.join(dir, name))
      if (stat.isFile()) {
        files++
        size += stat.size
      }
    }
  }
  return { files, size }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SIZES = [40, 80, 160, 320]
const SOURCE = 'https://flagcdn.com'
const CONCURRENCY = 8
/** flagcdn 上没有国旗的码 → 用联合国旗（un）代替 */
const SUBSTITUTE = { su: 'un', yu: 'un', dd: 'un' }

function readCodes() {
  const text = fs.readFileSync(path.join(root, 'src/data/countries.ts'), 'utf8')
  const set = new Set()
  for (const m of text.matchAll(/\[\s*"[^"]+"\s*,\s*"([a-z]{2})"\s*\]/g)) set.add(m[1])
  set.add('un') // 联合国旗也存一份，便于任何码缺失时兜底
  return [...set].sort()
}

async function download(url, file) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (!buf.length) throw new Error('空文件')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, buf)
  return buf.length
}

async function main() {
  const force = process.argv.includes('--force')
  const codes = readCodes()
  const jobs = []
  for (const size of SIZES) for (const code of codes) jobs.push({ size, code })

  let index = 0
  let added = 0
  let skipped = 0
  let bytes = 0
  const failed = []

  const worker = async () => {
    while (index < jobs.length) {
      const job = jobs[index++]
      const remote = SUBSTITUTE[job.code] ?? job.code
      const file = path.join(root, 'public', 'flags', `w${job.size}`, `${job.code}.png`)
      if (!force && fs.existsSync(file) && fs.statSync(file).size > 0) {
        skipped++
        continue
      }
      try {
        bytes += await download(`${SOURCE}/w${job.size}/${remote}.png`, file)
        added++
      } catch (err) {
        failed.push(`w${job.size}/${job.code} → ${err.message}`)
      }
    }
  }

  console.log(`开始抓取：${codes.length} 个国家码 × ${SIZES.length} 个尺寸 = ${jobs.length} 张`)
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))

  const stats = dirStats()
  console.log(`✅ 本次新下载 ${added} 张（${(bytes / 1024).toFixed(0)} KB），跳过已存在 ${skipped} 张，失败 ${failed.length} 张`)
  console.log(`   本地国旗合计：${stats.files} 张 / ${(stats.size / 1024).toFixed(0)} KB`)
  if (failed.length) console.log('失败明细：\n' + failed.join('\n'))
  console.log('目录：public/flags/w{' + SIZES.join(',') + '}/')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
