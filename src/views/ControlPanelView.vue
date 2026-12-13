<template>
  <div class="shell">
    <aside class="rail" :class="{ collapsed }">
      <div class="brand">
        <template v-if="!collapsed">
          <div class="brand-name display">PKMUN</div>
          <div class="brand-sub">通用会议主持</div>
        </template>
        <span v-else class="brand-mark display">M</span>
      </div>

      <GroupNav class="rail-nav" />

      <SaveStatusBar v-if="!collapsed" />
    </aside>

    <div class="work">
      <header class="topbar">
        <div class="topbar-context">
          <div class="committee">{{ conference.state.committee || '未命名委员会' }}</div>
          <div class="session">
            {{ conference.state.session || '未填写会期' }}
            <span v-if="conference.state.topic"> · {{ conference.state.topic }}</span>
          </div>
        </div>
        <MainScreenControls />
      </header>

      <main class="canvas">
        <div class="canvas-inner">
          <RouterView v-slot="{ Component }">
            <Transition name="view" mode="out-in">
              <component :is="Component" />
            </Transition>
          </RouterView>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { useMessage } from 'naive-ui'
import GroupNav from '@/components/GroupNav.vue'
import SaveStatusBar from '@/components/SaveStatusBar.vue'
import MainScreenControls from '@/components/MainScreenControls.vue'
import { useConferenceStore } from '@/stores/useConferenceStore'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { useSyncStore } from '@/stores/useSyncStore'
import { isGatedRoute } from '@/router/gate'

const conference = useConferenceStore()
const seats = useSeatsStore()
const sync = useSyncStore()
const message = useMessage()
const route = useRoute()
const router = useRouter()
const collapsed = ref(false)

function updateCollapsed(): void {
  collapsed.value = window.innerWidth <= 900
}

onMounted(() => {
  updateCollapsed()
  window.addEventListener('resize', updateCollapsed)
  sync.broadcastView(route.path)
})
onUnmounted(() => window.removeEventListener('resize', updateCollapsed))

watch(
  () => route.path,
  (p, prev) => {
    sync.broadcastView(p)
    /*
     * 离开「文件表决」页时收回主屏看板。
     * 主屏的投票/点名看板只认 boardStage 一个开关，若控制台切到点名、辩论、
     * 计时等页面而不清理它，主屏会一直卡在投票界面上。
     */
    if (prev && prev.startsWith('/draft') && !p.startsWith('/draft')) {
      useDraftStore().setBoardStage(null)
    }
  }
)

// 未完成点名时，禁止进入会议控制各页
watch(
  () => [route.path, seats.rollcallDone, conference.hydrated] as const,
  ([path, done, hydrated]) => {
    if (!hydrated) return
    if (isGatedRoute(path) && !done) {
      router.replace('/rollcall')
      message.warning('请先完成点名签到，才能进行后续会议控制')
    }
  },
  { immediate: true }
)
</script>

<style scoped>
.shell {
  display: flex;
  /*
   * 用 dvh 而不是 vh：
   * 浏览器缩放（Ctrl +/-）或移动端地址栏收起时，vh 不会跟着变，
   * 而内容会变大 —— 结果就是内容被裁在固定高度里、滚不到底。
   * dvh 跟随实际可视高度；min-height 兜底防止内容被压扁。
   */
  height: 100dvh;
  min-height: 0;
  background: var(--surface-page);
}

/* ---------- 侧栏：纯色深石墨，不用渐变与发光边 ---------- */
.rail {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 248px;
  padding: 20px 12px 16px;
  /* 侧栏自身也要能滚：缩放后导航项可能超出高度 */
  overflow-y: auto;
  min-height: 0;
  background: var(--surface-deep);
  border-right: 1px solid rgba(233, 237, 241, 0.07);
  transition: width 200ms var(--ease);
}
.rail.collapsed {
  width: 64px;
  padding-inline: 8px;
}

.brand {
  padding: 0 8px 16px;
  margin-bottom: 16px;
  border-bottom: 1px solid rgba(233, 237, 241, 0.09);
}
.brand-name {
  font-size: 17px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0.14em;
  color: #fff;
}
.brand-sub {
  margin-top: 6px;
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--text-inverse-muted);
}
.brand-mark {
  display: block;
  font-size: 17px;
  text-align: center;
  color: #fff;
}

.rail-nav {
  flex: 1;
}

/* ---------- 工作区 ---------- */
.work {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  /* 让 .canvas 能正确计算剩余高度（否则内容溢出时不会滚） */
  min-height: 0;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  gap: 16px;
  height: 60px;
  padding: 0 24px;
  background: var(--surface-card);
  border-bottom: 1px solid var(--hairline);
}
.topbar-context {
  min-width: 0;
}
.committee {
  font-size: 14.5px;
  font-weight: 500;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.session {
  margin-top: 1px;
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.canvas {
  /*
   * min-height: 0 是 flex 子项能滚动的必要条件：
   * 默认 min-height:auto 会让它被内容撑高，overflow 失效，
   * 表现为「滑到一半就滑不动了」。
   */
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  /*
   * 底部留白加大：高缩放下最后一行的按钮容易被裁在视口外，
   * 用 clamp 让留白随视口高度自适应。
   */
  padding: 24px 24px clamp(72px, 10vh, 120px);
  scroll-behavior: smooth;
  /* 缩放后仍能滚到底部，留出安全余量 */
  overscroll-behavior: contain;
}
.canvas-inner {
  max-width: 1280px;
  margin: 0 auto;
  /*
   * 底部安全区：高缩放（200%+）时最后一行按钮容易贴到视口边缘，
   * 这里按视口高度补一段留白，保证「滑到底能完整看到最后一个按钮」。
   */
  padding-bottom: clamp(24px, 6vh, 64px);
}

.view-enter-active,
.view-leave-active {
  transition: opacity 160ms var(--ease), transform 160ms var(--ease);
}
.view-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.view-leave-to {
  opacity: 0;
}
</style>

