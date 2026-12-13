import { computed, onUnmounted, ref, watch } from 'vue';
/**
 * 把「每 N 毫秒才更新一次」的剩余秒数，按真实时间外推成逐帧连续的值。
 *
 * 计时器数据 50ms 变一次，直接渲染会出现「停顿 → 跳动」；
 * 这里记录最后一次更新时刻，并用 rAF 每帧推算当前剩余秒数，
 * 于是数字、圆环、3D 弧可以共用同一条时间线，三者不会再不同步。
 *
 * @param getRem 当前剩余秒数（响应式）
 * @param getRunning 是否正在计时；暂停时冻结，不再外推
 */
export function useSmoothRem(getRem, getRunning) {
    const lastRem = ref(getRem());
    const lastAt = ref(performance.now());
    const now = ref(performance.now());
    let raf = 0;
    watch(getRem, (v) => {
        lastRem.value = v;
        lastAt.value = performance.now();
    });
    function loop() {
        now.value = performance.now();
        raf = requestAnimationFrame(loop);
    }
    watch(getRunning, (on) => {
        if (on) {
            if (!raf)
                raf = requestAnimationFrame(loop);
        }
        else {
            if (raf)
                cancelAnimationFrame(raf);
            raf = 0;
        }
    }, { immediate: true });
    onUnmounted(() => {
        if (raf)
            cancelAnimationFrame(raf);
    });
    return computed(() => {
        if (!getRunning())
            return lastRem.value;
        const elapsed = (now.value - lastAt.value) / 1000;
        return Math.max(0, lastRem.value - elapsed);
    });
}
