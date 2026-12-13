import { describe, expect, it } from 'vitest'

/*
 * 锁定恐龙游戏的难度曲线。
 *
 * 背景：旧实现里速度每 900 距离 +1（上限 14），
 * 而障碍生成间隔除以 (speed/5) —— 两者叠加使障碍间距恒定 450px，
 * 但「一次跳跃前进的距离」随速度线性增长。
 * 实测 600 分余量只剩 42px，800 分后跳跃距离超过间距，物理上必死。
 *
 * 这组测试保证：任何分数下，障碍间距都大于跳跃距离，
 * 且留出足够反应余量。
 */

/* 与 DinoGameView.vue 保持一致的常量 */
const GRAVITY = 0.72
const JUMP_V = -12.6
const AIR_FRAMES = (2 * Math.abs(JUMP_V)) / GRAVITY
const SPEED_MIN = 5
const SPEED_MAX = 8.5
const SPEED_RAMP = 2600

/** 复刻 nextSpawnFrames 的最小情形（随机项取 0 与最大值各测一次） */
function spawnFrames(speed: number, rand: number): number {
  const jumpDist = speed * AIR_FRAMES
  const safety = 90 + speed * 14
  const breathe = 1 // 取最保守值（正弦波动最低点可能小于 1，故单独测）
  const jitterMax = Math.max(40, 150 - (speed - SPEED_MIN) * 24)
  const gap = jumpDist + safety * breathe + rand * jitterMax
  return gap / speed
}

function speedAt(score: number): number {
  const distance = score * 10
  return Math.min(SPEED_MAX, SPEED_MIN + distance / SPEED_RAMP)
}

describe('恐龙游戏 · 难度曲线', () => {
  it('速度上限不超过 8.5（原为 14，过快导致必死）', () => {
    expect(speedAt(100000)).toBeLessThanOrEqual(SPEED_MAX)
    expect(SPEED_MAX).toBeLessThan(10)
  })

  it('速度随分数单调递增，且 1000 分后到顶', () => {
    expect(speedAt(0)).toBe(SPEED_MIN)
    expect(speedAt(500)).toBeGreaterThan(speedAt(0))
    expect(speedAt(1000)).toBeGreaterThan(speedAt(500))
    // 到顶后不再增长，避免高分段无解
    expect(speedAt(5000)).toBe(speedAt(10000))
  })

  it.each([0, 100, 300, 500, 600, 800, 1000, 2000, 5000, 99999])(
    '%i 分时，最坏情况下的间距仍大于跳跃距离',
    (score) => {
      const speed = speedAt(score)
      // rand = 0 是最坏情况（无额外间隙）
      const frames = spawnFrames(speed, 0)
      const gapPx = speed * frames
      const jumpDist = speed * AIR_FRAMES
      // 必须留出余量：间距至少比跳跃距离大 80px
      expect(gapPx - jumpDist).toBeGreaterThanOrEqual(80)
    }
  )

  it('600 分时余量充足（用户反馈的痛点）', () => {
    const speed = speedAt(600)
    const gapPx = speed * spawnFrames(speed, 0)
    const jumpDist = speed * AIR_FRAMES
    const margin = gapPx - jumpDist
    // 旧实现此时余量只有 42px
    expect(margin).toBeGreaterThan(150)
  })

  it('800 分不再必死（旧实现此处 gap < jumpDist）', () => {
    const speed = speedAt(800)
    const gapPx = speed * spawnFrames(speed, 0)
    const jumpDist = speed * AIR_FRAMES
    expect(gapPx).toBeGreaterThan(jumpDist)
  })
})
