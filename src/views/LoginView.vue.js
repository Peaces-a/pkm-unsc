import { computed, onMounted, onUnmounted, ref } from 'vue';
import logoUrl from '@/assets/logo.jpg';
import { useAuthStore } from '@/stores/useAuthStore';
const auth = useAuthStore();
const username = ref('');
const password = ref('');
const busy = ref(false);
const error = ref('');
/* 输错锁定：5 次失败锁 60 秒。计数落 localStorage，刷新不清零。 */
const FAIL_KEY = 'pkm-login-fail';
const fails = ref(0);
const lockUntil = ref(0);
const now = ref(Date.now());
let tick = null;
const locked = computed(() => lockUntil.value > now.value);
const lockLeft = computed(() => Math.max(0, Math.ceil((lockUntil.value - now.value) / 1000)));
onMounted(() => {
    try {
        const raw = localStorage.getItem(FAIL_KEY);
        if (raw) {
            const s = JSON.parse(raw);
            fails.value = s.n ?? 0;
            lockUntil.value = s.until ?? 0;
        }
    }
    catch {
        /* 忽略损坏数据 */
    }
    tick = setInterval(() => (now.value = Date.now()), 500);
});
onUnmounted(() => {
    if (tick)
        clearInterval(tick);
});
function recordFail() {
    fails.value++;
    if (fails.value >= 5) {
        lockUntil.value = Date.now() + 60_000;
        fails.value = 0;
    }
    try {
        localStorage.setItem(FAIL_KEY, JSON.stringify({ n: fails.value, until: lockUntil.value }));
    }
    catch {
        /* 隐私模式忽略 */
    }
}
function clearFail() {
    fails.value = 0;
    lockUntil.value = 0;
    try {
        localStorage.removeItem(FAIL_KEY);
    }
    catch {
        /* 忽略 */
    }
}
async function onSubmit() {
    if (busy.value || locked.value)
        return;
    error.value = '';
    const name = username.value.trim();
    if (!name || !password.value) {
        error.value = '请输入账号和密码';
        return;
    }
    busy.value = true;
    try {
        const r = await auth.login(name, password.value);
        if (r.ok) {
            clearFail();
            password.value = '';
            return;
        }
        error.value = r.error ?? '登录失败';
        recordFail();
    }
    finally {
        busy.value = false;
    }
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
const __VLS_dotValueBindings = () => ({
    error: {},
    locked: {},
    auth: {},
    busy: {},
});
const __VLS_template = () => {
    const { error, locked, auth, busy } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['gate-input']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-input']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-input']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-submit']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-submit']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-submit']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-mark']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-title']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-fields']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-submit']} */ ;
    /** @type {__VLS_StyleScopedClasses['gate-rule']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "gate" },
    });
    /** @type {__VLS_StyleScopedClasses['gate']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.form, __VLS_intrinsics.form)({
        ...{ onSubmit: (onSubmit) },
        ...{ class: "gate-form" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-form']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "gate-mark" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-mark']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
        ...{ class: "gate-logo" },
        src: (__VLS_unwrap(logoUrl, {})[0]),
        alt: "",
        draggable: "false",
    });
    /** @type {__VLS_StyleScopedClasses['gate-logo']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
        ...{ class: "gate-title" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "gate-sub" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-sub']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "gate-fields" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-fields']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "gate-row" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-row']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "gate-label" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        value: (__VLS_unwrap(username, {})[0]),
        ...{ class: "gate-input" },
        type: "text",
        autocomplete: "username",
        spellcheck: "false",
        disabled: (busy.value),
    });
    /** @type {__VLS_StyleScopedClasses['gate-input']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "gate-row" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-row']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "gate-label" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "gate-input" },
        type: "password",
        autocomplete: "current-password",
        disabled: (busy.value),
    });
    (__VLS_unwrap(password, {})[0]);
    /** @type {__VLS_StyleScopedClasses['gate-input']} */ ;
    if (error.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
            ...{ class: "gate-msg gate-msg-error" },
        });
        /** @type {__VLS_StyleScopedClasses['gate-msg']} */ ;
        /** @type {__VLS_StyleScopedClasses['gate-msg-error']} */ ;
        (error.value);
    }
    else if (locked.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
            ...{ class: "gate-msg gate-msg-error" },
        });
        /** @type {__VLS_StyleScopedClasses['gate-msg']} */ ;
        /** @type {__VLS_StyleScopedClasses['gate-msg-error']} */ ;
        (__VLS_unwrap(lockLeft, {})[0]);
    }
    else if (auth.value.offline) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
            ...{ class: "gate-msg" },
        });
        /** @type {__VLS_StyleScopedClasses['gate-msg']} */ ;
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ class: "gate-submit" },
        type: "submit",
        disabled: (busy.value || locked.value),
    });
    /** @type {__VLS_StyleScopedClasses['gate-submit']} */ ;
    (busy.value ? '正在校验' : '登 录');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div)({
        ...{ class: "gate-rule" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-rule']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "gate-foot" },
    });
    /** @type {__VLS_StyleScopedClasses['gate-foot']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
        ...{ class: "gate-dot" },
        'aria-hidden': "true",
    });
    /** @type {__VLS_StyleScopedClasses['gate-dot']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    // @ts-ignore
    [logoUrl, username, busy, busy, busy, busy, password, error, error, locked, locked, lockLeft, auth,];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
