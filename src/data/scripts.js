export const SCRIPT_CATEGORIES = [
    { key: 'rollcall', label: '点名签到', icon: '✓' },
    { key: 'gsl-vote', label: '议程表决', icon: '🗳' },
    { key: 'gsl-speech', label: '正式辩论发言', icon: '🎤' },
    { key: 'mod', label: '有主持核心磋商', icon: '💬' },
    { key: 'unmod', label: '自由辩论', icon: '🗣' },
    { key: 'motion', label: '动议流程', icon: '📝' },
    { key: 'draft', label: '文件表决', icon: '📄' },
    { key: 'common', label: '通用话术', icon: '📌' },
];
export const SCRIPT_VARIABLES = ['国家', '时长', '票数', '议题', '文件', '提案国'];
/**
 * 主席话术库
 * 迁移自旧版 INLINE_SPEECH，并抽离为独立集合；lines 支持 {变量} 占位。
 */
export const SCRIPTS = [
    /* ---------- 点名签到 ---------- */
    {
        id: 'rollcall-call',
        category: 'rollcall',
        title: '点出代表',
        tags: ['点名', '开场'],
        variables: ['国家'],
        lines: [
            '现进入点名环节，请被喊到的国家代表，高举并正举国家牌，并喊“出席”或“到”',
            '{国家}',
        ],
    },
    {
        id: 'rollcall-report',
        category: 'rollcall',
        title: '向大会报告出席情况',
        tags: ['点名', '统计'],
        variables: ['票数'],
        lines: [
            '现实到人数 {票数}、百分之二十数为 n、三分之二多数为 n、简单多数为 n，请有需要的代表自行记录',
        ],
    },
    /* ---------- 议程表决 ---------- */
    {
        id: 'gsl-vote-release',
        category: 'gsl-vote',
        title: '寻求议程 / 发布议程',
        tags: ['议程', '开场'],
        variables: ['文件', '时长'],
        lines: [
            '现进入非辩论阶段',
            '学术团队希望收到一份场下代表提交的议程',
            '现学术团队发布议程 {文件}，各位代表有 {时长} 分钟的时间阅读',
        ],
    },
    {
        id: 'gsl-vote-vote',
        category: 'gsl-vote',
        title: '议程表决',
        tags: ['议程', '表决'],
        variables: ['提案国', '票数'],
        lines: [
            '现收到 {提案国} 提交的议程，现进行表决',
            '请支持该议程通过的代表高举并正举国家牌',
            '请一次性举出',
            '该议程获得 {票数} 票赞成，通过 / 未获通过，现进入 / 回到正式辩论阶段',
        ],
    },
    /* ---------- 正式辩论发言 ---------- */
    {
        id: 'gsl-speech-open',
        category: 'gsl-speech',
        title: '开启发言名单',
        tags: ['发言名单', '开场'],
        variables: ['文件'],
        lines: [
            '现进入议程 {文件} 的讨论',
            '请志愿加入发言名单的代表高举并正举国家牌',
            '（依代表举起国家牌顺序点出）',
        ],
    },
    {
        id: 'gsl-speech-intro',
        category: 'gsl-speech',
        title: '发言前介绍',
        tags: ['发言', '计时'],
        variables: ['国家', '时长'],
        lines: [
            '尊敬的 {国家} 代表，您现有 {时长} 分钟的时间发表您方观点，请尊敬的 {国家} 代表做好准备',
            '（代表发言）',
            '好的，感谢',
        ],
    },
    {
        id: 'gsl-speech-after',
        category: 'gsl-speech',
        title: '发言结束后',
        tags: ['发言', '过渡'],
        variables: [],
        lines: ['请问场下有无问题或动议'],
    },
    /* ---------- 有主持核心磋商 ---------- */
    {
        id: 'mod-ask-list',
        category: 'mod',
        title: '征询发言名单',
        tags: ['名单', '征询'],
        variables: [],
        lines: [
            '请问您是否申请滞后发言',
            '请志愿加入该发言名单的代表，高举并正举国家牌',
            '（依代表举起国家牌顺序点出）',
        ],
    },
    {
        id: 'mod-speaking',
        category: 'mod',
        title: '发言进行中',
        tags: ['发言', '计时'],
        variables: [],
        lines: ['（发言前介绍）', '致歉，您的发言时间已到，请注意时间'],
    },
    {
        id: 'mod-remaining',
        category: 'mod',
        title: '剩余时长处理',
        tags: ['时长', '结束'],
        variables: ['时长'],
        lines: [
            '本动议尚剩余 {时长} 分钟，仍可容纳 X 名代表进行发言，请有意愿发言的代表高举并正举国家牌',
            '本动议仅剩余 {时长} 分钟，不可容纳新的代表进行发言，动议自动结束，会议回到正式辩论阶段',
        ],
    },
    /* ---------- 自由辩论 ---------- */
    {
        id: 'unmod-call',
        category: 'unmod',
        title: '自由辩论点出',
        tags: ['自由辩论', '点名'],
        variables: ['国家'],
        lines: ['{国家} 代表', '（起立并发言）'],
    },
    {
        id: 'unmod-timeout',
        category: 'unmod',
        title: '自由辩论时间提示',
        tags: ['自由辩论', '计时'],
        variables: ['时长'],
        lines: [
            '自由辩论尚余 {时长} 分钟，请各位代表有序发言',
            '自由辩论时间结束，请各位代表回到座位，会议回到正式辩论阶段',
        ],
    },
    /* ---------- 动议流程（系统无独立页面，仅提供主席话术） ---------- */
    {
        id: 'motion-propose',
        category: 'motion',
        title: '代表发议',
        tags: ['动议', '提案'],
        variables: ['国家', '时长'],
        lines: [
            '动议（代表同时举起国家牌）',
            '{国家} 代表',
            '动议一个 XXX（动议类型），其议题为 XX（讨论内容），总时长 {时长} 分钟',
        ],
    },
    {
        id: 'motion-response',
        category: 'motion',
        title: '主席响应与表决',
        tags: ['动议', '表决'],
        variables: ['国家', '票数'],
        lines: [
            '好的，现主席收到 {国家} 代表动议的 XXX（动议类型），YYY（动议信息）',
            '现进行对动议的表决',
            '请支持该动议通过的代表高举并正举国家牌',
            '请一次性举出',
            '该动议获得 {票数} 票赞成，通过 / 未获通过',
        ],
    },
    /* ---------- 文件表决 ---------- */
    {
        id: 'draft-reading',
        category: 'draft',
        title: '文件阅读与发言名单',
        tags: ['文件', '阅读'],
        variables: ['文件', '时长'],
        lines: [
            '现进入文件表决阶段，各位理事国代表有 {时长} 分钟时间对决议草案 / 修正案草案进行阅读',
            '现在开启一个新的发言名单，请有意愿加入这一发言名单的代表高举并正举国家牌',
            '（依代表举起国家牌顺序点出）',
        ],
    },
    {
        id: 'draft-closed',
        category: 'draft',
        title: '闭门会议动议（非强制）',
        tags: ['文件', '闭门'],
        variables: [],
        lines: [
            '动议进入闭门会议',
            '现进行对动议的表决',
            '请支持该动议通过的代表高举并正举国家牌',
        ],
    },
    {
        id: 'draft-clause',
        category: 'draft',
        title: '逐条表决（仅起草国可提起）',
        tags: ['文件', '逐条'],
        variables: ['国家', '文件'],
        lines: [
            '申请逐条表决',
            '现收到来自 {国家} 代表提起的，对决议草案 {文件} 的逐条表决的申请',
            '现开始逐条表决',
            '现对决议草案 {文件} 第 X 条进行逐条表决',
        ],
    },
    {
        id: 'draft-withdraw',
        category: 'draft',
        title: '撤回文件（全部起草国一致提起）',
        tags: ['文件', '撤回'],
        variables: ['文件'],
        lines: [
            '起草国申请撤回决议草案 {文件}',
            '现主席收到来自文件起草国有关撤回决议草案 {文件} 的申请',
            '请支持该撤回的理事国，高举并正举国家牌',
            '该申请被通过 / 驳回，会议进入非辩论阶段 / 回到文件表决阶段',
        ],
    },
    {
        id: 'draft-final',
        category: 'draft',
        title: '整体表决',
        tags: ['文件', '表决'],
        variables: ['文件', '票数'],
        lines: [
            '现进入文件表决阶段',
            '请被点到的代表高举并正举国家牌，同时投出赞成、反对或弃权',
            '（依次点出理事国）',
            '决议草案 / 修正案草案投票结束，{票数} 票赞成，n 票反对，n 票弃权，决议草案 / 修正案草案获得 / 未获得通过',
            '（将文件重新编号并发布）',
            '注：文件起草国仅能投出“赞成”',
        ],
    },
    /* ---------- 通用话术 ---------- */
    {
        id: 'common-open',
        category: 'common',
        title: '会议开始',
        tags: ['开场', '通用'],
        variables: ['议题'],
        lines: [
            '现在开始 PKMUN 关于 {议题} 的会议，我是本场会议主席',
            '请各位代表将手机调至静音，保持会场秩序',
        ],
    },
    {
        id: 'common-vote',
        category: 'common',
        title: '通用表决',
        tags: ['表决', '通用'],
        variables: ['票数'],
        lines: [
            '现进行表决，请支持的代表高举并正举国家牌',
            '请一次性举出',
            '表决结果：赞成 {票数} 票，反对 n 票，弃权 n 票',
        ],
    },
    {
        id: 'common-order',
        category: 'common',
        title: '维持秩序',
        tags: ['秩序', '通用'],
        variables: [],
        lines: ['请场下代表保持安静', '请代表注意发言时间'],
    },
    {
        id: 'common-suspend',
        category: 'common',
        title: '休会',
        tags: ['休会', '通用'],
        variables: [],
        lines: ['现进入休会阶段，请各位代表有序离场', '休会期间请勿遗留个人物品'],
    },
];
export const CATEGORY_LABEL = SCRIPT_CATEGORIES.reduce((acc, c) => {
    acc[c.key] = c.label;
    return acc;
}, {});
