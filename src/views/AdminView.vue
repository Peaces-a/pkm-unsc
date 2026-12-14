<template>
  <section class="admin">
    <!-- 页头：与系统其他页面同构（pkm-page-title + pkm-page-desc） -->
    <header class="admin-head">
      <div>
        <h1 class="pkm-page-title">账号管理</h1>
        <p class="pkm-page-desc">
          管理可登录本系统的账号。修改立即生效，无需重新打包客户端。
        </p>
      </div>
      <button class="btn" type="button" :disabled="loading" @click="load">
        {{ loading ? '读取中' : '刷新' }}
      </button>
    </header>

    <p v-if="error" class="admin-error">{{ error }}</p>

    <!-- 新建 / 重置 -->
    <div class="pkm-card">
      <div class="card-head">
        <h2 class="card-title">{{ editing ? '重置密码' : '新建账号' }}</h2>
        <span v-if="editing" class="card-hint">正在编辑 {{ editing }}</span>
      </div>

      <div class="form-row">
        <label class="cell cell-name">
          <span class="cell-label">用户名</span>
          <input
            v-model="form.username"
            class="field"
            :disabled="!!editing"
            placeholder="字母、数字、下划线（2-32 位）"
          />
        </label>
        <label class="cell cell-pwd">
          <span class="cell-label">密码</span>
          <input v-model="form.password" class="field" type="password" placeholder="至少 6 位" />
        </label>
        <label class="cell cell-role">
          <span class="cell-label">角色</span>
          <select v-model="form.role" class="field">
            <option value="user">普通用户</option>
            <option value="admin">管理员</option>
          </select>
        </label>
      </div>

      <div class="form-actions">
        <button class="btn btn-primary" type="button" :disabled="saving" @click="onSave">
          {{ saving ? '保存中' : editing ? '保存修改' : '创建账号' }}
        </button>
        <button v-if="editing" class="btn" type="button" @click="cancelEdit">取消</button>
      </div>
    </div>

    <!-- 账号列表 -->
    <div class="pkm-card">
      <div class="card-head">
        <h2 class="card-title">现有账号</h2>
        <span class="card-count">{{ accounts.length }}</span>
      </div>

      <p v-if="accounts.length === 0" class="empty">
        还没有账号。先创建一个管理员账号，再用它管理其他账号。
      </p>

      <ul v-else class="acc-list">
        <li
          v-for="a in accounts"
          :key="a.username"
          class="acc-row"
          :class="{ admin: a.role === 'admin', off: a.disabled }"
        >
          <span class="acc-name">{{ a.username }}</span>
          <span class="acc-role">{{ a.role === 'admin' ? '管理员' : '普通用户' }}</span>
          <span v-if="a.protected" class="acc-guard" title="受保护账号，不可删除或停用">受保护</span>
          <span class="acc-date">{{ fmt(a.created) }}</span>
          <span v-if="a.disabled" class="acc-off">已停用</span>
          <span class="grow" />

          <button class="btn btn-sm" type="button" @click="startEdit(a)">重置密码</button>
          <button
            class="btn btn-sm"
            type="button"
            :disabled="a.protected && !a.disabled"
            :title="a.protected ? '受保护账号不可停用' : ''"
            @click="toggleDisabled(a)"
          >
            {{ a.disabled ? '启用' : '停用' }}
          </button>
          <button
            class="btn btn-sm btn-danger"
            type="button"
            :disabled="a.protected"
            :title="a.protected ? '受保护账号不可删除' : ''"
            @click="onDelete(a)"
          >
            删除
          </button>
        </li>
      </ul>
    </div>

    <p class="admin-foot">
      账号保存在云端，客户端只保存加密后的登录凭证。停用账号后，该用户手里的旧凭证会立即失效。
    </p>
  </section>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import { useAuthStore } from '@/stores/useAuthStore'
import { apiUrl } from '@/core/api'

