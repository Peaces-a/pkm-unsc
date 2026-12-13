<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">
          <span class="seat-rule">00</span>
          席位设置
        </h1>
        <p class="page-note">
          填写议题、勾选参会代表团并指定席位类型。联合国官员席位单独列出，不计入法定人数。
        </p>
      </div>
    </div>

    <div class="grid-two">
      <div class="panel">
        <div class="panel-title">会议信息</div>
        <div class="field-row">
          <label class="field-cell">
            <span class="field-label">委员会名称</span>
            <input v-model="conference.state.committee" class="field" placeholder="例如：联合国安全理事会 / 经社理事会" />
          </label>
          <label class="field-cell">
            <span class="field-label">会期编号</span>
            <input v-model="conference.state.session" class="field" placeholder="例如：第一会期" />
          </label>
        </div>
        <label class="field-cell mt-3">
          <span class="field-label">本次议题</span>
          <input v-model="conference.state.topic" class="field" placeholder="例如：波斯尼亚和黑塞哥维那地区局势" />
        </label>
      </div>

      <div class="side-stack">
        <form class="panel compact" @submit.prevent="onAddCustom">
          <div class="panel-title">添加自定义席位</div>
          <div class="field-row tight">
            <label class="field-cell grow">
              <input v-model="customName" class="field" placeholder="席位名称" />
              <span v-if="customErrors.name" class="err">{{ customErrors.name }}</span>
            </label>
            <select v-model="customType" class="field select">
              <option value="observer">观察员</option>
              <option value="member">非常任</option>
              <option value="permanent">常任</option>
              <option value="other">其他</option>
            </select>
            <button type="submit" class="btn btn-sm btn-primary">添加</button>
          </div>

          <!-- 「其他」类别可自选国旗：内置图库 / 国家代码 / 本地图片文件 -->
          <div v-if="customType === 'other'" class="flag-picker-wrap">
            <div class="field-row tight flag-picker">
              <FlagIcon :code="customCode" :name="customName || '其他'" />
              <select v-model="customCode" class="field select grow">
                <option value="">不使用国旗（联合国旗）</option>
                <option v-for="[cn, cc] in countryList" :key="`${cn}-${cc}`" :value="cc">{{ cn }} · {{ cc }}</option>
              </select>
              <input
                v-model="customCode"
                class="field code-input"
                placeholder="代码"
                title="可输入两位国家代码（cn / us / jp），或 public/flags 下的文件名"
              />
            </div>
            <div class="field-row tight flag-file-row">
              <label class="btn btn-sm flag-file-btn">
                从本地选择图片
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif"
                  class="flag-file-input"
                  @change="onPickFlagFile"
                />
              </label>
              <span v-if="flagFileName" class="flag-file-name">{{ flagFileName }}</span>
              <button v-if="flagFileName" class="btn btn-sm" type="button" @click="clearFlagFile">
                清除
              </button>
            </div>
          </div>
        </form>

        <form class="panel compact" @submit.prevent="onAddOfficial">
          <div class="panel-title">添加联合国官员席位</div>
          <div class="field-row tight">
            <input v-model="officialName" class="field grow" placeholder="例如：秘书长、副秘书长" />
            <button type="submit" class="btn btn-sm btn-primary">添加</button>
          </div>
        </form>
      </div>
    </div>

    <div class="toolbar">
      <input v-model="seats.search" class="field search" placeholder="按名称筛选" />
      <select v-model="seats.filter" class="field select filter">
        <option value="all">全部席位</option>
        <option value="selected">仅已勾选</option>
        <option value="unselected">仅未勾选</option>
        <option value="custom">仅自定义</option>
        <option value="official">仅联合国官员</option>
        <option value="permanent">常任理事国</option>
        <option value="member">非常任理事国</option>
        <option value="observer">观察员 / 列席</option>
        <option value="other">其他</option>
      </select>
      <button class="btn btn-sm" type="button" @click="seats.applyPreset15()">安理会 15 席模板</button>
      <button class="btn btn-sm" type="button" @click="seats.selectAll()">全选</button>
      <button class="btn btn-sm" type="button" @click="onClearAll">清空勾选</button>
    </div>

    <div class="stat-strip">
      <div class="stat-cell">
        <span class="stat-label">已勾选</span>
        <span class="stat-cell-num">{{ seats.stats.selectedTotal }}<small class="total"> / {{ seats.stats.total }}</small></span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">常任</span>
        <span class="stat-cell-num">{{ seats.stats.permanent }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">非常任</span>
        <span class="stat-cell-num">{{ seats.stats.member }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">观察员 / 列席</span>
        <span class="stat-cell-num">{{ seats.stats.observer }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">联合国官员</span>
        <span class="stat-cell-num">{{ seats.stats.official }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">其他</span>
        <span class="stat-cell-num">{{ seats.stats.other }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-label">理事国合计</span>
        <span class="stat-cell-num">{{ seats.stats.councilTotal }}</span>
      </div>
    </div>

    <div v-if="seats.filtered.length === 0" class="empty">没有匹配的席位</div>
    <div v-else class="seat-list">
      <div
        v-for="seat in seats.filtered"
        :key="seat.id"
        class="row"
        :class="{ on: seat.selected }"
        @click="onRowClick($event, seat.id)"
      >
        <input
          type="checkbox"
          :checked="seat.selected"
          class="check"
          @change="onToggle(seat.id, $event)"
        />
        <!-- 「其他」类席位的国旗可点击更换（图标本身即入口，不额外占位） -->
        <button
          v-if="seat.type === 'other'"
          class="row-flag-btn"
          type="button"
          title="点击更换国旗"
          @click.stop="openFlagPicker(seat.id)"
        >
          <FlagIcon :code="seat.code" :name="seat.name" :custom="seat.custom" />
        </button>
        <FlagIcon
          v-else
          :code="seat.code"
          :name="seat.name"
          :custom="seat.custom"
          :official="seat.type === 'official'"
        />
        <span class="row-name">{{ seat.name }}</span>
        <select class="row-type" :value="seat.type" @click.stop @change="onTypeChange(seat.id, $event)">
          <option value="official">联合国官员</option>
          <option value="permanent">常任</option>
          <option value="member">非常任</option>
          <option value="observer">观察员</option>
          <option value="other">其他</option>
        </select>
        <button v-if="seat.custom" class="row-del" type="button" title="删除席位" @click.stop="onDelete(seat.id, seat.name)">
          删除
        </button>
      </div>
    </div>

    <!-- 更换国旗：点席位行内的国旗图标弹出 -->
    <div v-if="flagTargetId" class="flag-modal-mask" @click.self="closeFlagPicker">
      <div class="flag-modal">
        <div class="flag-modal-head">
          <span class="flag-modal-title">更换国旗 · {{ flagTargetName }}</span>
          <button class="flag-modal-close" type="button" @click="closeFlagPicker">×</button>
        </div>
        <div class="flag-modal-preview">
          <FlagIcon :code="flagDraftCode" :name="flagTargetName" />
          <input
            v-model="flagDraftCode"
            class="field code-input"
            placeholder="国家代码 / 文件名"
            title="可输入两位国家代码（cn / us / jp），或 public/flags 下的文件名"
          />
        </div>
        <select v-model="flagDraftCode" class="field select flag-modal-select">
          <option value="">不使用国旗（联合国旗）</option>
          <option v-for="[cn, cc] in countryList" :key="`${cn}-${cc}`" :value="cc">{{ cn }} · {{ cc }}</option>
        </select>
        <div class="flag-modal-file">
          <label class="btn btn-sm flag-file-btn">
            从本地选择图片
            <input
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif"
              class="flag-file-input"
              @change="onModalPickFlag"
            />
          </label>
          <span v-if="flagDraftName" class="flag-file-name">{{ flagDraftName }}</span>
        </div>
        <div class="flag-modal-foot">
          <button class="btn btn-sm" type="button" @click="closeFlagPicker">取消</button>
          <button class="btn btn-sm btn-primary" type="button" @click="applyFlag">确定</button>
        </div>
      </div>
    </div>
    <div class="footer-actions">
      <button class="btn btn-sm" type="button" @click="onResetAll">恢复默认并清空全部数据</button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import FlagIcon from '@/components/FlagIcon.vue'
import { COUNTRY_DATA } from '@/data/countries'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import type { SeatType } from '@/core/types'

const conference = useConferenceStore()
const seats = useSeatsStore()
const message = useMessage()
const dialog = useDialog()

const officialName = ref('')

/*
 * 自定义席位表单：原本用 zod + vee-validate 做「非空 + 枚举」两条校验，
 * 为这两条规则引入两套校验库并不划算（且 zod < 4.6.6 存在内存耗尽漏洞），
 * 这里改为手写校验，行为与原先一致。
 */
const customName = ref('')

/** 可选国旗的国家列表（来自本地国家库，代码与 public/flags 一致） */
const countryList = COUNTRY_DATA
const customType = ref<'observer' | 'member' | 'permanent' | 'other'>('observer')
/** 「其他」类别自选国旗的国家代码（空 = 用联合国旗兜底） */
const customCode = ref('')
/** 从本地选择的国旗文件名（仅用于界面提示） */
const flagFileName = ref('')

/**
 * 读取本地图片并压缩成 DataURL 存入席位。
 *
 * 直接存原图会让存档（IndexedDB + localStorage 镜像）迅速膨胀，
 * 所以统一缩放到 96px 宽、转成 WebP/PNG 再存，通常只有几 KB。
 */
async function onPickFlagFile(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    message.warning('请选择图片文件')
    return
  }
  try {
    customCode.value = await shrinkImageToDataUrl(file)
    flagFileName.value = file.name
  } catch {
    message.warning('图片读取失败，请换一张试试')
  } finally {
    // 允许重复选择同一文件
    input.value = ''
  }
}

function clearFlagFile(): void {
  customCode.value = ''
  flagFileName.value = ''
}

/** 把图片缩到 96px 宽并转 DataURL（保持宽高比，透明背景保留） */
function shrinkImageToDataUrl(file: File, maxWidth = 96): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / (img.naturalWidth || maxWidth))
        const w = Math.max(1, Math.round((img.naturalWidth || maxWidth) * scale))
        const h = Math.max(1, Math.round((img.naturalHeight || maxWidth) * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) { reject(new Error('no ctx')); return }
        ctx.drawImage(img, 0, 0, w, h)
        // 优先 WebP（更小），不支持时浏览器自动回落 PNG
        const webp = canvas.toDataURL('image/webp', 0.9)
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png'))
      } catch (err) {
        reject(err)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('load failed')) }
    img.src = url
  })
}
const customErrors = ref<{ name?: string }>({})

