<template>
  <nav class="nav">
    <div v-for="group in groups" :key="group.key" class="nav-group">
      <button class="nav-group-head" type="button" @click="toggle(group.key)">
        <span>{{ group.label }}</span>
        <Icon name="chevron" :size="14" class="chev" :class="{ open: isOpen(group.key) }" />
      </button>
      <Transition name="group">
        <div v-show="isOpen(group.key)" class="nav-list">
          <RouterLink
            v-for="item in group.items"
            :key="item.route"
            :to="item.route"
            custom
            v-slot="{ navigate, isActive }"
          >
            <button
              class="nav-item"
              :class="{ active: isActive, locked: isLocked(item.route) }"
              type="button"
              @click="onItemClick(item, navigate)"
            >
              <Icon :name="item.icon" :size="16" class="nav-icon" />
              <span class="nav-label">{{ item.label }}</span>
              <Icon v-if="isLocked(item.route)" name="lock" :size="13" class="nav-lock" />
            </button>
          </RouterLink>
        </div>
      </Transition>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDialog, useMessage } from 'naive-ui'
import Icon from '@/components/Icon.vue'
import { buildNavGroups, groupKeyOf, type NavGroup, type NavItem } from '@/router/navGroups'
import { isGatedRoute } from '@/router/gate'
import { useSeatsStore } from '@/stores/useSeatsStore'
import { useDraftStore } from '@/stores/useDraftStore'
import { openAppWindow } from '@/core/utils'

const seats = useSeatsStore()
const message = useMessage()
const dialog = useDialog()

const props = defineProps<{ groups?: NavGroup[] }>()

/**
 * 实际渲染的导航分组。
 *
 * 不用 withDefaults 给默认值：Vue 会把对象/数组类型的默认值提升为
 * 编译期静态常量，导致「按模式生成」的函数只在模块加载时求值一次，
 * 切换模式后仍显示上一个模式的导航项（通用模式里冒出「动议与表决」）。
 * 这里用 computed 显式求值，每次渲染都读当前模式。
 */
const groups = computed(() => props.groups ?? buildNavGroups())

const route = useRoute()
const openKeys = ref<string[]>([])

function isOpen(key: string): boolean {
  return openKeys.value.includes(key)
}

function toggle(key: string): void {
  openKeys.value = isOpen(key) ? openKeys.value.filter((k) => k !== key) : [...openKeys.value, key]
}

function isLocked(path: string): boolean {
  return isGatedRoute(path) && !seats.rollcallDone
}

/**
 * 点击导航项。
 *
 * 文件表决是"会打断主屏"的页面（主屏会切到投票看板），
 * 为避免误触导致投影画面乱跳，进入前先弹确认框：
 *   确定 → 进入文件表决（先点名常任理事国，点名完成后才能投票）
 *   取消 → 留在当前页面，不做任何跳转
 */
function onItemClick(item: NavItem, navigate: () => void): void {
  /*
   * 锁定项直接拦住，不要 navigate()。
   * 否则会先跳进目标页、再被 ControlPanelView 的 gate 弹回点名页 ——
   * 主席看到的就是「点进去又弹回来」的闪回。
   */
  if (!item.newWindow && isLocked(item.route)) {
    message.warning('请先完成点名签到，再进入该页面')
    return
  }
  if (!item.newWindow) {
    if (item.route === '/draft') {
      confirmEnterDraft(navigate)
      return
    }
    navigate()
    return
  }
  const w = openAppWindow(item.route, undefined, item.target ?? '_blank')
  if (!w) message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试')
}

function confirmEnterDraft(navigate: () => void): void {
  const draft = useDraftStore()
  const d = draft.activeDraft
  if (!d) {
    navigate()
    return
  }
  const pendingP5 = !draft.p5RollcallDone
  dialog.warning({
    title: '进入文件表决',
    content: pendingP5
      ? `主屏将切换到「${d.name}」的常任理事国点名界面。\n点名完成后才能进入投票表决。\n\n是否继续？`
      : `主屏将切换到「${d.name}」的文件表决界面。\n\n是否继续？`,
    positiveText: pendingP5 ? '进入并开始点名' : '进入文件表决',
    negativeText: '取消',
    onPositiveClick: () => {
      if (pendingP5) {
        // 进入即开始点名：清掉旧结果，主屏切到点名看板
        draft.beginP5Rollcall()
      } else {
        draft.setBoardStage('p5')
      }
      navigate()
    },
    // 取消：不跳转，停留原页面
  })
}

/**
 * 路由变化时展开所属分组。
 *
 * 只做「确保当前组展开」，不再整体替换 openKeys：
 * 原先的 openKeys.value = [key] 会把用户刚手动展开的其他分组一并收起，
 * 点完一个菜单想接着点另一个，侧栏却自己收回去，看起来像点击被弹了回来。
 */
function syncWithRoute(): void {
  const key = groupKeyOf(route.path)
  if (key && !isOpen(key)) openKeys.value = [...openKeys.value, key]
}

onMounted(syncWithRoute)
watch(() => route.path, syncWithRoute)
</script>

<style scoped>
.nav {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.nav-group {
  display: flex;
  flex-direction: column;
}

/* 分组标题：小字、常规字重、正常字距，与下方条目贴得更近 */
.nav-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 0 8px 6px;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 400;
  letter-spacing: 0.02em;
  color: var(--text-inverse-muted);
  background: none;
  border: none;
  cursor: pointer;
  transition: color 140ms var(--ease);
}
.nav-group-head:hover {
  color: var(--text-inverse);
}
.chev {
  transition: transform 160ms var(--ease);
  opacity: 0.7;
}
.chev.open {
  transform: rotate(180deg);
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: hidden;
}

/* 条目：32px 高、图标一列、标签一行 */
.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 32px;
  padding: 0 8px;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 400;
  text-align: left;
  color: var(--text-inverse-muted);
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 140ms var(--ease), color 140ms var(--ease);
}
.nav-item:hover {
  color: var(--text-inverse);
  background: rgba(233, 237, 241, 0.06);
}
.nav-item.active {
  color: #fff;
  background: rgba(233, 237, 241, 0.1);
  box-shadow: inset 2px 0 0 var(--brass);
}
.nav-item.locked {
  color: rgba(151, 160, 170, 0.55);
}
.nav-icon {
  opacity: 0.85;
}
.nav-item.active .nav-icon {
  opacity: 1;
  color: var(--brass-bright, #c9a469);
}
.nav-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nav-lock {
  opacity: 0.6;
}

.group-enter-active,
.group-leave-active {
  transition: opacity 140ms var(--ease);
}
.group-enter-from,
.group-leave-to {
  opacity: 0;
}

@media (max-width: 900px) {
  .nav-label,
  .nav-group-head span {
    display: none;
  }
  .nav-item {
    justify-content: center;
    padding: 0;
  }
}
</style>
