<template>
  <Transition name="splash-fade">
    <div
      v-if="open"
      class="splash-root"
      :class="{ interactive, waiting: !interactive }"

    >
      <WaitAmbience :active="!interactive" :strong="!interactive" />

      <div class="splash-main">
        <!-- 标志（用户提供素材；黑底反相后以 screen 混合去掉白底） -->
        <div class="logo-wrap">
          <img class="logo-img" :src="logoUrl" alt="PKMUN 标志" draggable="false" />
        </div>

        <h1 class="splash-title">通用会议主持系统</h1>
        <div class="splash-sub">PKMUN</div>

        <!-- 会议模式选择：两种模式共用同一套代码，差别只在议事规则 -->
        <div v-if="interactive && pickerShown" class="mode-pick" @click.stop>
          <!--
            紧凑模式按钮：只显示模式名。
            规则介绍放到悬停浮层里 —— 平时保持克制，
            鼠标移上去才"透视"出完整规则。
          -->
          <div
            v-for="m in MODE_LIST"
            :key="m.key"
            class="mode-item"
            @mouseenter="hoverMode = m.key"
            @mouseleave="hoverMode = null"
          >
            <button
              class="mode-btn"
              :class="{ on: picked === m.key }"
              type="button"
              @click="pick(m.key)"
            >
              {{ m.title }}
            </button>

            <!-- 悬停透视：圆形浮层从按钮上方展开，显示规则 -->
            <Transition name="peek">
              <div v-if="hoverMode === m.key" class="mode-peek" role="tooltip">
                <div class="peek-sub">{{ m.subtitle }}</div>
                <ul class="peek-feats">
                  <li v-for="f in m.features" :key="f">{{ f }}</li>
                </ul>
              </div>
            </Transition>
          </div>
        </div>

        <button v-if="interactive" class="splash-enter" @click.stop="onEnter">
          进 入 平 台
        </button>
        <div v-else class="splash-wait">
          <span class="dot"></span>
          等 待 控 制 台 进 入 系 统
        </div>
      </div>

      <div class="splash-foot">
        <div class="foot-thanks">
          <span class="rule"></span>
          <span class="thanks-label">特别鸣谢</span>
          <span class="rule"></span>
        </div>
        <a
          class="thanks-name"
          href="https://www.ssnur.com/"
          target="_blank"
          rel="noopener noreferrer"
          title="https://www.ssnur.com/"
          @click.stop
        >
          韩天麒 · 北京信息科技大学
        </a>
        <p class="foot-notice">
          声明：本系统源自模联安理会会场的实践经验，现已发展为通用会议主持工具。仅用于非商业性行为，使用需遵守国家法规，违者自行承担后果。
        </p>
      </div>

      <p v-if="interactive" class="splash-skip">请选择会议模式后点击「进入平台」</p>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { AUTO_ENTER_KEY, MODE_LIST, readModeOrNull, writeMode, type MeetingMode } from '@/core/mode'
import logoUrl from '@/assets/logo.jpg'
import WaitAmbience from '@/components/WaitAmbience.vue'
import { useMessage } from 'naive-ui'


const props = withDefaults(defineProps<{ open: boolean; interactive?: boolean }>(), {
  interactive: true,
})
const emit = defineEmits<{ enter: [] }>()
const message = useMessage()

/* ---------------- 会议模式 ---------------- */
/**
 * 已选模式。
 *
 * 重置会议后 localStorage 里的模式会被清空，
 * 此时用 null 表示"还没选"，开屏页不预选任何一项，
 * 强制主席明确选择 —— 否则会默认沿用上一次的模式，
 * 看起来像"重置没生效，还停在通用模式"。
 */
const picked = ref<MeetingMode | null>(readModeOrNull())

/** 当前悬停的模式（null = 无）；用于显示规则浮层 */
const hoverMode = ref<MeetingMode | null>(null)

/**
 * 本页面加载时的模式快照。
 *
 * 必须在这里记，而不是在 onEnter 里读 readMode()：
 * pick() 会在点击卡片时立刻 writeMode()，等点「进入平台」时
 * localStorage 已经是新值，用 readMode() 比较永远相等，reload 就永不触发。
 */
const modeAtLoad = readModeOrNull()

function pick(m: MeetingMode): void {
  picked.value = m
  writeMode(m)
}

/**
 * 模式选择的出现时机。
 *
 * 开屏先播 logo 淡入与标题升起，等它们基本落定后再弹出模式卡片，
 * 避免所有元素同时涌出、视觉上互相抢。
 */
