import { computed, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import TimerRing from '@/components/TimerRing.vue';
import { useTimerStore } from '@/stores/useTimerStore';
import { sendCommand } from '@/core/sync';
const timers = useTimerStore();
const message = useMessage();
const freeTimer = computed(() => timers.timers.free);
const freeMin = ref(5);
const freeSec = ref(0);
const presets = [
    { sec: 30, label: '30 秒' },
    { sec: 60, label: '1 分钟' },
    { sec: 120, label: '2 分钟' },
    { sec: 180, label: '3 分钟' },
    { sec: 300, label: '5 分钟' },
    { sec: 600, label: '10 分钟' },
    { sec: 900, label: '15 分钟' },
    { sec: 1800, label: '30 分钟' },
];
onMounted(() => {
    timers.activeKey = 'free';
    timers.register('free', {
        onEnd: () => {
            timers.setLabel('free', '独立计时器 · 时间到');
            sendCommand('speech-end', {
                name: '',
                label: '时间到',
                hint: '独立计时器已归零',
            });
            message.info('独立计时器时间到');
        },
    });
});
function onSet() {
    const m = Math.max(0, Number(freeMin.value) || 0);
    const s = Math.max(0, Math.min(59, Number(freeSec.value) || 0));
    timers.setTotal('free', m * 60 + s);
    timers.setLabel('free', `独立计时器 · ${m} 分 ${s} 秒`);
    message.success('时长已设定');
}
function onPreset(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    freeMin.value = m;
    freeSec.value = s;
    timers.setTotal('free', sec);
    timers.setLabel('free', `独立计时器 · ${m > 0 ? m + ' 分 ' : ''}${s} 秒`);
    message.success('时长已设定');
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
const __VLS_dotValueBindings = () => ({
    freeTimer: {},
    timers: {},
});
const __VLS_template = () => {
    const { freeTimer, timers } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['preset']} */ ;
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
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "timer-layout" },
    });
    /** @type {__VLS_StyleScopedClasses['timer-layout']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel clock-panel" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    /** @type {__VLS_StyleScopedClasses['clock-panel']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "clock-label" },
    });
    /** @type {__VLS_StyleScopedClasses['clock-label']} */ ;
    (freeTimer.value.label);
    const __VLS_0 = TimerRing;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        rem: (freeTimer.value.rem),
        // @ts-ignore
        total: (freeTimer.value.total),
        // @ts-ignore
        size: (200),
        // @ts-ignore
        fontSize: (58),
        // @ts-ignore
        running: (freeTimer.value.running),
    }));
    const __VLS_2 = __VLS_1({
        rem: (freeTimer.value.rem),
        total: (freeTimer.value.total),
        size: (200),
        fontSize: (58),
        running: (freeTimer.value.running),
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "clock-actions" },
    });
    /** @type {__VLS_StyleScopedClasses['clock-actions']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (timers.value.start('free'));
                // @ts-ignore
                [freeTimer, freeTimer, freeTimer, freeTimer, timers,];
            } },
        ...{ class: "btn btn-primary" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (timers.value.pause('free'));
                // @ts-ignore
                [timers,];
            } },
        ...{ class: "btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (timers.value.reset('free'));
                // @ts-ignore
                [timers,];
            } },
        ...{ class: "btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "side" },
    });
    /** @type {__VLS_StyleScopedClasses['side']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel-title" },
    });
    /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "duration-row" },
    });
    /** @type {__VLS_StyleScopedClasses['duration-row']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "field-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "field-label" },
    });
    /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        type: "number",
        min: "0",
        max: "180",
        ...{ class: "field" },
    });
    (__VLS_unwrap(freeMin, {})[0]);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
        ...{ class: "field-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['field-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "field-label" },
    });
    /** @type {__VLS_StyleScopedClasses['field-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        type: "number",
        min: "0",
        max: "59",
        ...{ class: "field" },
    });
    (__VLS_unwrap(freeSec, {})[0]);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onSet) },
        ...{ class: "btn btn-primary" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel" },
    });
    /** @type {__VLS_StyleScopedClasses['panel']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "panel-title" },
    });
    /** @type {__VLS_StyleScopedClasses['panel-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "presets" },
    });
    /** @type {__VLS_StyleScopedClasses['presets']} */ ;
    const __VLS_5 = __VLS_tryAsConstant((__VLS_unwrap(presets, {})[0]));
    for (const [p] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (onPreset(p.sec));
                    // @ts-ignore
                    [freeMin, freeSec, presets,];
                } },
            key: (p.sec),
            ...{ class: "preset" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['preset']} */ ;
        (p.label);
        // @ts-ignore
        [];
    }
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
