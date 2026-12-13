import { computed } from 'vue';
const { defineProps, withDefaults, } = {};
/**
 * 线性图标（一套，尺寸与描边统一）。
 * 只保留界面真正需要解释含义的图标；装饰性图标一律不用。
 */
const PATHS = {
    settings: ['M4 6h9', 'M17 6h3', 'M4 12h3', 'M11 12h9', 'M4 18h11', 'M19 18h1',
        'M13 4v4', 'M7 10v4', 'M15 16v4'],
    database: ['M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Z',
        'M4 7v5c0 1.7 3.6 3 8 3s8-1.3 8-3V7', 'M4 12v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5'],
    check: ['M5 13l4 4L19 7'],
    mic: ['M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3Z',
        'M6 11a6 6 0 0 0 12 0', 'M12 17v4', 'M9 21h6'],
    chat: ['M20 15a2 2 0 0 1-2 2H8l-4 3V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9Z'],
    users: ['M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1',
        'M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
        'M17 4.5a3.5 3.5 0 0 1 0 7', 'M21 19v-1a4 4 0 0 0-3-3.9'],
    gavel: ['M14 4l6 6', 'M11 7l6 6', 'M4 20l7-7', 'M9 9l6 6', 'M4 20h4'],
    file: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z',
        'M14 3v5h5', 'M9 13h6', 'M9 17h4'],
    timer: ['M12 8v5l3 2', 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M9 2h6'],
    monitor: ['M3 5h18v11H3Z', 'M9 20h6', 'M12 16v4'],
    sliders: ['M5 21V14', 'M5 10V3', 'M12 21v-9', 'M12 8V3', 'M19 21v-5', 'M19 12V3',
        'M2 14h6', 'M9 8h6', 'M16 16h6'],
    notebook: ['M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6Z',
        'M9 8h6', 'M9 12h6', 'M9 16h4', 'M6 3v18'],
    sparkles: ['M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6Z'],
    lock: ['M7 11V8a5 5 0 0 1 10 0v3', 'M5 11h14v9H5Z'],
    chevron: ['M6 9l6 6 6-6'],
    plus: ['M12 5v14', 'M5 12h14'],
    arrowLeft: ['M19 12H5', 'M11 6l-6 6 6 6'],
    refresh: [
        'M20 11a8 8 0 1 0-2.3 5.7',
        'M20 5v6h-6',
    ],
    save: ['M5 4h11l3 3v13H5Z', 'M8 4v5h7V4', 'M8 15h8'],
    download: ['M12 4v10', 'M8 11l4 4 4-4', 'M5 20h14'],
    upload: ['M12 20V10', 'M8 13l4-4 4 4', 'M5 4h14'],
};
const props = withDefaults(defineProps(), { size: 16, stroke: 1.5 });
const paths = computed(() => PATHS[props.name] ?? []);
const __VLS_defaults = { size: 16, stroke: 1.5 };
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
    __VLS_asFunctionalElement1(__VLS_intrinsics.svg, __VLS_intrinsics.svg)({
        ...{ class: "icon" },
        width: (__VLS_ctx.size),
        height: (__VLS_ctx.size),
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        'stroke-width': (__VLS_ctx.stroke),
        'stroke-linecap': "round",
        'stroke-linejoin': "round",
        'aria-hidden': "true",
    });
    /** @type {__VLS_StyleScopedClasses['icon']} */ ;
    const __VLS_0 = __VLS_tryAsConstant((__VLS_unwrap(paths, {})[0]));
    for (const [d, i] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.path)({
            key: (i),
            d: (d),
        });
        // @ts-ignore
        [size, size, stroke, paths,];
    }
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeProps: {},
    props: {},
});
export default {};
