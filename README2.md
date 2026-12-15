# README2 · 架构与构成

本文档说明 PKMUN（v2）的技术架构、目录构成与内部机制。
面向使用者的操作说明见 [README.md](./README.md)。

---

## 1. 总体架构

```
┌──────────────────────────┐         BroadcastChannel          ┌──────────────────────────┐
│  副屏 / 控制台 (/control) │  ── state:full / timer / command ─▶ │      主屏 (/main)         │
│  唯一写入方（Pinia）       │  ◀──── request-state / heartbeat ── │  只读展示（订阅同步）      │
└──────────────────────────┘                                    └──────────────────────────┘
        │                                                                  ▲
        │ 持久化                                                            │ 懒加载
        ▼                                                                  │
  Dexie(IndexedDB) + localStorage 镜像                        Three.js 场景 / ECharts / docx / mammoth
```

- **控制台**：所有业务写入都发生在这里，状态经 Pinia 变更后节流广播
- **主屏**：不写入业务状态，仅渲染同步过来的状态与动画
- **话术库 / 主屏**：均以独立窗口打开，不打断控制台
- **主屏缩放**：控制台顶栏「主屏缩放」下拉（100% / 115% / 130% / 150% / 175% / 200%）只放大主屏窗口，
  适合投影屏看起来偏小的场合；数值存 `localStorage`（键 `pkm-main-zoom`）并只由主屏读取应用，
  因此控制台、鸣谢名单、小游戏都不受影响（浏览器自带缩放在同一站点下是全局的，做不到这一点）。
  实现：`composables/useMainZoom.ts`（CSS `zoom` + 宽高除倍数补偿）+ `three/stageZoom.ts`
  （同步提高 3D 画布的 pixelRatio，放大后计时环 / 粒子不发虚）
- **窄视口自适应兜底**：放大后主屏的 CSS 布局宽度 = `100vw / 倍数`（1600 屏放大 2 倍 → 只剩 800px），
  过窄时主屏自动进入紧凑模式（`isNarrow`，阈值 1120px）：收紧内边距、隐藏会期/在线状态、缩小计时环与字号、
  席位卡片最小宽度 180px → 132px（`MainRollCallView` 的 `narrow` 参数），避免各板块互相压叠
  —— 窄视口下席位卡片改为「国旗 + 名字 / 状态上下两行」，否则状态文字（未点名 / 出席并投票）会把国家名挤到看不见
- **文件表决全屏投票看板**：文件表决投出第一票后（`voteBoardFull`），主屏**只渲染国家投票看板**，
  页眉 / 席位 / 计时 / 当前发言等组件一律不渲染 —— 从根上避免投票卡片溢出压到计时上；
  出结果且控制台切走后自动回到常规布局

---

## 2. 技术栈

Vite · Vue 3 + TypeScript · Pinia · Vue Router · Naive UI · Tailwind CSS · ECharts · GSAP · VueUse · Dexie / IndexedDB · BroadcastChannel · VeeValidate + Zod · VueDraggablePlus · Three.js · Vitest · Playwright

---

## 3. 路由表

| 路径 | 别名 | 页面 | 可写 |
| --- | --- | --- | --- |
| `/control` | — | 副屏仪表盘（左侧分组导航 + 顶部主屏控制） | ✅ |
| `/control/setup` | `/setup` | 席位设置 | ✅ |
| `/control/data` | `/data` | 数据管理 | ✅ |
| `/control/rollcall` | `/rollcall` | 点名签到 | ✅ |
| `/control/gsl` | `/gsl` | 正式辩论 | ✅ |
| `/control/mod` | `/mod` | 有主持核心磋商 | ✅ |
| `/control/unmod` | `/unmod` | 自由辩论 | ✅ |
| `/control/motion` | `/motion` | ~~动议与表决~~（已移除，重定向到文件表决） | — |
| `/control/draft` | `/draft` | 文件表决 | ✅ |
| `/control/timer` | `/timer` | 独立计时器 | ✅ |
| `/control/minutes` | `/minutes` | 会议纪要 | ✅ |
| `/scripts` | — | 主席话术库（支持 `?cat=` 与 `?from=`） | ✅ |
| `/main` | `/main-screen` | 主屏幕（只读投屏） | ❌ 只读 |

> 使用 hash 路由（`createWebHashHistory`），可直接以静态文件部署。

---

## 4. 目录结构

