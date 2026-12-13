/* ============================================================
 * 版本检查
 * ------------------------------------------------------------
 * 只在 Electron 客户端里工作：网页版刷新即最新，不需要提示。
 *
 * 设计原则：
 *   · 静默检查，失败不打扰（断网、接口异常都当「没有更新」）
 *   · 结果放侧栏一行低调提示，不弹模态框
 *   · 用户主动点开才看到更新详情与下载链接
 * ============================================================ */
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { isElectron } from '@/core/api'

/** 与 public/version.json 对应 */
interface VersionInfo {
  version: string
  date?: string
  url?: string
  notes?: string[]
}

export const useUpdateStore = defineStore('update', () => {
  /** 当前客户端版本（Electron 里由主进程提供，网页版为空） */
  const current = ref('')
  /** 有新版本时才非空 */
  const info = ref<VersionInfo | null>(null)
  /** 是否已完成一次检查（避免界面闪烁） */
  const checked = ref(false)
  /** 用户点了「稍后提醒」，本次会话不再显示 */
  const dismissed = ref(false)

  const hasUpdate = computed(() => !!info.value)

  /** 提示是否应该显示 */
  const visible = computed(() => hasUpdate.value && !dismissed.value)

  /**
   * 语义化版本比较。
   * 返回 >0 表示 a 比 b 新。
   */
  function compare(a: string, b: string): number {
    const pa = a.split('.').map((n) => parseInt(n, 10) || 0)
    const pb = b.split('.').map((n) => parseInt(n, 10) || 0)
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] ?? 0) - (pb[i] ?? 0)
      if (d !== 0) return d
    }
    return 0
  }

  /** 检查更新（静默，失败无副作用） */
  async function check(): Promise<void> {
    if (!isElectron()) {
      checked.value = true
      return
    }

    try {
      /* 当前版本：主进程读 package.json 的 version */
      const bridge = (window as unknown as { pkm?: { appVersion?: () => Promise<string> } }).pkm
      current.value = (await bridge?.appVersion?.()) ?? ''

      /*
       * 版本清单从站点根目录读，不用 Serverless 函数 ——
       * 发版时只改 public/version.json 一个文件即可。
       */
      const res = await fetch(`${location.protocol === 'file:' ? 'https://peace8.dpdns.org' : ''}/version.json`, {
        cache: 'no-store',
      })
      if (!res.ok) return
      const remote = (await res.json()) as VersionInfo
      if (!remote?.version) return

      if (current.value && compare(remote.version, current.value) > 0) {
        info.value = remote
      }
    } catch {
      /* 断网 / 接口异常：静默忽略 */
    } finally {
      checked.value = true
    }
  }

  /** 稍后提醒：本次会话不再显示 */
  function dismiss(): void {
    dismissed.value = true
  }

  /** 打开下载页（Electron 里用系统浏览器） */
  async function openDownload(): Promise<void> {
    const url = info.value?.url || 'https://peace8.dpdns.org/download'
    const bridge = (window as unknown as { pkm?: { openExternal?: (u: string) => Promise<void> } }).pkm
    if (bridge?.openExternal) {
      await bridge.openExternal(url)
      return
    }
    window.open(url, '_blank', 'noopener')
  }

  /** 复制下载链接到剪贴板 */
  async function copyLink(): Promise<string> {
    const url = info.value?.url || 'https://peace8.dpdns.org/download'
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      /* 剪贴板不可用时退化为提示用户手动复制 */
    }
    return url
  }

  return {
    current,
    info,
    checked,
    visible,
    hasUpdate,
    check,
    dismiss,
    openDownload,
    copyLink,
  }
})
