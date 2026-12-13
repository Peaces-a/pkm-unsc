import { onUnmounted, ref, watch } from 'vue';
import { AUTO_ENTER_KEY, MODE_LIST, readModeOrNull, writeMode } from '@/core/mode';
import logoUrl from '@/assets/logo.jpg';
import WaitAmbience from '@/components/WaitAmbience.vue';
import { useMessage } from 'naive-ui';
const { defineProps, defineEmits, withDefaults, } = {};
const props = withDefaults(defineProps(), {
    interactive: true,
});
const emit = defineEmits();
const message = useMessage();
/* ---------------- 会议模式 ---------------- */
/**
 * 已选模式。
 *
 * 重置会议后 localStorage 里的模式会被清空，
 * 此时用 null 表示"还没选"，开屏页不预选任何一项，
 * 强制主席明确选择 —— 否则会默认沿用上一次的模式，
 * 看起来像"重置没生效，还停在通用模式"。
 */
const picked = ref(readModeOrNull());
/** 当前悬停的模式（null = 无）；用于显示规则浮层 */
const hoverMode = ref(null);
/**
 * 本页面加载时的模式快照。
 *
 * 必须在这里记，而不是在 onEnter 里读 readMode()：
 * pick() 会在点击卡片时立刻 writeMode()，等点「进入平台」时
 * localStorage 已经是新值，用 readMode() 比较永远相等，reload 就永不触发。
 */
const modeAtLoad = readModeOrNull();
function pick(m) {
    picked.value = m;
    writeMode(m);
}
/**
 * 模式选择的出现时机。
 *
 * 开屏先播 logo 淡入与标题升起，等它们基本落定后再弹出模式卡片，
 * 避免所有元素同时涌出、视觉上互相抢。
 */
const pickerShown = ref(false);
let pickerTimer = null;
watch(() => props.open, (v) => {
    if (pickerTimer) {
        clearTimeout(pickerTimer);
        pickerTimer = null;
    }
    if (v && props.interactive) {
        pickerShown.value = false;
        pickerTimer = setTimeout(() => {
            pickerShown.value = true;
        }, 1000);
    }
    else {
        pickerShown.value = false;
    }
}, { immediate: true });
onUnmounted(() => {
    if (pickerTimer)
        clearTimeout(pickerTimer);
});
/** 进入平台：写入模式后交给父组件 */
function onEnter() {
    if (!picked.value) {
        message.warning('请先选择会议模式');
        return;
    }
    writeMode(picked.value);
    /*
     * 模式变化 → 重新加载页面。
     *
     * 导航项、/motion 路由、表决规则都在模块初始化时按模式确定，
     * 不重载的话会残留上一个模式的界面（例如通用模式下仍显示「动议与表决」，
     * 点进去落到 /motion 却渲染 DraftView，看起来像「点动议变成了文件表决」）。
     *
     * 关键：先置一个「重载后自动进入」的标记。
     * 否则 reload 完成后又回到开屏选择页，用户会看到界面闪一下再落回选择界面
     * —— 看起来像点击没生效。App 会读这个标记，重载后直接跳过开屏。
     */
    if (modeAtLoad !== picked.value) {
        try {
            sessionStorage.setItem(AUTO_ENTER_KEY, '1');
        }
        catch {
            /* 隐私模式忽略 */
        }
        window.location.reload();
        return;
    }
    emit('enter');
}
/* ---------------- 交互 ---------------- */
/*
 * 不再提供「点任意处 / Esc 进入」：
 * 开屏页要选择会议模式，误触进入会带着错误的模式启动，
 * 且模式变化会触发整页重载，体验很差。
 * 现在只能点「进入平台」按钮。
 */