const pickerShown = ref(false)
let pickerTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => props.open,
  (v) => {
    if (pickerTimer) {
      clearTimeout(pickerTimer)
      pickerTimer = null
    }
    if (v && props.interactive) {
      pickerShown.value = false
      pickerTimer = setTimeout(() => {
        pickerShown.value = true
      }, 1000)
    } else {
      pickerShown.value = false
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  if (pickerTimer) clearTimeout(pickerTimer)
})

/** 进入平台：写入模式后交给父组件 */
function onEnter(): void {
  if (!picked.value) {
    message.warning('请先选择会议模式')
    return
  }
  writeMode(picked.value)

  /*
   * 模式变化 → 重新加载页面。
   *
   * 导航项、/motion 路由、表决规则都在模块初始化时按模式确定，
   * 不重载的话会残留上一个模式的界面（例如通用模式下仍显示「动议与表决」，
   * 点进去落到 /motion 却渲染 DraftView，看起来像「点动议变成了文件表决」）。
   *
   * 关键：先置一个「重载后自动进入」的标记。
   * 否则 reload 完成后又回到开屏选择页，用户会看到界面闪一下再落回选择界面
   * —— 看起来像点击没生效。App 会读这个标记，重载后直接跳过开屏。
   */
  if (modeAtLoad !== picked.value) {
    try {
      sessionStorage.setItem(AUTO_ENTER_KEY, '1')
    } catch {
      /* 隐私模式忽略 */
    }
    window.location.reload()
    return
  }
  emit('enter')
}

/* ---------------- 交互 ---------------- */

/*
 * 不再提供「点任意处 / Esc 进入」：
 * 开屏页要选择会议模式，误触进入会带着错误的模式启动，
 * 且模式变化会触发整页重载，体验很差。
 * 现在只能点「进入平台」按钮。
 */

</script>

<style scoped>
.splash-root {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: center;
  /*
   * 主体用 flex:1 占满剩余高度并内部居中，页脚自然落到最底部。
   * 比 space-between 更稳：内容多时主体自己撑开，不会把 logo 顶到画面顶端；
   * 内容少时也能保证整体居中。
   */
  justify-content: center;
  gap: 0;
  padding: 24px 0 20px;
  background: var(--surface-deep);
  user-select: none;
  overflow-y: auto;
  overflow-x: hidden;
}

.splash-root.waiting {
  justify-content: center;
  gap: 0;
}
.splash-root.waiting .splash-main {
  flex: 1 1 auto;
  /*
   * 用 padding 而不是 transform 做视觉居中：
   * transform 会创建层叠上下文，使内部 logo 的 mix-blend-mode: screen 失效，
   * 反相后的黑底就会直接显示出来（主屏尤其明显）。
   */
  padding-bottom: clamp(40px, 7vh, 76px);
}
.splash-root.waiting .splash-foot {
  position: absolute;
  left: 0;
  right: 0;
  bottom: clamp(24px, 4.5vh, 48px);
  width: auto;
  margin-top: 0;
}
.splash-root.interactive {
  /* 整块不再是点击区，光标保持默认；只有按钮显示 pointer */
  cursor: default;
}
.splash-glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 38%, rgba(255, 255, 255, 0.07), rgba(11, 12, 13, 0) 58%);
  pointer-events: none;
}

.splash-main {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 0 24px;
  /* 占满剩余高度并内部垂直居中，logo 自然落在画面中部 */
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
}

/* ---------- 文字 ---------- */
/* ---------- 标志 ---------- */
.logo-wrap {
  position: relative;
  /* 原图四周有留白，容器尺寸已按放大后的观感设定 */
  width: clamp(276px, 46vh, 396px);
  height: clamp(276px, 46vh, 396px);
  overflow: hidden;
  margin-bottom: clamp(-44px, -7vh, -26px);
  /*
   * 不要给这里加 background / isolation / transform：
   * logo 用 mix-blend-mode: screen 把反相后的黑底滤掉，
   * 任何创建层叠上下文的属性（isolation、filter、transform、opacity<1）
   * 都会让 screen 只在容器内部混合，黑底就会固定显示出来。
   */
}
.logo-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
  /*
   * 原图为「黑标 + 白底」：invert 后变「白标 + 黑底」，
   * 再用 screen 混合把黑底滤掉（screen 中黑色等于透明）。
   *
   * 注意：这里绝对不能加 transform / filter / will-change / opacity<1，
   * 它们都会创建层叠上下文，使 screen 只在元素自身层内混合，
   * 结果就是反相后的黑底原样显示（主屏上那块黑方块）。
   * 缩放改由容器尺寸控制。
   */
  filter: invert(1);
  mix-blend-mode: screen;
  opacity: 0;
  animation: logo-fade 0.85s ease-out 0.1s forwards;
}
@keyframes logo-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.splash-title {
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: clamp(24px, 4vw, 46px);
  font-weight: 500;
  letter-spacing: 0.1em;
  line-height: 1.25;
  color: #eef1f5;
  opacity: 0;
  transform: translateY(14px);
  animation: rise 0.85s cubic-bezier(0.4, 0, 0.2, 1) 0.45s forwards;
}
.splash-sub {
  margin-top: clamp(10px, 1.6vh, 18px);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(12px, 1.4vw, 15px);
  font-weight: 500;
  letter-spacing: 0.5em;
  text-indent: 0.5em;
  color: var(--text-inverse-muted);
  opacity: 0;
  transform: translateY(10px);
  animation: rise 0.85s cubic-bezier(0.4, 0, 0.2, 1) 0.65s forwards;
}