function onAddCustom(): void {
  const name = customName.value.trim()
  customErrors.value = {}
  if (!name) {
    customErrors.value = { name: '请输入席位名称' }
    return
  }
  // 注意：DataURL 的 base64 是大小写敏感的，不能整体转小写
  const ok = seats.addCustom(name, customType.value as SeatType, customCode.value.trim())
  if (!ok) {
    message.warning('该席位已存在或名称为空')
    return
  }
  message.success(`已添加 ${name}`)
  customName.value = ''
  customType.value = 'observer'
  customCode.value = ''
  flagFileName.value = ''
}

function onAddOfficial(): void {
  const n = officialName.value.trim()
  if (!n) {
    message.warning('请输入官员席位名称')
    return
  }
  if (!seats.addOfficial(n)) {
    message.warning('该席位已存在')
    return
  }
  officialName.value = ''
  message.success(`已添加 ${n}`)
}

function onToggle(id: string, e: Event): void {
  seats.setSelected(id, (e.target as HTMLInputElement).checked)
}

function onTypeChange(id: string, e: Event): void {
  seats.setType(id, (e.target as HTMLSelectElement).value as SeatType)
}


/** 选旗弹窗：目标席位 id（null = 关闭） */
const flagTargetId = ref<string | null>(null)
const flagDraftCode = ref('')
const flagDraftName = ref('')

