import { onMounted, onUnmounted, ref } from 'vue';
import { useThreeStage } from '@/three/useThreeStage';
const { degradeToCss } = useThreeStage();
const el = ref(null);
let scene = null;
let disposed = false;
onMounted(async () => {
    if (!el.value)
        return;
    try {
        const { BackgroundScene: Scene } = await import('@/three/scenes/BackgroundScene');
        if (disposed || !el.value)
            return;
        scene = new Scene(el.value);
        scene.onError = (err) => {
            console.error('[BackgroundStage] 3D 背景异常', err);
            degradeToCss();
        };
        scene.start();
    }
    catch (err) {
        console.error('[BackgroundStage] 3D 背景初始化失败', err);
        degradeToCss();
    }
});
onUnmounted(() => {
    disposed = true;
    scene?.dispose();
    scene = null;
});
const __VLS_ctx = {};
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
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
