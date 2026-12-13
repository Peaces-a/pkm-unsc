import { computed } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import ScriptHintButton from '@/components/ScriptHintButton.vue';
import SeatCard from '@/components/SeatCard.vue';
import { useSeatsStore } from '@/stores/useSeatsStore';
import { useMinutesStore } from '@/stores/useMinutesStore';
import { useConferenceStore } from '@/stores/useConferenceStore';
import { hasMeetingProgress } from '@/core/meetingReset';
const seats = useSeatsStore();
const conference = useConferenceStore();
const dialog = useDialog();
const minutes = useMinutesStore();
const message = useMessage();
const attend = computed(() => seats.attendStats);
function matches(seat) {
    const q = seats.rcSearch.trim().toLowerCase();
    return !q || seat.name.toLowerCase().includes(q);
}
const nationalFiltered = computed(() => seats.national.filter(matches));
const officialsFiltered = computed(() => seats.officials.filter(matches));
function onReset() {
    seats.resetRollCall();
    message.info('已重置点名，会议控制将重新锁定');
}
function onMarkLate() {
    const n = seats.markLate();
    message.info(`${n} 个席位已标记为迟到`);
}
function onFinish() {
    /*
     * 点名已完成时，「完成点名」的语义变成「开始新一场会议」。
     *
     * 原先直接 warning 返回：主席重新点名后仍停在上一场，
     * 正式辩论页还挂着上一场的投票结果，且没有任何办法从界面重启会议。
     * 这里改成走确认流程，由 resetMeetingProgress 清空会议进行态。
     */
    if (seats.rollcallDone) {
        askStartNewMeeting();
        return;
    }
    const a = seats.attendStats;
    if (a.councilAttend === 0) {
        message.warning('还没有任何理事国出席，无法完成点名');
        return;
    }
    if (!a.quorum) {
        // 过半才算成立；不再写死 9 席，通用会议（如 6 席）也能正常开始
        message.warning(`出席理事国 ${a.councilAttend} 个，未达应到席位的过半数`);
        return;
    }
    /*
     * 点名 = 本场会议开始。
     *
     * 若上一场已经积累了内容（发言名单 / 文件投票 / 纪要 / 议程表决），
     * 完成点名会把这些一并清空 —— 必须先让主席确认，
     * 否则「补点名」会变成无声地清掉一场会议。
     * 空会议（刚进系统、什么都没做）直接放行，不打扰。
     */
    if (hasMeetingProgress(conference.state)) {
        dialog.warning({
            title: '开始新一场会议',
            content: '完成点名会清空上一场的议程表决、发言名单、文件投票与会议纪要，' +
                '并重新开始一场会议。确定继续？',
            positiveText: '开始新会议',
            negativeText: '取消',
            onPositiveClick: () => {
                doCompleteRollCall();
            },
        });
        return;
    }
    doCompleteRollCall();
}
/**
 * 点名已完成时再点「完成点名」= 开始新一场会议。
 * 必须二次确认：这会清空本场的表决、发言名单、文件投票与纪要。
 */
