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
    return { ok: true, user }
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
      }
    }
  } catch {
    /* 断网：信任本地有效期 */
  }
  return { valid: true, user }
})

ipcMain.handle('auth:logout', async () => {
  clearAuth()
  return { ok: true }
})

/** 主屏：独立全屏窗口 */
ipcMain.handle('open-main-screen', async () => {
  if (screenWin && !screenWin.isDestroyed()) {
    screenWin.focus()
    return { ok: true }
  }
  screenWin = new BrowserWindow({
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: '#101216',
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

  mainWin.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))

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
  createMainWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
