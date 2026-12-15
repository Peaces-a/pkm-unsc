/* ============================================================
 * Electron 主进程
 * ------------------------------------------------------------
 * · 创建主窗口，加载 dist/index.html
 * · 登录：向 Vercel 云端校验，Token 用系统密钥（safeStorage）加密后存本地
 * · 主屏：独立全屏窗口，与控制台通过 localStorage 同步（与网页版一致）
 * ============================================================ */
const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')

/*
 * 崩溃日志：打包后没有控制台，Electron 静默退出时无从排查。
 * 把主进程的异常写到 userData 目录，方便定位。
 */
function logCrash(where, err) {
  try {
    const dir = app.getPath('userData')
    fs.mkdirSync(dir, { recursive: true })
    const line = '[' + new Date().toISOString() + '] ' + where + ': ' +
      (err && err.stack ? err.stack : String(err)) + String.fromCharCode(10)
    fs.appendFileSync(path.join(dir, 'crash.log'), line, 'utf8')
  } catch {
    /* 连日志都写不了就放弃 */
  }
}

/**
 * 诊断日志：打包后没有控制台，把启动各阶段写进 userData/diag.log，
 * 用来定位「进程退出码 0 但窗口没出现」这类静默失败。
 */
function diag(msg) {
  try {
    const dir = app.getPath('userData')
    fs.mkdirSync(dir, { recursive: true })
    fs.appendFileSync(
      path.join(dir, 'diag.log'),
      '[' + new Date().toISOString() + '] ' + msg + String.fromCharCode(10),
      'utf8'
    )
  } catch {
    /* 忽略 */
  }
}

process.on('uncaughtException', (e) => {
  logCrash('uncaughtException', e)
  // 不直接退出，让 Electron 记录完整错误
  throw e
})
process.on('unhandledRejection', (e) => logCrash('unhandledRejection', e))

/**
 * 云端 API 地址。
 * 默认值就是线上正式域名；换域名时改这一行，或打包时用环境变量覆盖：
 *   PKM_API_BASE=https://your-domain.com npm run electron:build
 */
const API_BASE = process.env.PKM_API_BASE || 'https://peace8.dpdns.org'

const indexPath = path.join(__dirname, '..', 'dist', 'index.html')
const indexUrl = pathToFileURL(indexPath).href

const TOKEN_FILE = () => path.join(app.getPath('userData'), 'auth.bin')
const META_FILE = () => path.join(app.getPath('userData'), 'auth.json')

let mainWin = null
let screenWin = null

/* ---------------- Token 存取（系统密钥加密） ---------------- */

let session = null

function saveAuth(token, user) {
  session = { token, user }
  try {
    if (!safeStorage.isEncryptionAvailable()) return
    fs.writeFileSync(TOKEN_FILE(), safeStorage.encryptString(JSON.stringify(session)))
    fs.rmSync(META_FILE(), { force: true })
  } catch (err) {
    logCrash('saveAuth', err)
  }
}

function loadAuth() {
  if (session) return session
  try {
    if (!safeStorage.isEncryptionAvailable()) return null
    const decrypted = safeStorage.decryptString(fs.readFileSync(TOKEN_FILE()))
    if (decrypted.startsWith('{')) return JSON.parse(decrypted)
    // 旧版加密文件只存令牌。用户信息从同一份令牌读取。
    const { u: username, role, exp } = JSON.parse(Buffer.from(decrypted.split('.')[0], 'base64url').toString())
    return { token: decrypted, user: { username, role, exp } }
  } catch {
    return null
  }
}

function clearAuth() {
  session = null
  try {
    if (fs.existsSync(TOKEN_FILE())) fs.unlinkSync(TOKEN_FILE())
    if (fs.existsSync(META_FILE())) fs.unlinkSync(META_FILE())
  } catch {
    /* ignore */
  }
}

/* ---------------- 云端调用 ---------------- */