function askStartNewMeeting() {
    dialog.warning({
        title: '开始新一场会议',
        content: '当前点名已完成。继续将清空本场的议程表决、发言名单、文件投票与会议纪要，' +
            '并重新开始一场会议。确定继续？',
        positiveText: '开始新会议',
        negativeText: '取消',
        onPositiveClick: () => {
            doCompleteRollCall();
        },
    });
}
/** 确认弹窗逻辑：真正执行点名完成 */
function doCompleteRollCall() {
    const a = seats.attendStats;
    seats.completeRollCall();
    const detail = [
        `应出席 ${a.total} 个国家代表团`,
        `出席并投票 ${a.voting} · 出席 ${a.present} · 缺席 ${a.absent}`,
        `理事国出席 ${a.councilAttend} 个`,
        a.late > 0 ? `迟到未点 ${a.late} 个` : '',
        a.unattended > 0 ? `未点名 ${a.unattended} 个` : '',
        a.officialsTotal > 0 ? `联合国官员出席 ${a.officialsPresent} / ${a.officialsTotal} 个` : '',
    ]
        .filter(Boolean)
        .join('\n');
    minutes.addMinute('rollcall', '点名完成', detail);
    message.success(`点名完成：理事国 ${a.councilAttend} 个出席${a.late > 0 ? `（${a.late} 个迟到）` : ''}，会议控制已解锁`);
}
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
const __VLS_dotValueBindings = () => ({
    seats: {},
    attend: {},
    nationalFiltered: {},
    officialsFiltered: {},
});
const __VLS_template = () => {
    const { seats, attend, nationalFiltered, officialsFiltered } = __VLS_dotValueBindings();
    void {};
    /** @type {__VLS_StyleScopedClasses['seat-grid']} */ ;
    /** @type {__VLS_StyleScopedClasses['group-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.section, __VLS_intrinsics.section)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "page-head" },
    });
    /** @type {__VLS_StyleScopedClasses['page-head']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({});
    __VLS_asFunctionalElement1(__VLS_intrinsics.h1, __VLS_intrinsics.h1)({
        ...{ class: "page-title" },
    });
    /** @type {__VLS_StyleScopedClasses['page-title']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "seat-rule" },
    });
    /** @type {__VLS_StyleScopedClasses['seat-rule']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.p, __VLS_intrinsics.p)({
        ...{ class: "page-note" },
    });
    /** @type {__VLS_StyleScopedClasses['page-note']} */ ;
    const __VLS_0 = ScriptHintButton;
    // @ts-ignore
    const __VLS_1 = __VLS_asFunctionalComponent1(__VLS_0, new {}({
        // @ts-ignore
        cat: "rollcall",
    }));
    const __VLS_2 = __VLS_1({
        cat: "rollcall",
    }, ...__VLS_functionalComponentArgsRest(__VLS_1));
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "notice mb-4" },
        ...{ class: (seats.value.rollcallDone ? 'notice-ok' : 'notice-warn') },
    });
    /** @type {__VLS_StyleScopedClasses['notice']} */ ;
    /** @type {__VLS_StyleScopedClasses['mb-4']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({});
    (seats.value.rollcallDone ? '点名已完成，会议控制已解锁' : '点名未完成，正式辩论、磋商、动议、文件表决与计时器均被锁定');
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "toolbar" },
    });
    /** @type {__VLS_StyleScopedClasses['toolbar']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.input)({
        ...{ class: "field search" },
        placeholder: "按国家名筛选",
    });
    (seats.value.rcSearch);
    /** @type {__VLS_StyleScopedClasses['field']} */ ;
    /** @type {__VLS_StyleScopedClasses['search']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "seg" },
    });
    /** @type {__VLS_StyleScopedClasses['seg']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (seats.value.bulkSet('present'));
                // @ts-ignore
                [seats, seats, seats, seats,];
            } },
        ...{ class: "seg-btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['seg-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (seats.value.bulkSet('voting'));
                // @ts-ignore
                [seats,];
            } },
        ...{ class: "seg-btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['seg-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (...[$event]) => {
                void $event;
                return (seats.value.bulkSet('absent'));
                // @ts-ignore
                [seats,];
            } },
        ...{ class: "seg-btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['seg-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onReset) },
        ...{ class: "seg-btn" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['seg-btn']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
        ...{ class: "grow" },
    });
    /** @type {__VLS_StyleScopedClasses['grow']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onMarkLate) },
        ...{ class: "btn btn-sm" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.button, __VLS_intrinsics.button)({
        ...{ onClick: (onFinish) },
        ...{ class: "btn btn-sm btn-primary" },
        type: "button",
    });
    /** @type {__VLS_StyleScopedClasses['btn']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-sm']} */ ;
    /** @type {__VLS_StyleScopedClasses['btn-primary']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-strip" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-strip']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (attend.value.attend);
    __VLS_asFunctionalElement1(__VLS_intrinsics.small, __VLS_intrinsics.small)({
        ...{ class: "total" },
    });
    /** @type {__VLS_StyleScopedClasses['total']} */ ;
    (attend.value.total);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (attend.value.present);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (attend.value.voting);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
        ...{ class: (attend.value.absent ? 'bad' : 'muted') },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (attend.value.absent);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (attend.value.late);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
        ...{ class: (attend.value.unattended ? '' : 'muted') },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (attend.value.unattended);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
        ...{ class: (attend.value.quorum ? 'ok' : 'muted') },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (attend.value.councilAttend);
    __VLS_asFunctionalElement1(__VLS_intrinsics.small, __VLS_intrinsics.small)({
        ...{ class: "total" },
    });
    /** @type {__VLS_StyleScopedClasses['total']} */ ;
    (attend.value.councilExpected);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (attend.value.councilMajority);
    __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
        ...{ class: "stat-cell" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-label" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
    __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
        ...{ class: "stat-cell-num" },
    });
    /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
    (attend.value.councilTwoThirds);
    if (attend.value.officialsTotal > 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "stat-cell" },
        });
        /** @type {__VLS_StyleScopedClasses['stat-cell']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stat-label" },
        });
        /** @type {__VLS_StyleScopedClasses['stat-label']} */ ;
        __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
            ...{ class: "stat-cell-num" },
        });
        /** @type {__VLS_StyleScopedClasses['stat-cell-num']} */ ;
        (attend.value.officialsPresent);
        __VLS_asFunctionalElement1(__VLS_intrinsics.small, __VLS_intrinsics.small)({
            ...{ class: "total" },
        });
        /** @type {__VLS_StyleScopedClasses['total']} */ ;
        (attend.value.officialsTotal);
    }
    if (seats.value.selected.length === 0) {
        __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
            ...{ class: "empty" },
        });
        /** @type {__VLS_StyleScopedClasses['empty']} */ ;
    }
    else {
        if (nationalFiltered.value.length === 0 && seats.value.national.length > 0) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "empty" },
            });
            /** @type {__VLS_StyleScopedClasses['empty']} */ ;
        }
        else {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "seat-grid" },
            });
            /** @type {__VLS_StyleScopedClasses['seat-grid']} */ ;
            const __VLS_5 = __VLS_tryAsConstant((nationalFiltered.value));
            for (const [seat] of __VLS_vFor(__VLS_nonNull(__VLS_5))) {
                const __VLS_6 = SeatCard;
                // @ts-ignore
                const __VLS_7 = __VLS_asFunctionalComponent1(__VLS_6, new {}({
                    // @ts-ignore
                    key: (seat.id),
                    // @ts-ignore
                    seat: (seat),
                }));
                const __VLS_8 = __VLS_7({
                    key: (seat.id),
                    seat: (seat),
                }, ...__VLS_functionalComponentArgsRest(__VLS_7));
                // @ts-ignore
                [seats, seats, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, attend, nationalFiltered, nationalFiltered,];
            }
        }
        if (officialsFiltered.value.length > 0) {
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "group-head" },
            });
            /** @type {__VLS_StyleScopedClasses['group-head']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.span)({
                ...{ class: "group-rule" },
            });
            /** @type {__VLS_StyleScopedClasses['group-rule']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.h2, __VLS_intrinsics.h2)({});
            __VLS_asFunctionalElement1(__VLS_intrinsics.span, __VLS_intrinsics.span)({
                ...{ class: "group-note" },
            });
            /** @type {__VLS_StyleScopedClasses['group-note']} */ ;
            __VLS_asFunctionalElement1(__VLS_intrinsics.div, __VLS_intrinsics.div)({
                ...{ class: "seat-grid officials" },
            });
            /** @type {__VLS_StyleScopedClasses['seat-grid']} */ ;
            /** @type {__VLS_StyleScopedClasses['officials']} */ ;
            const __VLS_11 = __VLS_tryAsConstant((officialsFiltered.value));
            for (const [seat] of __VLS_vFor(__VLS_nonNull(__VLS_11))) {
                const __VLS_12 = SeatCard;
                // @ts-ignore
                const __VLS_13 = __VLS_asFunctionalComponent1(__VLS_12, new {}({
                    // @ts-ignore
                    key: (seat.id),
                    // @ts-ignore
                    seat: (seat),
                    // @ts-ignore
                    official: true,
                }));
                const __VLS_14 = __VLS_13({
                    key: (seat.id),
                    seat: (seat),
                    official: true,
                }, ...__VLS_functionalComponentArgsRest(__VLS_13));
                // @ts-ignore
                [officialsFiltered, officialsFiltered,];
            }
        }
    }
    // @ts-ignore
    [];
    return {};
};
void [__VLS_template];
const __VLS_export = (await import('vue')).defineComponent({});
export default {};
