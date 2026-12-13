import { GAME2048_WINDOW_TARGET, GAME_WINDOW_TARGET, MAIN_WINDOW_TARGET, SCRIPTS_WINDOW_TARGET, THANKS_WINDOW_TARGET, } from '../core/utils';
import { isUnsc } from '../core/mode';
/** 功能分类导航（分组、可折叠；默认只展开当前组） */
/**
 * 导航分组。
 *
 * 注意：必须写成函数而不是模块级常量。
 * 模块级常量只在首次 import 时求值一次，而会议模式是运行时可变的
 * （开屏页选择 / 切换后 reload）—— 常量会导致：
 *   · 切到通用模式后导航里仍留着「动议与表决」
 *   · 点进去落到 /motion，而该路由在通用模式下指向 DraftView，
 *     表现为「点动议竟然是文件表决」
 */
export function buildNavGroups() {
    return [
        {
            key: 'prep',
            label: '会前准备',
            items: [
                { label: '席位设置', route: '/setup', icon: 'sliders' },
                { label: '数据管理', route: '/data', icon: 'database' },
            ],
        },
        {
            key: 'control',
            label: '会议控制',
            items: [
                { label: '点名签到', route: '/rollcall', icon: 'check' },
                { label: '正式辩论', route: '/gsl', icon: 'mic' },
                { label: '有主持核心磋商', route: '/mod', icon: 'chat' },
                { label: '自由辩论', route: '/unmod', icon: 'users' },
                // 「动议与表决」只在安理会模式出现（通用模式无议事规则）
                ...(isUnsc() ? [{ label: '动议与表决', route: '/motion', icon: 'gavel' }] : []),
                { label: '文件表决', route: '/draft', icon: 'file' },
                { label: '独立计时器', route: '/timer', icon: 'timer' },
            ],
        },
        {
            key: 'display',
            label: '展示与后台',
            items: [
                { label: '主屏幕', route: '/main', icon: 'monitor', newWindow: true, target: MAIN_WINDOW_TARGET },
                { label: '副屏幕 / 控制台', route: '/control', icon: 'sliders' },
            ],
        },
        {
            key: 'tools',
            label: '辅助工具',
            items: [
                { label: '会议纪要', route: '/minutes', icon: 'notebook' },
                { label: '主席话术库', route: '/scripts', icon: 'sparkles', newWindow: true, target: SCRIPTS_WINDOW_TARGET },
                { label: '摸鱼小恐龙', route: '/game', icon: 'chevron', newWindow: true, target: GAME_WINDOW_TARGET },
                { label: '2048', route: '/game/2048', icon: 'plus', newWindow: true, target: GAME2048_WINDOW_TARGET },
                { label: '鸣谢名单', route: '/thanks', icon: 'users', newWindow: true, target: THANKS_WINDOW_TARGET },
            ],
        },
    ];
}
/** 兼容旧引用：按当前模式实时计算 */
export const NAV_GROUPS = buildNavGroups();
/** 旧版 Alt+1~9 顺序对应（用于快捷键跳转） */
export const HOTKEY_ROUTES = [
    '/setup',
    '/rollcall',
    '/gsl',
    '/mod',
    '/unmod',
    '/draft',
    '/timer',
    '/minutes',
];
/**
 * 路由 → 所属导航分组。
 *
 * 必须按「路径段」精确匹配，不能用裸的 startsWith：
 *   '/control/rollcall'.startsWith('/control') === true
 * 而「展示与后台」分组里有一项 /control（副屏幕 / 控制台），
 * 于是点名签到、正式辩论、文件表决等所有 /control/* 页面都会被判成「展示与后台」。
 * 后果就是侧栏在跳转后自动展开错误的组、并把用户手动展开的组收起 ——
 * 表现为「点一下菜单，分组自己跳走了 / 界面闪一下又回来」。
 *
 * 规则：
 * - 按段边界匹配：完全相等，或后跟 '/'
 * - 前缀更长的条目优先，保证 /game/2048 不被 /game 抢走
 * - 控制台页面同时存在 '/control/gsl' 与别名 '/gsl' 两种写法，去前缀后再匹配一次
 */
export function groupKeyOf(route) {
    const raw = (route || '').split('?')[0].split('#')[0];
    /*
     * 按优先级依次尝试，先命中者胜。
     *
     * 关键：去前缀后的别名形式必须排在前面。
     * 控制台页面的真实路径是 '/control/gsl'，导航项写的却是别名 '/gsl'。
     * '/' 若不加区分地把两种写法混在一起按「前缀长度」比较，
     * '/control/gsl' 会先命中 display 组的 '/control'（长度 8），
     * 而 '/gsl' 命中 control 组（长度 4），4 > 8 不成立 —— 于是被判成 display。
     */
    const candidates = [];
    if (raw.startsWith('/control/'))
        candidates.push(raw.slice('/control'.length));
    candidates.push(raw);
    // 用实时构建而不是模块级常量，避免模式切换后仍按旧模式分组
    const groups = buildNavGroups();
    for (const path of candidates) {
        let best = null;
        for (const g of groups) {
            for (const item of g.items) {
                const base = item.route;
                if (base === '/')
                    continue;
                const hit = path === base || path.startsWith(base + '/');
                if (hit && (!best || base.length > best.len))
                    best = { key: g.key, len: base.length };
            }
        }
        if (best)
            return best.key;
    }
    return null;
}
