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
  /**
   * 打开站内路由的新窗口。
   *
   * 打包后页面是 file://，window.open 会命中主进程的
   * setWindowOpenHandler（只放行外链），站内路由全被 deny。
   * 所以站内开窗统一走这个桥，由主进程创建原生窗口。
   */
  openWindow: (hash) => ipcRenderer.invoke('open-window', hash),
  /** 当前客户端版本（读 package.json 的 version） */
  appVersion: () => ipcRenderer.invoke('app-version'),
  /** 用系统浏览器打开外链（下载页） */
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
})