const __VLS_defaults = {
    interactive: true,
};
void __VLS_defaults;
const __VLS_ctx = {
    ...{},
    ...{},
    ...{},
    ...{},
};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
void __VLS_ctx, __VLS_components, __VLS_intrinsics, __VLS_directives;
void {};
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    pickerShown: {},
    hoverMode: {},
    picked: {},
});
const __VLS_template = () => {
    const { pickerShown, hoverMode, picked } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['splash-root']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-root']} */ ;
    /** @type {__VLS_StyleScopedClasses['waiting']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-root']} */ ;
    /** @type {__VLS_StyleScopedClasses['waiting']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-root']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-main']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-enter']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-enter']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-foot']} */ ;
    /** @type {__VLS_StyleScopedClasses['thanks-name']} */ ;
    /** @type {__VLS_StyleScopedClasses['foot-notice']} */ ;
    /** @type {__VLS_StyleScopedClasses['logo-img']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-title']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-sub']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-enter']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-wait']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-foot']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-skip']} */ ;
    /** @type {__VLS_StyleScopedClasses['mode-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['mode-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['mode-peek']} */ ;
    /** @type {__VLS_StyleScopedClasses['peek-feats']} */ ;
    /** @type {__VLS_StyleScopedClasses['peek-feats']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-root']} */ ;
    /** @type {__VLS_StyleScopedClasses['logo-wrap']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-title']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-enter']} */ ;
    /** @type {__VLS_StyleScopedClasses['mode-pick']} */ ;
    /** @type {__VLS_StyleScopedClasses['mode-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['mode-peek']} */ ;
    /** @type {__VLS_StyleScopedClasses['splash-foot']} */ ;
    /** @type {__VLS_StyleScopedClasses['foot-notice']} */ ;
    /** @type {__VLS_StyleScopedClasses['logo-wrap']} */ ;
    /** @type {__VLS_StyleScopedClasses['mode-peek']} */ ;
    /** @type {__VLS_StyleScopedClasses['foot-notice']} */ ;
    let __VLS_0;
    /** @ts-ignore @type { | typeof __VLS_components.Transition | typeof __VLS_components.Transition} */
    Transition;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        name: "splash-fade",
    }));
    const __VLS_2 = __VLS_1({
        name: "splash-fade",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    var __VLS_3;
    const { default: __VLS_5 } = __VLS_nonNull(__VLS_3.slots);
    if (__VLS_ctx.open) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "splash-root" },
            ...{ class: ({ interactive: __VLS_ctx.interactive, waiting: !__VLS_ctx.interactive }) },
        });
        /** @type {__VLS_StyleScopedClasses['splash-root']} */ ;
        /** @type {__VLS_StyleScopedClasses['interactive']} */ ;
        /** @type {__VLS_StyleScopedClasses['waiting']} */ ;
        const __VLS_6 = WaitAmbience;
        // @ts-ignore
        const __VLS_7 = __VLS_asFunctionalComponent1(__VLS_6, new {}({
            // @ts-ignore
            active: (!__VLS_ctx.interactive),
            // @ts-ignore
            strong: (!__VLS_ctx.interactive),
        }));
        const __VLS_8 = __VLS_7({
            active: (!__VLS_ctx.interactive),
            strong: (!__VLS_ctx.interactive),
        }, ...__VLS_functionalComponentArgsRest(__VLS_7));
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "splash-main" },
        });
        /** @type {__VLS_StyleScopedClasses['splash-main']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "logo-wrap" },
        });
        /** @type {__VLS_StyleScopedClasses['logo-wrap']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
            ...{ class: "logo-img" },
            src: (__VLS_unwrap(logoUrl, {})[0]),
            alt: "PKMUN 标志",
            draggable: "false",
        });
        /** @type {__VLS_StyleScopedClasses['logo-img']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
            ...{ class: "splash-title" },
        });
        /** @type {__VLS_StyleScopedClasses['splash-title']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "splash-sub" },
        });
        /** @type {__VLS_StyleScopedClasses['splash-sub']} */ ;
        if (__VLS_ctx.interactive && pickerShown.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ onClick: () => { } },
                ...{ class: "mode-pick" },
            });
            /** @type {__VLS_StyleScopedClasses['mode-pick']} */ ;
            const __VLS_11 = __VLS_tryAsConstant((__VLS_unwrap(MODE_LIST, {})[0]));
            for (const [m] of __VLS_vFor(__VLS_nonNull(__VLS_11))) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ onMouseenter: (...[$event]) => {
                            void $event;
                            if (!(__VLS_ctx.open))
                                throw 0;
                            if (!(__VLS_ctx.interactive && pickerShown.value))
                                throw 0;
                            return (hoverMode.value = m.key);
                            // @ts-ignore
                            [open, interactive, interactive, interactive, interactive, interactive, logoUrl, pickerShown, MODE_LIST, hoverMode,];
                        } },
                    ...{ onMouseleave: (...[$event]) => {
                            void $event;
                            if (!(__VLS_ctx.open))
                                throw 0;
                            if (!(__VLS_ctx.interactive && pickerShown.value))
                                throw 0;
                            return (hoverMode.value = null);
                            // @ts-ignore
                            [hoverMode,];
                        } },
                    key: (m.key),
                    ...{ class: "mode-item" },
                });
                /** @type {__VLS_StyleScopedClasses['mode-item']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            if (!(__VLS_ctx.open))
                                throw 0;
                            if (!(__VLS_ctx.interactive && pickerShown.value))
                                throw 0;
                            return (pick(m.key));
                            // @ts-ignore
                            [];
                        } },
                    ...{ class: "mode-btn" },
                    ...{ class: ({ on: picked.value === m.key }) },
                    type: "button",
                });
                /** @type {__VLS_StyleScopedClasses['mode-btn']} */ ;
                /** @type {__VLS_StyleScopedClasses['on']} */ ;
                (m.title);
                let __VLS_12;
                /** @ts-ignore @type { | typeof __VLS_components.Transition | typeof __VLS_components.Transition} */
                Transition;
                // @ts-ignore
                const __VLS_13 = __VLS_asFunctionalComponent1(__VLS_12, new {}({
                    // @ts-ignore
                    name: "peek",
                }));
                const __VLS_14 = __VLS_13({
                    name: "peek",
                }, ...__VLS_functionalComponentArgsRest(__VLS_13));
                var __VLS_15;
                const { default: __VLS_17 } = __VLS_nonNull(__VLS_15.slots);
                if (hoverMode.value === m.key) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "mode-peek" },
                        role: "tooltip",
                    });
                    /** @type {__VLS_StyleScopedClasses['mode-peek']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "peek-sub" },
                    });
                    /** @type {__VLS_StyleScopedClasses['peek-sub']} */ ;
                    (m.subtitle);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.ul, __VLS_intrinsics.ul)({
                        ...{ class: "peek-feats" },
                    });
                    /** @type {__VLS_StyleScopedClasses['peek-feats']} */ ;
                    const __VLS_18 = __VLS_tryAsConstant((m.features));
                    for (const [f] of __VLS_vFor(__VLS_nonNull(__VLS_18))) {
                        __VLS_asFunctionalElement1(__VLS_intrinsics.li, __VLS_intrinsics.li)({
                            key: (f),
                        });
                        (f);
                        // @ts-ignore
                        [hoverMode, picked,];
                    }
                }
                // @ts-ignore
                [];
                // @ts-ignore
                [];
            }
        }
        if (__VLS_ctx.interactive) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (onEnter) },
                ...{ class: "splash-enter" },
            });
            /** @type {__VLS_StyleScopedClasses['splash-enter']} */ ;
        }
        else {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "splash-wait" },
            });
            /** @type {__VLS_StyleScopedClasses['splash-wait']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "dot" },
            });
            /** @type {__VLS_StyleScopedClasses['dot']} */ ;
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "splash-foot" },
        });
        /** @type {__VLS_StyleScopedClasses['splash-foot']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "foot-thanks" },
        });
        /** @type {__VLS_StyleScopedClasses['foot-thanks']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "rule" },
        });
        /** @type {__VLS_StyleScopedClasses['rule']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "thanks-label" },
        });
        /** @type {__VLS_StyleScopedClasses['thanks-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "rule" },
        });
        /** @type {__VLS_StyleScopedClasses['rule']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.a, __VLS_intrinsics.a)({
            ...{ onClick: () => { } },
            ...{ class: "thanks-name" },
            href: "https://www.ssnur.com/",
            target: "_blank",
            rel: "noopener noreferrer",
            title: "https://www.ssnur.com/",
        });
        /** @type {__VLS_StyleScopedClasses['thanks-name']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
            ...{ class: "foot-notice" },
        });
        /** @type {__VLS_StyleScopedClasses['foot-notice']} */ ;
        if (__VLS_ctx.interactive) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                ...{ class: "splash-skip" },
            });
            /** @type {__VLS_StyleScopedClasses['splash-skip']} */ ;
        }
    }
    // @ts-ignore
    [interactive, interactive,];
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeEmits: {},
    __typeProps: {},
    props: {},
});
export default {};
