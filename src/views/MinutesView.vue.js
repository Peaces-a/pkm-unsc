import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import * as echarts from 'echarts/core';
import { BarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { saveAs } from 'file-saver';
import { useConferenceStore } from '@/stores/useConferenceStore';
import { useMinutesStore } from '@/stores/useMinutesStore';
import { fmtDate, fmtTs, safeFileName } from '@/core/utils';
echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer]);
const conference = useConferenceStore();
const minutesStore = useMinutesStore();
const message = useMessage();
const dialog = useDialog();
const filter = ref('all');
const showForm = ref(false);
const formText = ref('');
const importMode = ref('single');
const docInput = ref(null);
const chartEl = ref(null);
let chart = null;
const minutes = computed(() => minutesStore.minutes);
const counts = computed(() => minutesStore.counts);
const speechStats = computed(() => minutesStore.speechStats);
const filteredMinutes = computed(() => filter.value === 'all' ? minutes.value : minutes.value.filter((m) => m.type === filter.value));
const maxCount = computed(() => speechStats.value[0]?.count ?? 1);
function barWidth(count) {
    return `${maxCount.value > 0 ? (count / maxCount.value) * 100 : 0}%`;
}
function tagText(type) {
    const map = {
        speech: '发言',
        motion: '动议',
        draft: '文件表决',
        rollcall: '点名',
        stage: '阶段',
        doc: '文档',
        custom: '纪要',
    };
    return map[type];
}
function tagClass(m) {
    if (m.type === 'draft') {
        if (m.meta?.status === 'veto')
            return 'draft veto';
        if (m.meta?.status === 'fail')
            return 'draft fail';
        return 'draft';
    }
    if (m.type === 'doc')
        return 'doc';
    return '';
}
function renderChart() {
    if (!chart || !chartEl.value)
        return;
    const data = speechStats.value;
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
    });
}
function initChart() {
    if (!chartEl.value)
        return;
    chart = echarts.init(chartEl.value);
    renderChart();
}
function resizeChart() {
    chart?.resize();
}
watch(speechStats, async () => {
    await nextTick();
    if (!chart && chartEl.value)
        initChart();
    renderChart();
});
onMounted(() => {
    nextTick(initChart);
    window.addEventListener('resize', resizeChart);
});
onUnmounted(() => {
    window.removeEventListener('resize', resizeChart);
    chart?.dispose();
    chart = null;
});
async function onDocUpload(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file)
        return;
    if (!/\.docx$/i.test(file.name)) {
        message.warning('请上传 .docx 格式');
        input.value = '';
        return;
    }
    try {
        const mammoth = await import('mammoth/mammoth.browser');
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        const text = (result.value || '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        if (!text) {
            message.warning('文档内容为空');
            return;
        }
        formText.value = text;
        showForm.value = true;
        message.success('已识别文档内容');
    }
    catch (err) {
        message.error(`解析失败：${err.message || '未知错误'}`);
    }
    finally {
        input.value = '';
    }
}
function onSaveForm() {
    const t = formText.value.trim();
    if (!t) {
        message.warning('请输入纪要内容');
        return;
    }
    if (importMode.value === 'split' && t.includes('\n')) {
        const paras = t
            .split(/\n+/)
            .map((p) => p.trim())
            .filter(Boolean);
        if (!paras.length) {
            message.warning('没有可导入的内容');
            return;
        }
        dialog.warning({
            title: '按段落拆分',
            content: `将按段落拆分为 ${paras.length} 条纪要，是否继续？`,
            positiveText: '继续',
            negativeText: '取消',
            onPositiveClick: () => {
                paras.reverse().forEach((p) => minutesStore.addMinute('doc', '文档导入', p));
                message.success(`已导入 ${paras.length} 条纪要`);
                cancelForm();
            },
        });
        return;
    }
    minutesStore.addMinute('doc', '文档导入', t);
    message.success('已保存');
    cancelForm();
}
function cancelForm() {
    formText.value = '';
    showForm.value = false;
}
function onClear() {
    if (!minutes.value.length)
        return;
    dialog.error({
        title: '清空会议纪要',
        content: '确定要清空全部会议纪要吗？此操作不可撤销。',
        positiveText: '清空',
        negativeText: '取消',
        onPositiveClick: () => {
            minutesStore.clear();
            message.success('已清空');
        },
    });
}
function buildText() {
    const lines = [];
    lines.push('══════════════════════════════════════');
    lines.push(`  PKMUN · ${conference.state.committee}`);
    if (conference.state.session)
        lines.push(`  ${conference.state.session}`);
    if (conference.state.topic)
        lines.push(`  议题：${conference.state.topic}`);
    lines.push('  会议纪要');
    lines.push(`  导出时间：${new Date().toLocaleString('zh-CN')}`);
    lines.push('══════════════════════════════════════');
    lines.push('');
    if (speechStats.value.length) {
        lines.push('【发言统计】');
        speechStats.value.forEach((s, i) => lines.push(`${i + 1}. ${s.name}  ${s.count} 次`));
        lines.push('');
    }
    const sorted = minutes.value.slice().sort((a, b) => a.ts - b.ts);
    const tags = {
        speech: '[发言]',
        motion: '[动议]',
        draft: '[文件表决]',
        rollcall: '[点名]',
        stage: '[阶段]',
        doc: '[文档]',
        custom: '[纪要]',
    };
    sorted.forEach((m) => {
        lines.push(`${fmtTs(m.ts)}  ${tags[m.type]}  ${m.title}`);
        if (m.detail)
            m.detail.split('\n').forEach((l) => lines.push(`          ${l}`));
        lines.push('');
    });
    lines.push('══════════════════════════════════════');
    lines.push(`  共 ${minutes.value.length} 条记录`);
    lines.push('══════════════════════════════════════');
    return lines.join('\n');
}
function onExportTxt() {
    if (!minutes.value.length) {
        message.warning('暂无纪要可导出');
        return;
    }
    const blob = new Blob([buildText()], { type: 'text/plain;charset=utf-8' });
    saveAs(blob, `会议纪要_${safeFileName(conference.state.committee || '会议')}_${fmtDate(Date.now())}.txt`);
    message.success('已导出');
}
async function onExportDocx() {
    if (!minutes.value.length) {
        message.warning('暂无纪要可导出');
        return;
    }
    const { Document, Packer, Paragraph, TextRun } = await import('docx');
    const children = [];
    const push = (text, opts = {}) => children.push(new Paragraph({
        children: [new TextRun({ text, bold: opts.bold, size: opts.size ?? 22, color: opts.color })],
    }));
    push(`PKMUN · ${conference.state.committee}`, { bold: true, size: 32 });
    if (conference.state.session)
        push(conference.state.session);
    if (conference.state.topic)
        push(`议题：${conference.state.topic}`);
    push(`导出时间：${new Date().toLocaleString('zh-CN')}`);
    push('');
    if (speechStats.value.length) {
        push('【发言统计】', { bold: true });
        speechStats.value.forEach((s, i) => push(`${i + 1}. ${s.name}  ${s.count} 次`));
        push('');
    }
    const sorted = minutes.value.slice().sort((a, b) => a.ts - b.ts);
    sorted.forEach((m) => {
        push(`${fmtTs(m.ts)}  ${m.type}  ${m.title}`, { bold: true });
        if (m.detail)
            m.detail.split('\n').forEach((l) => push(`    ${l}`));
    });
    const doc = new Document({ sections: [{ children }] });
    const blob = await Packer.toBlob(doc);
    saveAs(blob, `会议纪要_${safeFileName(conference.state.committee || '会议')}_${fmtDate(Date.now())}.docx`);
    message.success('已导出 Word');
}
const __VLS_ctx = {};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
void __VLS_ctx, __VLS_components, __VLS_intrinsics, __VLS_directives;
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    counts: {},
    speechStats: {},
    showForm: {},
    docInput: {},
    filteredMinutes: {},
    minutes: {},
    minutesStore: {},
});
const __VLS_template = () => {
    const { counts, speechStats, showForm, docInput, filteredMinutes, minutes, minutesStore } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-tag']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-tag']} */ ;
    /** @type {__VLS_StyleScopedClasses['draft']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-tag']} */ ;
    /** @type {__VLS_StyleScopedClasses['draft']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-tag']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.section, __VLS_intrinsics.section)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
        ...{ class: "pkm-page-title" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-page-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "pkm-page-desc" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-page-desc']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2.5 mb-4" },
    });
    /** @type {__VLS_StyleScopedClasses['grid']} */ ;
    /** @type {__VLS_StyleScopedClasses['grid-cols-[repeat(auto-fit,minmax(130px,1fr))]']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-2.5']} */ ;
    /** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat-value" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat-value']} */ ;
    (counts.value.total);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat-value" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat-value']} */ ;
    (counts.value.speech);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat-value" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat-value']} */ ;
    (counts.value.motion);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-stat-value" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-stat-value']} */ ;
    (counts.value.draft);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card-title" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card-title']} */ ;
    if (speechStats.value.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "text-center italic text-neutral-400 py-6 bg-neutral-50 border border-dashed border-neutral-300 rounded-lg font-serif" },
        });
        /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['italic']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
        /** @type {__VLS_StyleScopedClasses['py-6']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-neutral-50']} */ ;
        /** @type {__VLS_StyleScopedClasses['border']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-dashed']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-300']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ref: "chartEl",
            ...{ class: "w-full h-[260px]" },
        });
        /** @type {__VLS_StyleScopedClasses['w-full']} */ ;
        /** @type {__VLS_StyleScopedClasses['h-[260px]']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex flex-col gap-1.5 mt-3" },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-1.5']} */ ;
        /** @type {__VLS_StyleScopedClasses['mt-3']} */ ;
        const __VLS_0 = __VLS_tryAsConstant((speechStats.value));
        for (const [s, i] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (s.name),
                ...{ class: "flex items-center gap-3 px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-[5px]" },
            });
            /** @type {__VLS_StyleScopedClasses['flex']} */ ;
            /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
            /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
            /** @type {__VLS_StyleScopedClasses['px-3.5']} */ ;
            /** @type {__VLS_StyleScopedClasses['py-2.5']} */ ;
            /** @type {__VLS_StyleScopedClasses['bg-neutral-50']} */ ;
            /** @type {__VLS_StyleScopedClasses['border']} */ ;
            /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
            /** @type {__VLS_StyleScopedClasses['rounded-[5px]']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "w-[26px] h-[26px] rounded-full bg-white border border-neutral-200 flex items-center justify-center font-serif font-bold text-xs text-neutral-400 shrink-0" },
            });
            /** @type {__VLS_StyleScopedClasses['w-[26px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['h-[26px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
            /** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
            /** @type {__VLS_StyleScopedClasses['border']} */ ;
            /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
            /** @type {__VLS_StyleScopedClasses['flex']} */ ;
            /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
            /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
            /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
            (i + 1);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "flex-1 font-semibold text-[13.5px] truncate" },
            });
            /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[13.5px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['truncate']} */ ;
            (s.name);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "h-1 rounded-full bg-neutral-200 overflow-hidden flex-1 max-w-[160px] min-w-[80px]" },
            });
            /** @type {__VLS_StyleScopedClasses['h-1']} */ ;
            /** @type {__VLS_StyleScopedClasses['rounded-full']} */ ;
            /** @type {__VLS_StyleScopedClasses['bg-neutral-200']} */ ;
            /** @type {__VLS_StyleScopedClasses['overflow-hidden']} */ ;
            /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
            /** @type {__VLS_StyleScopedClasses['max-w-[160px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['min-w-[80px]']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "block h-full bg-ink-700" },
                ...{ style: ({ width: barWidth(s.count) }) },
            });
            /** @type {__VLS_StyleScopedClasses['block']} */ ;
            /** @type {__VLS_StyleScopedClasses['h-full']} */ ;
            /** @type {__VLS_StyleScopedClasses['bg-ink-700']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "font-serif text-xl font-bold" },
            });
            /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-xl']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            (s.count);
            // @ts-ignore
            [counts, counts, counts, counts, speechStats, speechStats,];
        }
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex flex-wrap gap-2 items-center mb-3.5" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['mb-3.5']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
        value: (__VLS_unwrap(filter, {})[0]),
        ...{ class: "pkm-select flex-1 min-w-[150px]" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-select']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-w-[150px]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "all",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "speech",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "motion",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "draft",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "rollcall",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "stage",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "doc",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "custom",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (showForm.value = !showForm.value);
                // @ts-ignore
                [filter, showForm, showForm,];
            } },
        ...{ class: "pkm-btn pkm-btn-sm pkm-btn-primary" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (docInput.value?.click());
                // @ts-ignore
                [docInput,];
            } },
        ...{ class: "pkm-btn pkm-btn-sm pkm-btn-primary" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onExportTxt) },
        ...{ class: "pkm-btn pkm-btn-sm" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onExportDocx) },
        ...{ class: "pkm-btn pkm-btn-sm" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onClear) },
        ...{ class: "pkm-btn pkm-btn-sm pkm-btn-danger" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-danger']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ onChange: (onDocUpload) },
        ref: "docInput",
        type: "file",
        accept: ".docx",
        ...{ class: "hidden" },
    });
    /** @type {__VLS_StyleScopedClasses['hidden']} */ ;
    if (showForm.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "pkm-card" },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "mb-2" },
        });
        /** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
            ...{ class: "pkm-label" },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.textarea, __VLS_intrinsics.textarea)({
            value: (__VLS_unwrap(formText, {})[0]),
            ...{ class: "pkm-textarea min-h-[120px]" },
            placeholder: "例如：主席宣布本会期第一次正式辩论结束……",
        });
        /** @type {__VLS_StyleScopedClasses['pkm-textarea']} */ ;
        /** @type {__VLS_StyleScopedClasses['min-h-[120px]']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex flex-wrap gap-3 items-end" },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
        /** @type {__VLS_StyleScopedClasses['items-end']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex-1 min-w-[150px]" },
        });
        /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
        /** @type {__VLS_StyleScopedClasses['min-w-[150px]']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
            ...{ class: "pkm-label" },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
            value: (__VLS_unwrap(importMode, {})[0]),
            ...{ class: "pkm-select" },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-select']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            value: "single",
        });
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            value: "split",
        });
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (onSaveForm) },
            ...{ class: "pkm-btn pkm-btn-primary" },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (cancelForm) },
            ...{ class: "pkm-btn" },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
            ...{ class: "text-[12px] text-neutral-400 mt-1.5" },
        });
        /** @type {__VLS_StyleScopedClasses['text-[12px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
        /** @type {__VLS_StyleScopedClasses['mt-1.5']} */ ;
    }
    if (filteredMinutes.value.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "text-center italic text-neutral-400 py-8 bg-neutral-50 border border-dashed border-neutral-300 rounded-lg font-serif" },
        });
        /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['italic']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
        /** @type {__VLS_StyleScopedClasses['py-8']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-neutral-50']} */ ;
        /** @type {__VLS_StyleScopedClasses['border']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-dashed']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-300']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
        (minutes.value.length === 0 ? '暂无会议纪要。' : '当前筛选条件下没有记录。');
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex flex-col gap-1.5" },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-1.5']} */ ;
        const __VLS_1 = __VLS_tryAsConstant((filteredMinutes.value));
        for (const [m] of __VLS_vFor(__VLS_nonNull(__VLS_1))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (m.id),
                ...{ class: "min-row" },
                ...{ class: (`t-${m.type}`) },
            });
            /** @type {__VLS_StyleScopedClasses['min-row']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "font-mono text-[11.5px] font-bold text-neutral-400 shrink-0 pt-0.5 min-w-[44px]" },
            });
            /** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[11.5px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
            /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
            /** @type {__VLS_StyleScopedClasses['pt-0.5']} */ ;
            /** @type {__VLS_StyleScopedClasses['min-w-[44px]']} */ ;
            (__VLS_unwrap(fmtTs, {})[0](m.ts));
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "flex-1 min-w-0" },
            });
            /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
            /** @type {__VLS_StyleScopedClasses['min-w-0']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "min-tag" },
                ...{ class: (tagClass(m)) },
            });
            /** @type {__VLS_StyleScopedClasses['min-tag']} */ ;
            (tagText(m.type));
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "font-semibold text-[13.5px] mb-0.5" },
            });
            /** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[13.5px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['mb-0.5']} */ ;
            (m.title);
            if (m.detail) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "text-[12.5px] text-neutral-500 leading-relaxed whitespace-pre-line" },
                });
                /** @type {__VLS_StyleScopedClasses['text-[12.5px]']} */ ;
                /** @type {__VLS_StyleScopedClasses['text-neutral-500']} */ ;
                /** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
                /** @type {__VLS_StyleScopedClasses['whitespace-pre-line']} */ ;
                (m.detail);
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!!(filteredMinutes.value.length === 0))
                            throw 0;
                        return (minutesStore.value.removeMinute(m.id));
                        // @ts-ignore
                        [showForm, formText, importMode, filteredMinutes, filteredMinutes, minutes, fmtTs, minutesStore,];
                    } },
                ...{ class: "text-neutral-400 hover:bg-ink-700 hover:text-white w-[22px] h-[22px] rounded text-xs shrink-0" },
            });
            /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
            /** @type {__VLS_StyleScopedClasses['hover:bg-ink-700']} */ ;
            /** @type {__VLS_StyleScopedClasses['hover:text-white']} */ ;
            /** @type {__VLS_StyleScopedClasses['w-[22px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['h-[22px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['rounded']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
            /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
            // @ts-ignore
            [];
        }
    }
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
