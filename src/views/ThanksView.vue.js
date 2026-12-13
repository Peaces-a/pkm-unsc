import { onMounted, onUnmounted, ref } from 'vue';
import PetalBurst from '@/components/PetalBurst.vue';
const groups = [
    {
        names: [
            '高晟皓', '宁谷赫', '王堃硕', '段泽昊', '冯芊诺', '孙搏阳',
            '徐恺元', '唐源颢', '杜祖光', '吕悠', '王浩同', '刘昊洋',
        ],
        note: '等其他没提到的前辈',
    },
    { names: ['吴悦彤', '宫皓宸', '史睿祎', '李泽允儿', '夏冰'] },
    { names: ['张煜笙', '张楷风', '谢宇恒', '严相臣', '王语桥', '郑智元', '张琦悦'] },
    { names: ['许宝予', '黄梓萱', '万音希', '王子辰', '刘雨霏', '李雯谕'] },
    { names: ['王怡然', '唐书萱', '武怡然', '马慕涵', '赵俊德', '段云皓', '戴嘉翼', '石音'] },
];
const petals = ref(null);
const isPopup = typeof window !== 'undefined' && !!window.opener && window.opener !== window;
function onName(e) {
    petals.value?.burst(e.clientX, e.clientY, 16 + Math.floor(Math.random() * 8));
}
function closeWindow() {
    if (isPopup)
        window.close();
    else
        window.history.back();
}
function onKeydown(e) {
    if (e.key === 'Escape')
        closeWindow();
}
onMounted(() => window.addEventListener('keydown', onKeydown));
onUnmounted(() => window.removeEventListener('keydown', onKeydown));
const __VLS_ctx = {};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
void __VLS_ctx, __VLS_components, __VLS_intrinsics, __VLS_directives;
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    isPopup: {},
    groups: {},
});
const __VLS_template = () => {
    const { isPopup, groups } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['group']} */ ;
    /** @type {__VLS_StyleScopedClasses['name']} */ ;
    /** @type {__VLS_StyleScopedClasses['name']} */ ;
    /** @type {__VLS_StyleScopedClasses['footer']} */ ;
    /** @type {__VLS_StyleScopedClasses['footer']} */ ;
    /** @type {__VLS_StyleScopedClasses['credit-inline']} */ ;
    /** @type {__VLS_StyleScopedClasses['credit-inline']} */ ;
    /** @type {__VLS_StyleScopedClasses['credit-inline']} */ ;
    /** @type {__VLS_StyleScopedClasses['name']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "thanks-root" },
    });
    /** @type {__VLS_StyleScopedClasses['thanks-root']} */ ;
    const __VLS_0 = PetalBurst;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        ref: "petals",
    }));
    const __VLS_2 = __VLS_1({
        ref: "petals",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
        ...{ class: "thanks-header" },
    });
    /** @type {__VLS_StyleScopedClasses['thanks-header']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "brand" },
    });
    /** @type {__VLS_StyleScopedClasses['brand']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (closeWindow) },
        ...{ class: "pkm-btn pkm-btn-sm" },
    });
    /** @type {__VLS_StyleScopedClasses['pkm-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['pkm-btn-sm']} */ ;
    (isPopup.value ? '✕ 关闭窗口' : '← 返回');
    __VLS_asFunctionalElement1(__VLS_intrinsics.main, __VLS_intrinsics.main)({
        ...{ class: "thanks-main" },
    });
    /** @type {__VLS_StyleScopedClasses['thanks-main']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "title-wrap" },
    });
    /** @type {__VLS_StyleScopedClasses['title-wrap']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "rule" },
    });
    /** @type {__VLS_StyleScopedClasses['rule']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
        ...{ class: "title" },
    });
    /** @type {__VLS_StyleScopedClasses['title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "rule" },
    });
    /** @type {__VLS_StyleScopedClasses['rule']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "intro" },
    });
    /** @type {__VLS_StyleScopedClasses['intro']} */ ;
    const __VLS_5 = __VLS_tryAsConstant((groups.value));
    for (const [group, gi] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.section, __VLS_intrinsics.section)({
            key: (gi),
            ...{ class: "group" },
        });
        /** @type {__VLS_StyleScopedClasses['group']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "names" },
        });
        /** @type {__VLS_StyleScopedClasses['names']} */ ;
        const __VLS_6 = __VLS_tryAsConstant((group.names));
        for (const [name] of __VLS_vFor(__VLS_nonNull(__VLS_6))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
                ...{ onClick: (...[$event]) => {
                        void $event;
                        return (onName($event));
                        // @ts-ignore
                        [isPopup, groups,];
                    } },
                key: (name),
                ...{ class: "name" },
                ...{ style: ({ animationDelay: `${0.15 + gi * 0.12 + group.names.indexOf(name) * 0.035}s` }) },
            });
            /** @type {__VLS_StyleScopedClasses['name']} */ ;
            (name);
            // @ts-ignore
            [];
        }
        if (group.note) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "note" },
            });
            /** @type {__VLS_StyleScopedClasses['note']} */ ;
            (group.note);
        }
        if (gi === groups.value.length - 1) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.a, __VLS_intrinsics.a)({
                ...{ class: "credit-inline" },
                href: "https://www.ssnur.com/",
                target: "_blank",
                rel: "noopener noreferrer",
                title: "https://www.ssnur.com/",
            });
            /** @type {__VLS_StyleScopedClasses['credit-inline']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.strong, __VLS_intrinsics.strong)({});
        }
        // @ts-ignore
        [groups,];
    }
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "footer" },
    });
    /** @type {__VLS_StyleScopedClasses['footer']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.strong, __VLS_intrinsics.strong)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.br)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "hint" },
    });
    /** @type {__VLS_StyleScopedClasses['hint']} */ ;
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
