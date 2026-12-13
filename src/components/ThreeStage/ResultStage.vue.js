import { onUnmounted, onMounted, ref, watch } from 'vue';
import { useThreeStage } from '@/three/useThreeStage';
const { defineProps, } = {};
const props = defineProps();
const { degradeToCss } = useThreeStage();
const el = ref(null);
let scene = null;
let disposed = false;
/** 3D 异常就地吞掉，交给 2D 回退层 */
function fail(err) {
    console.error('[ResultStage] 3D 结果动画异常，回退 2D', err);
    scene?.dispose();
    scene = null;
    degradeToCss();
}
onMounted(async () => {
    if (!el.value)
        return;
    try {
        const { ResultScene: Scene } = await import('@/three/scenes/ResultScene');
        if (disposed || !el.value)
            return;
        scene = new Scene(el.value);
        scene.onError = fail;
        scene.play(props.status);
    }
    catch (err) {
        console.error('[ResultStage] 3D 初始化失败，由 2D 回退层承担', err);
        degradeToCss();
    }
});
watch(() => props.status, (s) => {
    if (!scene)
        return;
    try {
        scene.play(s);
    }
    catch (err) {
        fail(err);
    }
});
onUnmounted(() => {
    disposed = true;
    scene?.dispose();
    scene = null;
});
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
        ref: "el",
        ...{ class: "absolute inset-0 pointer-events-none" },
    });
    /** @type {__VLS_StyleScopedClasses['absolute']} */ ;
    /** @type {__VLS_StyleScopedClasses['inset-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['pointer-events-none']} */ ;
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeProps: {},
});
export default {};
