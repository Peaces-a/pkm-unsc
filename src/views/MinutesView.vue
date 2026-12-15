<template>
  <section>
    <h1 class="pkm-page-title">会议纪要</h1>
    <p class="pkm-page-desc">系统自动记录关键事件，可手动补充或上传 Word 文档。发言统计实时更新。</p>

    <div class="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2.5 mb-4">
      <div class="pkm-stat"><div class="pkm-stat-label">纪要条目</div><div class="pkm-stat-value">{{ counts.total }}</div></div>
      <div class="pkm-stat"><div class="pkm-stat-label">发言记录</div><div class="pkm-stat-value">{{ counts.speech }}</div></div>
      <div class="pkm-stat"><div class="pkm-stat-label">动议记录</div><div class="pkm-stat-value">{{ counts.motion }}</div></div>
      <div class="pkm-stat"><div class="pkm-stat-label">文件表决</div><div class="pkm-stat-value">{{ counts.draft }}</div></div>
    </div>

    <div class="pkm-card">
      <div class="pkm-card-title">发言统计</div>
      <div v-if="speechStats.length === 0" class="text-center italic text-neutral-400 py-6 bg-neutral-50 border border-dashed border-neutral-300 rounded-lg font-serif">
        暂无发言记录。
      </div>
      <template v-else>
        <div ref="chartEl" class="w-full h-[260px]"></div>
        <div class="flex flex-col gap-1.5 mt-3">
          <div v-for="(s, i) in speechStats" :key="s.name" class="flex items-center gap-3 px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-[5px]">
            <span class="w-[26px] h-[26px] rounded-full bg-white border border-neutral-200 flex items-center justify-center font-serif font-bold text-xs text-neutral-400 shrink-0">{{ i + 1 }}</span>
            <span class="flex-1 font-semibold text-[13.5px] truncate">{{ s.name }}</span>
            <span class="h-1 rounded-full bg-neutral-200 overflow-hidden flex-1 max-w-[160px] min-w-[80px]">
              <span class="block h-full bg-ink-700" :style="{ width: barWidth(s.count) }"></span>
            </span>
            <span class="font-serif text-xl font-bold">{{ s.count }}</span>
          </div>
        </div>
      </template>
    </div>

    <div class="flex flex-wrap gap-2 items-center mb-3.5">
      <select v-model="filter" class="pkm-select flex-1 min-w-[150px]">
        <option value="all">全部类型</option>
        <option value="speech">发言记录</option>
        <option value="motion">动议记录</option>
        <option value="draft">文件表决</option>
        <option value="rollcall">点名签到</option>
        <option value="stage">阶段记录</option>
        <option value="doc">文档导入</option>
        <option value="custom">手动纪要</option>
      </select>
      <button class="pkm-btn pkm-btn-sm pkm-btn-primary" @click="showForm = !showForm">手动添加</button>
      <button class="pkm-btn pkm-btn-sm pkm-btn-primary" @click="docInput?.click()">📄 上传 Word</button>
      <button class="pkm-btn pkm-btn-sm" @click="onExportTxt">导出纪要</button>
      <button class="pkm-btn pkm-btn-sm" @click="onExportDocx">导出 Word</button>
      <button class="pkm-btn pkm-btn-sm pkm-btn-danger" @click="onClear">清空</button>
    </div>
    <input ref="docInput" type="file" accept=".docx" class="hidden" @change="onDocUpload" />

    <div v-if="showForm" class="pkm-card">
      <div class="mb-2">
        <label class="pkm-label">纪要内容</label>
        <textarea v-model="formText" class="pkm-textarea min-h-[120px]" placeholder="例如：主席宣布本会期第一次正式辩论结束……"></textarea>
      </div>
      <div class="flex flex-wrap gap-3 items-end">
        <div class="flex-1 min-w-[150px]">
          <label class="pkm-label">导入方式</label>
          <select v-model="importMode" class="pkm-select">
            <option value="single">单条纪要</option>
            <option value="split">按段落拆分</option>
          </select>
        </div>
        <button class="pkm-btn pkm-btn-primary" @click="onSaveForm">保存</button>
        <button class="pkm-btn" @click="cancelForm">取消</button>
      </div>
      <p class="text-[12px] text-neutral-400 mt-1.5">提示：上传 .docx 后识别内容会填入上方文本框。</p>
    </div>

    <div v-if="filteredMinutes.length === 0" class="text-center italic text-neutral-400 py-8 bg-neutral-50 border border-dashed border-neutral-300 rounded-lg font-serif">
      {{ minutes.length === 0 ? '暂无会议纪要。' : '当前筛选条件下没有记录。' }}
    </div>
    <div v-else class="flex flex-col gap-1.5">
      <div v-for="m in filteredMinutes" :key="m.id" class="min-row" :class="`t-${m.type}`">
        <div class="font-mono text-[11.5px] font-bold text-neutral-400 shrink-0 pt-0.5 min-w-[44px]">{{ fmtTs(m.ts) }}</div>
        <div class="flex-1 min-w-0">
          <span class="min-tag" :class="tagClass(m)">{{ tagText(m.type) }}</span>
          <div class="font-semibold text-[13.5px] mb-0.5">{{ m.title }}</div>
          <div v-if="m.detail" class="text-[12.5px] text-neutral-500 leading-relaxed whitespace-pre-line">{{ m.detail }}</div>
        </div>
        <button class="text-neutral-400 hover:bg-ink-700 hover:text-white w-[22px] h-[22px] rounded text-xs shrink-0" @click="minutesStore.removeMinute(m.id)">✕</button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import type { ECharts } from 'echarts/core'
