import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import Icon from '@/components/Icon.vue';
import { buildNavGroups, groupKeyOf } from '@/router/navGroups';
import { isGatedRoute } from '@/router/gate';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { useDraftStore } from '@/stores/useDraftStore';
import { openAppWindow } from '@/core/utils';
const { defineProps, } = {};
const seats = useSeatsStore();
const message = useMessage();
const dialog = useDialog();
const props = defineProps();
/**
 * 实际渲染的导航分组。
 *
 * 不用 withDefaults 给默认值：Vue 会把对象/数组类型的默认值提升为
 * 编译期静态常量，导致「按模式生成」的函数只在模块加载时求值一次，
 * 切换模式后仍显示上一个模式的导航项（通用模式里冒出「动议与表决」）。
 * 这里用 computed 显式求值，每次渲染都读当前模式。
 */
const groups = computed(() => props.groups ?? buildNavGroups());
const route = useRoute();
const openKeys = ref([]);
function isOpen(key) {
    return openKeys.value.includes(key);
}
function toggle(key) {
    openKeys.value = isOpen(key) ? openKeys.value.filter((k) => k !== key) : [...openKeys.value, key];
}
function isLocked(path) {
    return isGatedRoute(path) && !seats.rollcallDone;
}
/**
 * 点击导航项。
 *
 * 文件表决是"会打断主屏"的页面（主屏会切到投票看板），
 * 为避免误触导致投影画面乱跳，进入前先弹确认框：
 *   确定 → 进入文件表决（先点名常任理事国，点名完成后才能投票）
 *   取消 → 留在当前页面，不做任何跳转
 */
function onItemClick(item, navigate) {
    /*
     * 锁定项直接拦住，不要 navigate()。
     * 否则会先跳进目标页、再被 ControlPanelView 的 gate 弹回点名页 ——
     * 主席看到的就是「点进去又弹回来」的闪回。
     */
    if (!item.newWindow && isLocked(item.route)) {
        message.warning('请先完成点名签到，再进入该页面');
        return;
    }
    if (!item.newWindow) {
        if (item.route === '/draft') {
            confirmEnterDraft(navigate);
            return;
        }
        navigate();
        return;
    }
    const w = openAppWindow(item.route, undefined, item.target ?? '_blank');
    if (!w)
        message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试');
}
function confirmEnterDraft(navigate) {
    const draft = useDraftStore();
    const d = draft.activeDraft;
    if (!d) {
        navigate();
        return;
    }
    const pendingP5 = !draft.p5RollcallDone;
    dialog.warning({
        title: '进入文件表决',
        content: pendingP5
            ? `主屏将切换到「${d.name}」的常任理事国点名界面。\n点名完成后才能进入投票表决。\n\n是否继续？`
            : `主屏将切换到「${d.name}」的文件表决界面。\n\n是否继续？`,
        positiveText: pendingP5 ? '进入并开始点名' : '进入文件表决',
        negativeText: '取消',
        onPositiveClick: () => {
            if (pendingP5) {
                // 进入即开始点名：清掉旧结果，主屏切到点名看板
                draft.beginP5Rollcall();
            }
            else {
                draft.setBoardStage('p5');
            }
            navigate();
        },
        // 取消：不跳转，停留原页面
    });
}
/**
 * 路由变化时展开所属分组。
 *
 * 只做「确保当前组展开」，不再整体替换 openKeys：
 * 原先的 openKeys.value = [key] 会把用户刚手动展开的其他分组一并收起，
 * 点完一个菜单想接着点另一个，侧栏却自己收回去，看起来像点击被弹了回来。
 */
