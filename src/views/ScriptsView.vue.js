import { computed, onMounted, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { useRoute, useRouter } from 'vue-router';
import { SCRIPT_CATEGORIES } from '@/data/scripts';
import { useScriptStore } from '@/stores/useScriptStore';
const script = useScriptStore();
const message = useMessage();
const route = useRoute();
const router = useRouter();
const fromRoute = computed(() => (typeof route.query.from === 'string' ? route.query.from : ''));
const isPopup = typeof window !== 'undefined' && !!window.opener && window.opener !== window;
function applyQuery() {
    const cat = route.query.cat;
    if (typeof cat === 'string' && isCategory(cat))
        script.category = cat;
}
function isCategory(v) {
    return SCRIPT_CATEGORIES.some((c) => c.key === v);
}
onMounted(() => {
    script.setDefaultVariables();
    applyQuery();
});
watch(() => route.query.cat, applyQuery);
async function copy(item) {
    const text = script.resolveItem(item);
    try {
        await navigator.clipboard.writeText(text);
    }
    catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
    }
    script.markUsed(item.id);
    message.success('✓ 已复制话术');
}
function goBack() {
    // 新窗口打开时直接关闭，不影响来源会议控制页面
    if (isPopup) {
        window.close();
        return;
    }
    if (fromRoute.value)
        router.push(fromRoute.value);
    else
        router.back();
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
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    fromRoute: {},
    isPopup: {},
    script: {},
    CATEGORY_LABEL: {},
});
const __VLS_template = () => {
    const { fromRoute, isPopup, script, CATEGORY_LABEL } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['cat-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['cat-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['tag-chip']} */ ;
    /** @type {__VLS_StyleScopedClasses['tag-chip']} */ ;
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "min-h-screen bg-neutral-100" },
    });
    /** @type {__VLS_StyleScopedClasses['min-h-screen']} */ ;
    /** @type {__VLS_StyleScopedClasses['bg-neutral-100']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
        ...{ class: "bg-gradient-to-b from-[#242424] to-[#383838] text-white px-8 py-4 flex items-center justify-between gap-4" },
    });
    /** @type {__VLS_StyleScopedClasses['bg-gradient-to-b']} */ ;
    /** @type {__VLS_StyleScopedClasses['from-[#242424]']} */ ;
    /** @type {__VLS_StyleScopedClasses['to-[#383838]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-white']} */ ;
    /** @type {__VLS_StyleScopedClasses['px-8']} */ ;
    /** @type {__VLS_StyleScopedClasses['py-4']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['justify-between']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex items-center gap-3" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "font-serif text-xl font-bold tracking-widest" },
    });
    /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-xl']} */ ;
    /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
    /** @type {__VLS_StyleScopedClasses['tracking-widest']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "text-white/40 text-sm" },
    });
    /** @type {__VLS_StyleScopedClasses['text-white/40']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex items-center gap-3" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-3']} */ ;
    if (fromRoute.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "text-[12px] text-white/50" },
        });
        /** @type {__VLS_StyleScopedClasses['text-[12px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-white/50']} */ ;
        (fromRoute.value);
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (goBack) },
        ...{ class: "px-3 py-1.5 rounded border border-white/20 text-white/80 text-xs hover:bg-white/10" },
    });
    /** @type {__VLS_StyleScopedClasses['px-3']} */ ;
    /** @type {__VLS_StyleScopedClasses['py-1.5']} */ ;
    /** @type {__VLS_StyleScopedClasses['rounded']} */ ;
    /** @type {__VLS_StyleScopedClasses['border']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-white/20']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-white/80']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-xs']} */ ;
    /** @type {__VLS_StyleScopedClasses['hover:bg-white/10']} */ ;
    (isPopup.value ? '✕ 关闭窗口' : '← 返回');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "max-w-[1220px] mx-auto px-8 py-6 flex gap-6 items-start" },
    });
    /** @type {__VLS_StyleScopedClasses['max-w-[1220px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['mx-auto']} */ ;
    /** @type {__VLS_StyleScopedClasses['px-8']} */ ;
    /** @type {__VLS_StyleScopedClasses['py-6']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-6']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-start']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.aside, __VLS_intrinsics.aside)({
        ...{ class: "w-[200px] shrink-0 flex flex-col gap-1 sticky top-6" },
    });
    /** @type {__VLS_StyleScopedClasses['w-[200px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['shrink-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['sticky']} */ ;
    /** @type {__VLS_StyleScopedClasses['top-6']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (script.value.category = 'all');
                // @ts-ignore
                [fromRoute, fromRoute, isPopup, script,];
            } },
        ...{ class: "cat-btn" },
        ...{ class: ({ active: script.value.category === 'all' }) },
    });
    /** @type {__VLS_StyleScopedClasses['cat-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "cat-count" },
    });
    /** @type {__VLS_StyleScopedClasses['cat-count']} */ ;
    (script.value.items.length);
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (script.value.category = 'favorites');
                // @ts-ignore
                [script, script, script,];
            } },
        ...{ class: "cat-btn" },
        ...{ class: ({ active: script.value.category === 'favorites' }) },
    });
    /** @type {__VLS_StyleScopedClasses['cat-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "cat-count" },
    });
    /** @type {__VLS_StyleScopedClasses['cat-count']} */ ;
    (script.value.favorites.length);
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (script.value.category = 'recent');
                // @ts-ignore
                [script, script, script,];
            } },
        ...{ class: "cat-btn" },
        ...{ class: ({ active: script.value.category === 'recent' }) },
    });
    /** @type {__VLS_StyleScopedClasses['cat-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['active']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "cat-count" },
    });
    /** @type {__VLS_StyleScopedClasses['cat-count']} */ ;
    (script.value.recent.length);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "my-1.5 border-t border-neutral-200" },
    });
    /** @type {__VLS_StyleScopedClasses['my-1.5']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-t']} */ ;
    /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
    const __VLS_0 = __VLS_tryAsConstant((__VLS_unwrap(SCRIPT_CATEGORIES, {})[0]));
    for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_0))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (script.value.category = c.key);
                    // @ts-ignore
                    [script, script, script, SCRIPT_CATEGORIES,];
                } },
            key: (c.key),
            ...{ class: "cat-btn" },
            ...{ class: ({ active: script.value.category === c.key }) },
        });
        /** @type {__VLS_StyleScopedClasses['cat-btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['active']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
        (c.icon);
        (c.label);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "cat-count" },
        });
        /** @type {__VLS_StyleScopedClasses['cat-count']} */ ;
        (script.value.countByCategory(c.key));
        // @ts-ignore
        [script, script,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.main, __VLS_intrinsics.main)({
        ...{ class: "flex-1 min-w-0 flex flex-col gap-4" },
    });
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-w-0']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-4']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex flex-wrap gap-2 items-center mb-3" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    /** @type {__VLS_StyleScopedClasses['mb-3']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "pkm-input flex-1 min-w-[200px]" },
        placeholder: "搜索话术标题 / 内容 / 标签...",
    });
    (script.value.search);
    /** @type {__VLS_StyleScopedClasses['pkm-input']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
    /** @type {__VLS_StyleScopedClasses['min-w-[200px]']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "text-[12px] text-neutral-400" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[12px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
    (script.value.filtered.length);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "flex flex-wrap gap-1.5 items-center" },
    });
    /** @type {__VLS_StyleScopedClasses['flex']} */ ;
    /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-1.5']} */ ;
    /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "text-[11px] text-neutral-400 font-bold uppercase tracking-wider mr-1" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[11px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
    /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
    /** @type {__VLS_StyleScopedClasses['uppercase']} */ ;
    /** @type {__VLS_StyleScopedClasses['tracking-wider']} */ ;
    /** @type {__VLS_StyleScopedClasses['mr-1']} */ ;
    const __VLS_1 = __VLS_tryAsConstant((script.value.allTags));
    for (const [t] of __VLS_vFor(__VLS_nonNull(__VLS_1))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (script.value.toggleTag(t));
                    // @ts-ignore
                    [script, script, script, script,];
                } },
            key: (t),
            ...{ class: "tag-chip" },
            ...{ class: ({ active: script.value.activeTags.includes(t) }) },
        });
        /** @type {__VLS_StyleScopedClasses['tag-chip']} */ ;
        /** @type {__VLS_StyleScopedClasses['active']} */ ;
        (t);
        // @ts-ignore
        [script,];
    }
    if (script.value.activeTags.length) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    if (!(script.value.activeTags.length))
                        throw 0;
                    return (script.value.activeTags = []);
                    // @ts-ignore
                    [script, script,];
                } },
            ...{ class: "text-[11px] text-amber-600 ml-1" },
        });
        /** @type {__VLS_StyleScopedClasses['text-[11px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-amber-600']} */ ;
        /** @type {__VLS_StyleScopedClasses['ml-1']} */ ;
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "pkm-card-title" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-card-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5" },
    });
    /** @type {__VLS_StyleScopedClasses['grid']} */ ;
    /** @type {__VLS_StyleScopedClasses['grid-cols-[repeat(auto-fill,minmax(150px,1fr))]']} */ ;
    /** @type {__VLS_StyleScopedClasses['gap-2.5']} */ ;
    const __VLS_2 = __VLS_tryAsConstant((script.value.variableNames));
    for (const [name] of __VLS_vFor(__VLS_nonNull(__VLS_2))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            key: (name),
        });
        __VLS_asFunctionalElement1(__VLS_intrinsics.label, __VLS_intrinsics.label)({
            ...{ class: "pkm-label" },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-label']} */ ;
        (name);
        __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
            ...{ class: "pkm-input" },
            placeholder: (`{${name}}`),
        });
        (script.value.variables[name]);
        /** @type {__VLS_StyleScopedClasses['pkm-input']} */ ;
        // @ts-ignore
        [script, script,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "text-[11.5px] text-neutral-400 mt-2" },
    });
    /** @type {__VLS_StyleScopedClasses['text-[11.5px]']} */ ;
    /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
    /** @type {__VLS_StyleScopedClasses['mt-2']} */ ;
    if (script.value.filtered.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "text-center italic text-neutral-400 py-10 bg-white border border-dashed border-neutral-300 rounded-lg font-serif" },
        });
        /** @type {__VLS_StyleScopedClasses['text-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['italic']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
        /** @type {__VLS_StyleScopedClasses['py-10']} */ ;
        /** @type {__VLS_StyleScopedClasses['bg-white']} */ ;
        /** @type {__VLS_StyleScopedClasses['border']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-dashed']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-300']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded-lg']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-serif']} */ ;
    }
    const __VLS_3 = __VLS_tryAsConstant((script.value.filtered));
    for (const [item] of __VLS_vFor(__VLS_nonNull(__VLS_3))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            key: (item.id),
            ...{ class: "pkm-card" },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-card']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex items-center gap-2 mb-2" },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['items-center']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-2']} */ ;
        /** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "text-[15px] font-bold text-neutral-800" },
        });
        /** @type {__VLS_StyleScopedClasses['text-[15px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-800']} */ ;
        (item.title);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "text-[10px] font-bold text-neutral-400 border border-neutral-200 rounded px-1.5 py-0.5" },
        });
        /** @type {__VLS_StyleScopedClasses['text-[10px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['font-bold']} */ ;
        /** @type {__VLS_StyleScopedClasses['text-neutral-400']} */ ;
        /** @type {__VLS_StyleScopedClasses['border']} */ ;
        /** @type {__VLS_StyleScopedClasses['border-neutral-200']} */ ;
        /** @type {__VLS_StyleScopedClasses['rounded']} */ ;
        /** @type {__VLS_StyleScopedClasses['px-1.5']} */ ;
        /** @type {__VLS_StyleScopedClasses['py-0.5']} */ ;
        (CATEGORY_LABEL.value[item.category]);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "flex-1" },
        });
        /** @type {__VLS_StyleScopedClasses['flex-1']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (script.value.toggleFavorite(item.id));
                    // @ts-ignore
                    [script, script, script, CATEGORY_LABEL,];
                } },
            ...{ class: "text-[16px] leading-none px-1" },
            ...{ class: (script.value.isFavorite(item.id) ? 'text-amber-500' : 'text-neutral-300 hover:text-amber-400') },
            title: (script.value.isFavorite(item.id) ? '取消收藏' : '收藏'),
        });
        /** @type {__VLS_StyleScopedClasses['text-[16px]']} */ ;
        /** @type {__VLS_StyleScopedClasses['leading-none']} */ ;
        /** @type {__VLS_StyleScopedClasses['px-1']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (...[$event]) => {
                    void $event;
                    return (copy(item));
                    // @ts-ignore
                    [script, script,];
                } },
            ...{ class: "pkm-btn pkm-btn-sm pkm-btn-primary" },
        });
        /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
        /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
        /** @type {__VLS_StyleScopedClasses['pkm-btn-primary']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex flex-wrap gap-1 mb-2" },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-wrap']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
        /** @type {__VLS_StyleScopedClasses['mb-2']} */ ;
        const __VLS_4 = __VLS_tryAsConstant((item.tags));
        for (const [t] of __VLS_vFor(__VLS_nonNull(__VLS_4))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                key: (t),
                ...{ class: "text-[10px] text-flag-info bg-sky-50 border border-sky-200 rounded px-1.5 py-0.5" },
            });
            /** @type {__VLS_StyleScopedClasses['text-[10px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-flag-info']} */ ;
            /** @type {__VLS_StyleScopedClasses['bg-sky-50']} */ ;
            /** @type {__VLS_StyleScopedClasses['border']} */ ;
            /** @type {__VLS_StyleScopedClasses['border-sky-200']} */ ;
            /** @type {__VLS_StyleScopedClasses['rounded']} */ ;
            /** @type {__VLS_StyleScopedClasses['px-1.5']} */ ;
            /** @type {__VLS_StyleScopedClasses['py-0.5']} */ ;
            (t);
            // @ts-ignore
            [];
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "flex flex-col gap-1" },
        });
        /** @type {__VLS_StyleScopedClasses['flex']} */ ;
        /** @type {__VLS_StyleScopedClasses['flex-col']} */ ;
        /** @type {__VLS_StyleScopedClasses['gap-1']} */ ;
        const __VLS_5 = __VLS_tryAsConstant((item.lines));
        for (const [line, i] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (i),
                ...{ class: "text-[13px] text-neutral-600 leading-relaxed pl-3.5 relative before:content-['›'] before:absolute before:left-0 before:text-flag-info before:font-bold" },
            });
            /** @type {__VLS_StyleScopedClasses['text-[13px]']} */ ;
            /** @type {__VLS_StyleScopedClasses['text-neutral-600']} */ ;
            /** @type {__VLS_StyleScopedClasses['leading-relaxed']} */ ;
            /** @type {__VLS_StyleScopedClasses['pl-3.5']} */ ;
            /** @type {__VLS_StyleScopedClasses['relative']} */ ;
            /** @type {__VLS_StyleScopedClasses['before:content-[\'›\']']} */ ;
            /** @type {__VLS_StyleScopedClasses['before:absolute']} */ ;
            /** @type {__VLS_StyleScopedClasses['before:left-0']} */ ;
            /** @type {__VLS_StyleScopedClasses['before:text-flag-info']} */ ;
            /** @type {__VLS_StyleScopedClasses['before:font-bold']} */ ;
            (script.value.resolve(line));
            // @ts-ignore
            [script,];
        }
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
