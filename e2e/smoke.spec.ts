import { expect, test } from '@playwright/test'

async function enter(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/')
  const splash = page.getByRole('button', { name: /进 入 平 台/ })
  if (await splash.isVisible().catch(() => false)) await splash.click()
}

test('启动页进入后可切换功能分类导航', async ({ page }) => {
  await enter(page)
  await expect(page.getByRole('heading', { name: '点名签到' })).toBeVisible()

  // 分组导航默认展开当前组（会议控制）
  await page.getByRole('button', { name: '正式辩论' }).click()
  await expect(page.getByRole('heading', { name: '正式辩论' })).toBeVisible()
})

test('话术按钮跳转到话术库并显示来源返回', async ({ page }) => {
  await enter(page)
  await page.getByRole('button', { name: '点名签到' }).click()
  await page.getByRole('button', { name: /话术/ }).first().click()
  await expect(page.getByText('主席话术库')).toBeVisible()
  await expect(page.getByRole('button', { name: /返回/ })).toBeVisible()
})

test('主屏只读路由可打开', async ({ page }) => {
  await page.goto('/#/main')
  await expect(page.getByText('当前发言')).toBeVisible()
  await expect(page.getByText('席位圆桌')).toBeVisible()
})
