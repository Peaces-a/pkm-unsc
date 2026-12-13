import { createDiscreteApi } from 'naive-ui';
import { useConferenceStore } from '@/stores/useConferenceStore';
const { message, dialog } = createDiscreteApi(['message', 'dialog']);
/**
 * 「导入存档」的统一流程：读文件 → 二次确认 → 覆盖写入。
 *
 * 这段逻辑原先在 SaveStatusBar、useHotkeys、DataManageView 各写了一份，
 * 文案与校验稍有差异就会让三个入口行为不一致（例如某处漏了错误提示）。
 * 集中在这里后，任何入口都拿到同一套确认与失败反馈。
 */
export function useStateImport() {
    const conference = useConferenceStore();
    function readAndConfirm(file) {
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
    function importFromEvent(e) {
        const input = e.target;
        const file = input.files?.[0];
        input.value = '';
        if (file)
            readAndConfirm(file);
    }
    function importViaPicker() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.style.display = 'none';
        document.body.appendChild(input);
        input.onchange = () => {
            const file = input.files?.[0];
            document.body.removeChild(input);
            if (file)
                readAndConfirm(file);
        };
        input.click();
    }
    return { importFromEvent, importViaPicker };
}
