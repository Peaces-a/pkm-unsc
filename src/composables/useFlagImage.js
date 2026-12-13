/* ============================================================
 * 国旗地址（带兜底）
 * ------------------------------------------------------------
 * 会场里会出现"没有国旗"的情况：联合国官员（秘书长等）、自定义席位、
 * 以及已经消失的国家（苏联 su / 南斯拉夫 yu / 民主德国 dd …，flagcdn 已 404）。
 * 这些一律回退到联合国旗，投屏不留空白。
 * ============================================================ */
import { computed, ref, toValue, watch } from 'vue';
import { UN_FLAG_URL, flagUrl } from '@/core/utils';
/** @param source 国家码（ref / getter / 直接字符串都行） */
export function useFlagImage(source, width = 40) {
    /** 本次码的图片加载失败过：换联合国旗 */
    const failed = ref(false);
    watch(() => toValue(source), () => {
        failed.value = false;
    });
    const src = computed(() => (failed.value ? UN_FLAG_URL : flagUrl(toValue(source) ?? '', width)));
    function onFlagError(e) {
        if (!failed.value) {
            failed.value = true;
            return;
        }
        // 联合国旗也加载失败（极端情况）→ 隐藏，不留破图
        const el = e.target;
        if (el)
            el.style.visibility = 'hidden';
    }
    return { src, onFlagError };
}