const flagTargetName = computed(() => {
  const s = flagTargetId.value ? seats.find(flagTargetId.value) : null
  return s ? s.name : ''
})

function openFlagPicker(id: string): void {
  const s = seats.find(id)
  if (!s) return
  flagTargetId.value = id
  flagDraftCode.value = s.code || ''
  flagDraftName.value = ''
}

function closeFlagPicker(): void {
  flagTargetId.value = null
  flagDraftCode.value = ''
  flagDraftName.value = ''
}

async function onModalPickFlag(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    flagDraftCode.value = await shrinkImageToDataUrl(file)
    flagDraftName.value = file.name
  } catch {
    message.warning('图片读取失败，请换一张试试')
  } finally {
    input.value = ''
  }
}

function applyFlag(): void {
  if (!flagTargetId.value) return
  seats.setCode(flagTargetId.value, flagDraftCode.value.trim())
  message.success('国旗已更新')
  closeFlagPicker()
}

function onRowClick(e: MouseEvent, id: string): void {
  const target = e.target as HTMLElement
  if (target.closest('select') || target.tagName === 'INPUT' || target.closest('button')) return
  const seat = seats.find(id)
  if (seat) seats.setSelected(id, !seat.selected)
}

function onClearAll(): void {
  dialog.warning({
    title: '清空勾选',
    content: '确定要清空所有勾选吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      seats.clearAll()
      message.success('已清空')
    },
  })
}

