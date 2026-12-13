import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import TimerRing from '@/components/TimerRing.vue';
import VoteGrid from '@/components/VoteGrid.vue';
import ResultOverlay from '@/components/ResultOverlay.vue';
import SpeakingAlert from '@/components/SpeakingAlert.vue';
import SpeechEndAlert from '@/components/SpeechEndAlert.vue';
import SeatFlash from '@/components/SeatFlash.vue';
import MainRollCallView from '@/components/MainRollCallView.vue';
import BackgroundStage from '@/components/ThreeStage/BackgroundStage.vue';
import TimerStage from '@/components/ThreeStage/TimerStage.vue';
import { useThreeStage } from '@/three/useThreeStage';
import { useConferenceStore } from '@/stores/useConferenceStore';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { useRoundStore } from '@/stores/useRoundStore';
import { useDraftStore } from '@/stores/useDraftStore';
import { useMotionStore } from '@/stores/useMotionStore';
import { isUnsc, modeVersion } from '@/core/mode';
import { useTimerStore } from '@/stores/useTimerStore';
import { useSyncStore } from '@/stores/useSyncStore';
import { flagUrl, fmtTime, pad2 } from '@/core/utils';
import { useFlagImage } from '@/composables/useFlagImage';
import { useMainZoomApplied } from '@/composables/useMainZoom';
import { useSmoothRem } from '@/composables/useSmoothRem';
const conference = useConferenceStore();
const seats = useSeatsStore();
const rounds = useRoundStore();
const draftStore = useDraftStore();
const timers = useTimerStore();
const sync = useSyncStore();
const { isThree } = useThreeStage();
// 主屏缩放：只在主屏窗口生效（控制台 / 鸣谢 / 小游戏不受影响，见 useMainZoom.ts）
const mainZoom = useMainZoomApplied();
// 窄视口自适应兜底：放大后 CSS 布局宽度 = 100vw / 倍数（1600 屏放大 2 倍 → 实际上只有 800px 可用），
// 布局过窄时自动收紧内边距、缩小计时环与字号，避免投票卡片、席位卡片等互相压叠。
const winW = ref(typeof window === 'undefined' ? 0 : window.innerWidth);
const layoutW = computed(() => {
    const z = mainZoom.value;
    return z > 1 ? winW.value / z : winW.value;
});
const isNarrow = computed(() => layoutW.value > 0 && layoutW.value < 1120);
function onWinResize() {
    winW.value = window.innerWidth;
    viewportH.value = window.innerHeight;
}
onMounted(() => window.addEventListener('resize', onWinResize));
onUnmounted(() => window.removeEventListener('resize', onWinResize));
const rootStyle = computed(() => {
    const style = {};
    const z = mainZoom.value;
    if (z > 1) {
        // CSS zoom 会按倍数放大整块布局，必须同时把宽高除以倍数，否则内容会溢出被裁掉
        style.zoom = String(z);
        style.width = `calc(100vw / ${z})`;
        // 与 .stage 的 100dvh 保持同一单位，否则缩放后高度对不上
        style.height = `calc(100dvh / ${z})`;
    }
    if (isNarrow.value) {
        style.padding = '12px 16px';
        style.gap = '10px';
    }
    return style;
});
const clock = ref('');
let clockTimer = null;
let beatTimer = null;
function updateClock() {
    const d = new Date();
    clock.value = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}
const timerKey = computed(() => {
    const v = sync.focusedView;
    if (v.includes('/gsl'))
        return 'gsl';
    if (v.includes('/mod'))
        return 'mod';
    if (v.includes('/unmod'))
        return 'unmod';
    return 'free';
});
const ring = computed(() => timers.timers[timerKey.value]);
/**
 * 计时环与数字尺寸：按视口高度自适应放大，投屏上更醒目。
 *
 * 约束 1：环的内径 = size × 0.786 − tube*2，必须 ≥ 数字宽 + 两侧间隙，
 *         数字宽 ≈ 字号 × 2.6（实测 "02:00" 58px → 151px）。
 * 约束 2：计入议程行、当前发言行、主题行后，仍要能塞进左栏。
 * 于是以「视口高度」为基准给 size，字号按 size 反推，两者永远匹配。
 */
const viewportH = ref(typeof window === 'undefined' ? 0 : window.innerHeight);
const layoutH = computed(() => {
    const z = mainZoom.value;
    return z > 1 ? viewportH.value / z : viewportH.value;
});
/** 单计时环：约占可用高度的 40%，夹在 260–430px */
const ringSize = computed(() => {
    const h = layoutH.value || 900;
    const base = isNarrow.value ? h * 0.34 : h * 0.4;
    return Math.round(Math.min(430, Math.max(260, base)));
});
/** 字号由环内径反推，保证数字与环始终留 18px 间隙 */
const ringFont = computed(() => {
    const inner = ringSize.value * 0.786 - 10;
    return Math.round(Math.min(96, Math.max(34, (inner - 36) / 2.6)));
});
/** 有主持核心磋商是并排两个计时，环与字号同步收一档 */
const pairRingSize = computed(() => Math.round(ringSize.value * 0.78));
const pairRingFont = computed(() => {
    const inner = pairRingSize.value * 0.786 - 10;
    return Math.round(Math.min(72, Math.max(28, (inner - 30) / 2.6)));
});
/** 顶部同步状态灯与文案 */
const syncTone = computed(() => {
    if (!sync.supported)
        return 'bad';
    return sync.mainOnline ? 'ok' : 'warn';
});
const syncLabel = computed(() => {
    if (!sync.supported)
        return '同步不可用';
    return sync.mainOnline ? '控制台在线' : '等待控制台';
});
/** 有主持核心磋商的「总时长」倒计时 */
const modTotal = computed(() => timers.timers['mod-total']);
const modTotalDone = computed(() => modTotal.value.rem <= 0 && modTotal.value.total > 0);
/*
 * 数字与圆环共用同一条平滑时间线（必须放在 ring / modTotal 之后，避免 TDZ）。
 * 3D 路径取 TimerStage 暴露的外推值；SVG 路径由 TimerRing 内部自行外推。
 */
const mainStage = ref(null);
const pairStage = ref(null);
const smoothMainRem = computed(() => mainStage.value?.smoothRem ?? ring.value.rem);
const smoothPairRem = computed(() => pairStage.value?.smoothRem ?? ring.value.rem);
const smoothModTotalRem = useSmoothRem(() => modTotal.value.rem, () => modTotal.value.running);
/** 当前焦点轮次（正式辩论 / 有主持核心磋商） */
const focusRound = computed(() => {
    if (timerKey.value === 'gsl')
        return rounds.activeGsl;
    if (timerKey.value === 'mod')
        return rounds.activeMod;
    return null;
});
/** 当前议程 / 轮次标题（可在控制台自定义） */
const currentAgenda = computed(() => focusRound.value?.name ?? '');
/** 议程提交方（正式辩论 · 议程表决的提案国） */
const currentSponsor = computed(() => timerKey.value === 'gsl' ? conference.state.gslVote.sponsor || '' : '');
/** 当前发言国家 */
const speakingName = computed(() => rounds.currentSpeaker(focusRound.value)?.name ?? '');
/** 下一位发言国家 */
const nextName = computed(() => rounds.nextSpeaker(focusRound.value)?.name ?? '');
const speakingSeat = computed(() => seats.all.find((s) => s.name === speakingName.value));
const nextSeat = computed(() => seats.all.find((s) => s.name === nextName.value));
/* 国旗：当前发言大图（160 档）、下一位小图（40 档），无国旗时回退联合国旗 */
const { src: speakingFlagSrc, onFlagError: onSpeakingFlagError } = useFlagImage(() => speakingSeat.value?.code, 160);
const { src: nextFlagSrc, onFlagError: onNextFlagError } = useFlagImage(() => nextSeat.value?.code, 40);
/** 点名签到闪烁（1 秒） */
const seatFlash = ref(null);
let seatFlashTimer = null;
/** 启动期的延时任务（清理残留看板 / 补请求状态），卸载时要一并取消 */
const startupTimers = [];
/** 是否已经收到过控制台的实时状态：没收到过就不能擅自清看板，否则会关掉控制台正在用的看板 */
let receivedRemoteView = false;
function showSeatFlash(payload) {
    seatFlash.value = payload;
    if (seatFlashTimer)
        clearTimeout(seatFlashTimer);
    seatFlashTimer = setTimeout(() => {
        seatFlash.value = null;
    }, 1000);
}
/** 计时归零：只播一次结束动画，不改变当前发言人 */
const speechEndLabel = ref('时间到');
const speechEndHint = ref('');
const speechEndName = ref('');
const speechEndOpen = ref(false);
let speechEndTimer = null;
function showSpeechEnd(name, label = '时间到', hint = '') {
    speechEndName.value = name;
    speechEndLabel.value = label;
    speechEndHint.value = hint;
    speechEndOpen.value = true;
    if (speechEndTimer)
        clearTimeout(speechEndTimer);
    speechEndTimer = setTimeout(() => {
        speechEndOpen.value = false;
    }, 3600);
}
/** 发言开始时的全屏提示 */
const alertOpen = ref(false);
let alertTimer = null;
/**
 * 每次换人自增：作为 SpeakingAlert 的 key，
 * 使「上一位动画还没结束时又换人」也能重新播一遍入场动画
 * （单靠 open 的 false→true 不会重放）。
 */