import { saveAs } from 'file-saver'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useMinutesStore } from '@/stores/useMinutesStore'
import { fmtDate, fmtTs, safeFileName } from '@/core/utils'
import type { Minute, MinuteType } from '@/core/types'

const conference = useConferenceStore()
const minutesStore = useMinutesStore()
const message = useMessage()
const dialog = useDialog()

const filter = ref<MinuteType | 'all'>('all')
const showForm = ref(false)
const formText = ref('')
const importMode = ref<'single' | 'split'>('single')
const docInput = ref<HTMLInputElement | null>(null)
const chartEl = ref<HTMLElement | null>(null)
let chart: ECharts | null = null

const minutes = computed(() => minutesStore.minutes)
const counts = computed(() => minutesStore.counts)
const speechStats = computed(() => minutesStore.speechStats)

const filteredMinutes = computed(() =>
  filter.value === 'all' ? minutes.value : minutes.value.filter((m) => m.type === filter.value)
)

const maxCount = computed(() => speechStats.value[0]?.count ?? 1)
function barWidth(count: number): string {
  return `${maxCount.value > 0 ? (count / maxCount.value) * 100 : 0}%`
}

function tagText(type: MinuteType): string {
  const map: Record<MinuteType, string> = {
    speech: '发言',
    motion: '动议',
    draft: '文件表决',
    rollcall: '点名',
    stage: '阶段',
    doc: '文档',
    custom: '纪要',
  }
  return map[type]
}

function tagClass(m: Minute): string {
  if (m.type === 'draft') {
    if (m.meta?.status === 'veto') return 'draft veto'
    if (m.meta?.status === 'fail') return 'draft fail'
    return 'draft'
  }
  if (m.type === 'doc') return 'doc'
  return ''
}

function renderChart(): void {
  if (!chart || !chartEl.value) return
  const data = speechStats.value
  chart.setOption({
    grid: { left: 8, right: 24, top: 10, bottom: 10, containLabel: true },
    xAxis: { type: 'value', splitLine: { lineStyle: { color: '#efefef' } }, axisLabel: { color: '#999' } },
    yAxis: {
      type: 'category',
      inverse: true,
      data: data.map((d) => d.name),
      axisLabel: { color: '#555' },
      axisLine: { lineStyle: { color: '#e6e6e6' } },
      axisTick: { show: false },
    },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    series: [
      {
        type: 'bar',
        data: data.map((d) => d.count),
        itemStyle: { color: '#3a3a3a', borderRadius: [0, 4, 4, 0] },
        barWidth: 14,
        label: { show: true, position: 'right', color: '#555' },
      },
    ],
  })
}

/**
 * 图表按需加载。
 *
 * echarts 连同柱子、坐标系、渲染器约 500 KB，占了纪要页 chunk 的绝大部分。
 * 它是纯展示组件、且一次会议往往没几条发言，改成进入页面后再动态加载：
 * 纪要页首屏只加载几十 KB，图表随后来到，不阻塞列表与按钮渲染。
 */