interface Acc {
  username: string
  role: 'admin' | 'user'
  created: number
  disabled: boolean
  /** 受保护账号：不可删除、不可停用、不可降级 */
  protected?: boolean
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

/** 日期统一成「2026 年 12 月 13 日」，与会议纪要的写法一致 */
function fmt(ts: number): string {
  try {
    const d = new Date(ts)
    return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
  } catch {
    return '—'
  }
}

async function call(method: string, body?: unknown, query?: string): Promise<any> {
  const url = apiUrl('/api/admin') + (query ?? '')
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${auth.token()}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) await auth.logout()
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
    error.value = e instanceof Error ? e.message : '读取失败'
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
    message.success(d.created ? '账号已创建' : '已保存')
    cancelEdit()
    if (d.username === auth.user?.username) await auth.logout()
    else await load()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '保存失败'
  } finally {
    saving.value = false
  }
}

async function toggleDisabled(a: Acc): Promise<void> {
  try {
    await call('PATCH', { username: a.username, disabled: !a.disabled })
    message.success(a.disabled ? '已启用' : '已停用')
    await load()
  } catch (e) {
    message.error(e instanceof Error ? e.message : '操作失败')
  }
}

function onDelete(a: Acc): void {
  dialog.warning({
    title: '删除账号',
    content: `删除后「${a.username}」将无法登录，此操作不可撤销。`,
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
}

/* ---------- 页头 ---------- */
.admin-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 20px;
}

.admin-error {
  margin: 0 0 12px;
  padding: 10px 12px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--bad);
  background: var(--bad-wash);
  border: 1px solid rgba(157, 59, 59, 0.25);
  border-radius: var(--radius-control);
}

/* ---------- 卡片头 ---------- */
.card-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--hairline);
}

.card-title {
  margin: 0;
  font-family: 'Noto Serif SC', 'Songti SC', Georgia, serif;
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
}

.card-hint {
  font-size: 12px;
  color: var(--text-muted);
}

.card-count {
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

/* ---------- 表单 ---------- */
.form-row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) 132px;
  gap: 12px;
}

.cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.cell-label {
  font-size: 11.5px;
  letter-spacing: 0.04em;
  color: var(--text-muted);
}

.form-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

/* ---------- 账号列表 ---------- */
.acc-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.acc-row {
  position: relative;
  display: flex;
  /* 显式声明方向：全局存在 .admin 相关的 column 规则，
     不加这一行时 .acc-row.admin 会继承到 column，整行塌成竖排 */
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding-left: 14px;
  border-bottom: 1px solid var(--hairline);
}
.acc-row:last-child {
  border-bottom: none;
}
.acc-row.off {
  opacity: 0.5;
}

/* 撑开中间空隙，把操作按钮推到右侧 */
.acc-row .grow {
  flex: 1 1 auto;
}

/*
 * 签名细节：每行左侧一道 2px 竖线。
 * admin 用黄铜，普通用户用中性灰 —— 与侧栏选中态同一套语言，
 * 扫一眼就能看出谁是管理员。
 *
 * 用绝对定位而不是 flex 子项：flex 里的 stretch 会把行高撑开，
 * 换行时整行会塌成竖排。
 */
.acc-row::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10px;
  bottom: 10px;
  width: 2px;
  border-radius: 1px;
  background: var(--hairline-strong);
}
.acc-row.admin::before {
  background: var(--brass);
}

.acc-name {
  min-width: 132px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.acc-role {
  min-width: 62px;
  font-size: 12px;
  color: var(--text-secondary);
}
.acc-row.admin .acc-role {
  color: var(--brass-strong);
  font-weight: 500;
}

.acc-date {
  min-width: 128px;
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.acc-off {
  font-size: 11.5px;
  color: var(--bad);
}

/* 受保护账号标记：低调的黄铜小标签，与管理员角色色一致 */
.acc-guard {
  padding: 1px 6px;
  font-size: 10.5px;
  line-height: 15px;
  color: var(--brass-strong);
  background: rgba(138, 106, 52, 0.08);
  border: 1px solid rgba(138, 106, 52, 0.24);
  border-radius: 3px;
}

/* ---------- 空状态 ---------- */
.empty {
  margin: 24px 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-muted);
  text-align: center;
}

/* ---------- 页脚 ---------- */
.admin-foot {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.75;
  color: var(--text-muted);
}

@media (max-width: 900px) {
  .form-row {
    grid-template-columns: minmax(0, 1fr);
  }
  .acc-date {
    display: none;
  }
}
</style>
