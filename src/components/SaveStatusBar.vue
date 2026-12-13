<template>
  <div class="save-block">
    <div class="save-status" :class="statusTone">{{ statusText }}</div>
    <div class="save-actions">
      <button class="save-btn" type="button" @click="onSave">
        <Icon name="save" :size="14" />
        <span>保存</span>
      </button>
      <button class="save-btn" type="button" @click="onBackup">
        <Icon name="download" :size="14" />
        <span>备份</span>
      </button>
      <button class="save-btn" type="button" @click="fileInput?.click()">
        <Icon name="upload" :size="14" />
        <span>导入</span>
      </button>
    </div>

    <!-- 重置会议：清空全部数据并回到开屏的模式选择界面 -->
    <button class="reset-btn" type="button" @click="onResetMeeting">
      <Icon name="refresh" :size="13" />
      <span>重置会议</span>
    </button>

    <!--
      更新提示：只在客户端出现，且不打断操作。
      一行低调的文字 + 一个「查看」，点开才弹详情。
      网页版刷新即最新，不显示这条（useUpdateStore.check 里已跳过）。
    -->
    <button v-if="update.visible" class="update-tip" type="button" @click="showUpdateDialog">
      <Icon name="refresh" :size="12" class="update-icon" />
      <span class="update-text">有新版本 {{ update.info?.version }}</span>
      <span class="update-link">查看</span>
    </button>

    <!-- 账号：管理员可见「账号管理」，所有人可见当前账号与退出 -->
    <div v-if="auth.authed" class="account-block">
      <div class="account-row">
        <span class="account-name" :title="auth.user?.username">{{ auth.user?.username }}</span>
        <span class="account-role">{{ auth.isAdmin ? '管理员' : '用户' }}</span>
        <span class="grow" />
        <button class="account-link" type="button" @click="onLogout">退出</button>
      </div>
      <RouterLink v-if="auth.isAdmin" to="/admin" class="account-admin">
        <Icon name="sliders" :size="13" />
        <span>账号管理</span>
      </RouterLink>
    </div>

    <input ref="fileInput" type="file" accept=".json" class="hidden-input" @change="onFile" />
    <dl class="shortcuts">
      <div><dt>保存</dt><dd>Ctrl S</dd></div>
      <div><dt>备份</dt><dd>Ctrl B</dd></div>
      <div><dt>导入</dt><dd>Ctrl I</dd></div>
      <div><dt>切页</dt><dd>Alt 1-9</dd></div>
      <div><dt>计时</dt><dd>空格</dd></div>
      <div><dt>重置</dt><dd>R</dd></div>
    </dl>
  </div>
</template>

<script setup lang="ts">
import { computed, h, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import Icon from '@/components/Icon.vue'
import { markJustReset } from '@/core/mode'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/stores/useAuthStore'
import { useUpdateStore } from '@/stores/useUpdateStore'
import { SAVE_NOTICE_EVERY, useConferenceStore } from '@/stores/useConferenceStore'
import { useSyncStore } from '@/stores/useSyncStore'

const conference = useConferenceStore()
const message = useMessage()
const dialog = useDialog()
const auth = useAuthStore()
const update = useUpdateStore()

/**
 * 更新详情弹窗。
 *
 * 不自动弹、不打断会议：用户点了侧栏那行「有新版本」才出现。
 * 主操作用「复制下载链接」而不是直接打开浏览器 ——
 * 会场电脑常常默认浏览器没登录/没网盘，先复制再由用户决定在哪下载更稳。
 */
function showUpdateDialog(): void {
  const info = update.info
  if (!info) return

  const notes = (info.notes ?? []).map((n) => `· ${n}`).join(String.fromCharCode(10))
  dialog.info({
    title: `发现新版本 ${info.version}`,
    content: () =>
      h('div', { style: 'line-height:1.75;font-size:13px' }, [
        h('p', { style: 'margin:0 0 12px;color:#6c6862' }, `当前版本 ${update.current || '—'}`),
        notes ? h('p', { style: 'margin:0 0 14px;white-space:pre-line' }, notes) : null,
        h('p', { style: 'margin:0;color:#6c6862' }, '复制链接后用浏览器打开下载安装包。'),
      ]),
    positiveText: '复制下载链接',
    negativeText: '稍后提醒',
    onPositiveClick: async () => {
      const url = await update.copyLink()
      message.success(`已复制：${url}`)
      // 不给「稍后提醒」留后遗症：复制过就当已知晓
      update.dismiss()
    },
    onNegativeClick: () => update.dismiss(),
  })
}


/** 退出登录：清凭证后回登录页 */
async function onLogout(): Promise<void> {
  dialog.warning({
    title: '退出登录',
    content: '退出后需要重新输入账号密码才能进入。会议数据已保存在本地，不会丢失。',
    positiveText: '退出',
    negativeText: '取消',
    onPositiveClick: async () => {
      /*
       * 退出登录必须整页重载，不能只 router.replace('/login')。
       *
       * 原因：showSplash、投屏状态、主屏窗口的「已进入」标记
       * 都是模块级单例，只换路由它们不会归零 ——
       *   ① 主屏停在会议画面，不回到等待界面
       *   ② 再登录另一个账号时，showSplash 仍是 false，
       *      页面闪一下就直接进会议页，跳过模式选择
       *
       * 会议数据已持久化，重载不会丢。
       */
      await auth.logout()

      // 关掉主屏副窗口，避免它继续显示上一个账号的会议画面
      try {
        const mainWin = window.open('', 'pkm-main-screen')
        mainWin?.close()
      } catch {
        /* 跨域或已被拦截，忽略 */
      }

      // 整页重载到干净起点
      window.location.replace(window.location.pathname)
    },
  })
}

// 自动保存提示：每 N 次保存提示一次，避免刷屏
watch(
  () => conference.saveCount,
  (n) => {
    if (n > 0 && n % SAVE_NOTICE_EVERY === 0) message.success('已自动保存')
  }
)

const fileInput = ref<HTMLInputElement | null>(null)
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  timer = setInterval(() => (now.value = Date.now()), 30000)
  // 静默检查更新：失败无副作用，不阻塞界面
  void update.check()
})
onUnmounted(() => {
  if (timer) clearInterval(timer)
})