.splash-enter {
  margin-top: clamp(26px, 5vh, 48px);
  padding: 14px 44px;
  font-family: Georgia, 'Songti SC', serif;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.4em;
  text-indent: 0.4em;
  color: #eae5db;
  background: transparent;
  border: 1px solid rgba(233, 228, 216, 0.42);
  border-radius: 2px;
  cursor: pointer;
  opacity: 0;
  transform: translateY(12px);
  animation: rise 0.85s cubic-bezier(0.4, 0, 0.2, 1) 1.32s forwards;
  transition:
    background 0.25s ease,
    border-color 0.25s ease,
    box-shadow 0.25s ease,
    color 0.25s ease;
}
.splash-enter:hover {
  background: rgba(233, 228, 216, 0.08);
  border-color: rgba(233, 228, 216, 0.9);
  color: #fff;
  box-shadow: 0 0 0 1px rgba(233, 228, 216, 0.08), 0 10px 34px -12px rgba(233, 228, 216, 0.35);
}
.splash-enter:active {
  transform: translateY(1px);
}

.splash-wait {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: clamp(26px, 5vh, 48px);
  font-size: 12.5px;
  letter-spacing: 0.32em;
  color: #7d786e;
  opacity: 0;
  animation: rise 0.85s cubic-bezier(0.4, 0, 0.2, 1) 1.55s forwards;
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(88, 165, 232, 0.95);
  animation: pulse 1.8s ease-in-out infinite;
}
@keyframes pulse {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes rise {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ---------- 底部 ---------- */
.splash-foot {
  position: relative;
  flex: 0 0 auto;
  width: 100%;
  /*
   * 与「进入平台」按钮保持明确间距。
   * 注意 padding 必须写成完整简写（或把 padding-top 放在 padding 之后），
   * 否则会被后面的 padding 覆盖掉 —— 之前就是这样导致间距始终为 0。
   */
  margin-top: clamp(28px, 4.5vh, 56px);
  padding: clamp(14px, 2vh, 24px) 32px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: 900px;
  margin: 0 auto;
  text-align: center;
  opacity: 0;
  animation: rise 0.95s ease-out 1.5s forwards;
}
.foot-thanks {
  display: flex;
  align-items: center;
  gap: 12px;
}
.thanks-label {
  font-size: 11px;
  letter-spacing: 0.42em;
  text-indent: 0.42em;
  color: rgba(88, 165, 232, 0.9);
}
.rule {
  width: 34px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(88, 165, 232, 0.6), transparent);
}
.thanks-name {
  font-family: Georgia, 'Songti SC', serif;
  font-size: clamp(14px, 1.7vw, 18px);
  letter-spacing: 0.16em;
  color: #cfc9bd;
  text-decoration: none;
  cursor: pointer;
  transition: color 0.2s ease;
}
.thanks-name:hover {
  color: #fff;
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 1px;
}
.foot-notice {
  margin: 6px 0 0;
  font-size: 12.5px;
  line-height: 1.9;
  letter-spacing: 0.02em;
  color: #6c6862;
}

.splash-skip {
  position: relative;
  flex: 0 0 auto;
  margin-top: 14px;
  text-align: center;
  font-size: 11px;
  letter-spacing: 0.2em;
  color: #4f4c47;
  opacity: 0;
  animation: rise 0.95s ease-out 1.7s forwards;
}

.splash-fade-leave-active {
  transition: opacity 0.65s ease;
}
.splash-fade-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .foot-notice {
    font-size: 11.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .logo-img {
    opacity: 1;
    transform: scale(2.1);
    filter: invert(1);
    animation: none;
  }
  .splash-title,
  .splash-sub,
  .splash-enter,
  .splash-wait,
  .splash-foot,
  .splash-skip {
    opacity: 1;
    transform: none;
    animation: none;
  }
}
/* ---------- 会议模式选择 ---------- */
.mode-pick {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin: 18px 0 4px;
  animation: picker-in 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes picker-in {
  from {
    opacity: 0;
    translate: 0 8px;
  }
  to {
    opacity: 1;
    translate: 0 0;
  }
}

/* 单个模式：按钮 + 悬停浮层的定位容器 */
.mode-item {
  position: relative;
  display: flex;
  justify-content: center;
}

/* 紧凑按钮：只放模式名，克制、不抢视觉 */
.mode-btn {
  min-width: 128px;
  padding: 9px 22px;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 14.5px;
  font-weight: 500;
  letter-spacing: 0.06em;
  color: #b9b6b0;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 999px;
  cursor: pointer;
  transition:
    color 160ms ease,
    border-color 160ms ease,
    background-color 160ms ease,
    box-shadow 200ms ease;
}
.mode-btn:hover {
  color: #f0eeea;
  border-color: rgba(201, 164, 105, 0.6);
  background: rgba(201, 164, 105, 0.08);
  /* 悬停时轻微发光，暗示"可透视" */
  box-shadow: 0 0 0 4px rgba(201, 164, 105, 0.08);
}
.mode-btn.on {
  color: #f4f1ea;
  border-color: #c9a469;
  background: rgba(201, 164, 105, 0.14);
  box-shadow: 0 0 0 4px rgba(201, 164, 105, 0.1);
}

/* 悬停浮层：圆形"透视窗"，从按钮上方展开 */
.mode-peek {
  position: absolute;
  bottom: calc(100% + 14px);
  left: 50%;
  translate: -50% 0;
  z-index: 20;
  width: 268px;
  padding: 18px 20px 16px;
  text-align: left;
  /*
   * 圆形轮廓 + 内部直角排版：用 clip-path 裁成圆角很大的"透镜"，
   * 视觉上像透过一个圆窗看到规则。
   */
  border-radius: 20px;
  background:
    radial-gradient(circle at 50% 0%, rgba(201, 164, 105, 0.14), transparent 62%),
    rgba(18, 20, 23, 0.97);
  border: 1px solid rgba(201, 164, 105, 0.28);
  box-shadow:
    0 20px 48px rgba(0, 0, 0, 0.55),
    0 0 0 1px rgba(201, 164, 105, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.05);
  pointer-events: none;
}
/* 指向按钮的小尖角 */
.mode-peek::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  translate: -50% 0;
  width: 10px;
  height: 10px;
  background: rgba(18, 20, 23, 0.97);
  border-right: 1px solid rgba(201, 164, 105, 0.28);
  border-bottom: 1px solid rgba(201, 164, 105, 0.28);
  rotate: 45deg;
  margin-top: -5px;
}

.peek-sub {
  font-size: 11.5px;
  letter-spacing: 0.06em;
  color: #8b8883;
  padding-bottom: 10px;
  margin-bottom: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.peek-feats {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.peek-feats li {
  position: relative;
  padding-left: 14px;
  font-size: 12.5px;
  line-height: 1.55;
  color: #c8c5bf;
}
.peek-feats li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.62em;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #c9a469;
}

/* 浮层出现：从按钮向上"透出" */
.peek-enter-active {
  transition: opacity 200ms ease, translate 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.peek-leave-active {
  transition: opacity 140ms ease, translate 140ms ease;
}
.peek-enter-from,
.peek-leave-to {
  opacity: 0;
  translate: -50% 6px;
}

@media (max-height: 760px) {
  .splash-root { padding: 16px 0 12px; gap: 10px; }
  .logo-wrap { margin-bottom: 10px; }
  .splash-title { font-size: clamp(22px, 3.4vw, 34px); }
  .splash-enter { margin-top: 18px; padding: 11px 34px; }
  .mode-pick { margin: 12px 0 2px; gap: 10px; }
  .mode-btn { min-width: 112px; padding: 8px 18px; font-size: 13.5px; }
  .mode-peek { width: 240px; padding: 14px 16px 12px; }
  .splash-foot { margin-top: 22px; padding-top: 12px; gap: 5px; }
  .foot-notice { font-size: 10.5px; }
}

@media (max-height: 620px) {
  .logo-wrap img { max-height: 96px; }
  .mode-peek { width: 220px; }
  .foot-notice { display: none; }
}

</style>