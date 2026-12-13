/* ============================================================
 * preload：向渲染进程暴露最小可用的鉴权桥
 * ------------------------------------------------------------
 * 只暴露必要的方法，不开 nodeIntegration，
 * 避免渲染进程（网页代码）直接触碰文件系统。
 * ============================================================ */
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('pkm', {
  /** 登录：{ ok, user?, error? } */
  login: (username, password) => ipcRenderer.invoke('auth:login', username, password),
  /** 启动时校验本地凭证：{ valid, user? } */
  checkAuth: () => ipcRenderer.invoke('auth:check'),
  /** 退出登录：清除本地加密凭证 */
  logout: () => ipcRenderer.invoke('auth:logout'),
  /** 打开主屏全屏窗口 */
  openMainScreen: () => ipcRenderer.invoke('open-main-screen'),
})
