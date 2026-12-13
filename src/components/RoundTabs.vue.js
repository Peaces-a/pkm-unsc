import { computed } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { useRoundStore } from '@/stores/useRoundStore';
const { defineProps, defineEmits, } = {};
const props = defineProps();
const emit = defineEmits();
const rounds = useRoundStore();
const message = useMessage();
const dialog = useDialog();
const list = computed(() => props.kind === 'gsl'
    ? rounds.gslRounds
    : props.kind === 'mod'
        ? rounds.modRounds
        : rounds.unmodRounds);
const activeId = computed(() => props.kind === 'gsl'
    ? rounds.activeGsl?.id
    : props.kind === 'mod'
        ? rounds.activeMod?.id
        : rounds.activeUnmod?.id);
function count(r) {
    return props.kind === 'unmod' ? r.participants.length : r.speakers.length;
}
function select(id) {
    if (id === activeId.value)
        return;
    rounds.setActiveId(props.kind, id);
    emit('switch', id);
}
function askRemove(r) {
    dialog.warning({
        title: '删除轮次',
        content: `确定要删除「${r.name}」的全部记录吗？`,
        positiveText: '删除',
        negativeText: '取消',
        onPositiveClick: () => {
            if (rounds.remove(props.kind, r.id)) {
                emit('switch', activeId.value ?? '');
                message.success('已删除');
            }
            else {
                message.warning('至少保留一个轮次');
            }
        },
    });
}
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
const __VLS_dotValueBindings = () => ({
    list: {},
    activeId: {},
});
const __VLS_template = () => {
    const { list, activeId } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['tab']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab-del']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab-del']} */ ;
    if (list.value.length) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tabs" },
        });
        /** @type {__VLS_StyleScopedClasses['tabs']} */ ;
        const __VLS_0 = __VLS_tryAsConstant((list.value));
        for (const [r] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!(list.value.length))
                            throw 0;
                        return (select(r.id));
                        // @ts-ignore
                        [list, list,];
                    } },
                key: (r.id),
                type: "button",
                ...{ class: "tab" },
                ...{ class: ({ active: r.id === activeId.value }) },
            });
            /** @type {__VLS_StyleScopedClasses['tab']} */ ;
            /** @type {__VLS_StyleScopedClasses['active']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "tab-name" },
            });
            /** @type {__VLS_StyleScopedClasses['tab-name']} */ ;
            (r.name);
            if (count(r)) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "tab-count" },
                });
                /** @type {__VLS_StyleScopedClasses['tab-count']} */ ;
                (count(r));
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "tab-status" },
                ...{ class: (r.finished ? 'done' : 'live') },
            });
            /** @type {__VLS_StyleScopedClasses['tab-status']} */ ;
            (r.finished ? '已结束' : '进行中');
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!(list.value.length))
                            throw 0;
                        return (askRemove(r));
                        // @ts-ignore
                        [activeId,];
                    } },
                ...{ class: "tab-del" },
                title: "删除该轮次",
            });
            /** @type {__VLS_StyleScopedClasses['tab-del']} */ ;
            // @ts-ignore
            [];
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
});
export default {};