```
src/
├─ main.ts / App.vue
├─ router/            # index.ts（路由）· navGroups.ts（分组导航 / 快捷键顺序）· gate.ts（点名门禁）
├─ stores/            # conference / seats / round / timer / motion / draft / minutes / script / sync
├─ views/             # 各功能页 + ControlPanelView（副屏 shell）+ MainScreenView（主屏）
├─ components/        # TimerRing / SeatCard / VoteGrid / MotionCard / RoundTabs / DraftTabs
│  ├─ ResultOverlay.vue / SpeakingAlert.vue / SeatFlash.vue / MainRollCallView.vue
│  ├─ ScriptHintButton.vue / GroupNav.vue / SaveStatusBar.vue / MainScreenControls.vue
│  └─ ThreeStage/     # ResultStage / TimerStage / SeatStage / BackgroundStage
├─ three/
│  ├─ useThreeStage.ts
│  └─ scenes/         # base / ResultScene / TimerScene / SeatScene / BackgroundScene
├─ core/              # types / utils / factory / storage / migration / sync
├─ composables/       # useHotkeys
├─ data/              # countries(197) / defaultSeats / motionTypes / scripts
└─ style.css
tools/                # start.ps1（一键启动脚本，自动下载便携版 Node）
save/                 # 运行期自动保存的 pkmun-state.json（由 /api/save 写入）
tests/                # Vitest 单元测试
e2e/                  # Playwright 冒烟测试
启动.bat               # ASCII 引导 → tools/start.ps1
```

---

## 5. 主屏 / 副屏同步协议

传输层（`src/core/sync.ts`）：

| 传输 | 触发条件 | 范围 |
| --- | --- | --- |
| **HTTP/SSE 中转** | `HEAD /api/sync` 返回 200（开发服务器可用） | 跨设备（同一局域网） |
| **BroadcastChannel** | 上述不可用时的兜底 | 同机同浏览器多窗口 |

- SSE：`GET /api/sync` 为下行长连接；`POST /api/sync` 由服务端广播给所有客户端（`vite.config.ts` 的 `pkmSyncApi`）
- 传输就绪前发送的消息进入 `pendingPosts` 队列，就绪后补发
- `tools/start.ps1` 以 `--host` 启动，便于其它设备通过 Network 地址接入

消息类型：

| 消息 | 方向 | 说明 |
| --- | --- | --- |
| `state:full` | 副屏 → 主屏 | 完整状态，60ms 节流；主屏接 `request-state` 后立即回推 |
| `state:patch` | 副屏 → 主屏 | 局部状态 |
| `timer:update` | 副屏 → 主屏 | 计时器状态，每 100ms |
| `announce:result` | 副屏 → 主屏 | 结果动画（通过 / 否决 / 未通过） |
| `command` | 双向 | 控制指令 |
| `view:change` | 副屏 → 主屏 | 当前焦点页面，主屏据此切换显示的计时器 |

`command` 具体动作：

| action | 用途 |
| --- | --- |
| `request-state` | 主屏请求完整状态 |
| `announce` / `clear` | 推送 / 清除结果大动画 |
| `fullscreen` | 主屏全屏 |
| `rollcall-show` | 点名时主屏闪现国家（国旗 + 国名 + 状态，1 秒） |
| `request-enter` / `system-enter` / `system-exit` | 主屏开屏放行 / 关闭联动 |
| `heartbeat` | 主屏心跳，控制台据此显示在线状态 |

实现要点：

- **回声抑制**：发送方带 `sender` 过滤自身消息；远程状态以 `suppressUntilFlush()`（令牌 + `nextTick`）抑制持久化与回播，避免广播风暴覆盖新状态
- **延迟优化**：`sendState` 只保存状态引用，序列化延迟到 60ms 节流窗口结束，避免每次点击全量克隆
- `Transport` 接口已抽象，后续可平滑替换为 WebSocket / Yjs 适配器

主屏布局（1920×1080 免滚动）：

- 根容器 `h-screen overflow-hidden`，上区三栏（计时 6 / 统计 3 / 文件表决 3）
- 底部常驻 **29vh 投票国家大网格**（`VoteGrid large`），无需下滑即可查看
- 「文件表决结果」使用大号数字（`text-5xl`）与结果徽章，远距离可读

---

## 6. 数据模型与持久化

