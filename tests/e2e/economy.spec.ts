import { test, expect, type Page } from '@playwright/test'

// Условная кампания. Каждая проверка получает отдельную базу IndexedDB.
async function economy(page: Page) {
  await page.goto('./')
  await page
    .getByRole('navigation', { name: 'HEGEMONY' })
    .getByRole('button', { name: 'Экономика' })
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Министерство экономики')
  await page.getByRole('button', { name: 'Подробное управление' }).click()
}
const tab = (p: Page, name: string) =>
  p
    .getByRole('navigation', { name: 'Экономика', exact: true })
    .getByRole('button', { name, exact: true })
    .click()
async function advance(page: Page) {
  const date = page.getByTestId('game-date'),
    before = await date.textContent()
  await page.getByRole('button', { name: 'Завершить месяц', exact: true }).click()
  await expect(date).not.toHaveText(before!)
}
test('налоги, бюджет и частная стройка проходят через worker и сохраняются до ввода предприятия', async ({
  page,
}) => {
  await economy(page)
  await tab(page, 'Бюджет')
  const share = page.getByLabel('На промышленность, %', { exact: true })
  await share.fill('97')
  await expect(page.getByRole('button', { name: 'Утвердить план' })).toBeDisabled()
  await share.fill('26')
  await page.getByLabel('Налог на прибыль, %').fill('24')
  await page.getByRole('button', { name: 'Утвердить план' }).click()
  await expect(page.getByText('Решение сохранено.')).toBeVisible()
  await tab(page, 'Промышленность')
  await page.getByRole('combobox', { name: 'Объект', exact: true }).selectOption('agriculture')
  await page
    .getByRole('combobox', { name: 'Форма предприятия', exact: true })
    .selectOption('private')
  const row = page
    .getByRole('row')
    .filter({ has: page.getByRole('button', { name: 'Сельское хозяйство', exact: true }) })
  const before = Number(await row.locator('td').nth(2).textContent())
  await page.getByRole('button', { name: 'Заказать проект' }).click()
  const queue = page.getByRole('region', { name: 'Очередь проектов' })
  await expect(queue).toContainText('0 / 3')
  await advance(page)
  await expect(queue).toContainText('1 / 3')
  await economy(page)
  await tab(page, 'Бюджет')
  await expect(share).toHaveValue('26')
  await expect(page.getByLabel('Налог на прибыль, %')).toHaveValue('24')
  await tab(page, 'Промышленность')
  await expect(queue).toContainText('1 / 3')
  await advance(page)
  await advance(page)
  await expect(queue).toContainText('Активных проектов нет')
  await expect(row.locator('td').nth(2)).toHaveText(String(before + 1))
  await expect(page.getByRole('region', { name: 'Введено в эксплуатацию' })).toContainText(
    'Сельское хозяйство'
  )
  await tab(page, 'Сводка')
  await page
    .getByRole('combobox', { name: 'Показатель графика', exact: true })
    .selectOption('investment')
  await expect(page.getByRole('img', { name: 'Государственные капвложения' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Период отчёта', exact: true }).selectOption('1')
  await expect(page.getByRole('region', { name: 'Причины изменений' })).toContainText(
    'Вклад отраслей'
  )
})
test('мобильный рынок, двусторонняя поставка и расторжение договора', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await economy(page)
  await tab(page, 'Торговля')
  await page.getByRole('combobox', { name: 'Партнёр', exact: true }).selectOption('CHN')
  await page.getByRole('combobox', { name: 'Ресурс', exact: true }).selectOption('electronics')
  await page.getByLabel('Партий в месяц').fill('7')
  await page.getByRole('button', { name: 'Заключить соглашение' }).click()
  const route = page
    .getByRole('region', { name: 'Действующие соглашения' })
    .getByRole('listitem')
    .filter({ hasText: 'Электроника · Китай' })
  await expect(route).toContainText('Ожидает первого расчёта')
  await advance(page)
  await expect(route).toContainText('Поставлено 7 / 7')
  await tab(page, 'Рынки и энергия')
  await page.getByRole('button', { name: 'Электроника', exact: true }).click()
  const material = page.getByRole('region', { name: 'Движение ресурса · Электроника' })
  await expect(
    material.locator('dt').filter({ hasText: 'Импорт' }).locator('..').locator('dd')
  ).toHaveText('7')
  await expect(page.getByRole('region', { name: 'Энергетический баланс' })).toContainText(
    'Произведено'
  )
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await tab(page, 'Торговля')
  await route.getByRole('button', { name: 'Расторгнуть' }).click()
  await expect(route).toHaveCount(0)
  await economy(page)
  await tab(page, 'Торговля')
  await expect(route).toHaveCount(0)
})

test('модернизацию можно отменить, инфраструктура получает мощность после пяти этапов', async ({
  page,
}) => {
  await economy(page)
  await tab(page, 'Промышленность')
  await page.getByRole('combobox', { name: 'Тип проекта', exact: true }).selectOption('modernize')
  const order = page.getByRole('button', { name: 'Заказать проект' })
  await order.click()
  const queue = page.getByRole('region', { name: 'Очередь проектов' })
  await expect(queue).toContainText('Модернизация')
  await queue.getByRole('button', { name: 'Отменить проект' }).click()
  await expect(queue).toContainText('Активных проектов нет')
  await page.getByRole('combobox', { name: 'Объект', exact: true }).selectOption('infrastructure')
  await order.click()
  const plants = page.getByRole('region', { name: 'Предприятия и мощности' })
  for (let i = 0; i < 4; i++) await advance(page)
  await expect(plants).toContainText('50 / 100')
  await expect(queue).toContainText('4 / 5')
  await advance(page)
  await expect(plants).toContainText('55 / 100')
  await expect(page.getByRole('region', { name: 'Введено в эксплуатацию' })).toContainText(
    'Инфраструктура'
  )
})
