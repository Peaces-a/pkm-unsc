/* 锁定「网页版登录绕过」的修复：不能凭 localStorage 里的伪造状态登录。 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '@/stores/useAuthStore'

const forged = () => {
  localStorage.setItem('pkm-auth-token', 'forged-token')
  localStorage.setItem(
    'pkm-auth-user',
    JSON.stringify({ username: 'Peace', role: 'admin', exp: Date.now() + 3600_000 })
  )
}

describe('网页版登录门禁', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn())
  })
  afterEach(() => vi.unstubAllGlobals())

  it('verify 不可达时不授予登录态（旧实现会进入管理界面）', async () => {
    forged()
    vi.mocked(fetch).mockRejectedValue(new TypeError('failed to fetch'))
    const auth = useAuthStore()
    await auth.check()
    expect(auth.user).toBeNull()
    expect(auth.authed).toBe(false)
    expect(auth.isAdmin).toBe(false)
    expect(auth.offline).toBe(true)
  })

  it('verify 返回 5xx 时不授予登录态', async () => {
    forged()
    vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 503 }))
    const auth = useAuthStore()
    await auth.check()
    expect(auth.authed).toBe(false)
    expect(auth.isAdmin).toBe(false)
  })

  it('保留 token 以便联网后重试，不把自己锁死', async () => {
    forged()
    vi.mocked(fetch).mockRejectedValue(new TypeError('failed to fetch'))
    const auth = useAuthStore()
    await auth.check()
    expect(localStorage.getItem('pkm-auth-token')).toBe('forged-token')
  })

  it('verify 通过后按服务端返回的角色授权', async () => {
    forged()
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({ valid: true, username: 'Peace', role: 'admin', exp: Date.now() + 3600_000 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )
    const auth = useAuthStore()
    await auth.check()
    expect(auth.user?.username).toBe('Peace')
    expect(auth.isAdmin).toBe(true)
  })

  it('verify 明确拒绝时清掉本地凭证', async () => {
    forged()
    vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 401 }))
    const auth = useAuthStore()
    await auth.check()
    expect(auth.authed).toBe(false)
    expect(localStorage.getItem('pkm-auth-token')).toBeNull()
    expect(localStorage.getItem('pkm-auth-user')).toBeNull()
  })
})
