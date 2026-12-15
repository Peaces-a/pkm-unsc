<template>
  <div class="gate">
    <form class="gate-form" @submit.prevent="onSubmit">
      <div class="gate-mark">
        <img class="gate-logo" :src="logoUrl" alt="" draggable="false" />
      </div>

      <h1 class="gate-title">PKMUN</h1>
      <p class="gate-sub">通用会议主持系统</p>

      <div class="gate-fields">
        <label class="gate-row">
          <span class="gate-label">账号</span>
          <input
            v-model="username"
            class="gate-input"
            type="text"
            autocomplete="username"
            spellcheck="false"
            :disabled="busy"
          />
        </label>

        <label class="gate-row">
          <span class="gate-label">密码</span>
          <input
            v-model="password"
            class="gate-input"
            type="password"
            autocomplete="current-password"
            :disabled="busy"
          />
        </label>
      </div>

      <p v-if="error" class="gate-msg gate-msg-error">{{ error }}</p>
      <p v-else-if="locked" class="gate-msg gate-msg-error">尝试次数过多，{{ lockLeft }} 秒后可再试</p>
      <p v-else-if="auth.offline" class="gate-msg">网络不可用，登录状态待验证；联网后会自动重试</p>

      <button class="gate-submit" type="submit" :disabled="busy || locked">
        {{ busy ? '正在校验' : '登 录' }}
      </button>

      <div class="gate-rule" />
      <p class="gate-foot">
        <span>凭证由云端校验</span>
        <span class="gate-dot" aria-hidden="true" />
        <span>{{ isDesktop ? '离线有效期 10 小时' : '网页版需联网验证' }}</span>
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import logoUrl from '@/assets/logo.jpg'
import { useAuthStore } from '@/stores/useAuthStore'
import { isElectron } from '@/core/api'

const auth = useAuthStore()
/** 桌面端登录成功后可有 10 小时离线有效期；网页版每次都需联网验证 */
const isDesktop = isElectron()

const username = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

/* 输错锁定：5 次失败锁 60 秒。计数落 localStorage，刷新不清零。 */
const FAIL_KEY = 'pkm-login-fail'
const fails = ref(0)
const lockUntil = ref(0)
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | null = null

const locked = computed(() => lockUntil.value > now.value)
const lockLeft = computed(() => Math.max(0, Math.ceil((lockUntil.value - now.value) / 1000)))

onMounted(() => {
  try {
    const raw = localStorage.getItem(FAIL_KEY)
    if (raw) {
      const s = JSON.parse(raw) as { n: number; until: number }
      fails.value = s.n ?? 0
      lockUntil.value = s.until ?? 0
    }
  } catch {
    /* 忽略损坏数据 */
  }
  tick = setInterval(() => (now.value = Date.now()), 500)
})

onUnmounted(() => {
  if (tick) clearInterval(tick)
})

function recordFail(): void {
  fails.value++
  if (fails.value >= 5) {
    lockUntil.value = Date.now() + 60_000
    fails.value = 0
  }
  try {
    localStorage.setItem(FAIL_KEY, JSON.stringify({ n: fails.value, until: lockUntil.value }))
  } catch {
    /* 隐私模式忽略 */
  }
}

function clearFail(): void {
  fails.value = 0
  lockUntil.value = 0
  try {
    localStorage.removeItem(FAIL_KEY)
  } catch {
    /* 忽略 */
  }
}

async function onSubmit(): Promise<void> {
  if (busy.value || locked.value) return
  error.value = ''

  const name = username.value.trim()
  if (!name || !password.value) {
    error.value = '请输入账号和密码'
    return
  }

  busy.value = true
  try {
    const r = await auth.login(name, password.value)
    if (r.ok) {
      clearFail()
      password.value = ''
      return
    }
    error.value = r.error ?? '登录失败'
    recordFail()
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
/*
 * 登录页：与开屏页同一套深色会场语言。
 * 不加卡片、不加玻璃模糊 —— 场内只有一块浮起的标牌，其余全部是空气。
 */
.gate {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--surface-deep);
  overflow-y: auto;
}

.gate-form {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  width: min(340px, 100%);
}

/* ---------- 标牌 ---------- */
.gate-mark {
  width: 84px;
  height: 84px;
  margin: 0 auto 20px;
  overflow: hidden;
}
.gate-logo {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  /* 反相 + screen 去掉图片黑底；容器不能加 transform，否则混合模式失效 */
  filter: invert(1);
  mix-blend-mode: screen;
}

.gate-title {
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 30px;
  font-weight: 500;
  letter-spacing: 0.22em;
  text-indent: 0.22em;
  line-height: 1.2;
  text-align: center;
  color: #eef1f5;
}

.gate-sub {
  margin: 8px 0 0;
  font-size: 12px;
  letter-spacing: 0.18em;
  text-indent: 0.18em;
  text-align: center;
  color: #6c6862;
}

/* ---------- 输入 ---------- */
.gate-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 36px;
}

.gate-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.gate-label {
  font-size: 11.5px;
  letter-spacing: 0.12em;
  color: #6c6862;
}

.gate-input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  font-family: inherit;
  font-size: 14px;
  color: #eae5db;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(233, 228, 216, 0.12);
  border-radius: 2px;
  outline: none;
  transition: border-color 160ms ease, background-color 160ms ease;
}
.gate-input:hover:not(:disabled) {
  border-color: rgba(233, 228, 216, 0.22);
}
.gate-input:focus {
  border-color: rgba(201, 164, 105, 0.7);
  background: rgba(201, 164, 105, 0.05);
}
.gate-input:disabled {
  opacity: 0.45;
}

/* ---------- 提示 ---------- */
.gate-msg {
  margin: 16px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #7d786e;
}
.gate-msg-error {
  color: #c47b7b;
}

/* ---------- 主按钮：与开屏页同一枚细描边徽记 ---------- */
.gate-submit {
  margin-top: 28px;
  padding: 13px 0;
  font-family: Georgia, 'Songti SC', serif;
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: 0.4em;
  text-indent: 0.4em;
  color: #eae5db;
  background: transparent;
  border: 1px solid rgba(233, 228, 216, 0.34);
  border-radius: 2px;
  cursor: pointer;
  transition: border-color 180ms ease, background-color 180ms ease, color 180ms ease;
}
.gate-submit:hover:not(:disabled) {
  color: #f4f1ea;
  border-color: rgba(201, 164, 105, 0.62);
  background: rgba(201, 164, 105, 0.07);
}
.gate-submit:active:not(:disabled) {
  translate: 0 1px;
}
.gate-submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* ---------- 页脚 ---------- */
.gate-rule {
  height: 1px;
  margin: 32px 0 16px;
  background: rgba(255, 255, 255, 0.07);
}

.gate-foot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: #4f4c47;
}
.gate-dot {
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: #4f4c47;
}

@media (max-height: 700px) {
  .gate-mark { width: 64px; height: 64px; margin-bottom: 16px; }
  .gate-title { font-size: 26px; }
  .gate-fields { margin-top: 28px; }
  .gate-submit { margin-top: 24px; }
  .gate-rule { margin: 24px 0 12px; }
}
</style>
