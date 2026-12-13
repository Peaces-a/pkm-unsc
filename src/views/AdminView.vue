<template>
  <section class="admin">
    <header class="admin-head">
      <div>
        <h1 class="admin-title">账号管理</h1>
        <p class="admin-note">管理可登录本系统的账号。修改立即生效，无需重新打包客户端。</p>
      </div>
      <button class="btn" type="button" @click="load" :disabled="loading">
        {{ loading ? '加载中…' : '刷新' }}
      </button>
    </header>

    <p v-if="error" class="admin-error">{{ error }}</p>

    <!-- 新建 / 重置密码 -->
    <div class="panel">
      <div class="panel-title">{{ editing ? '重置密码 / 修改角色' : '新建账号' }}</div>
      <div class="form-row">
        <label class="field-cell grow">
          <span class="field-label">用户名</span>
          <input
            v-model="form.username"
            class="field"
            :disabled="!!editing"
            placeholder="字母、数字、下划线（2-32 位）"
          />
        </label>
        <label class="field-cell">
          <span class="field-label">密码</span>
          <input v-model="form.password" class="field" type="password" placeholder="至少 6 位" />
        </label>
        <label class="field-cell role">
          <span class="field-label">角色</span>
          <select v-model="form.role" class="field">
            <option value="user">普通用户</option>
            <option value="admin">管理员</option>
          </select>
        </label>
        <button class="btn btn-primary" type="button" @click="onSave" :disabled="saving">
          {{ saving ? '保存中…' : editing ? '保存修改' : '创建账号' }}
        </button>
        <button v-if="editing" class="btn" type="button" @click="cancelEdit">取消</button>
      </div>
    </div>

    <!-- 账号列表 -->
    <div class="panel">
      <div class="panel-title">现有账号（{{ accounts.length }}）</div>
      <div v-if="accounts.length === 0" class="empty">还没有账号，先创建一个管理员账号</div>
      <div v-else class="acc-list">
        <div v-for="a in accounts" :key="a.username" class="acc-row" :class="{ off: a.disabled }">
          <span class="acc-name">{{ a.username }}</span>
          <span class="acc-role" :class="a.role">{{ a.role === 'admin' ? '管理员' : '普通用户' }}</span>
          <span class="acc-date">{{ fmt(a.created) }}</span>
          <span v-if="a.disabled" class="acc-off">已禁用</span>
          <span class="grow" />
          <button class="btn btn-sm" type="button" @click="startEdit(a)">重置密码</button>
          <button class="btn btn-sm" type="button" @click="toggleDisabled(a)">
            {{ a.disabled ? '启用' : '禁用' }}
          </button>
          <button class="btn btn-sm btn-danger" type="button" @click="onDelete(a)">删除</button>
        </div>
      </div>
    </div>

    <p class="admin-foot">
      提示：账号存在云端（Vercel KV），客户端只保存加密后的登录凭证。
      禁用账号后，该用户手里的旧凭证会立即失效。
    </p>
  </section>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import { useAuthStore, isElectron } from '@/stores/useAuthStore'

interface Acc {
  username: string
  role: 'admin' | 'user'
  created: number
  disabled: boolean
}

const auth = useAuthStore()
const message = useMessage()
const dialog = useDialog()

const accounts = ref<Acc[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const editing = ref<string | null>(null)

const form = reactive({ username: '', password: '', role: 'user' as 'admin' | 'user' })

const API_BASE = (): string => {
  const fromEnv = import.meta.env.VITE_API_BASE as string | undefined
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  return isElectron() ? 'https://pkm-unsc.vercel.app' : ''
}

function fmt(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('zh-CN')
  } catch {
    return '—'
  }
}

async function call(method: string, body?: unknown, query?: string): Promise<any> {
  const url = `${API_BASE()}/api/admin${query ?? ''}`
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${auth.token()}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error ?? `请求失败（${res.status}）`)
  return data
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const d = await call('GET')
    accounts.value = d.accounts ?? []
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
}

function startEdit(a: Acc): void {
  editing.value = a.username
  form.username = a.username
  form.password = ''
  form.role = a.role
}

function cancelEdit(): void {
  editing.value = null
  form.username = ''
  form.password = ''
  form.role = 'user'
}

async function onSave(): Promise<void> {
  saving.value = true
  error.value = ''
  try {
    const d = await call('POST', {
      username: form.username.trim(),
      password: form.password,
      role: form.role,
    })
    message.success(d.created ? '账号已创建' : '已更新')
    cancelEdit()
    await load()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '保存失败'
  } finally {
    saving.value = false
  }
}

async function toggleDisabled(a: Acc): Promise<void> {
  try {
    await call('PATCH', { username: a.username, disabled: !a.disabled })
    message.success(a.disabled ? '已启用' : '已禁用')
    await load()
  } catch (e) {
    message.error(e instanceof Error ? e.message : '操作失败')
  }
}

function onDelete(a: Acc): void {
  dialog.warning({
    title: '删除账号',
    content: `确定删除「${a.username}」吗？该账号将无法再登录。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await call('DELETE', undefined, `?username=${encodeURIComponent(a.username)}`)
        message.success('已删除')
        await load()
      } catch (e) {
        message.error(e instanceof Error ? e.message : '删除失败')
      }
    },
  })
}

onMounted(load)
</script>

<style scoped>
.admin {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.admin-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.admin-title {
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 22px;
  font-weight: 500;
}
.admin-note {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: var(--text-secondary);
}
.admin-error {
  margin: 0;
  padding: 10px 12px;
  font-size: 12.5px;
  color: var(--bad);
  background: var(--bad-wash);
  border: 1px solid rgba(157, 59, 59, 0.25);
  border-radius: 6px;
}
.form-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: flex-end;
}
.field-cell.role {
  flex: 0 0 130px;
}
.acc-list {
  display: flex;
  flex-direction: column;
}
.acc-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 2px;
  border-bottom: 1px solid var(--hairline);
}
.acc-row.off {
  opacity: 0.55;
}
.acc-name {
  min-width: 120px;
  font-size: 13.5px;
  font-weight: 500;
}
.acc-role {
  padding: 1px 7px;
  font-size: 11.5px;
  border-radius: 4px;
  border: 1px solid var(--hairline);
  color: var(--text-secondary);
}
.acc-role.admin {
  color: var(--brass-strong, #8a6a34);
  background: var(--brass-wash);
  border-color: rgba(138, 106, 52, 0.3);
}
.acc-date {
  font-size: 12px;
  color: var(--text-muted);
}
.acc-off {
  font-size: 11.5px;
  color: var(--bad);
}
.admin-foot {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-muted);
}
</style>