const speakSeq = ref(0);
watch(() => focusRound.value?.curId ?? '', (val, old) => {
    if (!val || val === old || !speakingName.value)
        return;
    speakSeq.value++;
    alertOpen.value = true;
    if (alertTimer)
        clearTimeout(alertTimer);
    alertTimer = setTimeout(() => {
        alertOpen.value = false;
    }, 4200);
});
const currentTopic = computed(() => {
    if (timerKey.value === 'gsl')
        return rounds.activeGsl?.topic || '';
    if (timerKey.value === 'mod')
        return rounds.activeMod?.topic || '';
    if (timerKey.value === 'unmod')
        return rounds.activeUnmod?.topic || '';
    return '';
});
const attend = computed(() => seats.attendStats);
/* ---------------- 动议（仅安理会模式） ---------------- */
/** 当前是否为安理会模式：通用模式无动议功能 */
/**
 * 当前是否为安理会模式。
 * 用 computed 而不是 setup 时求值一次：模式可能因整页重载而变，
 * 且主屏是独立窗口，刷新后要按当时的模式判断。
 */
const unscMode = computed(() => {
    // 依赖 modeVersion：控制台切换模式后，副窗口靠 storage 事件递增它，
    // 这里的 computed 才会重新求值，界面随之刷新。
    void modeVersion.value;
    return isUnsc();
});
const motionStore = useMotionStore();
/** 最近一条动议的结果摘要 */
const latestMotion = computed(() => {
    if (!unscMode.value)
        return null;
    const m = motionStore.motions[0];
    if (!m)
        return null;
    const res = motionStore.result(m);
    const needText = res.thr.threshold === 'fixed9'
        ? '至少 9 票赞成'
        : `${res.thr.label} ${res.thr.base} 个，简单多数需 ${res.thr.need} 票`;
    return {
        type: m.type,
        title: m.title,
        pass: res.pass,
        desc: res.desc,
        yea: m.yea,
        nay: m.nay,
        abstain: m.abstain,
        needText,
    };
});
/** 动议整屏：控制台停在 /motion 页时生效 */
const motionFull = computed(() => unscMode.value && sync.focusedView.includes('/motion'));
const activeDraft = computed(() => draftStore.activeDraft);
const draftStats = computed(() => draftStore.statsOf(activeDraft.value));
/*
 * 表决结果判定内部读的是 isUnsc()（core/rules.ts），它不是响应式依赖。
 * 控制台切换模式后若不同步重建，主屏会继续按旧模式给出「通过 / 被否决」。
 * 这里显式依赖 modeVersion，让模式变化能驱动重算。
 */
const draftStatus = computed(() => {
    void modeVersion.value;
    return draftStore.statusOf(activeDraft.value);
});
/** 文件表决状态徽标配色（沿用控制台语义色） */
const draftBadgeTone = computed(() => {
    const s = draftStatus.value;
    return s === 'pass' ? 'stage-tag-ok' : s === 'veto' || s === 'fail' ? 'stage-tag-bad' : 'stage-tag-brass';
});
/** 出结果后，控制台切到其它会议控制页 → 主屏自动隐藏文件表决板块 */
/**
 * 文件表决板块是否显示：
 * - 当前文件投票数为 0 → 隐藏
 * - 任意一国投票后 → 显示
 * - 已出结果且控制台已切走 → 隐藏（回到文件表决页会重新显示）
 */
/**
 * 文件表决看板是否全屏显示。
 *
 * 改为「控制台显式投屏」：控制台确认「进入表决界面」后才置 boardVisible，
 * 避免在副屏误点文件表决页就立刻抢占主屏。
 * 兼容未确认即投票的情形：已投出选票且仍在表决中，也照样显示。
 */
watch(() => draftStore.boardVisible, () => {
    /* 控制台切换投屏时保持同步；投屏关闭且已出结果则收起看板 */
});
/**
 * 控制台当前是否停留在「文件表决」页。
 * 这是看板显示的必要条件：只要主席切走了，无论 localStorage 里残留什么，
 * 主屏都不会继续卡在表决界面上（避免"一进主屏就是投票页"的死锁）。
 */
const onDraftPage = computed(() => sync.focusedView.includes('/draft'));
/**
 * 主屏是否显示「常任理事国点名」看板。
 *
 * 必须带 unscMode：通用模式没有常任理事国这个概念，
 * 但 boardStage 仍会被写成 'p5'（新增文件 / 进入表决界面都会），
 * 通用会议的投屏上就会整屏弹出「常任理事国点名」。
 */
const p5BoardVisible = computed(() => {
    if (!unscMode.value)
        return false;
    if (!activeDraft.value)
        return false;
    if (!onDraftPage.value)
        return false;
    return draftStore.boardStage === 'p5';
});
/**
 * 「正在选取表决方式」看板。
 * 点名已完成、但主席还没选整份/逐条时，主屏停在这里，
 * 而不是退回计时页面（控制台此时确实停在文件表决页）。
 */
const awaitModeVisible = computed(() => {
    const d = activeDraft.value;
    if (!d)
        return false;
    if (!onDraftPage.value)
        return false;
    if (!draftStore.p5RollcallDone)
        return false;
    return d.voteMode === null || d.voteMode === undefined;
});
/**
 * 当前点亮（出席）的常任理事国。
 * 点名进行中读预览值，已确认则读结果；两者都没有时显示为「全部未出席」的初始态。
 */
const p5PresentNow = computed(() => {
    const preview = draftStore.p5Preview;
    if (preview)
        return preview;
    return activeDraft.value?.p5Present ?? [];
});
/** 常任理事国国旗（与席位同一套本地资源） */
function flagOf(code) {
    return flagUrl(code || '', 160);
}
/**
 * 逐条表决全部完成 → 主屏改为显示汇总看板。
 * 与投票看板同样要求控制台停在文件表决页，避免残留。
 */
