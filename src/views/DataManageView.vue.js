import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { useConferenceStore } from '@/stores/useConferenceStore';
import { fmtTs } from '@/core/utils';
const conference = useConferenceStore();
const message = useMessage();
const dialog = useDialog();
const fileInput = ref(null);
const now = ref(Date.now());
let ticker = null;
onMounted(() => {
    ticker = setInterval(() => (now.value = Date.now()), 30000);
});
onUnmounted(() => {
    if (ticker)
        clearInterval(ticker);
});
const lastBackupText = computed(() => {
    now.value;
    const t = conference.state.lastBackupTime;
    return t ? `上次备份 ${fmtTs(t)}` : '尚未备份';
});
const saveStatusText = computed(() => {
    switch (conference.saveStatus) {
        case 'saving':
            return '正在保存';
        case 'saved':
            return '已保存';
        default:
            return '待保存';
    }
});
function onBackup() {
    conference.backup();
    message.success('已备份到本地文件');
}
async function onSaveNow() {
    await conference.flush();
    message.success('已保存');
}
function onFile(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file)
        return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        const text = String(ev.target?.result ?? '');
        dialog.warning({
            title: '导入数据',
            content: '导入将覆盖当前所有会议数据，是否继续？',
            positiveText: '继续导入',
            negativeText: '取消',
            onPositiveClick: async () => {
                const ok = await conference.importJson(text);
                if (ok)
                    message.success('已导入');
                else
                    message.error('文件格式错误或无法解析');
            },
        });
    };
    reader.readAsText(file, 'utf-8');
    input.value = '';
}
function onReset() {
    dialog.error({
        title: '恢复默认并清空全部数据',
        content: '确定要恢复默认设置并清空全部会议数据吗？此操作不可撤销。',
        positiveText: '确定清空',
        negativeText: '取消',
        onPositiveClick: async () => {
            await conference.resetAll();
            message.success('已恢复默认设置');
        },
    });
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
const __VLS_dotValueBindings = () => ({
    conference: {},
    fileInput: {},
});
const __VLS_template = () => {
    const { conference, fileInput } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['btn-danger']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.section, __VLS_intrinsics.section)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "page-head" },
    });
    /** @type {__VLS_StyleScopedClasses['page-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
        ...{ class: "page-title" },
    });
    /** @type {__VLS_StyleScopedClasses['page-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "seat-rule" },
    });
    /** @type {__VLS_StyleScopedClasses['seat-rule']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "page-note" },
    });
    /** @type {__VLS_StyleScopedClasses['page-note']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-strip" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-strip']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num text-base" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-base']} */ ;
    (conference.value.state.committee || '—');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num text-base" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-base']} */ ;
    (conference.value.state.session || '—');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (conference.value.state.countries.length);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (conference.value.state.motions.length);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (conference.value.state.drafts.length);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (conference.value.state.minutes.length);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "section" },
    });
    /** @type {__VLS_StyleScopedClasses['section']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel-head" },
    });
    /** @type {__VLS_StyleScopedClasses['panel-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel-title" },
    });
    /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "meta" },
    });
    /** @type {__VLS_StyleScopedClasses['meta']} */ ;
    (__VLS_unwrap(lastBackupText, {})[0]);
    (__VLS_unwrap(saveStatusText, {})[0]);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "row" },
    });
    /** @type {__VLS_StyleScopedClasses['row']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onBackup) },
        ...{ class: "btn btn-primary" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (fileInput.value?.click());
                // @ts-ignore
                [conference, conference, conference, conference, conference, conference, lastBackupText, saveStatusText, fileInput,];
            } },
        ...{ class: "btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onSaveNow) },
        ...{ class: "btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ onChange: (onFile) },
        ref: "fileInput",
        type: "file",
        accept: ".json",
        ...{ class: "hidden-input" },
    });
    /** @type {__VLS_StyleScopedClasses['hidden-input']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel danger" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    /** @type {__VLS_StyleScopedClasses['danger']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel-head" },
    });
    /** @type {__VLS_StyleScopedClasses['panel-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel-title" },
    });
    /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "danger-note" },
    });
    /** @type {__VLS_StyleScopedClasses['danger-note']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onReset) },
        ...{ class: "btn btn-danger" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-danger']} */ ;
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
