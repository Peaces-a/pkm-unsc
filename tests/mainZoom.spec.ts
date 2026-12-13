import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAIN_ZOOM_KEY,
  clampMainZoom,
  readMainZoom,
  writeMainZoom,
} from '@/composables/useMainZoom'
import { getStageZoomScale, onStageZoomChange, setStageZoomScale } from '@/three/stageZoom'

describe('主屏缩放（只影响主屏窗口）', () => {
  beforeEach(() => {
    localStorage.clear()
    setStageZoomScale(1)
  })

  it('默认 100%，非法值回落到 100%', () => {
    expect(readMainZoom()).toBe(1)
    localStorage.setItem(MAIN_ZOOM_KEY, 'abc')
    expect(readMainZoom()).toBe(1)
    localStorage.setItem(MAIN_ZOOM_KEY, '')
    expect(readMainZoom()).toBe(1)
  })

  it('读到合法倍数', () => {
    localStorage.setItem(MAIN_ZOOM_KEY, '1.5')
    expect(readMainZoom()).toBe(1.5)
  })

  it('倍数被夹取在 1~2 之间，最多两位小数', () => {
    expect(clampMainZoom(0.5)).toBe(1)
    expect(clampMainZoom(9)).toBe(2)
    expect(clampMainZoom(1.333)).toBe(1.33)
    expect(clampMainZoom('1.75')).toBe(1.75)
    expect(clampMainZoom(Number.NaN)).toBe(1)
    expect(clampMainZoom(undefined)).toBe(1)
  })

  it('写入后立刻可读回（主屏据此应用）', () => {
    expect(writeMainZoom(1.75)).toBe(1.75)
    expect(readMainZoom()).toBe(1.75)
    expect(writeMainZoom(5)).toBe(2)
    expect(readMainZoom()).toBe(2)
  })

  it('3D 舞台跟随缩放提高渲染倍率，且只在变化时通知', () => {
    expect(getStageZoomScale()).toBe(1)
    const seen: number[] = []
    const off = onStageZoomChange((z) => seen.push(z))

    setStageZoomScale(1.5)
    setStageZoomScale(1.5)
    setStageZoomScale(9)
    expect(seen).toEqual([1.5, 2])
    expect(getStageZoomScale()).toBe(2)

    off()
    setStageZoomScale(1)
    expect(seen).toEqual([1.5, 2])
  })
})
