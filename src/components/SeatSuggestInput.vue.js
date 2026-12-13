import { computed, ref, watch } from 'vue';
import FlagIcon from './FlagIcon.vue';
import { buildPool, suggest } from '@/core/seatSuggest';
import { useSeatsStore } from '@/stores/useSeatsStore';
const { defineProps, defineEmits, withDefaults, } = {};
const props = withDefaults(defineProps(), { placeholder: '或手动输入', disabled: false, taken: () => [], limit: 8 });
const emit = defineEmits();
const seats = useSeatsStore();
const pool = computed(() => buildPool(seats.all));
const takenSet = computed(() => new Set(props.taken ?? []));
const text = ref(props.modelValue);
const composing = ref(false);
const open = ref(false);
const active = ref(0);
watch(() => props.modelValue, (value) => {
    if (value !== text.value)
        text.value = value;
});
watch(text, (value) => {
    emit('update:modelValue', value);
    active.value = 0;
    open.value = !!value.trim() && !composing.value;
});
const rows = computed(() => text.value.trim()
    ? suggest(pool.value, text.value, { limit: props.limit, taken: takenSet.value })
    : []);
function move(delta) {
    const total = rows.value.length;
    if (!total)
        return;
    open.value = true;
    active.value = (active.value + delta + total) % total;
}
function confirm() {
    if (composing.value)
        return;
    const row = open.value ? rows.value[active.value] : undefined;
    if (row)
        pick(active.value);
    else
        emit('select', text.value.trim());
}
/** 采用某一行：先同步输入框（父组件 @select 里读到的是新值），再交给父组件入名单 */
function pick(index) {
    const row = rows.value[index];
    if (!row)
        return;
    text.value = row.name;
    emit('update:modelValue', row.name);
    open.value = false;
    emit('select', row.name);
}
function onFocus() {
    if (text.value.trim() && rows.value.length)
        open.value = true;
}
function onBlur() {
    // 让同一次交互里的点击先生效
    window.setTimeout(() => (open.value = false), 0);
}
function close() {
    open.value = false;
}
const __VLS_defaults = { placeholder: '或手动输入', disabled: false, taken: () => [], limit: 8 };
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
void {};
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    composing: {},
    open: {},
    rows: {},
    active: {},
});
const __VLS_template = () => {
    const { composing, open, rows, active } = __VLS_dotValueBindings();
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "relative" },
    });
    /** @type {__VLS_StyleScopedClasses['relative']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ onFocus: (onFocus) },
        ...{ onBlur: (onBlur) },
        ...{ onCompositionstart: (...[$event]) => {
                void $event;
                return (composing.value = true);
                // @ts-ignore
                [composing,];
            } },
        ...{ onCompositionend: (...[$event]) => {
                void $event;
                return (composing.value = false);
                // @ts-ignore
                [composing,];
            } },
        ...{ onKeydown: (...[$event]) => {
                void $event;
                return (move(1));
                // @ts-ignore
                [];
            } },
        ...{ onKeydown: (...[$event]) => {
                void $event;
                return (move(-1));
                // @ts-ignore
                [];
            } },
        ...{ onKeydown: (confirm) },
        ...{ onKeydown: (close) },
        value: (__VLS_unwrap(text, {})[0]),
        ...{ class: "pkm-input w-full" },
        type: "text",
        autocomplete: "off",
        spellcheck: "false",
        role: "combobox",
        'aria-autocomplete': "list",
        'aria-expanded': (open.value && rows.value.length > 0),
        disabled: (__VLS_ctx.disabled),
        placeholder: (__VLS_ctx.placeholder),
    });
    /** @type {__VLS_StyleScopedClasses['pkm-input']} */ ;
    /** @type {__VLS_StyleScopedClasses['w-full']} */ ;
    if (open.value && rows.value.length) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.ul, __VLS_intrinsics.ul)({
            ...{ class: "absolute left-0 top-full z-50 mt-1 max-h-[264px] w-max min-w-full max-w-[420px] overflow-y-auto rounded-md border border-neutral-300 bg-white p-1 shadow-lg" },
            role: "listbox",
        });
        /** @type {__VLS_StyleScopedClasses['absolute']} */ ;
        /** @type {__VLS_StyleScopedClasses['left-0']} */ ;
        /** @type {__VLS_StyleScopedClasses['top-full']} */ ;
        /** @type {__VLS_StyleScopedClasses['z-50']} */ ;
        /** @type {__VLS_StyleScopedClasses['mt-1']} */ ;
        /** @type {__VLS_StyleScopedClasses['max-h-[264px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['w-max']} */ ;
        /** @type {__VLS_StyleScopedClasses['min-w-full']} */ ;
        /** @type {__VLS_StyleScopedClasses['max-w-[420px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['overflow-y-auto']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-md']} */ ;
        /** @type {__VLS_StyleScopedClasses['border']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-300']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
        /** @type {__VLS_StyleScopedClasses['p-1']} */ ;
        /** @type {__VLS_StyleScopedClasses['shadow-lg']} */ ;
        const __VLS_0 = __VLS_tryAsConstant((rows.value));
        for (const [row, i] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.li, __VLS_intrinsics.li)({
                ...{ onMousedown: (...[$event]) => {
                        void $event;
                        if (!(open.value && rows.value.length))
                            throw 0;
                        return (pick(i));
                        // @ts-ignore
                        [text, open, open, rows, rows, rows, disabled, placeholder,];
                    } },
                ...{ onMouseenter: (...[$event]) => {
                        void $event;
                        if (!(open.value && rows.value.length))
                            throw 0;
                        return (active.value = i);
                        // @ts-ignore
                        [active,];
                    } },
                key: (row.kind + row.name),
                ...{ class: "flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[13px] leading-tight transition-colors" },
                ...{ class: ([i === active.value ? 'bg-neutral-100' : '', row.taken ? 'opacity-55' : '']) },
                role: "option",
                'aria-selected': (i === active.value),
            });
            /** @type {__VLS_StyleScopedClasses['flex']} */ ;
            /** @type {__VLS_StyleScopedClasses['cursor-pointer']} */ ;
            /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
            /** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
            /** @type {__VLS_StyleScopedClasses['rounded']} */ ;
            /** @type {__VLS_StyleScopedClasses['px-2']} */ ;
            /** @type {__VLS_StyleScopedClasses['py-1.5']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[13px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['leading-tight']} */ ;
            /** @type {__VLS_StyleScopedClasses['transition-colors']} */ ;
            if (row.kind !== 'raw') {
                const __VLS_1 = FlagIcon;
                // @ts-ignore
                const __VLS_2 = __VLS_asFunctionalComponent1(__VLS_1, new {}({
                    // @ts-ignore
                    code: (row.code),
                    // @ts-ignore
                    name: (row.name),
                    // @ts-ignore
                    custom: (row.custom),
                    // @ts-ignore
                    official: (row.official),
                }));
                const __VLS_3 = __VLS_2({
                    code: (row.code),
                    name: (row.name),
                    custom: (row.custom),
                    official: (row.official),
                }, ...__VLS_functionalComponentArgsRest(__VLS_2));
            }
            else {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "w-[26px] shrink-0 text-center text-[13px] text-neutral-400" },
                });
                /** @type {__VLS_StyleScopedClasses['w-[26px]']} */ ;
                /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
                /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
                /** @type {__VLS_StyleScopedClasses['text-[13px]']} */ ;
                /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "flex-1 truncate font-semibold text-neutral-800" },
            });
            /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
            /** @type {__VLS_StyleScopedClasses['truncate']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
            (row.label);
            if (row.hint) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "shrink-0 font-mono text-[10.5px] text-neutral-400" },
                });
                /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
                /** @type {__VLS_StyleScopedClasses['font-mono']} */ ;
                /** @type {__VLS_StyleScopedClasses['text-[10.5px]']} */ ;
                /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
                (row.hint);
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "shrink-0 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500" },
            });
            /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
            /** @type {__VLS_StyleScopedClasses['rounded']} */ ;
            /** @type {__VLS_StyleScopedClasses['bg-neutral-100']} */ ;
            /** @type {__VLS_StyleScopedClasses['px-1.5']} */ ;
            /** @type {__VLS_StyleScopedClasses['py-0.5']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-[10px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['font-semibold']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-500']} */ ;
            (row.taken ? '已在名单' : row.tag);
            // @ts-ignore
            [active, active,];
        }
    }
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