let chartLoading: Promise<void> | null = null
let unmounted = false

async function initChart(): Promise<void> {
  if (chart || !chartEl.value) return
  if (!chartLoading) {
    chartLoading = (async () => {
      const [core, charts, components, renderers] = await Promise.all([
        import('echarts/core'),
        import('echarts/charts'),
        import('echarts/components'),
        import('echarts/renderers'),
      ])
      core.use([charts.BarChart, components.GridComponent, components.TooltipComponent, renderers.CanvasRenderer])
      if (!unmounted && chartEl.value) chart = core.init(chartEl.value)
    })().finally(() => {
      chartLoading = null
    })
  }
  await chartLoading
  renderChart()
}

function resizeChart(): void {
  chart?.resize()
}

watch(speechStats, async () => {
  await nextTick()
  if (!chart && chartEl.value) await initChart()
  else renderChart()
})

onMounted(() => {
  void nextTick(initChart)
  window.addEventListener('resize', resizeChart)
})
onUnmounted(() => {
  unmounted = true
  window.removeEventListener('resize', resizeChart)
  chart?.dispose()
  chart = null
})

async function onDocUpload(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!/\.docx$/i.test(file.name)) {
    message.warning('请上传 .docx 格式')
    input.value = ''
    return
  }
  try {
    const mammoth = await import('mammoth/mammoth.browser')
    const arrayBuffer = await file.arrayBuffer()
    const result = await mammoth.extractRawText({ arrayBuffer })
    const text = (result.value || '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    if (!text) {
      message.warning('文档内容为空')
      return
    }
    formText.value = text
    showForm.value = true
    message.success('已识别文档内容')
  } catch (err) {
    message.error(`解析失败：${(err as Error).message || '未知错误'}`)
  } finally {
    input.value = ''
  }
}

function onSaveForm(): void {
  const t = formText.value.trim()
  if (!t) {
    message.warning('请输入纪要内容')
    return
  }
  if (importMode.value === 'split' && t.includes('\n')) {
    const paras = t
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean)
    if (!paras.length) {
      message.warning('没有可导入的内容')
      return
    }
    dialog.warning({
      title: '按段落拆分',
      content: `将按段落拆分为 ${paras.length} 条纪要，是否继续？`,
      positiveText: '继续',
      negativeText: '取消',
      onPositiveClick: () => {
        paras.reverse().forEach((p) => minutesStore.addMinute('doc', '文档导入', p))
        message.success(`已导入 ${paras.length} 条纪要`)
        cancelForm()
      },
    })
    return
  }
  minutesStore.addMinute('doc', '文档导入', t)
  message.success('已保存')
  cancelForm()
}

function cancelForm(): void {
  formText.value = ''
  showForm.value = false
}

function onClear(): void {
  if (!minutes.value.length) return
  dialog.error({
    title: '清空会议纪要',
    content: '确定要清空全部会议纪要吗？此操作不可撤销。',
    positiveText: '清空',
    negativeText: '取消',
    onPositiveClick: () => {
      minutesStore.clear()
      message.success('已清空')
    },
  })
}

function buildText(): string {
  const lines: string[] = []
  lines.push('══════════════════════════════════════')
  lines.push(`  PKMUN · ${conference.state.committee}`)
  if (conference.state.session) lines.push(`  ${conference.state.session}`)
  if (conference.state.topic) lines.push(`  议题：${conference.state.topic}`)
  lines.push('  会议纪要')
  lines.push(`  导出时间：${new Date().toLocaleString('zh-CN')}`)
  lines.push('══════════════════════════════════════')
  lines.push('')
  if (speechStats.value.length) {
    lines.push('【发言统计】')
    speechStats.value.forEach((s, i) => lines.push(`${i + 1}. ${s.name}  ${s.count} 次`))
    lines.push('')
  }
  const sorted = minutes.value.slice().sort((a, b) => a.ts - b.ts)
  const tags: Record<MinuteType, string> = {
    speech: '[发言]',
    motion: '[动议]',
    draft: '[文件表决]',
    rollcall: '[点名]',
    stage: '[阶段]',
    doc: '[文档]',
    custom: '[纪要]',
  }
  sorted.forEach((m) => {
    lines.push(`${fmtTs(m.ts)}  ${tags[m.type]}  ${m.title}`)
    if (m.detail) m.detail.split('\n').forEach((l) => lines.push(`          ${l}`))
    lines.push('')
  })
  lines.push('══════════════════════════════════════')
  lines.push(`  共 ${minutes.value.length} 条记录`)
  lines.push('══════════════════════════════════════')
  return lines.join('\n')
}