const statusText = computed(() => {
  now.value
  if (conference.saveStatus === 'saving') return '正在保存'
  const t = conference.state.lastBackupTime
  if (!t) return conference.backupDue ? '5 分钟未备份' : '自动保存已开启'
  const since = Date.now() - t
  if (since > 5 * 60 * 1000) return `${Math.floor(since / 60000)} 分钟未备份`
  return '刚备份过'
})

const statusTone = computed(() => (statusText.value.includes('未备份') ? 'warn' : 'quiet'))

async function onSave(): Promise<void> {
  await conference.flush()
  message.success('已保存')
}

function onBackup(): void {
  conference.backup()
  message.success('已备份到本地文件')
}

/**
 * 重置会议。
 *
 * 彻底清空：席位、轮次、草案、纪要、话术进度、计时器、会议信息，
 * 以及本地存档与开屏/模式标记，然后回到最初的模式选择界面。
 *
 * 两步走：
 *   1. 清 localStorage / sessionStorage / IndexedDB
 *   2. 整页重载 —— 所有 store 都是模块级单例，只有重载才能真正归零
 */
async function onResetMeeting(): Promise<void> {
  dialog.error({
    title: '重置会议',
    content:
      '将清空本次会议的全部数据（席位、发言名单、文件表决、会议纪要、计时器等），' +
      '并回到最初的会议模式选择界面。此操作不可撤销，建议先备份。确定继续？',
    positiveText: '确认重置',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        /*
         * 先冻结保存，再清数据。
         *
         * 否则 reload 触发 pagehide → flushOnHide()，
         * 会把内存里的旧会议状态又写回 localStorage，
         * 表现为「重置后切到安理会模式，文件表决里还有通用会议的残留」。
         */
        /*
         * 先把主屏退回「关闭 / 欢迎」状态。
         *
         * 主屏是独立窗口，重置只让控制台跳转，主屏完全不知情 ——
         * 它会继续停在上一场的会议界面（显示计时器、上一场的席位）。
         * 必须在清数据之前广播 system-exit（此时同步通道还在）。
         */
        useSyncStore().closeMain()
        // 给通道一点时间把消息送出去，再清 localStorage（通道依赖它）
        await new Promise((r) => setTimeout(r, 120))

        conference.freezeSaves()
        localStorage.clear()
        sessionStorage.clear()
        /*
         * 必须放在两个 clear 之后。
         *
         * markJustReset 写的是 sessionStorage；原先它在 clear 之前调用，
         * 于是标记刚写进去就被 sessionStorage.clear() 自己抹掉了 ——
         * 新页面读不到「刚重置」，不会冻结保存，初始化写入就把旧数据带了回来。
         */
        markJustReset()
        if (typeof indexedDB !== 'undefined') {
          const dbs = await indexedDB.databases?.()
          if (dbs?.length) {
            await Promise.all(
              dbs
                .map((d) => d.name)
                .filter((name): name is string => !!name)
                .map(
                  (name) =>
                    new Promise<void>((resolve) => {
                      const req = indexedDB.deleteDatabase(name)
                      req.onsuccess = () => resolve()
                      req.onerror = () => resolve()
                      req.onblocked = () => resolve()
                    })
                )
            )
          }
        }
        message.success('已重置，正在返回…')
        /*
         * 用 replace 而不是 reload：
         * reload 会重新执行 App 的 onMounted，
         * 里面的 validateBoardStage() / useDraftStore 初始化会立刻
         * 往 localStorage 写回 pkm-draft-board 等键，
         * 于是「重置后仍有残留」。
         *
         * 这里改成跳到一个干净的地址（去掉 hash），
         * 且保存已被冻结，不会再写入。
         */
        window.location.replace(window.location.pathname)
      } catch {
        message.error('重置失败，请手动清理浏览器数据')
      }
    },
  })
}

