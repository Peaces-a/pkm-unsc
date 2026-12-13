import { useRoute } from 'vue-router';
import { useMessage } from 'naive-ui';
import Icon from '@/components/Icon.vue';
import { SCRIPTS_WINDOW_TARGET, openAppWindow } from '@/core/utils';
const { defineProps, } = {};
const props = defineProps();
const route = useRoute();
const message = useMessage();
function go() {
    const from = encodeURIComponent(route.fullPath);
    const w = openAppWindow(`/scripts?cat=${props.cat}&from=${from}`, 'popup=yes,width=1180,height=840', SCRIPTS_WINDOW_TARGET);
    if (!w)
        message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试');
}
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
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (go) },
        ...{ class: "btn btn-sm" },
        type: "button",
        title: "在新窗口打开主席话术库",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    const __VLS_0 = Icon;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        name: "sparkles",
        // @ts-ignore
        size: (14),
    }));
    const __VLS_2 = __VLS_1({
        name: "sparkles",
        size: (14),
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({
    __typeProps: {},
});
export default {};
