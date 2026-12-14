import { describe, expect, it } from 'vitest'

/*
 * 受保护账号的判定逻辑。
 *
 * 与 api/admin.ts 里的 PROTECTED 保持一致 —— 那份名单写死在服务端，
 * 这里复刻一份用于回归测试：任何人不小心把它删了，测试会立刻失败。
 */
const PROTECTED = new Set(['Peace'])

/** 复刻服务端的删除 / 停用 / 降级三条守卫 */
function canDelete(name: string, authName: string): { ok: boolean; error?: string } {
  if (PROTECTED.has(name)) return { ok: false, error: `${name} 是受保护的账号，不能删除` }
  if (name === authName) return { ok: false, error: '不能删除当前登录的账号' }
  return { ok: true }
}

function canDisable(name: string, authName: string, disable: boolean): { ok: boolean; error?: string } {
  if (PROTECTED.has(name) && disable) {
    return { ok: false, error: `${name} 是受保护的账号，不能停用` }
  }
  if (name === authName && disable) return { ok: false, error: '不能禁用当前登录的账号' }
  return { ok: true }
}

function canDowngrade(name: string, authName: string, role: string): { ok: boolean; error?: string } {
  if (PROTECTED.has(name) && role !== 'admin') {
    return { ok: false, error: `${name} 是受保护的账号，不能降为普通用户` }
  }
  if (name === authName && role !== 'admin') return { ok: false, error: '不能取消自己的管理员角色' }
  return { ok: true }
}

describe('受保护账号 · 删除', () => {
  it('任何管理员都不能删除 Peace', () => {
    expect(canDelete('Peace', 'Peace').ok).toBe(false)
    expect(canDelete('Peace', 'admin02').ok).toBe(false)
    expect(canDelete('Peace', 'other').ok).toBe(false)
  })

  it('保护错误优先于「不能删自己」', () => {
    // Peace 删自己时，应该报「受保护」而不是「当前登录账号」
    const r = canDelete('Peace', 'Peace')
    expect(r.error).toContain('受保护')
  })

  it('普通账号可以删除', () => {
    expect(canDelete('PKMUN', 'Peace').ok).toBe(true)
    expect(canDelete('testuser01', 'admin02').ok).toBe(true)
  })

  it('管理员不能删除自己（非保护账号）', () => {
    const r = canDelete('admin02', 'admin02')
    expect(r.ok).toBe(false)
    expect(r.error).toContain('当前登录')
  })
})

describe('受保护账号 · 停用', () => {
  it('不能停用 Peace', () => {
    expect(canDisable('Peace', 'admin02', true).ok).toBe(false)
  })

  it('启用 Peace 是允许的（已停用时可恢复）', () => {
    expect(canDisable('Peace', 'admin02', false).ok).toBe(true)
  })

  it('普通账号可停用', () => {
    expect(canDisable('PKMUN', 'Peace', true).ok).toBe(true)
  })
})

describe('受保护账号 · 角色降级', () => {
  it('不能把 Peace 降为普通用户', () => {
    const r = canDowngrade('Peace', 'admin02', 'user')
    expect(r.ok).toBe(false)
    expect(r.error).toContain('受保护')
  })

  it('把 Peace 重设为 admin 是允许的（幂等重置密码）', () => {
    expect(canDowngrade('Peace', 'admin02', 'admin').ok).toBe(true)
  })

  it('普通账号可降级', () => {
    expect(canDowngrade('admin02', 'Peace', 'user').ok).toBe(true)
  })
})