- 状态模型：`src/core/types.ts` —— `Seat / Round / Speaker / Motion / Draft / Minute / ScriptItem / TimerState / AppState / SyncMessage`
- 工厂：`src/core/factory.ts` —— `createRound / createDraft / createMotion / createEmptyState`
- 持久化：`src/core/storage.ts` —— Dexie(IndexedDB，主存) + `localStorage` 兼容镜像 + 项目根目录 `save/pkmun-state.json`
- 国旗：`flagUrl(code, width)` → **本地文件** `public/flags/w{40,80,160,320}/<码>.png`
  —— 四档尺寸按需取用（图标 40 / 动画里"下一位"小图 80 / 主屏当前发言 160 / 发言大动画与点名闪现 320），
  width 会**向上取整**到最近档位，避免小图放大发虚；构建后随 `dist/` 一起发布，**会场断网也能显示**
  —— 没有国旗时统一回退联合国旗（本地 `public/flag-un.svg`）：联合国官员（秘书长等）、自定义席位，
  以及已消失国家（苏联 `su` / 南斯拉夫 `yu` / 民主德国 `dd`，flagcdn 本身就无图）
  —— 投屏动画（`SpeakingAlert` / `SeatFlash`）与列表图标（`FlagIcon`）都走 `useFlagImage()` 这一个入口
  —— 重新抓取：`node tools/fetch-flags.mjs`（`--force` 覆盖已存在）；共 197 码 × 4 档 = 788 张，约 557 KB
- 迁移：`src/core/migration.ts`

**保存链路**（`useConferenceStore`）

1. 深度 `watch(state)` → 400ms 防抖（`schedulePersist`）
2. `persist()`：`saveState()`（IndexedDB + localStorage 镜像）→ `saveStateToDisk()`（POST `/api/save`）→ `saveCount++`
3. `pagehide` / `visibilitychange(hidden)` → `persistLocalMirror()` 同步补存，避免防抖窗口丢数据
4. 保存提示：`SAVE_NOTICE_EVERY = 10`，即每 10 次保存才提示一次（`SaveStatusBar` 监听 `saveCount`）

**谁能写会议状态（重要）**

- **唯一写入方是控制台窗口**。主屏（`#/main`）、小游戏、鸣谢等只读窗口只负责展示，绝不回播状态；
  话术库窗口（`#/scripts`）只回传 `scripts` 偏好。判断见 `useConferenceStore.windowRole()`。
- 水合（读取本地存档）若在远程实时状态**之后**才完成，会用 `remoteApplied` 闸门跳过，
  不再用本地旧存档覆盖会场状态、也不回播。
  （旧实现用一个"下一次 flush 跳过"的布尔标志，该标志可能被先到的远程状态 flush 消耗掉，
  于是慢水合读出的旧存档会被广播出去 —— 打开第二个窗口 / 另一台设备时可能把会议纪要等数据覆盖成旧的。）
- 水合失败（IndexedDB / localStorage 异常）只在 `finally` 里置位 `hydrated`，
  不会再出现"读取失败后既不保存也不广播"的静默状态。

**写入项目根目录的 `save/`**

- Vite 开发服务器中间件（`vite.config.ts` 的 `pkmSaveApi`）处理 `POST /api/save`，将 JSON 落盘到 `<root>/save/pkmun-state.json`（每次覆盖）
- 生产静态部署下该接口不存在，`saveStateToDisk()` 静默失败并回退到 IndexedDB / localStorage

**旧版兼容**

- 旧 `localStorage` key `pkm-unsc-v41`（及 `-backup`）首次启动自动读取并迁移
- 导入旧 JSON 兼容字段：`countries`、`gslRounds`、`modRounds`、`unmodRounds`、`motions`、`drafts`、`minutes`
- 并兜底更老结构：`data.gsl` / `data.modSpeakers` / `data.unmodList` / `data.draft`
- 旧存档若无「点名完成」标记：出席理事国 ≥ 9 时自动视为已完成

---

## 7. 点名前置门禁

- `AppState.rollcallDone` / `rollcallDoneAt` 记录点名完成状态
- `router/gate.ts`：`GATED_SEGMENTS = gsl, mod, unmod, draft, timer`（另有 `GATED_OPTIONAL = motion`，仅安理会模式）
- `ControlPanelView` 监听路由 + 点名状态，命中受控页且未完成时 `replace('/rollcall')` 并提示
- `GroupNav` 对锁定项显示 🔒
- 席位名单变化（勾选 / 增删 / 全选 / 清空 / 恢复默认）与「重置」会使点名失效

---

## 8. 主席话术库

独立路由 `/scripts`，分类：`rollcall`、`gsl-vote`、`gsl-speech`、`mod`、`unmod`、`motion`、`draft`、`common`。

- 数据结构：`id / category / title / tags / lines / variables`，数据源 `src/data/scripts.ts`
- 变量替换：`{国家}` `{时长}` `{票数}` `{议题}` `{文件}` `{提案国}`
- 存储：收藏 / 最近使用 / 自定义话术写入 `AppState.scripts`
- 各功能页 `ScriptHintButton` 以 `openAppWindow` 打开 `/scripts?cat=xxx&from=当前路由`，弹窗可一键关闭

