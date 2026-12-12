import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import type { encodeSave } from '../../src/engine/saves'

test('перенос из 0.3.0 сохраняет стройку и не включает расходы министра', async ({ page }) => {
  await openSimulation(page)
  await chooseFile(
    page,
    await readFile(new URL('../fixtures/economy-v4.json', import.meta.url), 'utf8')
  )
  await page.getByRole('button', { name: 'Заменить кампанию' }).click()
  await expect(page.getByTestId('game-date')).toHaveText('01 февраля 2027')
  await page.getByRole('button', { name: 'Завершить месяц' }).click()
  await expect(page.getByTestId('game-date')).toHaveText('01 марта 2027')
  await openSimulation(page)
  const { version, state } = await downloadSave(page)
  expect(version).toBe(5)
  expect(state.government.economy.mode).toBe('manual')
  expect(state.countries.RUS.economy.projects[0]).toMatchObject({
    target: 'infrastructure',
    stages: 2,
  })
})
// Условные игровые данные. Каждый тест использует собственную IndexedDB.
async function openSimulation(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'Симуляция', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Симуляция')
}
async function downloadSave(page: Page) {
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Скачать JSON' }).click()
  const file = await downloaded
  expect(file.suggestedFilename()).toMatch(/^hegemony-\w{3}-\d+-\d{2}-\d{2}\.json$/)
  const path = await file.path()
  if (!path) throw new Error('download missing')
  return JSON.parse(await readFile(path, 'utf8')) as ReturnType<typeof encodeSave>
}
async function chooseFile(page: Page, content: string) {
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Импортировать JSON' }).click()
  await (
    await choosing
  ).setFiles({ name: 'campaign.json', mimeType: 'application/json', buffer: Buffer.from(content) })
}

test('часы работают между экранами, пауза и скорость сохраняются при перезагрузке', async ({
  page,
}) => {
  await openSimulation(page)
  const date = page.getByTestId('game-date')
  await expect(page.getByRole('combobox').locator('option')).toHaveCount(16)
  await page.getByRole('combobox').selectOption('AUS')
  await expect(page.getByText('Конституционная монархия', { exact: true })).toBeVisible()
  await expect(page.getByText('Недельная поставка энергии')).toBeVisible()
  await page.getByRole('button', { name: '4×', exact: true }).click()
  await expect(page.getByRole('button', { name: '4×', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await page.getByRole('button', { name: 'Запустить', exact: true }).click()
  await expect(page.getByTestId('clock-state')).toHaveText('Время идёт')
  await expect(page.getByRole('button', { name: 'Следующий день' })).toBeDisabled()
  await page.getByRole('button', { name: 'Государства', exact: true }).click()
  await expect(date).not.toHaveText('01 января 2027')
  await page.getByRole('button', { name: 'Пауза', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Завершить месяц' })).toBeEnabled()
  const stopped = await date.textContent()
  await page.reload()
  await page.getByRole('button', { name: 'Симуляция', exact: true }).click()
  await expect(page.getByTestId('clock-state')).toHaveText('На паузе')
  await expect(page.getByRole('button', { name: '4×', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await page.clock.install()
  await page.clock.fastForward(5000)
  await expect(date).toHaveText(stopped!)
})

test('скачанный JSON переносит весь снимок, неудачный или отменённый импорт сохраняет партию', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openSimulation(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const step = page.getByRole('button', { name: 'Следующий день' })
  const date = page.getByTestId('game-date')
  await step.click()
  await expect(date).toHaveText('02 января 2027')
  const exported = await downloadSave(page)
  expect(exported.version).toBe(5)
  expect(Object.keys(exported.state.countries)).toHaveLength(16)
  await step.click()
  await expect(date).toHaveText('03 января 2027')
  await chooseFile(page, '{ broken')
  await expect(page.getByRole('alert')).toContainText('повреждена')
  await chooseFile(page, JSON.stringify({ ...exported, version: 99 }))
  await expect(page.getByRole('alert')).toContainText('более новой версии')
  await expect(date).toHaveText('03 января 2027')
  await chooseFile(page, JSON.stringify(exported))
  await page.getByRole('button', { name: 'Отмена', exact: true }).click()
  await step.click()
  await expect(date).toHaveText('04 января 2027')
  await chooseFile(page, JSON.stringify(exported))
  await page.getByRole('button', { name: 'Заменить кампанию' }).click()
  await expect(date).toHaveText('02 января 2027')
  await expect(page.getByText('Кампания импортирована и сохранена.')).toBeVisible()
  await openSimulation(page)
  expect(await downloadSave(page)).toEqual(exported)
})

test('импорт прежнего файла переносит игрока и казну в обычный слот IndexedDB', async ({
  page,
}) => {
  await openSimulation(page)
  const fixture = new URL('../fixtures/foundation-v2.json', import.meta.url)
  await chooseFile(page, await readFile(fixture, 'utf8'))
  await expect(page.getByText('Бразилия · 01 марта 2027')).toBeVisible()
  await page.getByRole('button', { name: 'Заменить кампанию' }).click()
  await expect(page.getByTestId('game-date')).toHaveText('01 марта 2027')
  await page.reload()
  await expect(page.getByRole('region', { name: 'Досье государства' })).toContainText('Бразилия')
  await page.getByRole('button', { name: 'Завершить месяц' }).click()
  await expect(page.getByRole('region', { name: 'Досье государства' })).toContainText(
    '101,39 млрд $'
  )
})
