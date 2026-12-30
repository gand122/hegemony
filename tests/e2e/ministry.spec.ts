import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// Условная игровая кампания, без внешних сервисов.
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function open(page: Page) {
  await page.goto('./')
  await expect(button(page, 'Начать обучение')).toBeEnabled()
}
test('Первые 100 дней от первого доклада до реального JSON, включая перезагрузку', async ({
  page,
}) => {
  await open(page)
  await button(page, 'Начать обучение').click()
  await expect(page.getByRole('heading', { name: 'Министерство экономики' })).toBeVisible()
  await expect(page.getByText('Уровень жизни', { exact: true })).toBeVisible()
  await button(page, 'К управлению временем').click()
  await button(page, 'Рассчитать месяц').click()
  await expect(page.getByTestId('game-date')).toHaveText('01 февраля 2027')
  await button(page, 'Технологическое развитие').click()
  await expect(page.getByText('Полная смета')).toBeVisible()
  await button(page, 'Утвердить стратегию').click()
  await button(page, 'Передать 1 п. п. промышленности').click()
  await button(page, 'Подтвердить распределение').click()
  await page.getByLabel('Закупки в месяц, млн $').fill('240')
  await button(page, 'Утвердить полномочия').click()
  await expect(button(page, 'Рассчитать последствия')).toBeEnabled()
  await page.reload()
  await button(page, 'Рассчитать последствия').click()
  await expect(page.getByTestId('game-date')).toHaveText('10 апреля 2027')
  await expect(page.getByText(/Вклад отраслей/)).toBeVisible()
  await button(page, 'Доклад изучен').click()
  const download = page.waitForEvent('download')
  await button(page, 'Сохранить копию JSON').click()
  const file = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(file.state.government.economy).toMatchObject({
    strategy: 'technology',
    mode: 'partial',
    limit: 240,
  })
  expect(file.state.government.tutorial.step).toBe('done')
  expect(file.state.countries.RUS.economy.policy.industryShare).toBe(22)
  expect(file.state.history).toHaveLength(3)
  await button(page, 'Повторить обучение').click()
  await button(page, 'Пропустить').click()
  await expect(button(page, 'Повторить обучение')).toBeVisible()
})
test('советник ведёт к доступному поставщику нужного товара', async ({ page }) => {
  await open(page)
  // В стартовом сценарии 0.5 электроника исчерпывается после восьмого закрытия.
  for (let month = 0; month < 8; month++) {
    const date = page.getByTestId('game-date')
    const before = await date.textContent()
    await button(page, 'Завершить месяц').click()
    await expect(date).not.toHaveText(before!)
  }
  await button(page, 'Подобрать поставщика').click()
  await expect(page.getByRole('combobox', { name: 'Ресурс', exact: true })).toHaveValue(
    'electronics'
  )
  await expect(page.getByText('Доступно партий')).toBeVisible()
  await expect(button(page, 'Заключить соглашение')).toBeEnabled()
  await page.getByLabel('Партий в месяц').fill('200')
  await expect(page.getByText(/Ограничено перевозками|Ограничено запасом/).first()).toBeVisible()
  await page.getByRole('combobox', { name: 'Ресурс', exact: true }).selectOption('gas')
  await page.getByRole('combobox', { name: 'Партнёр', exact: true }).selectOption('IND')
  await expect(button(page, 'Заключить соглашение')).toBeDisabled()
})
test('Мобильная энциклопедия, режимы, согласование и отмена', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  await button(page, 'Министерство экономики').click()
  await button(page, 'О показателе · Инфляция').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Инфляция' })).toBeVisible()
  await dialog.getByLabel('Категория').selectOption({ label: 'Производство' })
  await dialog.getByRole('searchbox').fill('реэкспорт')
  await expect(dialog.getByRole('heading', { name: 'Торговля и реэкспорт' })).toBeVisible()
  await dialog.getByRole('article').getByRole('button', { name: 'Цены и запасы' }).click()
  await expect(dialog.getByRole('heading', { name: 'Цены и запасы' })).toBeVisible()
  await page.keyboard.press('Escape')
  await button(page, 'Стратегия').click()
  await button(page, 'Энергетическая независимость').click()
  await button(page, 'Утвердить стратегию').click()
  await button(page, 'Настроить поручения').click()
  await page.getByRole('button', { name: /Казуальный/ }).click()
  await expect(page.getByRole('combobox', { name: 'Полномочия министра' })).toHaveValue('full')
  await page.getByRole('button', { name: /Экспертный/ }).click()
  await expect(page.getByRole('combobox', { name: 'Полномочия министра' })).toHaveValue('manual')
  await page.getByRole('button', { name: /Стандартный/ }).click()
  await button(page, 'Согласовать').click()
  await expect(page.getByText(/Заказан проект/)).toBeVisible()
  await button(page, 'Подробное управление').click()
  await button(page, 'Промышленность').click()
  await button(page, 'Отменить проект').click()
  await expect(page.getByText(/Активных проектов нет/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
