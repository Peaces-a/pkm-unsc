<template>
  <div class="login-root">
    <WaitAmbience :active="true" :strong="true" />

    <form class="login-card" @submit.prevent="onSubmit">
      <div class="logo-wrap">
        <img class="logo-img" :src="logoUrl" alt="" draggable="false" />
      </div>
      <h1 class="login-title">PKMUN</h1>
      <p class="login-sub">通用会议主持系统</p>

      <label class="field">
        <span class="field-label">账号</span>
        <input
          v-model="username"
          class="field-input"
          type="text"
          autocomplete="username"
          placeholder="请输入账号"
          :disabled="busy"
        />
      </label>

      <label class="field">
        <span class="field-label">密码</span>
        <input
          v-model="password"
          class="field-input"
          type="password"
          autocomplete="current-password"
          placeholder="请输入密码"
          :disabled="busy"
        />
      </label>

      <p v-if="error" class="login-error">{{ error }}</p>
      <p v-if="locked" class="login-error">尝试次数过多，请 {{ lockLeft }} 秒后再试</p>

      <button class="login-btn" type="submit" :disabled="busy || locked">
        {{ busy ? '正在验证…' : '登 录' }}
      </button>

      <p class="login-foot">
        {{ offlineHint || '登录信息由云端校验，离线时凭本地凭证可继续使用 10 小时' }}
      </p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import logoUrl from '@/assets/logo.jpg'
import WaitAmbience from '@/components/WaitAmbience.vue'
import { useAuthStore } from '@/stores/useAuthStore'

const auth = useAuthStore()

const username = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

/* ---------- 输错锁定：5 次失败锁 60 秒 ---------- */
const FAIL_KEY = 'pkm-login-fail'
const fails = ref(0)
const lockUntil = ref(0)
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | null = null

const locked = computed(() => lockUntil.value > now.value)
const lockLeft = computed(() => Math.max(0, Math.ceil((lockUntil.value - now.value) / 1000)))
const offlineHint = computed(() =>
  auth.offline ? '当前网络不可用，正在使用本地凭证（10 小时内有效）' : ''
)

onMounted(() => {
  try {
    const raw = localStorage.getItem(FAIL_KEY)
    if (raw) {
      const s = JSON.parse(raw) as { n: number; until: number }
      fails.value = s.n ?? 0
      lockUntil.value = s.until ?? 0
    }
  } catch {
    /* ignore */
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
    /* ignore */
  }
}

function clearFail(): void {
  fails.value = 0
  lockUntil.value = 0
  try {
    localStorage.removeItem(FAIL_KEY)
  } catch {
    /* ignore */
  }
}

async function onSubmit(): Promise<void> {
  if (busy.value || locked.value) return
  error.value = ''
  if (!username.value.trim() || !password.value) {
    error.value = '请输入账号和密码'
    return
  }

  busy.value = true
  try {
    const r = await auth.login(username.value.trim(), password.value)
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
.login-root {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--stage-deep, #101216);
  overflow-y: auto;
  padding: 24px;
}

.login-card {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
  width: min(380px, 100%);
  padding: 36px 32px 28px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  backdrop-filter: blur(8px);
}

/* logo 用 screen 混合去黑底：不能给容器加 transform / isolation */
.logo-wrap {
  width: 108px;
  height: 108px;
  margin: 0 auto 4px;
  overflow: hidden;
}
.logo-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: invert(1);
  mix-blend-mode: screen;
}

.login-title {
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 24px;
  font-weight: 500;
  letter-spacing: 0.18em;
  text-align: center;
  color: #f0eeea;
}
.login-sub {
  margin: 0 0 8px;
  font-size: 12px;
  letter-spacing: 0.1em;
  text-align: center;
  color: #8b8883;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field-label {
  font-size: 12px;
  color: #8b8883;
}
.field-input {
  height: 40px;
  padding: 0 12px;
  font-family: inherit;
  font-size: 14px;
  color: #f0eeea;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  outline: none;
  transition: border-color 150ms ease, background-color 150ms ease;
}
.field-input:focus {
  border-color: rgba(201, 164, 105, 0.6);
  background: rgba(201, 164, 105, 0.06);
}
.field-input:disabled {
  opacity: 0.5;
}

.login-error {
  margin: 0;
  font-size: 12.5px;
  color: #d9696b;
}

.login-btn {
  height: 42px;
  margin-top: 6px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.24em;
  text-indent: 0.24em;
  color: #1a1c1f;
  background: #c9a469;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 150ms ease, transform 100ms ease;
}
.login-btn:hover:not(:disabled) {
  background: #d8b47a;
}
.login-btn:active:not(:disabled) {
  transform: translateY(1px);
}
.login-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.login-foot {
  margin: 4px 0 0;
  font-size: 11.5px;
  line-height: 1.6;
  text-align: center;
  color: #6c6862;
}
</style>
