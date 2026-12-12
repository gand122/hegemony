import { test, expect, type Page } from '@playwright/test'

// Изолированная кампания с условными игровыми данными в production-сборке.
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function science(p: Page) {
  await p.goto('./')
  await button(p, 'Наука').click()
  await expect(p.getByRole('heading', { level: 1 })).toHaveText('Наука и технологии')
  await expect(p.getByRole('region', { name: 'Связи технологий' })).toBeVisible()
}
async function advance(p: Page) {
  const date = p.getByTestId('game-date')
  const before = await date.textContent()
  await button(p, 'Завершить месяц').click()
  await expect(date).not.toHaveText(before!)
}
test('граф, условия, очередь и четыре стадии после восстановления из IndexedDB', async ({
  page,
}) => {
  await science(page)
  const graph = page.getByRole('region', { name: 'Связи технологий' })
  const info = page.getByRole('region', { name: 'Карточка программы' })
  await expect(graph.getByRole('button')).toHaveCount(20)
  await graph.getByRole('button', { name: 'Искусственный интеллект' }).click()
  await expect(button(page, 'Добавить в очередь')).toBeDisabled()
  await expect(info).toContainText('Сначала завершите')
  await info.getByRole('button', { name: /Телекоммуникации/ }).click()
  await expect(graph.getByRole('button', { name: 'Телекоммуникации' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await button(page, 'Добавить в очередь').click()
  await graph.getByRole('button', { name: 'Умные энергосети' }).click()
  await button(page, 'Добавить в очередь').click()
  await button(page, 'Поставить первой').click()
  await advance(page)
  await science(page)
  await expect(info).toContainText('Умные энергосети')
  await expect(info).toContainText('188 млн')
  await page
    .getByRole('navigation', { name: 'Научные программы' })
    .getByRole('button', { name: /Очередь/ })
    .click()
  const queue = page.getByRole('region', { name: /Очередь/ })
  await queue
    .getByRole('article')
    .filter({ hasText: 'Телекоммуникации' })
    .getByRole('button', { name: 'Снять с очереди' })
    .click()
  await expect(queue.getByRole('article')).toHaveCount(1)
  for (let i = 0; i < 7; i++) await advance(page)
  await expect(queue).toContainText('Очередь пуста')
  const log = page.getByRole('region', { name: 'Завершённые стадии' })
  await expect(log.getByRole('button')).toHaveCount(4)
  await expect(log).toContainText('Массовое распространение')
  await expect(page.getByRole('alert')).toHaveCount(0)
})
test('лицензия, совместный проект, контроль экспорта и сравнение держав', async ({ page }) => {
  await science(page)
  await button(page, 'Сравнение стран').click()
  await expect(page.getByRole('region', { name: 'Потенциал держав' }).getByRole('row')).toHaveCount(
    17
  )
  await button(page, 'США').click()
  await button(page, 'Вычислительные системы').click()
  await expect(button(page, 'Заказать лицензию')).toBeDisabled()
  await page.getByLabel('Страна-партнёр').selectOption('CHN')
  await button(page, 'Заказать лицензию').click()
  await expect(button(page, 'Отменить заказ')).toBeEnabled()
  await advance(page)
  await expect(page.getByText('Лицензия получена · Китай')).toBeVisible()
  await button(page, 'Дерево исследований').click()
  await button(page, 'Добавить в очередь').click()
  await button(page, 'Сотрудничество').click()
  await button(page, 'Начать совместную работу').click()
  await expect(button(page, 'Завершить сотрудничество')).toBeEnabled()
  await button(page, 'Ограничить экспорт').click()
  await expect(button(page, 'Начать совместную работу')).toBeDisabled()
  await button(page, 'Снять ограничение').click()
  await expect(button(page, 'Начать совместную работу')).toBeEnabled()
  await button(page, 'Импорт оборудования').click()
  await expect(page.getByRole('combobox', { name: 'Ресурс', exact: true })).toHaveValue('equipment')
})
test('мобильное управление, пауза программы и изменение финансирования', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await science(page)
  await page.getByRole('combobox', { name: 'Программа' }).selectOption('computing')
  await button(page, 'Добавить в очередь').click()
  await button(page, 'Финансирование').click()
  const slider = page.getByRole('slider', { name: /Лимит науки/ })
  await slider.press('Home')
  await button(page, 'Утвердить финансирование').click()
  await expect(button(page, 'Утвердить финансирование')).toBeDisabled()
  await button(page, 'Дерево исследований').click()
  await expect(page.getByText('Работа приостановлена')).toBeVisible()
  await button(page, 'Изменить финансирование').click()
  await slider.press('End')
  await page.getByRole('slider', { name: /Из лимита/ }).press('ArrowRight')
  await button(page, 'Утвердить финансирование').click()
  await advance(page)
  await expect(page.getByRole('region', { name: 'Последний отчёт' })).not.toContainText(
    'Исследования0 млн'
  )
  for (const tab of ['Дерево исследований', 'Сотрудничество', 'Сравнение стран']) {
    await button(page, tab).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})
