#!/usr/bin/env node
/* ============================================================
 * 打包前校验：确保 dist 是 electron 模式的产物
 * ------------------------------------------------------------
 * 踩过的坑：
 *   build:web 用 base='/', 产出 src="/assets/..."
 *   打进 asar 后 Electron 以 file:// 加载，"/assets/..." 被解析成
 *   C:\assets\... → 脚本 404 → <div id="app"> 空白 → 启动灰屏。
 *
 * 另外根 index.html 必须是源码模板（引用 /src/main.ts），
 * 一旦被 dist 的构建产物覆盖，build:electron 会直接失败。
 * ============================================================ */
import { readFileSync, existsSync } from 'node:fs'

const errors = []

/* 1) 根 index.html 必须是模板 */
if (!existsSync('index.html')) {
  errors.push('根 index.html 不存在')
} else {
  const root = readFileSync('index.html', 'utf8')
  if (!root.includes('/src/main.ts')) {
    errors.push('根 index.html 不是源码模板（应引用 /src/main.ts），可能被构建产物覆盖了')
  }
}

/* 2) dist/index.html 必须是相对路径 */
if (!existsSync('dist/index.html')) {
  errors.push('dist/index.html 不存在 —— 忘记构建了？')
} else {
  const dist = readFileSync('dist/index.html', 'utf8')
  if (!dist.includes('./assets/')) {
    errors.push(
      'dist/index.html 用的是绝对路径（/assets/...）——\n' +
        '   这是 build:web 的产物，打进 Electron 会灰屏。\n' +
        '   请运行：npm run build:electron'
    )
  }
}

/* 3) 关键资源存在 */
if (!existsSync('dist/flags/w40')) {
  errors.push('dist/flags/w40 不存在 —— 国旗资源丢失')
}

if (errors.length) {
  console.error('\n❌ 打包前校验失败：\n')
  for (const e of errors) console.error('  · ' + e)
  console.error('\n')
  process.exit(1)
}

console.log('✅ 打包前校验通过（dist 为 electron 模式，相对路径正确）')