function syncWithRoute() {
    const key = groupKeyOf(route.path);
    if (key && !isOpen(key))
        openKeys.value = [...openKeys.value, key];
}
onMounted(syncWithRoute);
watch(() => route.path, syncWithRoute);
const __VLS_ctx = {
    ...{},
    ...{},
    ...{},
};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
void __VLS_ctx, __VLS_components, __VLS_intrinsics, __VLS_directives;
const __VLS_template = () => {
    void {};
    /** @type {__VLS_StyleScopedClasses['nav-group-head']} */ ;
    /** @type {__VLS_StyleScopedClasses['chev']} */ ;
    /** @type {__VLS_StyleScopedClasses['nav-item']} */ ;
    /** @type {__VLS_StyleScopedClasses['nav-item']} */ ;
    /** @type {__VLS_StyleScopedClasses['nav-item']} */ ;
    /** @type {__VLS_StyleScopedClasses['nav-item']} */ ;
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    /** @type {__VLS_StyleScopedClasses['nav-icon']} */ ;
    /** @type {__VLS_StyleScopedClasses['nav-label']} */ ;
    /** @type {__VLS_StyleScopedClasses['nav-group-head']} */ ;
    /** @type {__VLS_StyleScopedClasses['nav-item']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.nav, __VLS_intrinsics.nav)({
        ...{ class: "nav" },
    });
    /** @type {__VLS_StyleScopedClasses['nav']} */ ;
    const __VLS_0 = __VLS_tryAsConstant((__VLS_unwrap(groups, {})[0]));
    for (const [group] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            key: (group.key),
            ...{ class: "nav-group" },
        });
        /** @type {__VLS_StyleScopedClasses['nav-group']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (toggle(group.key));
                    // @ts-ignore
                    [groups,];
                } },
            ...{ class: "nav-group-head" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['nav-group-head']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
        (group.label);
        const __VLS_1 = Icon;
        // @ts-ignore
        const __VLS_2 = __VLS_asFunctionalComponent1(__VLS_1, new {}({
            // @ts-ignore
            name: "chevron",
            // @ts-ignore
            size: (14),
            // @ts-ignore
            ...{ class: "chev" },
            // @ts-ignore
            ...{ class: ({ open: isOpen(group.key) }) },
        }));
        const __VLS_3 = __VLS_2({
            name: "chevron",
            size: (14),
            ...{ class: "chev" },
            ...{ class: ({ open: isOpen(group.key) }) },
        }, ...__VLS_functionalComponentArgsRest(__VLS_2));
        /** @type {__VLS_StyleScopedClasses['chev']} */ ;
        /** @type {__VLS_StyleScopedClasses['open']} */ ;
        let __VLS_6;
        /** @ts-ignore @type { | typeof __VLS_components.Transition | typeof __VLS_components.Transition} */
        Transition;
        // @ts-ignore
        const __VLS_7 = __VLS_asFunctionalComponent1(__VLS_6, new {}({
            // @ts-ignore
            name: "group",
        }));
        const __VLS_8 = __VLS_7({
            name: "group",
        }, ...__VLS_functionalComponentArgsRest(__VLS_7));
        var __VLS_9;
        const { default: __VLS_11 } = __VLS_nonNull(__VLS_9.slots);
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "nav-list" },
        });
        const __VLS_12 = __VLS_asFunctionalDirective(__VLS_directives.vShow, {});
        __VLS_12(__VLS_nonNull(null), { ...__VLS_directiveBindingRestFields, value: (isOpen(group.key)), }, ...__VLS_directiveHookArgsRest(__VLS_12));
        /** @type {__VLS_StyleScopedClasses['nav-list']} */ ;
        const __VLS_13 = __VLS_tryAsConstant((group.items));
        for (const [item] of __VLS_vFor(__VLS_nonNull(__VLS_13))) {
            let __VLS_14;
            /** @ts-ignore @type { | typeof __VLS_components.RouterLink | typeof __VLS_components.RouterLink} */
            RouterLink;
            // @ts-ignore
            const __VLS_15 = __VLS_asFunctionalComponent1(__VLS_14, new {}({
                // @ts-ignore
                key: (item.route),
                // @ts-ignore
                to: (item.route),
                // @ts-ignore
                custom: true,
            }));
            const __VLS_16 = __VLS_15({
                key: (item.route),
                to: (item.route),
                custom: true,
            }, ...__VLS_functionalComponentArgsRest(__VLS_15));
            var __VLS_17;
            {
                const { default: __VLS_19 } = __VLS_nonNull(__VLS_17.slots);
                const [{ navigate, isActive }] = __VLS_vSlot(__VLS_nonNull(__VLS_19));
                __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                    ...{ onClick: (...[$event]) => {
                            void $event;
                            return (onItemClick(item, navigate));
                            // @ts-ignore
                            [];
                        } },
                    ...{ class: "nav-item" },
                    ...{ class: ({ active: isActive, locked: isLocked(item.route) }) },
                    type: "button",
                });
                /** @type {__VLS_StyleScopedClasses['nav-item']} */ ;
                /** @type {__VLS_StyleScopedClasses['active']} */ ;
                /** @type {__VLS_StyleScopedClasses['locked']} */ ;
                const __VLS_20 = Icon;
                // @ts-ignore
                const __VLS_21 = __VLS_asFunctionalComponent1(__VLS_20, new {}({
                    // @ts-ignore
                    name: (item.icon),
                    // @ts-ignore
                    size: (16),
                    // @ts-ignore
                    ...{ class: "nav-icon" },
                }));
                const __VLS_22 = __VLS_21({
                    name: (item.icon),
                    size: (16),
                    ...{ class: "nav-icon" },
                }, ...__VLS_functionalComponentArgsRest(__VLS_21));
                /** @type {__VLS_StyleScopedClasses['nav-icon']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "nav-label" },
                });
                /** @type {__VLS_StyleScopedClasses['nav-label']} */ ;
                (item.label);
                if (isLocked(item.route)) {
                    const __VLS_25 = Icon;
                    // @ts-ignore
                    const __VLS_26 = __VLS_asFunctionalComponent1(__VLS_25, new {}({
                        // @ts-ignore
                        name: "lock",
                        // @ts-ignore
                        size: (13),
                        // @ts-ignore
                        ...{ class: "nav-lock" },
                    }));
                    const __VLS_27 = __VLS_26({
                        name: "lock",
                        size: (13),
                        ...{ class: "nav-lock" },
                    }, ...__VLS_functionalComponentArgsRest(__VLS_26));
                    /** @type {__VLS_StyleScopedClasses['nav-lock']} */ ;
                }
                // @ts-ignore
                [];
            }
            // @ts-ignore
            [];
        }
        // @ts-ignore
        [];
        // @ts-ignore
        [];
    }
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeProps: {},
});
export default {};
