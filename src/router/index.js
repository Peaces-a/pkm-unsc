import { createRouter, createWebHashHistory } from 'vue-router';
import ControlPanelView from '@/views/ControlPanelView.vue';
import { isUnsc } from '@/core/mode';
const routes = [
    { path: '/', redirect: '/control/rollcall' },
    /*
     * 登录页与账号管理页不在控制台布局内：
     * 登录页需要独占全屏，管理页虽然挂在控制台里更顺手，
     * 但它依赖云端接口，独立成页更容易在未登录时拦截。
     */
    {
        path: '/login',
        name: 'login',
        component: () => import('@/views/LoginView.vue'),
    },
    {
        path: '/control',
        component: ControlPanelView,
        children: [
            { path: '', redirect: '/control/rollcall' },
            {
                path: 'setup',
                name: 'setup',
                alias: '/setup',
                component: () => import('@/views/SetupView.vue'),
            },
            {
                path: 'data',
                name: 'data',
                alias: '/data',
                component: () => import('@/views/DataManageView.vue'),
            },
            {
                path: 'rollcall',
                name: 'rollcall',
                alias: '/rollcall',
                component: () => import('@/views/RollCallView.vue'),
            },
            {
                path: 'gsl',
                name: 'gsl',
                alias: '/gsl',
                component: () => import('@/views/GslView.vue'),
            },
            {
                path: 'mod',
                name: 'mod',
                alias: '/mod',
                component: () => import('@/views/ModView.vue'),
            },
            {
                path: 'unmod',
                name: 'unmod',
                alias: '/unmod',
                component: () => import('@/views/UnmodView.vue'),
            },
            /*
             * 「动议与表决」只在安理会模式存在。
             *
             * 通用模式下必须真正 redirect 到 /draft，不能只是「渲染成 DraftView」：
             * 那样 URL 会停在 /motion，而页面内容是文件表决 ——
             * 地址与实际内容对不上，侧栏也高亮不到任何项（active 落到「副屏幕 / 控制台」），
             * 刷新后会再次落到这个不一致状态。
             */
            ...(isUnsc()
                ? [
                    {
                        path: 'motion',
                        name: 'motion',
                        alias: '/motion',
                        component: () => import('@/views/MotionView.vue'),
                    },
                ]
                : [{ path: 'motion', name: 'motion', alias: '/motion', redirect: '/draft' }]),
            { path: 'draft',
                name: 'draft',
                alias: '/draft',
                component: () => import('@/views/DraftView.vue'),
            },
            {
                path: 'timer',
                name: 'timer',
                alias: '/timer',
                component: () => import('@/views/TimerView.vue'),
            },
            {
                path: 'minutes',
                name: 'minutes',
                alias: '/minutes',
                component: () => import('@/views/MinutesView.vue'),
            },
            /*
             * 账号管理放在控制台布局内：
             * 它是「设置类」页面，与席位、数据管理同级，
             * 独立成页会丢掉侧栏，用户离开后无处可去。
             */
            {
                path: 'admin',
                name: 'admin',
                alias: '/admin',
                component: () => import('@/views/AdminView.vue'),
            },
        ],
    },
    {
        path: '/main',
        name: 'main',
        alias: '/main-screen',
        component: () => import('@/views/MainScreenView.vue'),
    },
    {
        path: '/scripts',
        name: 'scripts',
        component: () => import('@/views/ScriptsView.vue'),
    },
    {
        path: '/game',
        name: 'game',
        component: () => import('@/views/DinoGameView.vue'),
    },
    {
        path: '/game/2048',
        name: 'game-2048',
        component: () => import('@/views/Game2048View.vue'),
    },
    {
        path: '/thanks',
        name: 'thanks',
        component: () => import('@/views/ThanksView.vue'),
    },
    { path: '/:pathMatch(.*)*', redirect: '/control/rollcall' },
];
const router = createRouter({
    history: createWebHashHistory(),
    routes,
});
export default router;
