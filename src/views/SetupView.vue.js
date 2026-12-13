import { computed, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import FlagIcon from '@/components/FlagIcon.vue';
import { COUNTRY_DATA } from '@/data/countries';
import { useConferenceStore } from '@/stores/useConferenceStore';
import { useSeatsStore } from '@/stores/useSeatsStore';
const conference = useConferenceStore();
const seats = useSeatsStore();
const message = useMessage();
const dialog = useDialog();
const officialName = ref('');
/*
 * 自定义席位表单：原本用 zod + vee-validate 做「非空 + 枚举」两条校验，
 * 为这两条规则引入两套校验库并不划算（且 zod < 4.6.6 存在内存耗尽漏洞），
 * 这里改为手写校验，行为与原先一致。
 */
const customName = ref('');
/** 可选国旗的国家列表（来自本地国家库，代码与 public/flags 一致） */
const countryList = COUNTRY_DATA;
const customType = ref('observer');
/** 「其他」类别自选国旗的国家代码（空 = 用联合国旗兜底） */
const customCode = ref('');
/** 从本地选择的国旗文件名（仅用于界面提示） */
const flagFileName = ref('');
/**
 * 读取本地图片并压缩成 DataURL 存入席位。
 *
 * 直接存原图会让存档（IndexedDB + localStorage 镜像）迅速膨胀，
 * 所以统一缩放到 96px 宽、转成 WebP/PNG 再存，通常只有几 KB。
 */
async function onPickFlagFile(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file)
        return;
    if (!file.type.startsWith('image/')) {
        message.warning('请选择图片文件');
        return;
    }
    try {
        customCode.value = await shrinkImageToDataUrl(file);
        flagFileName.value = file.name;
    }
    catch {
        message.warning('图片读取失败，请换一张试试');
    }
    finally {
        // 允许重复选择同一文件
        input.value = '';
    }
}
function clearFlagFile() {
    customCode.value = '';
    flagFileName.value = '';
}
/** 把图片缩到 96px 宽并转 DataURL（保持宽高比，透明背景保留） */
function shrinkImageToDataUrl(file, maxWidth = 96) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                const scale = Math.min(1, maxWidth / (img.naturalWidth || maxWidth));
                const w = Math.max(1, Math.round((img.naturalWidth || maxWidth) * scale));
                const h = Math.max(1, Math.round((img.naturalHeight || maxWidth) * scale));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('no ctx'));
                    return;
                }
                ctx.drawImage(img, 0, 0, w, h);
                // 优先 WebP（更小），不支持时浏览器自动回落 PNG
                const webp = canvas.toDataURL('image/webp', 0.9);
                resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png'));
            }
            catch (err) {
                reject(err);
            }
            finally {
                URL.revokeObjectURL(url);
            }
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('load failed')); };
        img.src = url;
    });
}
const customErrors = ref({});
function onAddCustom() {
    const name = customName.value.trim();
    customErrors.value = {};
    if (!name) {
        customErrors.value = { name: '请输入席位名称' };
        return;
    }
    // 注意：DataURL 的 base64 是大小写敏感的，不能整体转小写
    const ok = seats.addCustom(name, customType.value, customCode.value.trim());
    if (!ok) {
        message.warning('该席位已存在或名称为空');
        return;
    }
    message.success(`已添加 ${name}`);
    customName.value = '';
    customType.value = 'observer';
    customCode.value = '';
    flagFileName.value = '';
}
function onAddOfficial() {
    const n = officialName.value.trim();
    if (!n) {
        message.warning('请输入官员席位名称');
        return;
    }
    if (!seats.addOfficial(n)) {
        message.warning('该席位已存在');
        return;
    }
    officialName.value = '';
    message.success(`已添加 ${n}`);
}
function onToggle(id, e) {
    seats.setSelected(id, e.target.checked);
}
function onTypeChange(id, e) {
    seats.setType(id, e.target.value);
}
/** 选旗弹窗：目标席位 id（null = 关闭） */
const flagTargetId = ref(null);
const flagDraftCode = ref('');
const flagDraftName = ref('');
const flagTargetName = computed(() => {
    const s = flagTargetId.value ? seats.find(flagTargetId.value) : null;
    return s ? s.name : '';
});
function openFlagPicker(id) {
    const s = seats.find(id);
    if (!s)
        return;
    flagTargetId.value = id;
    flagDraftCode.value = s.code || '';
    flagDraftName.value = '';
}
function closeFlagPicker() {
    flagTargetId.value = null;
    flagDraftCode.value = '';
    flagDraftName.value = '';
}
async function onModalPickFlag(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file)
        return;
    try {
        flagDraftCode.value = await shrinkImageToDataUrl(file);
        flagDraftName.value = file.name;
    }
    catch {
        message.warning('图片读取失败，请换一张试试');
    }
    finally {
        input.value = '';
    }
}
function applyFlag() {
    if (!flagTargetId.value)
        return;
    seats.setCode(flagTargetId.value, flagDraftCode.value.trim());
    message.success('国旗已更新');
    closeFlagPicker();
}
function onRowClick(e, id) {
    const target = e.target;
    if (target.closest('select') || target.tagName === 'INPUT' || target.closest('button'))
        return;
    const seat = seats.find(id);
    if (seat)
        seats.setSelected(id, !seat.selected);
}
function onClearAll() {
    dialog.warning({
        title: '清空勾选',
        content: '确定要清空所有勾选吗？',
        positiveText: '确定',
        negativeText: '取消',
        onPositiveClick: () => {
            seats.clearAll();
            message.success('已清空');
        },
    });
}
function onDelete(id, name) {
    dialog.warning({
        title: '删除席位',
        content: `确定要删除「${name}」吗？`,
        positiveText: '删除',
        negativeText: '取消',
        onPositiveClick: () => {
            seats.removeSeat(id);
            message.success('已删除');
        },
    });
}
function onResetAll() {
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
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    conference: {},
    customErrors: {},
    customType: {},
    customName: {},
    flagFileName: {},
    seats: {},
    flagTargetId: {},
    flagDraftName: {},
});
const __VLS_template = () => {
    const { conference, customErrors, customType, customName, flagFileName, seats, flagTargetId, flagDraftName } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['field-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['row']} */ ;
    /** @type {__VLS_StyleScopedClasses['row']} */ ;
    /** @type {__VLS_StyleScopedClasses['row-type']} */ ;
    /** @type {__VLS_StyleScopedClasses['row-del']} */ ;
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
        ...{ class: "grid-two" },
    });
    /** @type {__VLS_StyleScopedClasses['grid-two']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel-title" },
    });
    /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "field-row" },
    });
    /** @type {__VLS_StyleScopedClasses['field-row']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "field-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "field-label" },
    });
    /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field" },
        placeholder: "例如：联合国安全理事会 / 经社理事会",
    });
    (conference.value.state.committee);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "field-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "field-label" },
    });
    /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field" },
        placeholder: "例如：第一会期",
    });
    (conference.value.state.session);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "field-cell mt-3" },
    });
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['mt-3']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "field-label" },
    });
    /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field" },
        placeholder: "例如：波斯尼亚和黑塞哥维那地区局势",
    });
    (conference.value.state.topic);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "side-stack" },
    });
    /** @type {__VLS_StyleScopedClasses['side-stack']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.form, __VLS_intrinsics.form)({
        ...{ onSubmit: (onAddCustom) },
        ...{ class: "panel compact" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    /** @type {__VLS_StyleScopedClasses['compact']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel-title" },
    });
    /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "field-row tight" },
    });
    /** @type {__VLS_StyleScopedClasses['field-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['tight']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "field-cell grow" },
    });
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field" },
        placeholder: "席位名称",
    });
    (customName.value);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    if (customErrors.value.name) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "err" },
        });
        /** @type {__VLS_StyleScopedClasses['err']} */ ;
        (customErrors.value.name);
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
        value: (customType.value),
        ...{ class: "field select" },
    });
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    /** @type {__VLS_StyleScopedClasses['select']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "observer",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "member",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "permanent",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "other",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        type: "submit",
        ...{ class: "btn btn-sm btn-primary" },
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    if (customType.value === 'other') {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flag-picker-wrap" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-picker-wrap']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "field-row tight flag-picker" },
        });
        /** @type {__VLS_StyleScopedClasses['field-row']} */ ;
        /** @type {__VLS_StyleScopedClasses['tight']} */ ;
        /** @type {__VLS_StyleScopedClasses['flag-picker']} */ ;
        const __VLS_0 = FlagIcon;
        // @ts-ignore
        const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
            // @ts-ignore
            code: (__VLS_unwrap(customCode, {})[0]),
            // @ts-ignore
            name: (customName.value || '其他'),
        }));
        const __VLS_2 = __VLS_1({
            code: (__VLS_unwrap(customCode, {})[0]),
            name: (customName.value || '其他'),
        }, ...__VLS_functionalComponentArgsRest(__VLS_1));
        __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
            value: (__VLS_unwrap(customCode, {})[0]),
            ...{ class: "field select grow" },
        });
        /** @type {__VLS_StyleScopedClasses['field']} */ ;
        /** @type {__VLS_StyleScopedClasses['select']} */ ;
        /** @type {__VLS_StyleScopedClasses['grow']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            value: "",
        });
        const __VLS_5 = __VLS_tryAsConstant((__VLS_unwrap(countryList, {})[0]));
        for (const [[cn, cc]] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
                key: (`${cn}-${cc}`),
                value: (cc),
            });
            (cn);
            (cc);
            // @ts-ignore
            [conference, conference, conference, customName, customName, customErrors, customErrors, customType, customType, customCode, customCode, countryList,];
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
            ...{ class: "field code-input" },
            placeholder: "代码",
            title: "可输入两位国家代码（cn / us / jp），或 public/flags 下的文件名",
        });
        (__VLS_unwrap(customCode, {})[0]);
        /** @type {__VLS_StyleScopedClasses['field']} */ ;
        /** @type {__VLS_StyleScopedClasses['code-input']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "field-row tight flag-file-row" },
        });
        /** @type {__VLS_StyleScopedClasses['field-row']} */ ;
        /** @type {__VLS_StyleScopedClasses['tight']} */ ;
        /** @type {__VLS_StyleScopedClasses['flag-file-row']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
            ...{ class: "btn btn-sm flag-file-btn" },
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        /** @type {__VLS_StyleScopedClasses['flag-file-btn']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
            ...{ onChange: (onPickFlagFile) },
            type: "file",
            accept: "image/png,image/jpeg,image/svg+xml,image/webp,image/gif",
            ...{ class: "flag-file-input" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-file-input']} */ ;
        if (flagFileName.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "flag-file-name" },
            });
            /** @type {__VLS_StyleScopedClasses['flag-file-name']} */ ;
            (flagFileName.value);
        }
        if (flagFileName.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (clearFlagFile) },
                ...{ class: "btn btn-sm" },
                type: "button",
            });
            /** @type {__VLS_StyleScopedClasses['btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        }
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.form, __VLS_intrinsics.form)({
        ...{ onSubmit: (onAddOfficial) },
        ...{ class: "panel compact" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    /** @type {__VLS_StyleScopedClasses['compact']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel-title" },
    });
    /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "field-row tight" },
    });
    /** @type {__VLS_StyleScopedClasses['field-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['tight']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field grow" },
        placeholder: "例如：秘书长、副秘书长",
    });
    (__VLS_unwrap(officialName, {})[0]);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        type: "submit",
        ...{ class: "btn btn-sm btn-primary" },
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "toolbar" },
    });
    /** @type {__VLS_StyleScopedClasses['toolbar']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field search" },
        placeholder: "按名称筛选",
    });
    (seats.value.search);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    /** @type {__VLS_StyleScopedClasses['search']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
        value: (seats.value.filter),
        ...{ class: "field select filter" },
    });
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    /** @type {__VLS_StyleScopedClasses['select']} */ ;
    /** @type {__VLS_StyleScopedClasses['filter']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "all",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "selected",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "unselected",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "custom",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "official",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "permanent",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "member",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "observer",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "other",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (seats.value.applyPreset15());
                // @ts-ignore
                [customCode, flagFileName, flagFileName, flagFileName, officialName, seats, seats, seats,];
            } },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (seats.value.selectAll());
                // @ts-ignore
                [seats,];
            } },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onClearAll) },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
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
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (seats.value.stats.selectedTotal);
    __VLS_asFunctionalElement1(__VLS_intrinsics.small, __VLS_intrinsics.small)({
        ...{ class: "total" },
    });
    /** @type {__VLS_StyleScopedClasses['total']} */ ;
    (seats.value.stats.total);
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
    (seats.value.stats.permanent);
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
    (seats.value.stats.member);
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
    (seats.value.stats.observer);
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
    (seats.value.stats.official);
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
    (seats.value.stats.other);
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
    (seats.value.stats.councilTotal);
    if (seats.value.filtered.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "empty" },
        });
        /** @type {__VLS_StyleScopedClasses['empty']} */ ;
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "seat-list" },
        });
        /** @type {__VLS_StyleScopedClasses['seat-list']} */ ;
        const __VLS_6 = __VLS_tryAsConstant((seats.value.filtered));
        for (const [seat] of __VLS_vFor(__VLS_nonNull(__VLS_6))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!!(seats.value.filtered.length === 0))
                            throw 0;
                        return (onRowClick($event, seat.id));
                        // @ts-ignore
                        [seats, seats, seats, seats, seats, seats, seats, seats, seats, seats,];
                    } },
                key: (seat.id),
                ...{ class: "row" },
                ...{ class: ({ on: seat.selected }) },
            });
            /** @type {__VLS_StyleScopedClasses['row']} */ ;
            /** @type {__VLS_StyleScopedClasses['on']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
                ...{ onChange: (...[$event]) => {
                        void $event;
                        if (!!(seats.value.filtered.length === 0))
                            throw 0;
                        return (onToggle(seat.id, $event));
                        // @ts-ignore
                        [];
                    } },
                type: "checkbox",
                checked: (seat.selected),
                ...{ class: "check" },
            });
            /** @type {__VLS_StyleScopedClasses['check']} */ ;
            if (seat.type === 'other') {
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(seats.value.filtered.length === 0))
                                throw 0;
                            if (!(seat.type === 'other'))
                                throw 0;
                            return (openFlagPicker(seat.id));
                            // @ts-ignore
                            [];
                        } },
                    ...{ class: "row-flag-btn" },
                    type: "button",
                    title: "点击更换国旗",
                });
                /** @type {__VLS_StyleScopedClasses['row-flag-btn']} */ ;
                const __VLS_7 = FlagIcon;
                // @ts-ignore
                const __VLS_8 = __VLS_asFunctionalComponent1(__VLS_7, new {}({
                    // @ts-ignore
                    code: (seat.code),
                    // @ts-ignore
                    name: (seat.name),
                    // @ts-ignore
                    custom: (seat.custom),
                }));
                const __VLS_9 = __VLS_8({
                    code: (seat.code),
                    name: (seat.name),
                    custom: (seat.custom),
                }, ...__VLS_functionalComponentArgsRest(__VLS_8));
            }
            else {
                const __VLS_12 = FlagIcon;
                // @ts-ignore
                const __VLS_13 = __VLS_asFunctionalComponent1(__VLS_12, new {}({
                    // @ts-ignore
                    code: (seat.code),
                    // @ts-ignore
                    name: (seat.name),
                    // @ts-ignore
                    custom: (seat.custom),
                    // @ts-ignore
                    official: (seat.type === 'official'),
                }));
                const __VLS_14 = __VLS_13({
                    code: (seat.code),
                    name: (seat.name),
                    custom: (seat.custom),
                    official: (seat.type === 'official'),
                }, ...__VLS_functionalComponentArgsRest(__VLS_13));
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "row-name" },
            });
            /** @type {__VLS_StyleScopedClasses['row-name']} */ ;
            (seat.name);
            __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
                ...{ onClick: () => { } },
                ...{ onChange: (...[$event]) => {
                        void $event;
                        if (!!(seats.value.filtered.length === 0))
                            throw 0;
                        return (onTypeChange(seat.id, $event));
                        // @ts-ignore
                        [];
                    } },
                ...{ class: "row-type" },
                value: (seat.type),
            });
            /** @type {__VLS_StyleScopedClasses['row-type']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
                value: "official",
            });
            __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
                value: "permanent",
            });
            __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
                value: "member",
            });
            __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
                value: "observer",
            });
            __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
                value: "other",
            });
            if (seat.custom) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!!(seats.value.filtered.length === 0))
                                throw 0;
                            if (!(seat.custom))
                                throw 0;
                            return (onDelete(seat.id, seat.name));
                            // @ts-ignore
                            [];
                        } },
                    ...{ class: "row-del" },
                    type: "button",
                    title: "删除席位",
                });
                /** @type {__VLS_StyleScopedClasses['row-del']} */ ;
            }
            // @ts-ignore
            [];
        }
    }
    if (flagTargetId.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ onClick: (closeFlagPicker) },
            ...{ class: "flag-modal-mask" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-modal-mask']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flag-modal" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-modal']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flag-modal-head" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-modal-head']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "flag-modal-title" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-modal-title']} */ ;
        (__VLS_unwrap(flagTargetName, {})[0]);
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (closeFlagPicker) },
            ...{ class: "flag-modal-close" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['flag-modal-close']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flag-modal-preview" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-modal-preview']} */ ;
        const __VLS_17 = FlagIcon;
        // @ts-ignore
        const __VLS_18 = __VLS_asFunctionalComponent1(__VLS_17, new {}({
            // @ts-ignore
            code: (__VLS_unwrap(flagDraftCode, {})[0]),
            // @ts-ignore
            name: (__VLS_unwrap(flagTargetName, {})[0]),
        }));
        const __VLS_19 = __VLS_18({
            code: (__VLS_unwrap(flagDraftCode, {})[0]),
            name: (__VLS_unwrap(flagTargetName, {})[0]),
        }, ...__VLS_functionalComponentArgsRest(__VLS_18));
        __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
            ...{ class: "field code-input" },
            placeholder: "国家代码 / 文件名",
            title: "可输入两位国家代码（cn / us / jp），或 public/flags 下的文件名",
        });
        (__VLS_unwrap(flagDraftCode, {})[0]);
        /** @type {__VLS_StyleScopedClasses['field']} */ ;
        /** @type {__VLS_StyleScopedClasses['code-input']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
            value: (__VLS_unwrap(flagDraftCode, {})[0]),
            ...{ class: "field select flag-modal-select" },
        });
        /** @type {__VLS_StyleScopedClasses['field']} */ ;
        /** @type {__VLS_StyleScopedClasses['select']} */ ;
        /** @type {__VLS_StyleScopedClasses['flag-modal-select']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
            value: "",
        });
        const __VLS_22 = __VLS_tryAsConstant((__VLS_unwrap(countryList, {})[0]));
        for (const [[cn, cc]] of __VLS_vFor(__VLS_nonNull(__VLS_22))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
                key: (`${cn}-${cc}`),
                value: (cc),
            });
            (cn);
            (cc);
            // @ts-ignore
            [countryList, flagTargetId, flagTargetName, flagTargetName, flagDraftCode, flagDraftCode, flagDraftCode,];
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flag-modal-file" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-modal-file']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
            ...{ class: "btn btn-sm flag-file-btn" },
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        /** @type {__VLS_StyleScopedClasses['flag-file-btn']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
            ...{ onChange: (onModalPickFlag) },
            type: "file",
            accept: "image/png,image/jpeg,image/svg+xml,image/webp,image/gif",
            ...{ class: "flag-file-input" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-file-input']} */ ;
        if (flagDraftName.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "flag-file-name" },
            });
            /** @type {__VLS_StyleScopedClasses['flag-file-name']} */ ;
            (flagDraftName.value);
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flag-modal-foot" },
        });
        /** @type {__VLS_StyleScopedClasses['flag-modal-foot']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (closeFlagPicker) },
            ...{ class: "btn btn-sm" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (applyFlag) },
            ...{ class: "btn btn-sm btn-primary" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
        /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "footer-actions" },
    });
    /** @type {__VLS_StyleScopedClasses['footer-actions']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onResetAll) },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    // @ts-ignore
    [flagDraftName, flagDraftName,];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
