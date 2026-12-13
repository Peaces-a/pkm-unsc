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

/** Token 有效期：10 小时（与云端一致，断网时靠它判断） */
const TOKEN_TTL_MS = 10 * 60 * 60 * 1000

const TOKEN_FILE = () => path.join(app.getPath('userData'), 'auth.bin')
const META_FILE = () => path.join(app.getPath('userData'), 'auth.json')

let mainWin = null
let screenWin = null

/* ---------------- Token 存取（系统密钥加密） ---------------- */

function saveAuth(token, user) {
  try {
    if (safeStorage.isEncryptionAvailable()) {
      fs.writeFileSync(TOKEN_FILE(), safeStorage.encryptString(token))
    } else {
      // 系统不支持加密时退化为明文（极少见，如某些 Linux 无 keyring）
      fs.writeFileSync(TOKEN_FILE(), Buffer.from(token, 'utf8'))
    }
    fs.writeFileSync(META_FILE(), JSON.stringify(user), 'utf8')
  } catch (e) {
    console.error('[auth] 保存凭证失败', e)
  }
}

function loadAuth() {
  try {
    if (!fs.existsSync(TOKEN_FILE()) || !fs.existsSync(META_FILE())) return null
    const buf = fs.readFileSync(TOKEN_FILE())
    const token = safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(buf)
      : buf.toString('utf8')
    const user = JSON.parse(fs.readFileSync(META_FILE(), 'utf8'))
    return { token, user }
  } catch {
    return null
  }
}

function clearAuth() {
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
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

/* ---------------- IPC ---------------- */

ipcMain.handle('auth:login', async (_e, username, password) => {
  try {
    const r = await api('/api/login', { username, password })
    if (!r.ok) return { ok: false, error: r.data?.error || '账号或密码错误' }
    const user = {
      username: r.data.username,
      role: r.data.role,
      exp: r.data.exp,
    }
    saveAuth(r.data.token, user)
    /*
     * 同时把 token 交给渲染进程。
     *
     * 账号管理页要用 Authorization: Bearer <token> 调 /api/admin，
     * 它读的是 localStorage['pkm-auth-token']。
     * 只把 token 留在主进程的加密文件里，那边会拿到空串 → 401「登录已过期」。
     * 主进程仍保留加密副本用于启动校验，两者并存。
     */
    return { ok: true, user, token: r.data.token }
  } catch (e) {
    return { ok: false, error: '无法连接服务器，请检查网络' }
  }
})

ipcMain.handle('auth:check', async () => {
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
  } catch {
    /* 断网：信任本地有效期 */
  }
  return { valid: true, user, token }
})

ipcMain.handle('auth:logout', async () => {
  clearAuth()
  return { ok: true }
})

/** 当前客户端版本 */
ipcMain.handle('app-version', () => app.getVersion())

/** 用系统浏览器打开外链（仅允许 http/https） */
ipcMain.handle('open-external', async (_e, url) => {
  const u = String(url || '')
  if (!/^https?:\/\//i.test(u)) return { ok: false }
  await shell.openExternal(u)
  return { ok: true }
})

/**
 * 打开站内路由窗口（浏览器 window.open 的替代）。
 *
 * hash 形如 '#/main' 或 '#/scripts'。
 * 主屏用全屏，其他用普通可调窗口。
 */
ipcMain.handle('open-window', async (_e, hash) => {
  const h = String(hash || '').startsWith('#') ? String(hash) : '#' + String(hash || '')
  const isMain = h.startsWith('#/main')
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
    await screenWin.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: h.slice(1) })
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
  await w.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: h.slice(1) })
  return { ok: true }
})

/** 主屏：独立全屏窗口 */
ipcMain.handle('open-main-screen', async () => {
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
  await screenWin.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), {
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

  const indexPath = path.join(__dirname, '..', 'dist', 'index.html')
  diag('loadFile: ' + indexPath + ' exists=' + fs.existsSync(indexPath))
  mainWin
    .loadFile(indexPath)
    .then(() => diag('loadFile OK'))
    .catch((e) => diag('loadFile FAIL: ' + (e && e.message ? e.message : String(e))))

  // 外链用系统浏览器打开，不在应用内导航
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWin.on('closed', () => {
    mainWin = null
    if (screenWin && !screenWin.isDestroyed()) screenWin.close()
  })
}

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
