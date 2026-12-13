import { onMounted, onUnmounted, ref, watch } from 'vue';
import { useThreeStage } from '@/three/useThreeStage';
import { useSmoothRem } from '@/composables/useSmoothRem';
const { defineProps, defineExpose, withDefaults, } = {};
const props = withDefaults(defineProps(), { size: 330, warnAt: 10, running: false });
const { degradeToCss } = useThreeStage();
/**
 * 数字与圆环共用同一条平滑时间线。
 * 用 expose 把「按时间外推的剩余秒数」交给父组件渲染数字，
 * 避免 3D 弧逐帧平滑、数字却每 50ms 跳一次造成的"环与数字不同步"。
 */
const smoothRem = useSmoothRem(() => props.rem, () => props.running);
const __VLS_exposed = { smoothRem };
defineExpose(__VLS_exposed);
const el = ref(null);
let scene = null;
let disposed = false;
function fail(err) {
    console.error('[TimerStage] 3D 计时环异常，回退 SVG 圆环', err);
    scene?.dispose();
    scene = null;
    degradeToCss();
}
function sync() {
    if (!scene)
        return;
    try {
        const progress = props.total > 0 ? Math.max(0, Math.min(1, smoothRem.value / props.total)) : 0;
        const done = smoothRem.value <= 0 && props.total > 0;
        const warn = !done && smoothRem.value <= props.warnAt;
        scene.updateUI(progress, warn, done);
    }
    catch (err) {
        fail(err);
    }
}
onMounted(async () => {
    if (!el.value)
        return;
    try {
        const { TimerScene: Scene } = await import('@/three/scenes/TimerScene');
        if (disposed || !el.value)
            return;
        scene = new Scene(el.value);
        scene.onError = fail;
        scene.start();
        sync();
        window.__timerScene = scene;
    }
    catch (err) {
        console.error('[TimerStage] 3D 初始化失败，回退 SVG 圆环', err);
        degradeToCss();
    }
});
// 平滑秒数每帧变化都驱动一次环，数字由父组件用同一个值渲染
watch(smoothRem, sync);
onUnmounted(() => {
    disposed = true;
    scene?.dispose();
    scene = null;
});
const __VLS_defaults = { size: 330, warnAt: 10, running: false };
void __VLS_defaults;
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
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "relative mx-auto" },
        ...{ style: ({ width: __VLS_ctx.size + 'px', height: __VLS_ctx.size + 'px' }) },
    });
    /** @type {__VLS_StyleScopedClasses['relative']} */ ;
    /** @type {__VLS_StyleScopedClasses['mx-auto']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ref: "el",
        ...{ class: "absolute inset-0 pointer-events-none" },
    });
    /** @type {__VLS_StyleScopedClasses['absolute']} */ ;
    /** @type {__VLS_StyleScopedClasses['inset-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['pointer-events-none']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "absolute inset-0 flex items-center justify-center" },
    });
    /** @type {__VLS_StyleScopedClasses['absolute']} */ ;
    /** @type {__VLS_StyleScopedClasses['inset-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['justify-center']} */ ;
    var __VLS_0 = {};
    var __VLS_1 = __VLS_0;
    // @ts-ignore
    [size, size,];
    return {
        __VLS_Slots: {},
    };
};
void [__VLS_template, {}];
const __VLS_base = (await import('vue')).defineComponent({
    setup: () => __VLS_exposed,
    __typeProps: {},
    props: {},
});
const __VLS_export = {};
export default {};