async function api(pathname, body) {
  const res = await fetch(`${API_BASE}${pathname}`, {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

/* ---------------- IPC ---------------- */

function handle(channel, listener) {
  ipcMain.handle(channel, (event, ...args) => {
    const frame = event.senderFrame
    if (!mainWin || event.sender !== mainWin.webContents || frame?.parent !== null ||
        frame.url.split('#')[0] !== indexUrl) throw new Error('不受信任的 IPC 来源')
    return listener(event, ...args)
  })
}

function externalUrl(value) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

handle('auth:login', async (_e, username, password) => {
  try {
    const r = await api('/api/login', { username, password })
    if (!r.ok) return { ok: false, error: r.data?.error || '账号或密码错误' }
    const user = {
      username: r.data.username,
      role: r.data.role,
      exp: r.data.exp,
    }
    saveAuth(r.data.token, user)
    return { ok: true, user, token: r.data.token }
  } catch (e) {
    return { ok: false, error: '无法连接服务器，请检查网络' }
  }
})

handle('auth:check', async () => {
  const saved = loadAuth()
  if (!saved) return { valid: false }

  const { token, user } = saved
  // 本地有效期优先：10 小时内断网也能用
  const localValid = typeof user?.exp === 'number' && user.exp > Date.now()
  if (!localValid) {
    clearAuth()
    return { valid: false }
  }

  // 有网时复核一次（后台禁用账号可立即生效）；失败不踢人
  try {
    const r = await api('/api/verify', { token })
    if (r.status === 401) {
      clearAuth()
      return { valid: false }
    }
    if (r.ok && r.data?.valid) {
      return {
        valid: true,
        user: { username: r.data.username, role: r.data.role, exp: r.data.exp },
        // 冷启动时同样要把 token 交给渲染进程，供管理页使用
        token,
      }
    }
    if (r.ok) {
      // 服务端明确答复「凭证无效」：不能落下到离线兜底
      clearAuth()
      return { valid: false }
    }
  } catch {
    /* 断网：下面按离线处理 */
  }

  /*
   * 离线 / 服务端异常的兜底。
   *
   * 本地 auth.bin 里的 user.role 不可全信：能执行代码的本机进程可以用
   * safeStorage 加密一份「role: admin」的伪造记录写进去。因此离线时只保留
   * 会议功能所需的登录态，管理员角色必须由服务端 /api/verify 确认。
   * 网络恢复后渲染进程会重新校验，角色自动恢复。
   */
  const offlineUser = user?.role === 'admin' ? { ...user, role: 'user' } : user
  return { valid: true, user: offlineUser, token, offline: true }
})

handle('auth:logout', async () => {
  clearAuth()
  return { ok: true }
})

/** 当前客户端版本 */
handle('app-version', () => app.getVersion())

/** 用系统浏览器打开外链（仅允许 http/https） */
handle('open-external', async (_e, url) => {
  const u = externalUrl(url)
  if (!u) return { ok: false }
  await shell.openExternal(u)
  return { ok: true }
})

/**
 * 打开站内路由窗口（浏览器 window.open 的替代）。
 *
 * hash 形如 '#/main' 或 '#/scripts'。
 * 主屏用全屏，其他用普通可调窗口。
 */
handle('open-window', async (_e, hash) => {
  if (typeof hash !== 'string' || hash.length > 2048) return { ok: false }
  const h = hash.startsWith('#') ? hash : '#' + hash
  const route = h.split('?')[0]
  if (!['#/main', '#/main-screen', '#/scripts', '#/game', '#/game/2048', '#/thanks'].includes(route)) {
    return { ok: false }
  }
  const isMain = route === '#/main' || route === '#/main-screen'
  if (isMain) {
    /* 主屏复用同一个窗口，重复点击不叠窗 */
    if (screenWin && !screenWin.isDestroyed()) {
      screenWin.focus()
      return { ok: true }
    }
    screenWin = new BrowserWindow({
      /*
       * 默认窗口化，不直接全屏。
       *
       * 会议开始前主席通常要先摆窗口（拖到投影屏、调整大小），
       * 一上来就全屏会挡住桌面，反而更难操作。
       * 需要全屏时按 F11，或点主屏右下角的「全屏」按钮。
       */
      width: 1280,
      height: 800,
      minWidth: 960,
      minHeight: 600,
      autoHideMenuBar: true,
      backgroundColor: '#101216',
      title: 'PKMUN 主屏幕',
      webPreferences: { contextIsolation: true, nodeIntegration: false },
    })
    await screenWin.loadFile(indexPath, { hash: h.slice(1) })
    screenWin.on('closed', () => {
      screenWin = null
    })
    return { ok: true }
  }

  /* 话术库 / 小游戏等：普通窗口 */
  const w = new BrowserWindow({
    width: 1180,
    height: 840,
    autoHideMenuBar: true,
    backgroundColor: '#f7f7f7',
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  })
  await w.loadFile(indexPath, { hash: h.slice(1) })
  return { ok: true }
})

/** 主屏：独立全屏窗口 */
handle('open-main-screen', async () => {
  if (screenWin && !screenWin.isDestroyed()) {
    screenWin.focus()
    return { ok: true }
  }
  screenWin = new BrowserWindow({
    // 与 open-window 保持一致：默认窗口化，全屏由用户主动触发
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    autoHideMenuBar: true,
    backgroundColor: '#101216',
    title: 'PKMUN 主屏幕',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  await screenWin.loadFile(indexPath, {
    hash: '/main',
  })
  screenWin.on('closed', () => {
    screenWin = null
  })
  return { ok: true }
})

/* ---------------- 窗口 ---------------- */

function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1200,
    minHeight: 780,
    title: 'PKMUN 通用会议主持系统',
    backgroundColor: '#101216',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      // localStorage 跨窗口共享，保证控制台与主屏同步
      webSecurity: true,
    },
  })

  diag('loadFile: ' + indexPath + ' exists=' + fs.existsSync(indexPath))
  mainWin
    .loadFile(indexPath)
    .then(() => diag('loadFile OK'))
    .catch((e) => diag('loadFile FAIL: ' + (e && e.message ? e.message : String(e))))

  mainWin.on('closed', () => {
    mainWin = null
    if (screenWin && !screenWin.isDestroyed()) screenWin.close()
  })
}

app.on('web-contents-created', (_event, contents) => {
  contents.on('will-navigate', (event) => event.preventDefault())
  contents.on('will-frame-navigate', (event) => event.preventDefault())
  contents.setWindowOpenHandler(({ url }) => {
    const external = externalUrl(url)
    if (external) void shell.openExternal(external).catch((err) => logCrash('openExternal', err))
    return { action: 'deny' }
  })
})

app.whenReady().then(() => {
  diag('app ready, creating window')
  createMainWindow()
  diag('window created: ' + (mainWin ? mainWin.id : 'null'))
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  diag('window-all-closed -> quitting')
  if (process.platform !== 'darwin') app.quit()
})
