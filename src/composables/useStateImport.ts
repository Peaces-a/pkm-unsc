import { createDiscreteApi } from 'naive-ui'
import { useConferenceStore } from '@/stores/useConferenceStore'

const { message, dialog } = createDiscreteApi(['message', 'dialog'])

/**
 * 「导入存档」的统一流程：读文件 → 二次确认 → 覆盖写入。
 *
 * 这段逻辑原先在 SaveStatusBar、useHotkeys、DataManageView 各写了一份，
 * 文案与校验稍有差异就会让三个入口行为不一致（例如某处漏了错误提示）。
 * 集中在这里后，任何入口都拿到同一套确认与失败反馈。
 */
export function useStateImport(): {
  /** 从 <input type="file"> 的 change 事件导入 */
  importFromEvent: (e: Event) => void
  /** 弹系统文件选择框导入（无现成 input 时使用） */
  importViaPicker: () => void
} {
  const conference = useConferenceStore()

  function readAndConfirm(file: File): void {
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = String(ev.target?.result ?? '')
      dialog.warning({
        title: '导入数据',
        content: '导入将覆盖当前所有会议数据，是否继续？',
        positiveText: '继续导入',
        negativeText: '取消',
        onPositiveClick: async () => {
          const ok = await conference.importJson(text)
          if (!ok) message.error('文件格式错误或无法解析')
          else if (conference.saveStatus === 'saved') message.success('已导入')
          else message.warning('已导入到当前页面，但保存失败，请导出会议备份')
        },
      })
    }
    reader.onerror = () => message.error('无法读取文件')
    reader.readAsText(file, 'utf-8')
  }

  function importFromEvent(e: Event): void {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (file) readAndConfirm(file)
  }

  function importViaPicker(): void {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.style.display = 'none'
    document.body.appendChild(input)
    input.onchange = () => {
      const file = input.files?.[0]
      input.remove()
      if (file) readAndConfirm(file)
    }
    input.oncancel = () => input.remove()
    input.click()
  }

  return { importFromEvent, importViaPicker }
}
