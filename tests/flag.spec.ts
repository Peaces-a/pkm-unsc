import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { UN_FLAG_URL, flagUrl } from '@/core/utils'
import { useFlagImage } from '@/composables/useFlagImage'

describe('国旗地址与联合国旗兜底', () => {
  it('有国家码 → 本地国旗文件，尺寸档位向上取整', () => {
    expect(flagUrl('jp')).toBe('/flags/w40/jp.png')
    expect(flagUrl('JP', 320)).toBe('/flags/w320/jp.png')
    expect(flagUrl('jp', 50)).toBe('/flags/w80/jp.png')
    expect(flagUrl('jp', 999)).toBe('/flags/w320/jp.png')
  })

  it('没有国家码（联合国官员 / 自定义席位）→ 联合国旗', () => {
    expect(flagUrl('')).toBe(UN_FLAG_URL)
    expect(flagUrl('   ')).toBe(UN_FLAG_URL)
    expect(UN_FLAG_URL).toBe('/flag-un.svg')
  })

  it('图片加载失败（苏联 su / 南斯拉夫 yu 等已消失国家）→ 回退联合国旗，不留空白', async () => {
    const f = useFlagImage(() => 'yu')
    expect(f.src.value).toBe('/flags/w40/yu.png')

    f.onFlagError({ target: null } as unknown as Event)
    await nextTick()

    expect(f.src.value).toBe(UN_FLAG_URL)
  })

  it('连联合国旗都加载失败时才隐藏，避免破图', async () => {
    const el = { style: { visibility: '' } }
    const f = useFlagImage(() => '')
    expect(f.src.value).toBe(UN_FLAG_URL)

    f.onFlagError({ target: el } as unknown as Event)
    await nextTick()
    f.onFlagError({ target: el } as unknown as Event)

    expect(el.style.visibility).toBe('hidden')
  })

  it('换人后重置失败状态，恢复正常国旗', async () => {
    const code = ref('yu')
    const f = useFlagImage(code)
    f.onFlagError({ target: null } as unknown as Event)
    await nextTick()
    expect(f.src.value).toBe(UN_FLAG_URL)

    code.value = 'jp'
    await nextTick()
    expect(f.src.value).toBe('/flags/w40/jp.png')
  })
})