const clauseSummary = computed(() => draftStore.clauseSummary);
const clauseSummaryVisible = computed(() => {
    const d = activeDraft.value;
    if (!d || !onDraftPage.value)
        return false;
    if (d.voteMode !== 'clause')
        return false;
    const sum = clauseSummary.value;
    if (!sum || !sum.allDone)
        return false;
    // 全部条款完成后才切汇总；仍在投票中则显示投票看板
    return true;
});
const voteBoardFull = computed(() => {
    if (!activeDraft.value)
        return false;
    /*
     * 显示条件是「控制台确认进入表决界面」+「控制台确实停在文件表决页」。
     * 后者是关键兜底：即使 boardStage 因异常残留为 'vote'，
     * 只要主席切到别的页面，主屏就回到会议画面，不会卡死。
     */
    if (!onDraftPage.value)
        return false;
    return draftStore.boardVisible;
});
watch(() => [sync.focusedView, activeDraft.value?.id, draftStatus.value], () => {
    if (sync.focusedView.includes('/draft')) {
        return;
    }
    /*
     * 只做只读窗口该做的事：记录"看板已被离开"。
     * 真正的状态清理由控制台（ControlPanelView）在离开文件表决页时写 localStorage，
     * 主屏只通过 storage 事件跟随，避免两个窗口互相覆盖。
     */
});
const draftStatusText = computed(() => {
    switch (draftStatus.value) {
        case 'pass':
            return '通过';
        case 'veto':
            return '被否决';
        case 'fail':
            return '未通过';
        default:
            return '投票中';
    }
});
/* ---------------- 投票看板数据（整份 / 逐条共用一套渲染） ---------------- */
/** 当前是否处于逐条表决模式 */
const clauseMode = computed(() => activeDraft.value?.voteMode === 'clause');
/** 逐条模式下的当前条款 */
const activeClause = computed(() => draftStore.activeClause);
/** 看板显示的席位：逐条模式用点名确认的投票成员，整份模式用原 votingSeats */
const boardSeats = computed(() => clauseMode.value ? draftStore.votingMembers : draftStore.votingSeats);
/** 看板显示的票：逐条读 clause.votes，整份读 draft.votes */
const boardVotes = computed(() => {
    if (clauseMode.value) {
        const c = activeClause.value;
        const out = {};
        if (!c)
            return out;
        for (const s of draftStore.votingMembers)
            out[s.name] = c.votes[s.name] || '';
        return out;
    }
    return draftVotes.value;
});
/** 看板的统计数字：逐条用本条统计 */
const boardStats = computed(() => {
    if (clauseMode.value)
        return draftStore.clauseStats(activeClause.value);
    return draftStats.value;
});
/** 看板状态文案 */
const boardStatusText = computed(() => {
    if (clauseMode.value) {
        const c = activeClause.value;
        if (!c) {
            const sum = draftStore.clauseSummary;
            return sum?.allDone ? '逐条表决已完成' : '等待开始';
        }
        const st = draftStore.clauseStatus(c);
        return st === 'pass'
            ? '本条通过'
            : st === 'veto'
                ? '本条被否决'
                : st === 'fail'
                    ? '本条未通过'
                    : '投票中';
    }
    return draftStatusText.value;
});
/** 看板状态徽标配色 */
const boardBadgeTone = computed(() => {
    if (!clauseMode.value)
        return draftBadgeTone.value;
    const c = activeClause.value;
    if (!c)
        return 'stage-tag-brass';
    const st = draftStore.clauseStatus(c);
    return st === 'pass'
        ? 'stage-tag-ok'
        : st === 'veto' || st === 'fail'
            ? 'stage-tag-bad'
            : 'stage-tag-brass';
});
const draftVotes = computed(() => {
    const d = activeDraft.value;
    const out = {};
    if (!d)
        return out;
    for (const c of draftStore.votingSeats) {
        const v1 = d.votes[c.name] || '';
        const v2 = d.round2Votes[c.name] || '';
        out[c.name] = d.round === 2 ? (v1 === 'pass' ? v2 : v1) : v1;
    }
    return out;
});
function toggleFullscreen() {
    if (document.fullscreenElement)
        document.exitFullscreen?.().catch(() => { });
    else
        document.documentElement.requestFullscreen?.().catch(() => { });
}
onMounted(() => {
    // 控制台切换「进入/退出表决界面」时，通过 storage 事件即时同步到主屏
    const onStorage = (e) => {
        // 两个跨窗口状态：看板阶段 + 点名预览（主屏据此逐国点亮）
        if (!e.key || e.key === 'pkm-draft-board')
            draftStore.syncBoardFromStorage();
        if (!e.key || e.key === 'pkm-p5-preview')
            draftStore.syncP5Preview();
    };
    window.addEventListener('storage', onStorage);
    onUnmounted(() => window.removeEventListener('storage', onStorage));
    // 只要收到过控制台的实时状态，就允许判断并清理残留看板
    const stopWatchView = watch(() => sync.focusedView, () => {
        receivedRemoteView = true;
    });
    onUnmounted(stopWatchView);
    updateClock();
    clockTimer = setInterval(updateClock, 1000);
    beatTimer = setInterval(() => sync.heartbeat(), 3000);
    sync.requestState();
    /*
     * 清理残留看板状态。
     *
     * 注意这里有个启动竞态：focusedView 的初值就是 '/control/rollcall'，
     * 只有收到控制台的 view:change 才会更新。若控制台此刻正停在 /draft（已投屏），
     * 而主屏刷新后 1.2s 内没收到 view:change（SSE 重连 / BroadcastChannel 首帧丢失），
     * 旧实现会主动 setBoardStage(null) 写 localStorage ——
     * 把控制台正在用的投票看板关掉，主席看到的就是"刚点进去又被弹出来"。
     * 因此只有在「确认收到过控制台状态」之后才允许清理。
     */
    startupTimers.push(window.setTimeout(() => {
        if (receivedRemoteView && !sync.focusedView.includes('/draft') && draftStore.boardStage) {
            draftStore.setBoardStage(null);
        }
    }, 1200));
    // 控制台可能此刻还没建立同步通道，稍后再要一次
    startupTimers.push(window.setTimeout(() => {
        if (!receivedRemoteView)
            sync.requestState();
    }, 1500));
    sync.setMainHandler((cmd) => {
        if (cmd.action === 'announce') {
            const a = cmd.args;
            draftStore.receiveAnnounce(a);
        }
        else if (cmd.action === 'clear') {
            draftStore.dismissAnnounce();
        }
        else if (cmd.action === 'fullscreen') {
            toggleFullscreen();
        }
        else if (cmd.action === 'speech-end') {
            const a = cmd.args;
            showSpeechEnd(a?.name ?? '', a?.label, a?.hint);
        }
        else if (cmd.action === 'rollcall-show') {
            showSeatFlash(cmd.args);
        }
    });
});
onUnmounted(() => {
    // 启动期延时任务必须清掉：主屏关掉后它们仍会跑，会去写共享的 localStorage
    startupTimers.forEach((t) => window.clearTimeout(t));
    startupTimers.length = 0;
    if (clockTimer)
        clearInterval(clockTimer);
    if (beatTimer)
        clearInterval(beatTimer);
    if (alertTimer)
        clearTimeout(alertTimer);
    if (speechEndTimer)
        clearTimeout(speechEndTimer);
    if (seatFlashTimer)
        clearTimeout(seatFlashTimer);
    sync.setMainHandler(null);
});
const __VLS_ctx = {};
let __VLS_components;
let __VLS_intrinsics;
let __VLS_directives;
void __VLS_ctx, __VLS_components, __VLS_intrinsics, __VLS_directives;
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
void {};
const __VLS_dotValueBindings = () => ({
    isThree: {},
    unscMode: {},
    motionFull: {},
    latestMotion: {},
    p5BoardVisible: {},
    activeDraft: {},
    p5PresentNow: {},
    draftStore: {},
    awaitModeVisible: {},
    clauseSummaryVisible: {},
    clauseSummary: {},
    voteBoardFull: {},
    clauseMode: {},
    activeClause: {},
    boardStats: {},
    isNarrow: {},
    conference: {},
    seats: {},
    currentAgenda: {},
    currentSponsor: {},
    timerKey: {},
    ring: {},
    speakingName: {},
    nextName: {},
    currentTopic: {},
    attend: {},
    seatFlash: {},
    speechEndOpen: {},
    speakingSeat: {},
    nextSeat: {},
    alertOpen: {},
});
const __VLS_template = () => {
    const { isThree, unscMode, motionFull, latestMotion, p5BoardVisible, activeDraft, p5PresentNow, draftStore, awaitModeVisible, clauseSummaryVisible, clauseSummary, voteBoardFull, clauseMode, activeClause, boardStats, isNarrow, conference, seats, currentAgenda, currentSponsor, timerKey, ring, speakingName, nextName, currentTopic, attend, seatFlash, speechEndOpen, speakingSeat, nextSeat, alertOpen } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['stage']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['committee']} */ ;
    /** @type {__VLS_StyleScopedClasses['dot']} */ ;
    /** @type {__VLS_StyleScopedClasses['dot']} */ ;
    /** @type {__VLS_StyleScopedClasses['dot']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['clock']} */ ;
    /** @type {__VLS_StyleScopedClasses['fs-btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['grid']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['col-main']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['agenda-name']} */ ;
    /** @type {__VLS_StyleScopedClasses['col-main']} */ ;
    /** @type {__VLS_StyleScopedClasses['col-main']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['timer-figure']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['timer-figure-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['timer-figure']} */ ;
    /** @type {__VLS_StyleScopedClasses['speakers']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['flag-lg']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['speaker-name']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['speaker-next']} */ ;
    /** @type {__VLS_StyleScopedClasses['topic']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['topic-text']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['col-side']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['ok']} */ ;
    /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['bad']} */ ;
    /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['quorum-value']} */ ;
    /** @type {__VLS_StyleScopedClasses['ok']} */ ;
    /** @type {__VLS_StyleScopedClasses['quorum-value']} */ ;
    /** @type {__VLS_StyleScopedClasses['warn']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['board-title']} */ ;
    /** @type {__VLS_StyleScopedClasses['tally']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['ok']} */ ;
    /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['bad']} */ ;
    /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
    /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
    /** @type {__VLS_StyleScopedClasses['ok']} */ ;
    /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
    /** @type {__VLS_StyleScopedClasses['bad']} */ ;
    /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
    /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ onDblclick: (toggleFullscreen) },
        ...{ class: "stage" },
        ...{ class: ({ narrow: isNarrow.value }) },
        ...{ style: (__VLS_unwrap(rootStyle, {})[0]) },
    });
    /** @type {__VLS_StyleScopedClasses['stage']} */ ;
    /** @type {__VLS_StyleScopedClasses['narrow']} */ ;
    if (isThree.value) {
        const __VLS_0 = BackgroundStage;
        // @ts-ignore
        const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
            // @ts-ignore
            ...{ class: "stage-bg" },
        }));
        const __VLS_2 = __VLS_1({
            ...{ class: "stage-bg" },
        }, ...__VLS_functionalComponentArgsRest(__VLS_1));
        /** @type {__VLS_StyleScopedClasses['stage-bg']} */ ;
    }
    if (unscMode.value && motionFull.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "motion-full" },
        });
        /** @type {__VLS_StyleScopedClasses['motion-full']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
            ...{ class: "motion-full-head" },
        });
        /** @type {__VLS_StyleScopedClasses['motion-full-head']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
            ...{ class: "motion-full-title" },
        });
        /** @type {__VLS_StyleScopedClasses['motion-full-title']} */ ;
        (latestMotion.value ? latestMotion.value.type : '暂无动议');
        if (latestMotion.value?.title) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                ...{ class: "motion-full-sub" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-full-sub']} */ ;
            (latestMotion.value.title);
        }
        if (latestMotion.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "motion-full-body" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-full-body']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "motion-full-status" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-full-status']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-tag" },
                ...{ class: (latestMotion.value.pass ? 'stage-tag-ok' : 'stage-tag-bad') },
            });
            /** @type {__VLS_StyleScopedClasses['stage-tag']} */ ;
            (latestMotion.value.pass ? '通过' : '未通过');
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "motion-full-votes" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-full-votes']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "motion-vote" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-vote']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "motion-vote-num ok" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-vote-num']} */ ;
            /** @type {__VLS_StyleScopedClasses['ok']} */ ;
            (latestMotion.value.yea);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "motion-vote" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-vote']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "motion-vote-num bad" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-vote-num']} */ ;
            /** @type {__VLS_StyleScopedClasses['bad']} */ ;
            (latestMotion.value.nay);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "motion-vote" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-vote']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "motion-vote-num" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-vote-num']} */ ;
            (latestMotion.value.abstain);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                ...{ class: "motion-full-need" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-full-need']} */ ;
            (latestMotion.value.needText);
        }
        else {
            __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                ...{ class: "motion-full-empty" },
            });
            /** @type {__VLS_StyleScopedClasses['motion-full-empty']} */ ;
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.footer, __VLS_intrinsics.footer)({
            ...{ class: "motion-full-foot" },
        });
        /** @type {__VLS_StyleScopedClasses['motion-full-foot']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
    }
    else if (p5BoardVisible.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board" },
        });
        /** @type {__VLS_StyleScopedClasses['board']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
            ...{ class: "board-head" },
        });
        /** @type {__VLS_StyleScopedClasses['board-head']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board-title-wrap" },
        });
        /** @type {__VLS_StyleScopedClasses['board-title-wrap']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
            ...{ class: "board-title" },
        });
        /** @type {__VLS_StyleScopedClasses['board-title']} */ ;
        (activeDraft.value?.name || '决议草案');
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board-tally" },
        });
        /** @type {__VLS_StyleScopedClasses['board-tally']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tally tally-progress" },
        });
        /** @type {__VLS_StyleScopedClasses['tally']} */ ;
        /** @type {__VLS_StyleScopedClasses['tally-progress']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-num" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
        (p5PresentNow.value.length);
        __VLS_asFunctionalElement1(__VLS_intrinsics.small, __VLS_intrinsics.small)({});
        (draftStore.value.rollcallSeats.length);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board-body p5-body" },
        });
        /** @type {__VLS_StyleScopedClasses['board-body']} */ ;
        /** @type {__VLS_StyleScopedClasses['p5-body']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-sections" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-sections']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-section" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-section']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "stage-label p5-section-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        /** @type {__VLS_StyleScopedClasses['p5-section-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-grid" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-grid']} */ ;
        const __VLS_5 = __VLS_tryAsConstant((draftStore.value.p5Seats));
        for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (c.id),
                ...{ class: "p5-card" },
                ...{ class: ({ on: p5PresentNow.value.includes(c.name) }) },
            });
            /** @type {__VLS_StyleScopedClasses['p5-card']} */ ;
            /** @type {__VLS_StyleScopedClasses['on']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
                src: (flagOf(c.code)),
                ...{ class: "p5-flag" },
                alt: "",
            });
            /** @type {__VLS_StyleScopedClasses['p5-flag']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "p5-card-name" },
            });
            /** @type {__VLS_StyleScopedClasses['p5-card-name']} */ ;
            (c.name);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "p5-state" },
            });
            /** @type {__VLS_StyleScopedClasses['p5-state']} */ ;
            (p5PresentNow.value.includes(c.name) ? '出席' : '未出席');
            // @ts-ignore
            [isNarrow, rootStyle, isThree, unscMode, motionFull, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, p5BoardVisible, activeDraft, p5PresentNow, p5PresentNow, p5PresentNow, draftStore, draftStore,];
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-section" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-section']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "stage-label p5-section-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        /** @type {__VLS_StyleScopedClasses['p5-section-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "p5-grid p5-grid-member" },
        });
        /** @type {__VLS_StyleScopedClasses['p5-grid']} */ ;
        /** @type {__VLS_StyleScopedClasses['p5-grid-member']} */ ;
        const __VLS_6 = __VLS_tryAsConstant((draftStore.value.memberSeats));
        for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_6))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (c.id),
                ...{ class: "p5-card p5-card-sm" },
                ...{ class: ({ on: p5PresentNow.value.includes(c.name) }) },
            });
            /** @type {__VLS_StyleScopedClasses['p5-card']} */ ;
            /** @type {__VLS_StyleScopedClasses['p5-card-sm']} */ ;
            /** @type {__VLS_StyleScopedClasses['on']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
                src: (flagOf(c.code)),
                ...{ class: "p5-flag" },
                alt: "",
            });
            /** @type {__VLS_StyleScopedClasses['p5-flag']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "p5-card-name" },
            });
            /** @type {__VLS_StyleScopedClasses['p5-card-name']} */ ;
            (c.name);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "p5-state" },
            });
            /** @type {__VLS_StyleScopedClasses['p5-state']} */ ;
            (p5PresentNow.value.includes(c.name) ? '出席' : '未出席');
            // @ts-ignore
            [p5PresentNow, p5PresentNow, draftStore,];
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.footer, __VLS_intrinsics.footer)({
            ...{ class: "board-foot" },
        });
        /** @type {__VLS_StyleScopedClasses['board-foot']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-tag stage-tag-brass" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-tag']} */ ;
        /** @type {__VLS_StyleScopedClasses['stage-tag-brass']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "board-hint" },
        });
        /** @type {__VLS_StyleScopedClasses['board-hint']} */ ;
    }
    else if (awaitModeVisible.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "await-mode-stage" },
        });
        /** @type {__VLS_StyleScopedClasses['await-mode-stage']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
            ...{ class: "await-mode-title" },
        });
        /** @type {__VLS_StyleScopedClasses['await-mode-title']} */ ;
        (activeDraft.value?.name || '决议草案');
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "await-mode-body" },
        });
        /** @type {__VLS_StyleScopedClasses['await-mode-body']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "await-mode-dots" },
        });
        /** @type {__VLS_StyleScopedClasses['await-mode-dots']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span)({});
        __VLS_asFunctionalElement1(__VLS_intrinsics.span)({});
        __VLS_asFunctionalElement1(__VLS_intrinsics.span)({});
        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
            ...{ class: "await-mode-text" },
        });
        /** @type {__VLS_StyleScopedClasses['await-mode-text']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
            ...{ class: "await-mode-sub" },
        });
        /** @type {__VLS_StyleScopedClasses['await-mode-sub']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.footer, __VLS_intrinsics.footer)({
            ...{ class: "await-mode-foot" },
        });
        /** @type {__VLS_StyleScopedClasses['await-mode-foot']} */ ;
        if (unscMode.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-tag stage-tag-brass" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-tag']} */ ;
            /** @type {__VLS_StyleScopedClasses['stage-tag-brass']} */ ;
            (activeDraft.value?.p5Present?.length ?? 0);
            (activeDraft.value?.memberPresent?.length ?? 0);
        }
        else {
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-tag stage-tag-brass" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-tag']} */ ;
            /** @type {__VLS_StyleScopedClasses['stage-tag-brass']} */ ;
            (draftStore.value.votingSeats.length);
        }
    }
    else if (clauseSummaryVisible.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board" },
        });
        /** @type {__VLS_StyleScopedClasses['board']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
            ...{ class: "board-head" },
        });
        /** @type {__VLS_StyleScopedClasses['board-head']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board-title-wrap" },
        });
        /** @type {__VLS_StyleScopedClasses['board-title-wrap']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
            ...{ class: "board-title" },
        });
        /** @type {__VLS_StyleScopedClasses['board-title']} */ ;
        (activeDraft.value?.name || '决议草案');
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board-tally" },
        });
        /** @type {__VLS_StyleScopedClasses['board-tally']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tally" },
        });
        /** @type {__VLS_StyleScopedClasses['tally']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-num ok" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
        /** @type {__VLS_StyleScopedClasses['ok']} */ ;
        (clauseSummary.value.passed.length);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tally" },
        });
        /** @type {__VLS_StyleScopedClasses['tally']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-num bad" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
        /** @type {__VLS_StyleScopedClasses['bad']} */ ;
        (clauseSummary.value.failed.length + clauseSummary.value.vetoed.length);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tally tally-progress" },
        });
        /** @type {__VLS_StyleScopedClasses['tally']} */ ;
        /** @type {__VLS_StyleScopedClasses['tally-progress']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-num" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
        (clauseSummary.value.passed.length);
        __VLS_asFunctionalElement1(__VLS_intrinsics.small, __VLS_intrinsics.small)({});
        (clauseSummary.value.total);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board-body" },
        });
        /** @type {__VLS_StyleScopedClasses['board-body']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "main-clause-summary" },
        });
        /** @type {__VLS_StyleScopedClasses['main-clause-summary']} */ ;
        const __VLS_7 = __VLS_tryAsConstant((activeDraft.value?.clauses ?? []));
        for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_7))) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                key: (c.id),
                ...{ class: "main-summary-row" },
                ...{ class: ('is-' + draftStore.value.clauseStatus(c)) },
            });
            /** @type {__VLS_StyleScopedClasses['main-summary-row']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "main-summary-index" },
            });
            /** @type {__VLS_StyleScopedClasses['main-summary-index']} */ ;
            (c.index);
            if (c.text) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "main-summary-text" },
                });
                /** @type {__VLS_StyleScopedClasses['main-summary-text']} */ ;
                (c.text);
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "main-summary-votes" },
            });
            /** @type {__VLS_StyleScopedClasses['main-summary-votes']} */ ;
            (draftStore.value.clauseStats(c).yea);
            (draftStore.value.clauseStats(c).nay);
            (draftStore.value.clauseStats(c).abstain);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "main-summary-tag" },
            });
            /** @type {__VLS_StyleScopedClasses['main-summary-tag']} */ ;
            (draftStore.value.clauseStatus(c) === 'pass' ? '通过' : draftStore.value.clauseStatus(c) === 'veto' ? '被否决' : '未获通过');
            // @ts-ignore
            [unscMode, activeDraft, activeDraft, activeDraft, activeDraft, activeDraft, draftStore, draftStore, draftStore, draftStore, draftStore, draftStore, draftStore, awaitModeVisible, clauseSummaryVisible, clauseSummary, clauseSummary, clauseSummary, clauseSummary, clauseSummary,];
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.footer, __VLS_intrinsics.footer)({
            ...{ class: "board-foot" },
        });
        /** @type {__VLS_StyleScopedClasses['board-foot']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-tag stage-tag-brass" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-tag']} */ ;
        /** @type {__VLS_StyleScopedClasses['stage-tag-brass']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "board-hint" },
        });
        /** @type {__VLS_StyleScopedClasses['board-hint']} */ ;
    }
    else if (voteBoardFull.value) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board" },
        });
        /** @type {__VLS_StyleScopedClasses['board']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
            ...{ class: "board-head" },
        });
        /** @type {__VLS_StyleScopedClasses['board-head']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board-title-wrap" },
        });
        /** @type {__VLS_StyleScopedClasses['board-title-wrap']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        if (clauseMode.value) {
            (activeClause.value?.index ?? '—');
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "board-clause-of" },
            });
            /** @type {__VLS_StyleScopedClasses['board-clause-of']} */ ;
            (activeDraft.value?.clauses?.length ?? 0);
        }
        else {
            (activeDraft.value?.round === 2 ? '第二轮' : '第一轮');
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
            ...{ class: "board-title" },
        });
        /** @type {__VLS_StyleScopedClasses['board-title']} */ ;
        (activeDraft.value?.name || '决议草案');
        if (clauseMode.value && activeClause.value?.text) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                ...{ class: "board-clause-text" },
            });
            /** @type {__VLS_StyleScopedClasses['board-clause-text']} */ ;
            (activeClause.value.text);
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board-tally" },
        });
        /** @type {__VLS_StyleScopedClasses['board-tally']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tally" },
        });
        /** @type {__VLS_StyleScopedClasses['tally']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-num ok" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
        /** @type {__VLS_StyleScopedClasses['ok']} */ ;
        (boardStats.value.yea);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tally" },
        });
        /** @type {__VLS_StyleScopedClasses['tally']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-num bad" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
        /** @type {__VLS_StyleScopedClasses['bad']} */ ;
        (boardStats.value.nay);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tally" },
        });
        /** @type {__VLS_StyleScopedClasses['tally']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-num" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
        (boardStats.value.abstain);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "tally tally-progress" },
        });
        /** @type {__VLS_StyleScopedClasses['tally']} */ ;
        /** @type {__VLS_StyleScopedClasses['tally-progress']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "tally-num" },
        });
        /** @type {__VLS_StyleScopedClasses['tally-num']} */ ;
        (boardStats.value.votedCount);
        __VLS_asFunctionalElement1(__VLS_intrinsics.small, __VLS_intrinsics.small)({});
        (boardStats.value.total);
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "board-body" },
        });
        /** @type {__VLS_StyleScopedClasses['board-body']} */ ;
        const __VLS_8 = VoteGrid;
        // @ts-ignore
        const __VLS_9 = __VLS_asFunctionalComponent1(__VLS_8, new {}({
            // @ts-ignore
            items: (__VLS_unwrap(boardSeats, {})[0]),
            // @ts-ignore
            votes: (__VLS_unwrap(boardVotes, {})[0]),
            // @ts-ignore
            large: (!isNarrow.value),
        }));
        const __VLS_10 = __VLS_9({
            items: (__VLS_unwrap(boardSeats, {})[0]),
            votes: (__VLS_unwrap(boardVotes, {})[0]),
            large: (!isNarrow.value),
        }, ...__VLS_functionalComponentArgsRest(__VLS_9));
        if (clauseMode.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "board-clause-progress" },
            });
            /** @type {__VLS_StyleScopedClasses['board-clause-progress']} */ ;
            const __VLS_13 = __VLS_tryAsConstant((activeDraft.value?.clauses ?? []));
            for (const [c] of __VLS_vFor(__VLS_nonNull(__VLS_13))) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    key: (c.id),
                    ...{ class: "clause-dot" },
                    ...{ class: ({
                            done: c.done,
                            now: c.id === activeClause.value?.id,
                            pass: c.done && draftStore.value.clauseStatus(c) === 'pass',
                            fail: c.done && draftStore.value.clauseStatus(c) === 'fail',
                            veto: c.done && draftStore.value.clauseStatus(c) === 'veto',
                        }) },
                });
                /** @type {__VLS_StyleScopedClasses['clause-dot']} */ ;
                /** @type {__VLS_StyleScopedClasses['done']} */ ;
                /** @type {__VLS_StyleScopedClasses['now']} */ ;
                /** @type {__VLS_StyleScopedClasses['pass']} */ ;
                /** @type {__VLS_StyleScopedClasses['fail']} */ ;
                /** @type {__VLS_StyleScopedClasses['veto']} */ ;
                (c.index);
                // @ts-ignore
                [isNarrow, activeDraft, activeDraft, activeDraft, activeDraft, draftStore, draftStore, draftStore, voteBoardFull, clauseMode, clauseMode, clauseMode, activeClause, activeClause, activeClause, activeClause, boardStats, boardStats, boardStats, boardStats, boardStats, boardSeats, boardVotes,];
            }
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.footer, __VLS_intrinsics.footer)({
            ...{ class: "board-foot" },
        });
        /** @type {__VLS_StyleScopedClasses['board-foot']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stage-tag" },
            ...{ class: (__VLS_unwrap(boardBadgeTone, {})[0]) },
        });
        /** @type {__VLS_StyleScopedClasses['stage-tag']} */ ;
        (__VLS_unwrap(boardStatusText, {})[0]);
        if (!clauseMode.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "legend" },
            });
            /** @type {__VLS_StyleScopedClasses['legend']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.i)({
                ...{ class: "swatch ok" },
            });
            /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
            /** @type {__VLS_StyleScopedClasses['ok']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "legend" },
            });
            /** @type {__VLS_StyleScopedClasses['legend']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.i)({
                ...{ class: "swatch bad" },
            });
            /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
            /** @type {__VLS_StyleScopedClasses['bad']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "legend" },
            });
            /** @type {__VLS_StyleScopedClasses['legend']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.i)({
                ...{ class: "swatch idle" },
            });
            /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
            /** @type {__VLS_StyleScopedClasses['idle']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "legend" },
            });
            /** @type {__VLS_StyleScopedClasses['legend']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.i)({
                ...{ class: "swatch brass" },
            });
            /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
            /** @type {__VLS_StyleScopedClasses['brass']} */ ;
        }
        else {
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "legend" },
            });
            /** @type {__VLS_StyleScopedClasses['legend']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.i)({
                ...{ class: "swatch ok" },
            });
            /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
            /** @type {__VLS_StyleScopedClasses['ok']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "legend" },
            });
            /** @type {__VLS_StyleScopedClasses['legend']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.i)({
                ...{ class: "swatch bad" },
            });
            /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
            /** @type {__VLS_StyleScopedClasses['bad']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "legend" },
            });
            /** @type {__VLS_StyleScopedClasses['legend']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.i)({
                ...{ class: "swatch idle" },
            });
            /** @type {__VLS_StyleScopedClasses['swatch']} */ ;
            /** @type {__VLS_StyleScopedClasses['idle']} */ ;
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "board-hint" },
        });
        /** @type {__VLS_StyleScopedClasses['board-hint']} */ ;
    }
    else {
        __VLS_asFunctionalElement1(__VLS_intrinsics.header, __VLS_intrinsics.header)({
            ...{ class: "top" },
        });
        /** @type {__VLS_StyleScopedClasses['top']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "top-context" },
        });
        /** @type {__VLS_StyleScopedClasses['top-context']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
            ...{ class: "committee" },
        });
        /** @type {__VLS_StyleScopedClasses['committee']} */ ;
        (conference.value.state.committee || '未命名委员会');
        if (!isNarrow.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "session" },
            });
            /** @type {__VLS_StyleScopedClasses['session']} */ ;
            (conference.value.state.session || '未填写会期');
            if (conference.value.state.topic) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
                (conference.value.state.topic);
            }
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "top-meta" },
        });
        /** @type {__VLS_StyleScopedClasses['top-meta']} */ ;
        if (!isNarrow.value) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "link-state" },
            });
            /** @type {__VLS_StyleScopedClasses['link-state']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.i)({
                ...{ class: "dot" },
                ...{ class: (__VLS_unwrap(syncTone, {})[0]) },
            });
            /** @type {__VLS_StyleScopedClasses['dot']} */ ;
            (__VLS_unwrap(syncLabel, {})[0]);
        }
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "clock" },
        });
        /** @type {__VLS_StyleScopedClasses['clock']} */ ;
        (__VLS_unwrap(clock, {})[0]);
        __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
            ...{ onClick: (toggleFullscreen) },
            ...{ class: "fs-btn" },
            type: "button",
        });
        /** @type {__VLS_StyleScopedClasses['fs-btn']} */ ;
        if (seats.value.rollcallDone) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "grid" },
            });
            /** @type {__VLS_StyleScopedClasses['grid']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.section, __VLS_intrinsics.section)({
                ...{ class: "col-main" },
            });
            /** @type {__VLS_StyleScopedClasses['col-main']} */ ;
            if (currentAgenda.value) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "agenda" },
                });
                /** @type {__VLS_StyleScopedClasses['agenda']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "stage-label" },
                });
                /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "agenda-name" },
                });
                /** @type {__VLS_StyleScopedClasses['agenda-name']} */ ;
                (currentAgenda.value);
                if (currentSponsor.value) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "agenda-sponsor" },
                    });
                    /** @type {__VLS_StyleScopedClasses['agenda-sponsor']} */ ;
                    (currentSponsor.value);
                }
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "timer-block" },
            });
            /** @type {__VLS_StyleScopedClasses['timer-block']} */ ;
            if (timerKey.value === 'mod') {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "timer-pair" },
                });
                /** @type {__VLS_StyleScopedClasses['timer-pair']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "timer-cell" },
                });
                /** @type {__VLS_StyleScopedClasses['timer-cell']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "stage-label" },
                });
                /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "stage-figure timer-figure timer-figure-sm" },
                    ...{ class: ({ danger: __VLS_unwrap(modTotalDone, {})[0] }) },
                });
                /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
                /** @type {__VLS_StyleScopedClasses['timer-figure']} */ ;
                /** @type {__VLS_StyleScopedClasses['timer-figure-sm']} */ ;
                /** @type {__VLS_StyleScopedClasses['danger']} */ ;
                (__VLS_unwrap(fmtTime, {})[0](__VLS_unwrap(smoothModTotalRem, {})[0]));
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "timer-cell" },
                });
                /** @type {__VLS_StyleScopedClasses['timer-cell']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "stage-label" },
                });
                /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                if (isThree.value) {
                    const __VLS_14 = TimerStage || TimerStage;
                    // @ts-ignore
                    const __VLS_15 = __VLS_asFunctionalComponent1(__VLS_14, new {}({
                        // @ts-ignore
                        ref: "pairStage",
                        // @ts-ignore
                        rem: (ring.value.rem),
                        // @ts-ignore
                        total: (ring.value.total),
                        // @ts-ignore
                        size: (__VLS_unwrap(pairRingSize, {})[0]),
                        // @ts-ignore
                        running: (ring.value.running),
                    }));
                    const __VLS_16 = __VLS_15({
                        ref: "pairStage",
                        rem: (ring.value.rem),
                        total: (ring.value.total),
                        size: (__VLS_unwrap(pairRingSize, {})[0]),
                        running: (ring.value.running),
                    }, ...__VLS_functionalComponentArgsRest(__VLS_15));
                    var __VLS_17;
                    const { default: __VLS_19 } = __VLS_nonNull(__VLS_17.slots);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "stage-figure timer-figure timer-figure-sm" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
                    /** @type {__VLS_StyleScopedClasses['timer-figure']} */ ;
                    /** @type {__VLS_StyleScopedClasses['timer-figure-sm']} */ ;
                    (__VLS_unwrap(fmtTime, {})[0](__VLS_unwrap(smoothPairRem, {})[0]));
                    // @ts-ignore
                    [isNarrow, isNarrow, isThree, clauseMode, boardBadgeTone, boardStatusText, conference, conference, conference, conference, syncTone, syncLabel, clock, seats, currentAgenda, currentAgenda, currentSponsor, currentSponsor, timerKey, modTotalDone, fmtTime, fmtTime, smoothModTotalRem, ring, ring, ring, pairRingSize, smoothPairRem,];
                }
                else {
                    const __VLS_20 = TimerRing;
                    // @ts-ignore
                    const __VLS_21 = __VLS_asFunctionalComponent1(__VLS_20, new {}({
                        // @ts-ignore
                        rem: (ring.value.rem),
                        // @ts-ignore
                        total: (ring.value.total),
                        // @ts-ignore
                        size: (__VLS_unwrap(pairRingSize, {})[0]),
                        // @ts-ignore
                        fontSize: (__VLS_unwrap(pairRingFont, {})[0]),
                        // @ts-ignore
                        running: (ring.value.running),
                        // @ts-ignore
                        dark: true,
                    }));
                    const __VLS_22 = __VLS_21({
                        rem: (ring.value.rem),
                        total: (ring.value.total),
                        size: (__VLS_unwrap(pairRingSize, {})[0]),
                        fontSize: (__VLS_unwrap(pairRingFont, {})[0]),
                        running: (ring.value.running),
                        dark: true,
                    }, ...__VLS_functionalComponentArgsRest(__VLS_21));
                }
            }
            else {
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "timer-label" },
                });
                /** @type {__VLS_StyleScopedClasses['timer-label']} */ ;
                (ring.value.label);
                if (isThree.value) {
                    const __VLS_25 = TimerStage || TimerStage;
                    // @ts-ignore
                    const __VLS_26 = __VLS_asFunctionalComponent1(__VLS_25, new {}({
                        // @ts-ignore
                        ref: "mainStage",
                        // @ts-ignore
                        rem: (ring.value.rem),
                        // @ts-ignore
                        total: (ring.value.total),
                        // @ts-ignore
                        size: (__VLS_unwrap(ringSize, {})[0]),
                        // @ts-ignore
                        running: (ring.value.running),
                    }));
                    const __VLS_27 = __VLS_26({
                        ref: "mainStage",
                        rem: (ring.value.rem),
                        total: (ring.value.total),
                        size: (__VLS_unwrap(ringSize, {})[0]),
                        running: (ring.value.running),
                    }, ...__VLS_functionalComponentArgsRest(__VLS_26));
                    var __VLS_28;
                    const { default: __VLS_30 } = __VLS_nonNull(__VLS_28.slots);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "stage-figure timer-figure" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
                    /** @type {__VLS_StyleScopedClasses['timer-figure']} */ ;
                    (__VLS_unwrap(fmtTime, {})[0](__VLS_unwrap(smoothMainRem, {})[0]));
                    // @ts-ignore
                    [isThree, fmtTime, ring, ring, ring, ring, ring, ring, ring, pairRingSize, pairRingFont, ringSize, smoothMainRem,];
                }
                else {
                    const __VLS_31 = TimerRing;
                    // @ts-ignore
                    const __VLS_32 = __VLS_asFunctionalComponent1(__VLS_31, new {}({
                        // @ts-ignore
                        rem: (ring.value.rem),
                        // @ts-ignore
                        total: (ring.value.total),
                        // @ts-ignore
                        size: (__VLS_unwrap(ringSize, {})[0]),
                        // @ts-ignore
                        fontSize: (__VLS_unwrap(ringFont, {})[0]),
                        // @ts-ignore
                        running: (ring.value.running),
                        // @ts-ignore
                        dark: true,
                    }));
                    const __VLS_33 = __VLS_32({
                        rem: (ring.value.rem),
                        total: (ring.value.total),
                        size: (__VLS_unwrap(ringSize, {})[0]),
                        fontSize: (__VLS_unwrap(ringFont, {})[0]),
                        running: (ring.value.running),
                        dark: true,
                    }, ...__VLS_functionalComponentArgsRest(__VLS_32));
                }
            }
            if (speakingName.value || nextName.value) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "speakers" },
                });
                /** @type {__VLS_StyleScopedClasses['speakers']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "speaker" },
                });
                /** @type {__VLS_StyleScopedClasses['speaker']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "stage-label" },
                });
                /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "speaker-row" },
                });
                /** @type {__VLS_StyleScopedClasses['speaker-row']} */ ;
                if (speakingName.value) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
                        ...{ onError: (__VLS_unwrap(onSpeakingFlagError, {})[0]) },
                        src: (__VLS_unwrap(speakingFlagSrc, {})[0]),
                        ...{ class: "flag-lg" },
                        alt: "",
                    });
                    /** @type {__VLS_StyleScopedClasses['flag-lg']} */ ;
                }
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "speaker-name" },
                });
                /** @type {__VLS_StyleScopedClasses['speaker-name']} */ ;
                (speakingName.value || '—');
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "speaker next" },
                });
                /** @type {__VLS_StyleScopedClasses['speaker']} */ ;
                /** @type {__VLS_StyleScopedClasses['next']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "stage-label" },
                });
                /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "speaker-row" },
                });
                /** @type {__VLS_StyleScopedClasses['speaker-row']} */ ;
                if (nextName.value) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.img)({
                        ...{ onError: (__VLS_unwrap(onNextFlagError, {})[0]) },
                        src: (__VLS_unwrap(nextFlagSrc, {})[0]),
                        ...{ class: "flag-sm" },
                        alt: "",
                    });
                    /** @type {__VLS_StyleScopedClasses['flag-sm']} */ ;
                }
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "speaker-next" },
                });
                /** @type {__VLS_StyleScopedClasses['speaker-next']} */ ;
                (nextName.value || '—');
            }
            if (currentTopic.value) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "topic" },
                });
                /** @type {__VLS_StyleScopedClasses['topic']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                    ...{ class: "stage-label" },
                });
                /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                    ...{ class: "topic-text" },
                });
                /** @type {__VLS_StyleScopedClasses['topic-text']} */ ;
                (currentTopic.value);
            }
            __VLS_asFunctionalElement1(__VLS_intrinsics.aside, __VLS_intrinsics.aside)({
                ...{ class: "col-side" },
            });
            /** @type {__VLS_StyleScopedClasses['col-side']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.section, __VLS_intrinsics.section)({
                ...{ class: "stage-panel side-card" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-panel']} */ ;
            /** @type {__VLS_StyleScopedClasses['side-card']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "stat-row" },
            });
            /** @type {__VLS_StyleScopedClasses['stat-row']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "stat" },
            });
            /** @type {__VLS_StyleScopedClasses['stat']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-figure stat-num" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
            /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
            (attend.value.attend);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "stat" },
            });
            /** @type {__VLS_StyleScopedClasses['stat']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-figure stat-num" },
                ...{ class: ({ muted: !attend.value.absent }) },
            });
            /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
            /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
            /** @type {__VLS_StyleScopedClasses['muted']} */ ;
            (attend.value.absent);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "stat" },
            });
            /** @type {__VLS_StyleScopedClasses['stat']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-figure stat-num" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
            /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
            (attend.value.late);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "stat" },
            });
            /** @type {__VLS_StyleScopedClasses['stat']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-figure stat-num" },
                ...{ class: ({ muted: !attend.value.unattended }) },
            });
            /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
            /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
            /** @type {__VLS_StyleScopedClasses['muted']} */ ;
            (attend.value.unattended);
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "quorum" },
            });
            /** @type {__VLS_StyleScopedClasses['quorum']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "quorum-cell" },
            });
            /** @type {__VLS_StyleScopedClasses['quorum-cell']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "quorum-value" },
                ...{ class: (attend.value.quorum ? 'ok' : 'warn') },
            });
            /** @type {__VLS_StyleScopedClasses['quorum-value']} */ ;
            (attend.value.quorum ? '已达' : '未达');
            (attend.value.councilAttend);
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "quorum-cell" },
            });
            /** @type {__VLS_StyleScopedClasses['quorum-cell']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-figure quorum-num" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
            /** @type {__VLS_StyleScopedClasses['quorum-num']} */ ;
            (attend.value.councilMajority);
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "quorum-cell" },
            });
            /** @type {__VLS_StyleScopedClasses['quorum-cell']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-label" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "stage-figure quorum-num" },
            });
            /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
            /** @type {__VLS_StyleScopedClasses['quorum-num']} */ ;
            (attend.value.councilTwoThirds);
            if (unscMode.value) {
                __VLS_asFunctionalElement1(__VLS_intrinsics.section, __VLS_intrinsics.section)({
                    ...{ class: "stage-panel side-card side-card-grow" },
                });
                /** @type {__VLS_StyleScopedClasses['stage-panel']} */ ;
                /** @type {__VLS_StyleScopedClasses['side-card']} */ ;
                /** @type {__VLS_StyleScopedClasses['side-card-grow']} */ ;
                __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                    ...{ class: "stage-label" },
                });
                /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                if (latestMotion.value) {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "motion-head" },
                    });
                    /** @type {__VLS_StyleScopedClasses['motion-head']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "stage-tag" },
                        ...{ class: (latestMotion.value.pass ? 'stage-tag-ok' : '') },
                    });
                    /** @type {__VLS_StyleScopedClasses['stage-tag']} */ ;
                    (latestMotion.value.pass ? '通过' : '未通过');
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "motion-type" },
                    });
                    /** @type {__VLS_StyleScopedClasses['motion-type']} */ ;
                    (latestMotion.value.type);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                        ...{ class: "motion-title" },
                    });
                    /** @type {__VLS_StyleScopedClasses['motion-title']} */ ;
                    (latestMotion.value.title || '（未填写内容）');
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "motion-votes" },
                    });
                    /** @type {__VLS_StyleScopedClasses['motion-votes']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "stat" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stat']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "stage-figure stat-num ok" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
                    /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
                    /** @type {__VLS_StyleScopedClasses['ok']} */ ;
                    (latestMotion.value.yea);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "stage-label" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "stat" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stat']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "stage-figure stat-num bad" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
                    /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
                    /** @type {__VLS_StyleScopedClasses['bad']} */ ;
                    (latestMotion.value.nay);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "stage-label" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                        ...{ class: "stat" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stat']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "stage-figure stat-num" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stage-figure']} */ ;
                    /** @type {__VLS_StyleScopedClasses['stat-num']} */ ;
                    (latestMotion.value.abstain);
                    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                        ...{ class: "stage-label" },
                    });
                    /** @type {__VLS_StyleScopedClasses['stage-label']} */ ;
                    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                        ...{ class: "motion-need" },
                    });
                    /** @type {__VLS_StyleScopedClasses['motion-need']} */ ;
                    (latestMotion.value.needText);
                }
                else {
                    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
                        ...{ class: "motion-empty" },
                    });
                    /** @type {__VLS_StyleScopedClasses['motion-empty']} */ ;
                }
            }
        }
        else {
            const __VLS_36 = MainRollCallView;
            // @ts-ignore
            const __VLS_37 = __VLS_asFunctionalComponent1(__VLS_36, new {}({
                // @ts-ignore
                narrow: (isNarrow.value),
            }));
            const __VLS_38 = __VLS_37({
                narrow: (isNarrow.value),
            }, ...__VLS_functionalComponentArgsRest(__VLS_37));
        }
    }
    const __VLS_41 = SeatFlash;
    // @ts-ignore
    const __VLS_42 = __VLS_asFunctionalComponent1(__VLS_41, new {}({
        // @ts-ignore
        open: (!!seatFlash.value),
        // @ts-ignore
        name: (seatFlash.value?.name ?? ''),
        // @ts-ignore
        code: (seatFlash.value?.code ?? ''),
        // @ts-ignore
        custom: (seatFlash.value?.custom ?? false),
        // @ts-ignore
        official: (seatFlash.value?.official ?? false),
        // @ts-ignore
        status: (seatFlash.value?.status ?? null),
        // @ts-ignore
        statusLabel: (seatFlash.value?.label ?? ''),
    }));
    const __VLS_43 = __VLS_42({
        open: (!!seatFlash.value),
        name: (seatFlash.value?.name ?? ''),
        code: (seatFlash.value?.code ?? ''),
        custom: (seatFlash.value?.custom ?? false),
        official: (seatFlash.value?.official ?? false),
        status: (seatFlash.value?.status ?? null),
        statusLabel: (seatFlash.value?.label ?? ''),
    }, ...__VLS_functionalComponentArgsRest(__VLS_42));
    const __VLS_46 = SpeechEndAlert;
    // @ts-ignore
    const __VLS_47 = __VLS_asFunctionalComponent1(__VLS_46, new {}({
        // @ts-ignore
        ...{ 'onClose': {} },
        // @ts-ignore
        open: (speechEndOpen.value),
        // @ts-ignore
        name: (__VLS_unwrap(speechEndName, {})[0]),
        // @ts-ignore
        label: (__VLS_unwrap(speechEndLabel, {})[0]),
        // @ts-ignore
        hint: (__VLS_unwrap(speechEndHint, {})[0]),
    }));
    const __VLS_48 = __VLS_47({
        ...{ 'onClose': {} },
        open: (speechEndOpen.value),
        name: (__VLS_unwrap(speechEndName, {})[0]),
        label: (__VLS_unwrap(speechEndLabel, {})[0]),
        hint: (__VLS_unwrap(speechEndHint, {})[0]),
    }, ...__VLS_functionalComponentArgsRest(__VLS_47));
    let __VLS_51;
    const __VLS_52 = {
        /** @type {typeof __VLS_51.close} */
        onClose: (...[$event]) => {
            void $event;
            return (speechEndOpen.value = false);
            // @ts-ignore
            [isNarrow, unscMode, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, latestMotion, ring, ring, ring, ringSize, ringFont, speakingName, speakingName, speakingName, nextName, nextName, nextName, onSpeakingFlagError, speakingFlagSrc, onNextFlagError, nextFlagSrc, currentTopic, currentTopic, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, seatFlash, seatFlash, seatFlash, seatFlash, seatFlash, seatFlash, seatFlash, speechEndOpen, speechEndOpen, speechEndName, speechEndLabel, speechEndHint,];
        },
    };
    void __VLS_52;
    var __VLS_49;
    var __VLS_50;
    const __VLS_53 = SpeakingAlert;
    // @ts-ignore
    const __VLS_54 = __VLS_asFunctionalComponent1(__VLS_53, new {}({
        // @ts-ignore
        ...{ 'onClose': {} },
        // @ts-ignore
        seq: (__VLS_unwrap(speakSeq, {})[0]),
        // @ts-ignore
        open: (alertOpen.value),
        // @ts-ignore
        name: (speakingName.value),
        // @ts-ignore
        code: (speakingSeat.value?.code),
        // @ts-ignore
        custom: (speakingSeat.value?.custom),
        // @ts-ignore
        official: (speakingSeat.value?.type === 'official'),
        // @ts-ignore
        nextName: (nextName.value),
        // @ts-ignore
        nextCode: (nextSeat.value?.code),
    }));
    const __VLS_55 = __VLS_54({
        ...{ 'onClose': {} },
        seq: (__VLS_unwrap(speakSeq, {})[0]),
        open: (alertOpen.value),
        name: (speakingName.value),
        code: (speakingSeat.value?.code),
        custom: (speakingSeat.value?.custom),
        official: (speakingSeat.value?.type === 'official'),
        nextName: (nextName.value),
        nextCode: (nextSeat.value?.code),
    }, ...__VLS_functionalComponentArgsRest(__VLS_54));
    let __VLS_58;
    const __VLS_59 = {
        /** @type {typeof __VLS_58.close} */
        onClose: (...[$event]) => {
            void $event;
            return (alertOpen.value = false);
            // @ts-ignore
            [speakingName, nextName, speakSeq, alertOpen, alertOpen, speakingSeat, speakingSeat, speakingSeat, nextSeat,];
        },
    };
    void __VLS_59;
    var __VLS_56;
    var __VLS_57;
    const __VLS_60 = ResultOverlay;
    // @ts-ignore
    const __VLS_61 = __VLS_asFunctionalComponent1(__VLS_60, new {}({}));
    const __VLS_62 = __VLS_61({}, ...__VLS_functionalComponentArgsRest(__VLS_61));
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
