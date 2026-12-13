import { computed } from 'vue';
import { fmtTime } from '@/core/utils';
import { useSmoothRem } from '@/composables/useSmoothRem';
const { defineProps, withDefaults, } = {};
const props = withDefaults(defineProps(), { size: 170, warnAt: 10, fontSize: 52, dark: false, running: false });
/** 按时间外推的剩余秒数：与 3D 路径共用 useSmoothRem，两条渲染路径行为一致 */
const smoothRem = useSmoothRem(() => props.rem, () => props.running);
const progress = computed(() => props.total > 0 ? Math.max(0, Math.min(1, smoothRem.value / props.total)) : 0);
/* ---- 几何：环半径由可用内径反推，保证永远落在数字外侧 ---- */
const tube = computed(() => Math.max(3, props.size * 0.018));
const gap = computed(() => Math.max(10, props.size * 0.07));
const R = computed(() => {
    const usable = props.size / 2 - tube.value - gap.value;
    return Math.min(104, Math.max(48, (usable / props.size) * 224));
});
const circumference = computed(() => 2 * Math.PI * R.value);
/** 用「可视弧长 + 剩余弧长」的双值 dasharray（比大数值 dashoffset 精度更稳） */
const arcLen = computed(() => (circumference.value * progress.value).toFixed(3));
const restLen = computed(() => Math.max(0, circumference.value * (1 - progress.value)).toFixed(3));
const display = computed(() => fmtTime(Math.ceil(smoothRem.value - 0.001)));
const isDone = computed(() => smoothRem.value <= 0 && props.total > 0);
const isWarn = computed(() => !isDone.value && smoothRem.value <= props.warnAt);
const trackColor = computed(() => props.dark ? 'rgba(238, 241, 244, 0.14)' : 'rgba(22, 25, 29, 0.1)');
const strokeColor = computed(() => {
    if (isDone.value)
        return '#d9696b';
    if (isWarn.value)
        return '#c9a469';
    return props.dark ? '#d5dbe2' : '#3a3a3a';
});
const tone = computed(() => {
    if (isDone.value)
        return 'is-done';
    if (isWarn.value)
        return 'is-warn';
    return '';
});
const __VLS_defaults = { size: 170, warnAt: 10, fontSize: 52, dark: false, running: false };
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
    void {};
    /** @type {__VLS_StyleScopedClasses['value']} */ ;
    /** @type {__VLS_StyleScopedClasses['value']} */ ;
    /** @type {__VLS_StyleScopedClasses['value']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "ring" },
        ...{ style: ({ width: __VLS_ctx.size + 'px', height: __VLS_ctx.size + 'px' }) },
    });
    /** @type {__VLS_StyleScopedClasses['ring']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.svg, __VLS_intrinsics.svg)({
        viewBox: "0 0 224 224",
        ...{ class: "ring-svg" },
    });
    /** @type {__VLS_StyleScopedClasses['ring-svg']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.circle)({
        cx: "112",
        cy: "112",
        r: (__VLS_unwrap(R, {})[0]),
        fill: "none",
        stroke: (__VLS_unwrap(trackColor, {})[0]),
        'stroke-width': (__VLS_unwrap(tube, {})[0]),
    });
    __VLS_asFunctionalElement1(__VLS_intrinsics.circle)({
        cx: "112",
        cy: "112",
        r: (__VLS_unwrap(R, {})[0]),
        fill: "none",
        stroke: (__VLS_unwrap(strokeColor, {})[0]),
        'stroke-width': (__VLS_unwrap(tube, {})[0] * 1.2),
        'stroke-linecap': "round",
        'stroke-dasharray': (`${__VLS_unwrap(arcLen, {})[0]} ${__VLS_unwrap(restLen, {})[0]}`),
        'stroke-dashoffset': "0",
        ...{ class: "arc" },
    });
    /** @type {__VLS_StyleScopedClasses['arc']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "value" },
        ...{ class: ([__VLS_unwrap(tone, {})[0], { 'on-dark': __VLS_ctx.dark }]) },
        ...{ style: ({ fontSize: __VLS_ctx.fontSize + 'px' }) },
    });
    /** @type {__VLS_StyleScopedClasses['value']} */ ;
    /** @type {__VLS_StyleScopedClasses['on-dark']} */ ;
    (__VLS_unwrap(display, {})[0]);
    // @ts-ignore
    [size, size, R, R, trackColor, tube, tube, strokeColor, arcLen, restLen, tone, dark, fontSize, display,];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeProps: {},
    props: {},
});
export default {};
