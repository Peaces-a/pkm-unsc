<template>
  <div class="controls">
    <div class="status">
      <span class="dot" :class="dotTone" />
      <span>{{ sync.supported ? (sync.mainOnline ? '主屏在线' : '主屏离线') : '同步不可用' }}</span>
    </div>

    <div class="divider" />

    <button class="btn btn-sm" type="button" @click="openMain">打开主屏</button>
    <button
      class="btn btn-sm"
      :class="sync.mainEntered ? 'btn-quiet' : 'btn-primary'"
      type="button"
      @click="toggleMain"
    >
      {{ sync.mainEntered ? '主屏关闭' : '主屏进入' }}
    </button>

    <label class="zoom" title="只放大主屏窗口，控制台不受影响">
      <span>缩放</span>
      <select :value="mainZoom" @change="onZoomChange">
        <option v-for="s in MAIN_ZOOM_STEPS" :key="s" :value="s">{{ Math.round(s * 100) }}%</option>
      </select>
    </label>

    <div class="divider" />

    <div class="push">
      <span class="push-label">推送动画</span>
      <button class="push-btn pass" type="button" @click="push('pass')">通过</button>
      <button class="push-btn veto" type="button" @click="push('veto')">否决</button>
      <button class="push-btn fail" type="button" @click="push('fail')">未通过</button>
    </div>

    <button class="btn btn-sm" type="button" @click="openScripts">
      <Icon name="sparkles" :size="14" />
      <span>话术库</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useMessage } from 'naive-ui'
import Icon from '@/components/Icon.vue'
import { useSyncStore } from '@/stores/useSyncStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { MAIN_WINDOW_TARGET, SCRIPTS_WINDOW_TARGET, openAppWindow } from '@/core/utils'
import { MAIN_ZOOM_STEPS, useMainZoomControl } from '@/composables/useMainZoom'
import type { DraftStatus } from '@/core/types'

const sync = useSyncStore()
const draft = useDraftStore()
const message = useMessage()
const { zoom: mainZoom, setZoom } = useMainZoomControl()

const dotTone = computed(() => {
  if (!sync.supported) return 'bad'
  return sync.mainOnline ? 'ok' : 'idle'
})

function onZoomChange(e: Event): void {
  const value = Number((e.target as HTMLSelectElement).value)
  setZoom(value)
}

function openMain(): void {
  const w = openAppWindow('/main', 'popup=yes,width=1600,height=900', MAIN_WINDOW_TARGET)
  if (!w) message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试')
}

function openScripts(): void {
  const w = openAppWindow('/scripts', 'popup=yes,width=1180,height=840', SCRIPTS_WINDOW_TARGET)
  if (!w) message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试')
}

function toggleMain(): void {
  if (sync.mainEntered) {
    sync.closeMain()
    message.info('已关闭主屏，回到开屏欢迎界面')
  } else {
    sync.allowMainEnter()
    message.success('已允许主屏进入系统')
  }
}

function push(status: DraftStatus): void {
  if (!sync.supported) {
    message.warning('当前环境不支持 BroadcastChannel')
    return
  }
  const name = draft.activeDraft?.name || '决议草案'
  sync.pushAnnounce(status, name)
  message.success(status === 'pass' ? '已推送：通过' : status === 'veto' ? '已推送：否决' : '已推送：未通过')
}
</script>

<style scoped>
.controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-muted);
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #b7bec6;
}
.dot.ok {
  background: var(--ok);
}
.dot.bad {
  background: var(--bad);
}

.divider {
  width: 1px;
  height: 18px;
  background: var(--hairline);
}

.zoom {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 8px;
  font-size: 12px;
  color: var(--text-muted);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-control);
}
.zoom select {
  font-family: inherit;
  font-size: 12px;
  color: var(--text-primary);
  background: transparent;
  border: none;
  outline: none;
  cursor: pointer;
}

.push {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.push-label {
  margin-right: 2px;
  font-size: 12px;
  color: var(--text-muted);
}

/* 结果按钮：只用语义色的细边框，不做药丸发光 */
.push-btn {
  height: 26px;
  padding: 0 9px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  background: var(--surface-card);
  border: 1px solid var(--hairline-strong);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 140ms var(--ease), border-color 140ms var(--ease),
    color 140ms var(--ease);
}
.push-btn.pass {
  color: var(--ok);
  border-color: rgba(47, 125, 85, 0.3);
}
.push-btn.pass:hover {
  background: var(--ok-wash);
}
.push-btn.veto {
  color: var(--bad);
  border-color: rgba(157, 59, 59, 0.3);
}
.push-btn.veto:hover {
  background: var(--bad-wash);
}
.push-btn.fail {
  color: var(--text-secondary);
  border-color: var(--hairline-strong);
}
.push-btn.fail:hover {
  background: var(--surface-sunken);
}
</style>

