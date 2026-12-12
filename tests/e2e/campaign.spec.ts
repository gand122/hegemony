import { test, expect, type Page } from '@playwright/test'

// Сценарий и все значения в проверках — условные игровые данные.
async function open(page: Page) {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Командный центр' })).toBeVisible()
}
const advance = (p: Page) => p.getByRole('button', { name: 'Завершить месяц' }).click()
const date = (p: Page) => p.getByTestId('game-date')

test('локальный запуск, расчёт в Worker, журнал и загрузка после перезагрузки', async ({
  page,
}) => {
  const remote: string[] = []
  const errors: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== '127.0.0.1') remote.push(r.url())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await open(page)
  await expect(date(page)).toHaveText('01 января 2027')
  await advance(page)
  await expect(date(page)).toHaveText('01 февраля 2027')
  await expect(page.getByRole('region', { name: 'Досье государства' })).toContainText(
    '187,51 млрд $'
  )
  await page.reload()
  await expect(date(page)).toHaveText('01 февраля 2027')
  await page.getByRole('button', { name: 'Журнал', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Журнал событий')
  await expect(page.getByText('Завершён месяц · Январь 2027')).toBeVisible()
  await page.getByRole('button', { name: 'Обзор', exact: true }).click()
  await page.getByRole('button', { name: /Экономика Бюджет/ }).click()
  await page.getByRole('button', { name: 'Подробное управление' }).click()
  await page.getByRole('button', { name: 'Бюджет', exact: true }).click()
  await page.getByRole('button', { name: 'Движение казны' }).click()
  await expect(page.getByRole('dialog')).toContainText('24,21 млрд $')
  await expect(page.locator('.recharts-surface').first()).toBeVisible()
  expect(remote).toEqual([])
  expect(errors).toEqual([])
})

test('атлас, выбор страны и справочник систем', async ({ page }) => {
  await open(page)
  await expect(page.getByTestId('atlas')).toHaveAttribute('data-status', 'ready')
  await page.getByRole('button', { name: 'Выбрать страну на карте · Китай' }).click()
  await expect(page.getByRole('region', { name: 'Досье государства' })).toContainText('Пекин')
  await page.getByRole('button', { name: /Слой карты/ }).click()
  await page.getByRole('button', { name: 'Физическая', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Слой карты · Физическая' })).toBeVisible()
  await page.getByRole('button', { name: 'Приблизить', exact: true }).click()
  await page.getByRole('button', { name: 'Показать весь мир' }).click()
  await page.getByRole('button', { name: 'Развернуть карту' }).click()
  await expect(page.getByRole('dialog').getByTestId('atlas')).toHaveAttribute(
    'data-status',
    'ready'
  )
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Все системы' }).click()
  await expect(page.getByRole('dialog').getByText('Недоступно', { exact: true })).toHaveCount(6)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Государства', exact: true }).click()
  await page.getByRole('textbox', { name: 'Найти государство' }).fill('Берлин')
  await page.getByRole('button', { name: /DEU.*Германия/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Федеративная республика')
  await page.getByRole('button', { name: 'Показать на карте' }).click()
  await expect(page.getByRole('region', { name: 'Досье государства' })).toContainText('Берлин')
})

test('новая партия требует явного запуска, выбранная страна и seed сохраняются', async ({
  page,
}) => {
  await open(page)
  await page.getByRole('button', { name: 'Параметры кампании' }).click()
  await page.getByRole('button', { name: 'Новая кампания' }).click()
  await page.getByRole('combobox', { name: 'Государство игрока', exact: true }).selectOption('BRA')
  await page.getByLabel('Seed мира', { exact: true }).fill('fixture-browser')
  await page.getByRole('button', { name: 'Начать кампанию' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Досье государства' })).toContainText('Бразилия')
  await page.getByRole('button', { name: 'Параметры кампании' }).click()
  await expect(page.getByRole('dialog')).toContainText('fixture-browser')
})

test('две вкладки сохраняют ход атомарно', async ({ page, context }) => {
  await open(page)
  const other = await context.newPage()
  await open(other)
  await advance(page)
  await expect(date(page)).toHaveText('01 февраля 2027')
  await advance(other)
  await expect(other.getByRole('alert')).toContainText('Другая вкладка')
  await other.getByRole('button', { name: 'Прочитать сохранение ещё раз' }).click()
  await expect(date(other)).toHaveText('01 февраля 2027')
  await advance(other)
  await expect(date(other)).toHaveText('01 марта 2027')
  await page.reload()
  await expect(date(page)).toHaveText('01 марта 2027')
})

test('мобильный экран и статичная карта при отсутствии WebGL', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type.includes('webgl') ? null : Reflect.apply(original, this, [type, ...args])
      },
    })
  })
  await open(page)
  await expect(page.getByTestId('atlas')).toHaveAttribute('data-status', 'static')
  await expect(page.getByText(/Статичная карта/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await advance(page)
  await expect(date(page)).toHaveText('01 февраля 2027')
})