function onDelete(id: string, name: string): void {
  dialog.warning({
    title: '删除席位',
    content: `确定要删除「${name}」吗？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: () => {
      seats.removeSeat(id)
      message.success('已删除')
    },
  })
}

function onResetAll(): void {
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
.grid-two {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}
.side-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.panel.compact {
  padding: 16px;
}
.field-row {
  display: flex;
  gap: 12px;
}
.field-row.tight {
  gap: 8px;
  align-items: flex-start;
}
.field-cell {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
.field-cell.grow {
  flex: 1;
}
.select {
  width: 132px;
  flex-shrink: 0;
}
.err {
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--bad);
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin: 20px 0 0;
}
.search {
  width: 240px;
}
.filter {
  width: 180px;
}

.total {
  font-family: inherit;
  font-size: 13px;
  color: var(--text-muted);
}

.seat-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 4px;
  margin-top: 16px;
}

/* 席位行：36px 高，图标与名字一列对齐 */
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: var(--radius-control);
  cursor: pointer;
  transition: background-color 140ms var(--ease), border-color 140ms var(--ease);
}
.row:hover {
  background: var(--surface-sunken);
}
.row.on {
  background: var(--surface-card);
  border-color: var(--hairline);
}
.check {
  width: 14px;
  height: 14px;
  margin: 0;
  flex-shrink: 0;
  accent-color: var(--brass);
  cursor: pointer;
}
.row-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13.5px;
  color: var(--text-primary);
}
.row-type {
  width: 96px;
  flex-shrink: 0;
  font-family: inherit;
  font-size: 12px;
  color: var(--text-secondary);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 3px 4px;
  cursor: pointer;
}
.row-type:hover {
  border-color: var(--hairline-strong);
  background: var(--surface-card);
}
.row-del {
  flex-shrink: 0;
  font-family: inherit;
  font-size: 12px;
  color: var(--text-muted);
  background: none;
  border: none;
  padding: 0 2px;
  cursor: pointer;
}
.row-del:hover {
  color: var(--bad);
}

.empty {
  margin-top: 16px;
  padding: 40px 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
  border: 1px dashed var(--hairline-strong);
  border-radius: var(--radius-card);
}

.footer-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 28px;
}
</style>

