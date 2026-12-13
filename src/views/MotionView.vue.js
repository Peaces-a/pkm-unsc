import { computed } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { useRouter } from 'vue-router';
import ScriptHintButton from '@/components/ScriptHintButton.vue';
import MotionCard from '@/components/MotionCard.vue';
import { useMotionStore } from '@/stores/useMotionStore';
import { useSeatsStore } from '@/stores/useSeatsStore';
const motionStore = useMotionStore();
const seats = useSeatsStore();
const message = useMessage();
const dialog = useDialog();
const router = useRouter();
const motions = computed(() => motionStore.motions);
function onAdd() {
    motionStore.addMotion();
    message.success('已新增动议');
}
function onRemove(id) {
    motionStore.removeMotion(id);
}
function onClear() {
    if (!motions.value.length)
        return;
    dialog.warning({
        title: '清空动议',
        content: '确定要清空全部动议吗？',
        positiveText: '清空',
        negativeText: '取消',
        onPositiveClick: () => {
            motionStore.clearMotions();
            message.success('已清空');
        },
    });
}
function onExecute(id) {
    const m = motions.value.find((x) => x.id === id);
    if (!m)
        return;
    const route = motionStore.executeMotion(m);
    if (!route) {
        message.warning('该动议类型不支持跳转');
        return;
    }
    router.push(route);
    message.success(`已执行 ${m.type}`);
}
const __VLS_ctx = {};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
void __VLS_ctx, __VLS_components, __VLS_intrinsics, __VLS_directives;
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    seats: {},
    motions: {},
});
const __VLS_template = () => {
    const { seats, motions } = __VLS_dotValueBindings();
    void {};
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
    const __VLS_0 = ScriptHintButton;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        cat: "motion",
    }));
    const __VLS_2 = __VLS_1({
        cat: "motion",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "toolbar" },
    });
    /** @type {__VLS_StyleScopedClasses['toolbar']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onAdd) },
        ...{ class: "btn btn-primary" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
        ...{ class: "grow" },
    });
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onClear) },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.datalist, __VLS_intrinsics.datalist)({
        id: "seatDatalist",
    });
    const __VLS_5 = __VLS_tryAsConstant((seats.value.selectedNames));
    for (const [s] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.option)({
            key: (s.name),
            value: (s.name),
        });
        // @ts-ignore
        [seats,];
    }
    if (motions.value.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "empty" },
        });
        /** @type {__VLS_StyleScopedClasses['empty']} */ ;
    }
    const __VLS_6 = __VLS_tryAsConstant((motions.value));
    for (const [m] of __VLS_vFor(__VLS_nonNull(__VLS_6))) {
        const __VLS_7 = MotionCard;
        // @ts-ignore
        const __VLS_8 = __VLS_asFunctionalComponent1(__VLS_7, new {}({
            // @ts-ignore
            ...{ 'onRemove': {} },
            // @ts-ignore
            ...{ 'onExecute': {} },
            // @ts-ignore
            key: (m.id),
            // @ts-ignore
            motion: (m),
        }));
        const __VLS_9 = __VLS_8({
            ...{ 'onRemove': {} },
            ...{ 'onExecute': {} },
            key: (m.id),
            motion: (m),
        }, ...__VLS_functionalComponentArgsRest(__VLS_8));
        let __VLS_12;
        const __VLS_13 = {
            /** @type {typeof __VLS_12.remove} */
            onRemove: (onRemove),
        };
        void __VLS_13;
        const __VLS_14 = {
            /** @type {typeof __VLS_12.execute} */
            onExecute: (onExecute),
        };
        void __VLS_14;
        var __VLS_10;
        var __VLS_11;
        // @ts-ignore
        [motions, motions,];
    }
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
