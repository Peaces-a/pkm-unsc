import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import Icon from '@/components/Icon.vue';
import { markJustReset } from '@/core/mode';
import { RouterLink } from 'vue-router';
import { useAuthStore } from '@/stores/useAuthStore';
import { SAVE_NOTICE_EVERY, useConferenceStore } from '@/stores/useConferenceStore';
import { useSyncStore } from '@/stores/useSyncStore';
const conference = useConferenceStore();
const message = useMessage();
const dialog = useDialog();
const auth = useAuthStore();
/** 退出登录：清凭证后回登录页 */
async function onLogout() {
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
            await auth.logout();
            // 关掉主屏副窗口，避免它继续显示上一个账号的会议画面
            try {
                const mainWin = window.open('', 'pkm-main-screen');
                mainWin?.close();
            }
            catch {
                /* 跨域或已被拦截，忽略 */
            }
            // 整页重载到干净起点
            window.location.replace(window.location.pathname);
        },
    });
}
// 自动保存提示：每 N 次保存提示一次，避免刷屏
watch(() => conference.saveCount, (n) => {
    if (n > 0 && n % SAVE_NOTICE_EVERY === 0)
        message.success('已自动保存');
});
const fileInput = ref(null);
const now = ref(Date.now());
let timer = null;
onMounted(() => {
    timer = setInterval(() => (now.value = Date.now()), 30000);
});
onUnmounted(() => {
    if (timer)
        clearInterval(timer);
});
const statusText = computed(() => {
    now.value;
    if (conference.saveStatus === 'saving')
        return '正在保存';
    const t = conference.state.lastBackupTime;
    if (!t)
        return conference.backupDue ? '5 分钟未备份' : '自动保存已开启';
    const since = Date.now() - t;
    if (since > 5 * 60 * 1000)
        return `${Math.floor(since / 60000)} 分钟未备份`;
    return '刚备份过';
});
const statusTone = computed(() => (statusText.value.includes('未备份') ? 'warn' : 'quiet'));
async function onSave() {
    await conference.flush();
    message.success('已保存');
}
function onBackup() {
    conference.backup();
    message.success('已备份到本地文件');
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
async function onResetMeeting() {
    dialog.error({
        title: '重置会议',
        content: '将清空本次会议的全部数据（席位、发言名单、文件表决、会议纪要、计时器等），' +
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
                useSyncStore().closeMain();
                // 给通道一点时间把消息送出去，再清 localStorage（通道依赖它）
                await new Promise((r) => setTimeout(r, 120));
                conference.freezeSaves();
                localStorage.clear();
                sessionStorage.clear();
                /*
                 * 必须放在两个 clear 之后。
                 *
                 * markJustReset 写的是 sessionStorage；原先它在 clear 之前调用，
                 * 于是标记刚写进去就被 sessionStorage.clear() 自己抹掉了 ——
                 * 新页面读不到「刚重置」，不会冻结保存，初始化写入就把旧数据带了回来。
                 */
                markJustReset();
                if (typeof indexedDB !== 'undefined') {
                    const dbs = await indexedDB.databases?.();
                    if (dbs?.length) {
                        await Promise.all(dbs
                            .map((d) => d.name)
                            .filter((name) => !!name)
                            .map((name) => new Promise((resolve) => {
                            const req = indexedDB.deleteDatabase(name);
                            req.onsuccess = () => resolve();
                            req.onerror = () => resolve();
                            req.onblocked = () => resolve();
                        })));
                    }
                }
                message.success('已重置，正在返回…');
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
                window.location.replace(window.location.pathname);
            }
            catch {
                message.error('重置失败，请手动清理浏览器数据');
            }
        },
    });
}
function onFile(e) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file)
        return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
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
const __VLS_dotValueBindings = () => ({
    fileInput: {},
    auth: {},
});
const __VLS_template = () => {
    const { fileInput, auth } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['save-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['shortcuts']} */ ;
    /** @type {__VLS_StyleScopedClasses['shortcuts']} */ ;
    /** @type {__VLS_StyleScopedClasses['shortcuts']} */ ;
    /** @type {__VLS_StyleScopedClasses['reset-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['reset-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['account-link']} */ ;
    /** @type {__VLS_StyleScopedClasses['account-admin']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "save-block" },
    });
    /** @type {__VLS_StyleScopedClasses['save-block']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "save-status" },
        ...{ class: (__VLS_unwrap(statusTone, {})[0]) },
    });
    /** @type {__VLS_StyleScopedClasses['save-status']} */ ;
    (__VLS_unwrap(statusText, {})[0]);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "save-actions" },
    });
    /** @type {__VLS_StyleScopedClasses['save-actions']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onSave) },
        ...{ class: "save-btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
    const __VLS_0 = Icon;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        name: "save",
        // @ts-ignore
        size: (14),
    }));
    const __VLS_2 = __VLS_1({
        name: "save",
        size: (14),
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onBackup) },
        ...{ class: "save-btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
    const __VLS_5 = Icon;
    // @ts-ignore
    const __VLS_6 = __VLS_asFunctionalComponent1(__VLS_5, new {}({
        // @ts-ignore
        name: "download",
        // @ts-ignore
        size: (14),
    }));
    const __VLS_7 = __VLS_6({
        name: "download",
        size: (14),
    }, ...__VLS_functionalComponentArgsRest(__VLS_6));
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (fileInput.value?.click());
                // @ts-ignore
                [statusTone, statusText, fileInput,];
            } },
        ...{ class: "save-btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['save-btn']} */ ;
    const __VLS_10 = Icon;
    // @ts-ignore
    const __VLS_11 = __VLS_asFunctionalComponent1(__VLS_10, new {}({
        // @ts-ignore
        name: "upload",
        // @ts-ignore
        size: (14),
    }));
    const __VLS_12 = __VLS_11({
        name: "upload",
        size: (14),
    }, ...__VLS_functionalComponentArgsRest(__VLS_11));
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onResetMeeting) },
        ...{ class: "reset-btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['reset-btn']} */ ;
    const __VLS_15 = Icon;
    // @ts-ignore
    const __VLS_16 = __VLS_asFunctionalComponent1(__VLS_15, new {}({
        // @ts-ignore
        name: "refresh",
        // @ts-ignore
        size: (13),
    }));
    const __VLS_17 = __VLS_16({
        name: "refresh",
        size: (13),
    }, ...__VLS_functionalComponentArgsRest(__VLS_16));
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    if (auth.value.authed) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "account-block" },
        });
        /** @type {__VLS_StyleScopedClasses['account-block']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "account-row" },
        });
        /** @type {__VLS_StyleScopedClasses['account-row']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "account-name" },
            title: (auth.value.user?.username),
        });
        /** @type {__VLS_StyleScopedClasses['account-name']} */ ;
        (auth.value.user?.username);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "account-role" },
        });
        /** @type {__VLS_StyleScopedClasses['account-role']} */ ;
        (auth.value.isAdmin ? '管理员' : '用户');
        __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
            ...{ class: "grow" },
        });
        /** @type {__VLS_StyleScopedClasses['grow']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (onLogout) },
            ...{ class: "account-link" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['account-link']} */ ;
        if (auth.value.isAdmin) {
            let __VLS_20;
            /** @ts-ignore @type { | typeof RouterLink | typeof RouterLink} */
            RouterLink;
            // @ts-ignore
            const __VLS_21 = __VLS_asFunctionalComponent1(__VLS_20, new {}({
                // @ts-ignore
                to: "/admin",
                // @ts-ignore
                ...{ class: "account-admin" },
            }));
            const __VLS_22 = __VLS_21({
                to: "/admin",
                ...{ class: "account-admin" },
            }, ...__VLS_functionalComponentArgsRest(__VLS_21));
            /** @type {__VLS_StyleScopedClasses['account-admin']} */ ;
            var __VLS_23;
            const { default: __VLS_25 } = __VLS_nonNull(__VLS_23.slots);
            const __VLS_26 = Icon;
            // @ts-ignore
            const __VLS_27 = __VLS_asFunctionalComponent1(__VLS_26, new {}({
                // @ts-ignore
                name: "sliders",
                // @ts-ignore
                size: (13),
            }));
            const __VLS_28 = __VLS_27({
                name: "sliders",
                size: (13),
            }, ...__VLS_functionalComponentArgsRest(__VLS_27));
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
            // @ts-ignore
            [auth, auth, auth, auth, auth,];
        }
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ onChange: (onFile) },
        ref: "fileInput",
        type: "file",
        accept: ".json",
        ...{ class: "hidden-input" },
    });
    /** @type {__VLS_StyleScopedClasses['hidden-input']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.dl, __VLS_intrinsics.dl)({
        ...{ class: "shortcuts" },
    });
    /** @type {__VLS_StyleScopedClasses['shortcuts']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dt, __VLS_intrinsics.dt)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.dd, __VLS_intrinsics.dd)({});
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