function onExportTxt(): void {
  if (!minutes.value.length) {
    message.warning('暂无纪要可导出')
    return
  }
  const blob = new Blob([buildText()], { type: 'text/plain;charset=utf-8' })
  saveAs(blob, `会议纪要_${safeFileName(conference.state.committee || '会议')}_${fmtDate(Date.now())}.txt`)
  message.success('已导出')
}

async function onExportDocx(): Promise<void> {
  if (!minutes.value.length) {
    message.warning('暂无纪要可导出')
    return
  }
  const { Document, Packer, Paragraph, TextRun } = await import('docx')
  const children: InstanceType<typeof Paragraph>[] = []
  const push = (text: string, opts: { bold?: boolean; size?: number; color?: string } = {}) =>
    children.push(
      new Paragraph({
        children: [new TextRun({ text, bold: opts.bold, size: opts.size ?? 22, color: opts.color })],
      })
    )
  push(`PKMUN · ${conference.state.committee}`, { bold: true, size: 32 })
  if (conference.state.session) push(conference.state.session)
  if (conference.state.topic) push(`议题：${conference.state.topic}`)
  push(`导出时间：${new Date().toLocaleString('zh-CN')}`)
  push('')
  if (speechStats.value.length) {
    push('【发言统计】', { bold: true })
    speechStats.value.forEach((s, i) => push(`${i + 1}. ${s.name}  ${s.count} 次`))
    push('')
  }
  const sorted = minutes.value.slice().sort((a, b) => a.ts - b.ts)
  sorted.forEach((m) => {
    push(`${fmtTs(m.ts)}  ${m.type}  ${m.title}`, { bold: true })
    if (m.detail) m.detail.split('\n').forEach((l) => push(`    ${l}`))
  })
  const doc = new Document({ sections: [{ children }] })
  const blob = await Packer.toBlob(doc)
  saveAs(blob, `会议纪要_${safeFileName(conference.state.committee || '会议')}_${fmtDate(Date.now())}.docx`)
  message.success('已导出 Word')
}
</script>

<style scoped>
.min-row {
  display: flex;
  gap: 12px;
  padding: 11px 14px;
  background: #fff;
  border: 1px solid #e6e6e6;
  border-radius: 5px;
  position: relative;
  transition: all 0.2s;
}
.min-row:hover {
  border-color: #d4d4d4;
  box-shadow: 0 4px 14px -4px rgba(0, 0, 0, 0.08);
}
.min-row::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: #d4d4d4;
  border-radius: 3px 0 0 3px;
}
.min-row.t-speech::before {
  background: #888;
}
.min-row.t-motion::before {
  background: #666;
}
.min-row.t-draft::before {
  background: #2a2a2a;
}
.min-row.t-rollcall::before {
  background: #aaa;
}
.min-row.t-stage::before {
  background: #555;
}
.min-row.t-custom::before {
  background: #999;
}
.min-row.t-doc::before {
  background: #4a4a4a;
}
.min-tag {
  display: inline-block;
  font-size: 9.5px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 3px;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  margin-bottom: 4px;
  background: rgba(0, 0, 0, 0.05);
  color: #262626;
  border: 1px solid rgba(0, 0, 0, 0.15);
}
.min-tag.draft {
  background: #3a3a3a;
  color: #fff;
  border-color: #3a3a3a;
}
.min-tag.draft.veto {
  background: #a13535;
  color: #fff;
  border-color: #a13535;
}
.min-tag.draft.fail {
  background: #f0f0f0;
  color: #888;
  border-color: #e6e6e6;
}
.min-tag.doc {
  background: #3a3a3a;
  color: #fff;
  border-color: #3a3a3a;
}
</style>
