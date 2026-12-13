import { onMounted, reactive, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { useAuthStore } from '@/stores/useAuthStore';
import { apiUrl } from '@/core/api';
const auth = useAuthStore();
const message = useMessage();
const dialog = useDialog();
const accounts = ref([]);
const loading = ref(false);
const saving = ref(false);
const error = ref('');
const editing = ref(null);
const form = reactive({ username: '', password: '', role: 'user' });
/** 日期统一成「2026 年 12 月 13 日」，与会议纪要的写法一致 */
function fmt(ts) {
    try {
        const d = new Date(ts);
        return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
    }
    catch {
        return '—';
    }
}
async function call(method, body, query) {
    const url = apiUrl('/api/admin') + (query ?? '');
    const res = await fetch(url, {
        method,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${auth.token()}`,
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok)
        throw new Error(data?.error ?? `请求失败（${res.status}）`);
    return data;
}
async function load() {
    loading.value = true;
    error.value = '';
    try {
        const d = await call('GET');
        accounts.value = d.accounts ?? [];
    }
    catch (e) {
        error.value = e instanceof Error ? e.message : '读取失败';
    }
    finally {
        loading.value = false;
    }
}
function startEdit(a) {
    editing.value = a.username;
    form.username = a.username;
    form.password = '';
    form.role = a.role;
}
function cancelEdit() {
    editing.value = null;
    form.username = '';
    form.password = '';
    form.role = 'user';
}
async function onSave() {
    saving.value = true;
    error.value = '';
    try {
        const d = await call('POST', {
            username: form.username.trim(),
            password: form.password,
            role: form.role,
        });
        message.success(d.created ? '账号已创建' : '已保存');
        cancelEdit();
        await load();
    }
    catch (e) {
        error.value = e instanceof Error ? e.message : '保存失败';
    }
    finally {
        saving.value = false;
    }
}
async function toggleDisabled(a) {
    try {
        await call('PATCH', { username: a.username, disabled: !a.disabled });
        message.success(a.disabled ? '已启用' : '已停用');
        await load();
    }
    catch (e) {
        message.error(e instanceof Error ? e.message : '操作失败');
    }
}
function onDelete(a) {
    dialog.warning({
        title: '删除账号',
        content: `删除后「${a.username}」将无法登录，此操作不可撤销。`,
        positiveText: '删除',
        negativeText: '取消',
        onPositiveClick: async () => {
            try {
                await call('DELETE', undefined, `?username=${encodeURIComponent(a.username)}`);
                message.success('已删除');
                await load();
            }
            catch (e) {
                message.error(e instanceof Error ? e.message : '删除失败');
            }
        },
    });
}
onMounted(load);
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
const __VLS_dotValueBindings = () => ({
    loading: {},
    error: {},
    editing: {},
    form: {},
    saving: {},
    accounts: {},
});
const __VLS_template = () => {
    const { loading, error, editing, form, saving, accounts } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['acc-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['acc-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['acc-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['acc-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['acc-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['admin']} */ ;
    /** @type {__VLS_StyleScopedClasses['acc-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['admin']} */ ;
    /** @type {__VLS_StyleScopedClasses['acc-role']} */ ;
    /** @type {__VLS_StyleScopedClasses['form-row']} */ ;
    /** @type {__VLS_StyleScopedClasses['acc-date']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.section, __VLS_intrinsics.section)({
        ...{ class: "admin" },
    });
    /** @type {__VLS_StyleScopedClasses['admin']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
        ...{ class: "admin-head" },
    });
    /** @type {__VLS_StyleScopedClasses['admin-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
        ...{ class: "pkm-page-title" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-page-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "pkm-page-desc" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-page-desc']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (load) },
        ...{ class: "btn" },
        type: "button",
        disabled: (loading.value),
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    (loading.value ? '读取中' : '刷新');
    if (error.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
            ...{ class: "admin-error" },
        });
        /** @type {__VLS_StyleScopedClasses['admin-error']} */ ;
        (error.value);
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "card-head" },
    });
    /** @type {__VLS_StyleScopedClasses['card-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.h2, __VLS_intrinsics.h2)({
        ...{ class: "card-title" },
    });
    /** @type {__VLS_StyleScopedClasses['card-title']} */ ;
    (editing.value ? '重置密码' : '新建账号');
    if (editing.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "card-hint" },
        });
        /** @type {__VLS_StyleScopedClasses['card-hint']} */ ;
        (editing.value);
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "form-row" },
    });
    /** @type {__VLS_StyleScopedClasses['form-row']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "cell cell-name" },
    });
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['cell-name']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "cell-label" },
    });
    /** @type {__VLS_StyleScopedClasses['cell-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field" },
        disabled: (!!editing.value),
        placeholder: "字母、数字、下划线（2-32 位）",
    });
    (form.value.username);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "cell cell-pwd" },
    });
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['cell-pwd']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "cell-label" },
    });
    /** @type {__VLS_StyleScopedClasses['cell-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field" },
        type: "password",
        placeholder: "至少 6 位",
    });
    (form.value.password);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "cell cell-role" },
    });
    /** @type {__VLS_StyleScopedClasses['cell']} */ ;
    /** @type {__VLS_StyleScopedClasses['cell-role']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "cell-label" },
    });
    /** @type {__VLS_StyleScopedClasses['cell-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.select, __VLS_intrinsics.select)({
        value: (form.value.role),
        ...{ class: "field" },
    });
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "user",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.option, __VLS_intrinsics.option)({
        value: "admin",
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "form-actions" },
    });
    /** @type {__VLS_StyleScopedClasses['form-actions']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onSave) },
        ...{ class: "btn btn-primary" },
        type: "button",
        disabled: (saving.value),
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    (saving.value ? '保存中' : editing.value ? '保存修改' : '创建账号');
    if (editing.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (cancelEdit) },
            ...{ class: "btn" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "card-head" },
    });
    /** @type {__VLS_StyleScopedClasses['card-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.h2, __VLS_intrinsics.h2)({
        ...{ class: "card-title" },
    });
    /** @type {__VLS_StyleScopedClasses['card-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "card-count" },
    });
    /** @type {__VLS_StyleScopedClasses['card-count']} */ ;
    (accounts.value.length);
    if (accounts.value.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
            ...{ class: "empty" },
        });
        /** @type {__VLS_StyleScopedClasses['empty']} */ ;
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.ul, __VLS_intrinsics.ul)({
            ...{ class: "acc-list" },
        });
        /** @type {__VLS_StyleScopedClasses['acc-list']} */ ;
        const __VLS_0 = __VLS_tryAsConstant((accounts.value));
        for (const [a] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.li, __VLS_intrinsics.li)({
                key: (a.username),
                ...{ class: "acc-row" },
                ...{ class: ({ admin: a.role === 'admin', off: a.disabled }) },
            });
            /** @type {__VLS_StyleScopedClasses['acc-row']} */ ;
            /** @type {__VLS_StyleScopedClasses['admin']} */ ;
            /** @type {__VLS_StyleScopedClasses['off']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "acc-name" },
            });
            /** @type {__VLS_StyleScopedClasses['acc-name']} */ ;
            (a.username);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "acc-role" },
            });
            /** @type {__VLS_StyleScopedClasses['acc-role']} */ ;
            (a.role === 'admin' ? '管理员' : '普通用户');
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "acc-date" },
            });
            /** @type {__VLS_StyleScopedClasses['acc-date']} */ ;
            (fmt(a.created));
            if (a.disabled) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "acc-off" },
                });
                /** @type {__VLS_StyleScopedClasses['acc-off']} */ ;
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
                ...{ class: "grow" },
            });
            /** @type {__VLS_StyleScopedClasses['grow']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!!(accounts.value.length === 0))
                            throw 0;
                        return (startEdit(a));
                        // @ts-ignore
                        [loading, loading, error, error, editing, editing, editing, editing, editing, editing, form, form, form, saving, saving, accounts, accounts, accounts,];
                    } },
                ...{ class: "btn btn-sm" },
                type: "button",
            });
            /** @type {__VLS_StyleScopedClasses['btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!!(accounts.value.length === 0))
                            throw 0;
                        return (toggleDisabled(a));
                        // @ts-ignore
                        [];
                    } },
                ...{ class: "btn btn-sm" },
                type: "button",
            });
            /** @type {__VLS_StyleScopedClasses['btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
            (a.disabled ? '启用' : '停用');
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!!(accounts.value.length === 0))
                            throw 0;
                        return (onDelete(a));
                        // @ts-ignore
                        [];
                    } },
                ...{ class: "btn btn-sm btn-danger" },
                type: "button",
            });
            /** @type {__VLS_StyleScopedClasses['btn']} */ ;
            /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
            /** @type {__VLS_StyleScopedClasses['btn-danger']} */ ;
            // @ts-ignore
            [];
        }
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "admin-foot" },
    });
    /** @type {__VLS_StyleScopedClasses['admin-foot']} */ ;
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