---

## 9. Three.js 边界与降级

Three.js **仅用于视觉增强**，不参与表单、按钮、列表、表格、弹窗、导航等 DOM UI。

| 场景 | 实现 |
| --- | --- |
| 文件表决结果 | `ResultScene`：通过（绿色粒子+对勾+光环）/ 否决（红色冲击波+大 X+五常印章）/ 未通过（灰色碎裂）。入场约 4.5s，**之后不停止渲染循环**：**整体自转全程同一角速度（0.35 rad/s，不换挡）**、光环继续旋转呼吸、每 1.8s 补一圈水波、飞散碎片"边飞边淡出"，直到结果动画关闭（`dispose`）。早期版本在 4.5s 直接 `stop()`（画面停在"自转约 90°"的静止帧，看起来像卡住）；中间版本又在 4.5s 把自转变速到 0.1 rad/s，会出现"转过 90° 后忽快忽慢" |
| 计时器 | `TimerScene`：3D 圆环进度 + 最后 10 秒脉冲 |
| 席位 | `SeatScene`：3D 半圆席位圆桌，按状态着色 |
| 背景 | `BackgroundScene`：低多边形联合国徽章 + 粒子 |

降级策略（`src/three/useThreeStage.ts`）：满足任一条件即切换为纯 CSS / SVG 动画，不加载 Three.js chunk。

- `prefers-reduced-motion: reduce`
- 无 WebGL 上下文
- `navigator.hardwareConcurrency ≤ 2` 或 `navigator.deviceMemory ≤ 2`

Three.js 场景均在 `three` 档位下动态 `import()`，独立分包，不进入首屏主包。

**舞台生命周期（重要）**：`Stage` 的构造函数里**不能**调用 `build()`。
子类的字段声明（如 `private track!: THREE.Mesh`）在 `super()` 之后才初始化，
会把 `build()` 中赋的值覆盖成 `undefined`，于是 `updateUI` / `update` 读取时抛异常。
正确用法：`const s = new Scene(el); s.start()` —— `start()` 会先 `init()`（构建场景）再启动渲染循环。

**等待氛围（纯 CSS，不依赖 WebGL）**：`src/components/WaitAmbience.vue`
—— 呼吸光晕 + 三层同心水波涟漪 + 极缓慢横向荡过的水面反光，只使用 `transform / opacity`。

- 只用在**主屏「等待控制台进入系统」的开屏界面**（`SplashScreen`，`:active="!interactive"`）：
  投影一旦被放行进入（点「主屏进入」）进入正式画面，波纹就不再出现
- 控制台自己的开屏不加此效果；主屏内容区也不再加，避免干扰会场画面
- 3D 背景画布是透明的，所以本层叠在它下面，WebGL 与 CSS 两种档位都能看到
- `prefers-reduced-motion: reduce` 时由 `style.css` 的全局规则停掉动画

**运行期降级**：3D 侧任何异常都不得冒泡到 Vue 调度器（会打断整棵组件树的 patch，
投屏会冻在出错前的一帧）。因此：

- `Stage` 的渲染循环内 `try/catch`，出错即停止该舞台并通过 `onError` 回调上报
- 各 `ThreeStage` 组件在 watcher / 更新入口 `try/catch`，出错调用 `degradeToCss()`
- `degradeToCss()` 把全局档位切回 `css`，主屏整体回退到 SVG 圆环 / 2D 版本，不会卡死

---

## 10. 一键启动脚本构成

| 文件 | 作用 |
| --- | --- |
| `启动.bat` | 纯 ASCII 引导，仅负责调用 PowerShell |
| `tools/start.ps1` | 完整逻辑：环境检测 / 自动安装 Node / 安装依赖 / 启动服务 |
| `.npmrc` | 项目级 npm 源，指向阿里云 `https://registry.npmmirror.com` |

`start.ps1` 流程：

1. Node 查找优先级：`tools\node`（内置便携版）→ 系统 Node
2. 均无 → 从阿里云镜像下载最新 LTS 便携版 zip（按 CPU 架构选择 `win-x64 / win-arm64 / win-x86`），解压到 `tools\node`，仅当前会话加入 PATH（无需管理员）；镜像失败自动回退官方
3. 首次运行 `npm install --no-audit --no-fund --registry <阿里云>`，失败回退官方源
4. `npm run dev -- --open` 启动并自动打开浏览器

> 拆成「ASCII bat + PowerShell」的原因：cmd 解析含中文的批处理极易因字节边界断裂，故 bat 保持 ASCII，中文提示交由 PowerShell（UTF-8 BOM）。

---

## 11. 测试

