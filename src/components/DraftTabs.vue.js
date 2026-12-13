import { computed } from 'vue';
import { useDraftStore } from '@/stores/useDraftStore';
const { defineEmits, } = {};
const emit = defineEmits();
const draft = useDraftStore();
const drafts = computed(() => draft.drafts);
const activeId = computed(() => draft.activeDraft?.id);
function statusOf(d) {
    return draft.statusOf(d);
}
function statusText(st) {
    return st === 'pass' ? '通过' : st === 'fail' ? '未通过' : st === 'veto' ? '否决' : '投票中';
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
    drafts: {},
    activeId: {},
});
const __VLS_template = () => {
    const { drafts, activeId } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['draft-tab']} */ ;
    /** @type {__VLS_StyleScopedClasses['draft-tab']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab-status']} */ ;
    /** @type {__VLS_StyleScopedClasses['tab-del']} */ ;
    if (drafts.value.length) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex gap-1 flex-wrap mb-3.5 p-1 bg-neutral-100 rounded-[5px] border border-neutral-200" },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
        /** @type {__VLS_StyleScopedClasses['mb-3.5']} */ ;
        /** @type {__VLS_StyleScopedClasses['p-1']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-neutral-100']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-[5px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['border']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
        const __VLS_0 = __VLS_tryAsConstant((drafts.value));
        for (const [d] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!(drafts.value.length))
                            throw 0;
                        return (__VLS_unwrap(emit, {})[0]('select', d.id));
                        // @ts-ignore
                        [drafts, drafts, emit,];
                    } },
                key: (d.id),
                ...{ class: "draft-tab" },
                ...{ class: ({ active: d.id === activeId.value }) },
            });
            /** @type {__VLS_StyleScopedClasses['draft-tab']} */ ;
            /** @type {__VLS_StyleScopedClasses['active']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
            (d.name || '未命名');
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "tab-status" },
                ...{ class: (statusOf(d)) },
            });
            /** @type {__VLS_StyleScopedClasses['tab-status']} */ ;
            (statusText(statusOf(d)));
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        if (!(drafts.value.length))
                            throw 0;
                        return (__VLS_unwrap(emit, {})[0]('remove', d.id));
                        // @ts-ignore
                        [emit, activeId,];
                    } },
                ...{ class: "tab-del" },
                title: "删除",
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
});
export default {};
