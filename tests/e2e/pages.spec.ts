import { expect, test } from '@playwright/test'

// Изолированная условная кампания как для локального dist, так и для опубликованной игры.
test('Pages загружает ресурсы проекта и восстанавливает сделанный ход', async ({ page, baseURL }) => {
  const unexpected: string[] = []
  page.on('response', (response) => {
    const url = response.url()
    if (/^https?:/.test(url) && (!url.startsWith(baseURL!) || response.status() >= 400))
      unexpected.push(url)
  })
  const response = await page.goto('./')
  expect(response?.ok()).toBe(true)
  expect(new URL(page.url()).pathname).toBe('/hegemony/')
  await expect(page.getByTestId('atlas')).toHaveAttribute('data-status', 'ready')
  await page.getByRole('button', { name: 'Завершить месяц' }).click()
  await expect(page.getByTestId('game-date')).toHaveText('01 февраля 2027')
  await page.reload()
  await expect(page.getByTestId('game-date')).toHaveText('01 февраля 2027')
  await expect(page.getByTestId('atlas')).toHaveAttribute('data-status', 'ready')
  expect(unexpected).toEqual([])
})
