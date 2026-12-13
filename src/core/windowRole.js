/* ============================================================
 * 窗口角色判定
 * ------------------------------------------------------------
 * 同一个源下会同时开着控制台、主屏、话术库、小游戏、鸣谢等窗口。
 * 「谁是会议状态的写入方」必须只有一个答案，否则只读窗口会用本地状态
 * 覆盖会场数据；判定散落在多处正则里则迟早漂移，所以统一收在这里。
 * ============================================================ */
/** 只读窗口：主屏 / 小游戏 / 鸣谢 */
const READONLY_RE = /^\/(main|main-screen|game|thanks)\b/;
export function currentWindowRole() {
    if (typeof window === 'undefined')
        return 'console';
    const hash = window.location.hash.replace(/^#/, '');
    if (hash.startsWith('/scripts'))
        return 'scripts';
    if (READONLY_RE.test(hash))
        return 'readonly';
    return 'console';
}
/** 是否为副窗口（主屏 / 话术库 / 小游戏 / 鸣谢）：这些窗口不响应「请求状态」，也不注册全局快捷键 */
export function isAuxWindow() {
    if (typeof window === 'undefined')
        return false;
    const hash = window.location.hash.replace(/^#/, '');
    return /^\/(main|main-screen|scripts|game|thanks)\b/.test(hash);
}