```bash
npm run test     # Vitest 单元测试（40 用例）
npm run e2e      # Playwright 冒烟测试（需先 npx playwright install chromium）
npm run typecheck
```

覆盖范围：`migration`（旧存档迁移）、`seats`（席位/点名统计/三分之二多数）、`gate`（点名门禁与失效）、`draft`（两轮/五常否决/未全投不出结果）、`motion`（阈值与执行跳转）、`scripts`（变量替换/收藏/筛选）、`rounds`（当前/下一位发言）。

---

## 12. 构建与部署

```bash
npm run build     # vue-tsc 类型检查 + 生产构建，输出 dist/
npm run preview   # 本地预览构建结果
```

将 `dist/` 作为静态资源部署即可（hash 路由，无需服务端改写）。

产物划分：主包 `index` 约 80 KB gzip；Three.js、ECharts、docx、mammoth 各自独立异步分包。

---

## 13. 旧版功能映射（摘要）

旧单文件中的命令式模块均已迁移到对应新模块，未删除任何功能：

| 旧实现 | 新模块 |
| --- | --- |
| `switchView` / `VIEW_LIST` | Vue Router + `navGroups.ts` |
| `renderSettings` / `renderRollCall` | `SetupView` / `RollCallView` + `useSeatsStore` |
| `Timer` 类 | `useTimerStore` + `TimerRing` / `TimerScene` |
| `getRounds` / `makeRound` / `ensureRound` / `finishRound` | `useRoundStore` + `RoundTabs` |
| `getMotionThreshold` / `motionResult` / `executeMotion` | ~~已移除~~（动议页删除，议程表决迁入 `useAgendaStore`） |
| `draftStats` / `draftStatus` / `logDraftResult` | `useDraftStore` / `DraftView` |
| `addMinute` / `renderMinutes` / `renderSpeechStats` | `useMinutesStore` / `MinutesView` |
| `INLINE_SPEECH` / `renderInlineSpeech` | `data/scripts.ts` + `ScriptsView` + `ScriptHintButton` |
| `buildSaveData` / `save` / `load` / `applySaveData` | `core/storage.ts` + `core/migration.ts` |
| `announceDraftResult` | `ResultOverlay` + `three/scenes/ResultScene.ts` |
| `bindEvents` / `keydown` | 各组件事件 + `useHotkeys` |

## 14. 席位 / 国家联想输入

正式辩论 / 有主持核心磋商 / 自由辩论三处的「或手动输入」共用同一组件。

- **组件**：`src/components/SeatSuggestInput.vue`（`v-model` + `@select`，`:taken` 传入本轮已在名单中的名称）
  - 内部用 `v-model` 维护输入文本，IME 组合期间不触发联想；`Enter` 采用高亮行（无候选时才按原文入名单），`Esc` 关闭
  - 下拉行 = 国旗 + 名称 + 拼音提示 + 席位类型标签，末行恒为「直接添加「输入内容」」
- **匹配**：`src/core/seatSuggest.ts`
  - 候选池 = 本次会议席位（`conference.state.countries`）+ 国家库 `COUNTRY_DATA` 中未入席的国家，按名称去重
  - 命中方式：汉字子串、全拼（多音字展开全部读音组合）、拼音首字母、ISO 国家码、英文名
  - 打分：先按命中方式分档，同档内按「查询串占拼音全长的比例」微调（`zhong` → 中国 先于 重庆），再按候选池顺序稳定排序；已在名单的候选 −30 分并标注
  - 1~2 个字母的查询只做前缀匹配，避免 `rb` 命中「阿尔巴尼亚（aerb…）」这类子串噪音
  - 名称 → 拼音索引按名称缓存（`Map`），候选池可随席位变化安全重建
- **拼音数据**：`src/data/pinyinDict.ts`（**自动生成，请勿手工编辑**）
  - 字表 = 《通用规范汉字表》8105 字 ∪ `src/data/` 下出现过的汉字；逐字导出全部读音（无声调，`ü`→`v`，多音字用 `/` 分隔，条目用 `|` 分隔）
  - 运行时**零依赖**：首次调用时把 RAW 解析为 `Map`（约 1ms）
  - 重新生成：`npm i -D pinyin-pro` 后写一段脚本按上述格式输出该文件（逐字 `pinyin(ch, { multiple: true, toneType: 'none', type: 'array' })`），完成后 `npm uninstall pinyin-pro`；`pinyin-pro` **不是**运行时依赖
- **测试**：`tests/seatSuggest.spec.ts`（汉字 / 全拼 / 首字母 / 多音字 / ISO 码 / 兜底行 / 条数限制 / 拼音字典自检）