function onFile(e: Event): void {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = async (ev) => {
    const text = String(ev.target?.result ?? '')
    dialog.warning({
      title: '导入数据',
      content: '导入将覆盖当前所有会议数据，是否继续？',
      positiveText: '继续导入',
      negativeText: '取消',
      onPositiveClick: async () => {
        const ok = await conference.importJson(text)
        if (ok) message.success('已导入')
        else message.error('文件格式错误或无法解析')
      },
    })
  }
  reader.readAsText(file, 'utf-8')
  input.value = ''
}
</script>

<style scoped>
.save-block {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid rgba(233, 237, 241, 0.09);
}

.save-status {
  margin-bottom: 8px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-inverse-muted);
}
.save-status.warn {
  color: #c9a469;
}

.save-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.save-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 30px;
  padding: 0;
  font-family: inherit;
  font-size: 11.5px;
  color: var(--text-inverse-muted);
  background: rgba(233, 237, 241, 0.05);
  border: 1px solid rgba(233, 237, 241, 0.1);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 140ms var(--ease), color 140ms var(--ease);
}
.save-btn:hover {
  color: #fff;
  background: rgba(233, 237, 241, 0.11);
}

.hidden-input {
  display: none;
}

.shortcuts {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 2px 10px;
  margin: 12px 0 0;
  font-size: 11px;
  color: rgba(151, 160, 170, 0.75);
}
.shortcuts > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.shortcuts dt {
  margin: 0;
}
.shortcuts dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
  color: rgba(201, 164, 105, 0.72);
}

/* 重置会议：与保存/备份/导入区分开，用低饱和的危险色提示其破坏性 */
.reset-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 30px;
  margin-top: 10px;
  font-family: inherit;
  font-size: 12.5px;
  color: rgba(217, 105, 107, 0.9);
  background: transparent;
  border: 1px solid rgba(217, 105, 107, 0.24);
  border-radius: var(--radius-control, 6px);
  cursor: pointer;
  transition: color 150ms ease, border-color 150ms ease, background-color 150ms ease;
}
.reset-btn:hover {
  color: #fff;
  background: rgba(217, 105, 107, 0.16);
  border-color: rgba(217, 105, 107, 0.5);
}
.reset-btn:active {
  translate: 0 1px;
}

/* ---------- 更新提示（低调一行，不打断会议） ---------- */
.update-tip {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 28px;
  margin-top: 10px;
  padding: 0 8px;
  font-family: inherit;
  font-size: 11.5px;
  color: rgba(201, 164, 105, 0.9);
  background: rgba(201, 164, 105, 0.08);
  border: 1px solid rgba(201, 164, 105, 0.22);
  border-radius: var(--radius-control, 6px);
  cursor: pointer;
  transition: color 150ms ease, background-color 150ms ease, border-color 150ms ease;
}
.update-tip:hover {
  color: #e8d5b0;
  background: rgba(201, 164, 105, 0.14);
  border-color: rgba(201, 164, 105, 0.38);
}
.update-icon {
  flex: 0 0 auto;
  opacity: 0.85;
}
.update-text {
  flex: 1 1 auto;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.update-link {
  flex: 0 0 auto;
  font-size: 11px;
  opacity: 0.7;
}
.update-tip:hover .update-link {
  opacity: 1;
}

/* ---------- 账号区（侧栏底部） ---------- */
.account-block {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(233, 237, 241, 0.09);
}
.account-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
}
.account-name {
  max-width: 90px;
  font-size: 12px;
  color: rgba(233, 237, 241, 0.72);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.account-role {
  padding: 0 5px;
  font-size: 10.5px;
  line-height: 15px;
  color: rgba(233, 237, 241, 0.42);
  border: 1px solid rgba(233, 237, 241, 0.14);
  border-radius: 3px;
}
.account-link {
  font-family: inherit;
  font-size: 11.5px;
  color: rgba(233, 237, 241, 0.42);
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  transition: color 140ms ease;
}
.account-link:hover {
  color: rgba(233, 237, 241, 0.8);
}
.account-admin {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 28px;
  margin-top: 8px;
  font-size: 12px;
  color: rgba(233, 237, 241, 0.6);
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(233, 237, 241, 0.12);
  border-radius: var(--radius-control, 6px);
  text-decoration: none;
  transition: color 150ms ease, background-color 150ms ease, border-color 150ms ease;
}
.account-admin:hover {
  color: #f0eeea;
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(233, 237, 241, 0.22);
}


</style>

