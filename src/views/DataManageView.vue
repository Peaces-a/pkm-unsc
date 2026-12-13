<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">
          <span class="seat-rule">02</span>
          数据管理
        </h1>
        <p class="page-note">
          自动保存已开启。可备份为 JSON 文件、导入旧版存档（兼容 pkm-unsc-v41），或清空全部数据。
        </p>
      </div>
    </div>

    <div class="stat-strip">
      <div class="stat-cell">
        <span class="stat-label">委员会</span>
        <span class="stat-cell-num text-base">{{ conference.state.committee || '—' }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">会期</span>
        <span class="stat-cell-num text-base">{{ conference.state.session || '—' }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">席位</span>
        <span class="stat-cell-num">{{ conference.state.countries.length }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">动议</span>
        <span class="stat-cell-num">{{ conference.state.motions.length }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">文件</span>
        <span class="stat-cell-num">{{ conference.state.drafts.length }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">纪要</span>
        <span class="stat-cell-num">{{ conference.state.minutes.length }}</span>
      </div>
    </div>

    <div class="section">
      <div class="panel">
        <div class="panel-head">
          <div class="panel-title">备份与恢复</div>
          <div class="meta">{{ lastBackupText }} · {{ saveStatusText }}</div>
        </div>
        <div class="row">
          <button class="btn btn-primary" type="button" @click="onBackup">备份为 JSON</button>
          <button class="btn" type="button" @click="fileInput?.click()">导入 JSON</button>
          <button class="btn" type="button" @click="onSaveNow">立即保存</button>
        </div>
        <input ref="fileInput" type="file" accept=".json" class="hidden-input" @change="onFile" />
      </div>

      <div class="panel danger">
        <div class="panel-head">
          <div class="panel-title">清空数据</div>
        </div>
        <p class="danger-note">恢复默认设置会删除全部席位、动议、文件与纪要，不可撤销。建议先备份。</p>
        <button class="btn btn-danger" type="button" @click="onReset">恢复默认并清空</button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { fmtTs } from '@/core/utils'

const conference = useConferenceStore()
const message = useMessage()
const dialog = useDialog()
const fileInput = ref<HTMLInputElement | null>(null)
const now = ref(Date.now())
let ticker: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  ticker = setInterval(() => (now.value = Date.now()), 30000)
})
onUnmounted(() => {
  if (ticker) clearInterval(ticker)
})

const lastBackupText = computed(() => {
  now.value
  const t = conference.state.lastBackupTime
  return t ? `上次备份 ${fmtTs(t)}` : '尚未备份'
})

const saveStatusText = computed(() => {
  switch (conference.saveStatus) {
    case 'saving':
      return '正在保存'
    case 'saved':
      return '已保存'
    default:
      return '待保存'
  }
})

function onBackup(): void {
  conference.backup()
  message.success('已备份到本地文件')
}

async function onSaveNow(): Promise<void> {
  await conference.flush()
  message.success('已保存')
}

function onFile(e: Event): void {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = (ev) => {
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

function onReset(): void {
  dialog.error({
    title: '恢复默认并清空全部数据',
    content: '确定要恢复默认设置并清空全部会议数据吗？此操作不可撤销。',
    positiveText: '确定清空',
    negativeText: '取消',
    onPositiveClick: async () => {
      await conference.resetAll()
      message.success('已恢复默认设置')
    },
  })
}
</script>

<style scoped>
.section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 24px;
}
.meta {
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.danger {
  border-color: rgba(157, 59, 59, 0.22);
}
.danger-note {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
  max-width: 62ch;
}
.hidden-input {
  display: none;
}
.btn-danger {
  color: var(--bad);
  border-color: rgba(157, 59, 59, 0.34);
}
.btn-danger:hover {
  color: #fff;
  background: var(--bad);
  border-color: var(--bad);
}
</style>

