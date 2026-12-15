/* ============================================================
 * 全局反馈实例
 * ------------------------------------------------------------
 * naive-ui 的 createDiscreteApi 每次调用都会创建一套独立的弹层容器。
 * 之前 App.vue / useHotkeys / useStateImport 各建一次，等于同时挂着
 * 三套 message + dialog（重复的 DOM、样式与响应式副作用）。
 * 这里集中建一次，其他模块 import 复用。
 * ============================================================ */
import { createDiscreteApi } from 'naive-ui'

export const { message, dialog } = createDiscreteApi(['message', 'dialog'])
