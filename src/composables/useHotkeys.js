/* ============================================================
 * 全局快捷键（迁移自旧版 keydown）
 * Ctrl+S 保存 · Ctrl+B 备份 · Ctrl+I 导入
 * Alt+1~9 切换页面 · 空格 计时启停 · R 重置 · Esc 关闭动画
 * ============================================================ */
import { onMounted, onUnmounted } from 'vue';
import { createDiscreteApi } from 'naive-ui';
import { useRouter } from 'vue-router';
import { HOTKEY_ROUTES } from '@/router/navGroups';
import { isAuxWindow } from '@/core/windowRole';
import { useConferenceStore } from '@/stores/useConferenceStore';
import { useDraftStore } from '@/stores/useDraftStore';
import { useAgendaStore } from '@/stores/useAgendaStore';
import { useRoundStore } from '@/stores/useRoundStore';
import { useTimerStore } from '@/stores/useTimerStore';
const { message, dialog } = createDiscreteApi(['message', 'dialog']);
function timerKeyOf(path) {
    if (path.includes('/gsl'))
        return 'gsl';
    if (path.includes('/mod'))
        return 'mod';
    if (path.includes('/unmod'))
        return 'unmod';
    if (path.includes('/timer'))
        return 'free';
    return null;
}
function isEditing(target) {
    const el = target;
    if (!el)
        return false;
    const tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
}
export function useHotkeys() {
    /*
     * 只在控制台窗口注册。
     * App.vue 对所有路由都调用了 useHotkeys()，而 Alt+1~9 会直接 router.push。
     * 主屏窗口双击全屏后焦点常常落在它上面，此时按 Alt+2，
     * 投影画面会从看板跳到「点名签到」控制台 —— 现场投屏事故。
     * Ctrl+I 更危险：会在主屏窗口里弹选择框并覆盖整份会议数据。
     */
    if (isAuxWindow())
        return;
    const router = useRouter();
    const conference = useConferenceStore();
    const timers = useTimerStore();
    const draft = useDraftStore();
    const rounds = useRoundStore();
    const motion = useAgendaStore();
    /** 有主持 / 自由辩论：必须先有发言名单才能开计时 */
    /**
     * 空格能否启动该计时器。
     * - 正式辩论：议程表决必须先通过（页面上的锁定只是 pointer-events-none 样式，
     *   键盘快捷键会绕过它，所以这里必须有真正的逻辑守卫）
     * - 有主持 / 自由辩论：必须先有发言名单
     */
    function canStartTimer(key) {
        if (key === 'gsl') {
            return motion.gslPassed
                ? { ok: true, reason: '' }
                : { ok: false, reason: '议程尚未通过，无法开始正式辩论计时' };
        }
        if (key === 'mod') {
            return (rounds.activeMod?.speakers.length ?? 0) > 0
                ? { ok: true, reason: '' }
                : { ok: false, reason: '请先添加发言名单，再开启发言计时' };
        }
        if (key === 'unmod') {
            return (rounds.activeUnmod?.participants.length ?? 0) > 0
                ? { ok: true, reason: '' }
                : { ok: false, reason: '请先添加参与国家，再开启发言计时' };
        }
        return { ok: true, reason: '' };
    }
    function importDialog() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.style.display = 'none';
        document.body.appendChild(input);
        input.onchange = () => {
            const file = input.files?.[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const text = String(ev.target?.result ?? '');
                    dialog.warning({
                        title: '导入数据',
                        content: '导入将覆盖当前所有会议数据，是否继续？',
                        positiveText: '继续导入',
                        negativeText: '取消',
                        onPositiveClick: async () => {
                            const ok = await conference.importJson(text);
                            if (ok)
                                message.success('已导入');
                            else
                                message.error('文件格式错误或无法解析');
                        },
                    });
                };
                reader.readAsText(file, 'utf-8');
            }
            document.body.removeChild(input);
        };
        input.click();
    }
    function onKeydown(e) {
        const key = (e.key || '').toLowerCase();
        const mod = e.ctrlKey || e.metaKey;
        if (e.key === 'Escape') {
            draft.dismissAnnounce();
            return;
        }
        if (mod && key === 's') {
            e.preventDefault();
            void conference.flush().then(() => message.success('已保存'));
            return;
        }
        if (mod && key === 'b') {
            e.preventDefault();
            conference.backup();
            message.success('已备份到本地文件');
            return;
        }
        if (mod && key === 'i') {
            e.preventDefault();
            importDialog();
            return;
        }
        if (e.altKey && /^[1-9]$/.test(e.key)) {
            e.preventDefault();
            const route = HOTKEY_ROUTES[Number(e.key) - 1];
            if (route)
                router.push(route);
            return;
        }
        if (isEditing(e.target))
            return;
        const keyName = timerKeyOf(router.currentRoute.value.path);
        if (!keyName)
            return;
        if (e.key === ' ') {
            e.preventDefault();
            // 暂停总是允许；只有「启动」才检查前置条件
            if (!timers.timers[keyName].running) {
                const gate = canStartTimer(keyName);
                if (!gate.ok) {
                    message.warning(gate.reason);
                    return;
                }
            }
            timers.toggle(keyName);
            return;
        }
        if (key === 'r') {
            e.preventDefault();
            timers.reset(keyName);
        }
    }
    onMounted(() => document.addEventListener('keydown', onKeydown));
    onUnmounted(() => document.removeEventListener('keydown', onKeydown));
}
