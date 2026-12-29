import { expect, test, type Page } from '@playwright/test'

// Условная кампания. Работаем через интерфейс, Worker и отдельную базу IndexedDB.
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const click = (page: Page, name: string) => button(page, name).click()
const role = (page: Page) => page.getByTestId('political-role')

async function open(page: Page) {
  await page.goto('./')
  await click(page, 'Политика')
  await expect(role(page)).toContainText('Глава правительства')
}
async function advance(page: Page) {
  const date = page.getByTestId('game-date')
  const before = await date.textContent()
  await click(page, 'Завершить месяц')
  await expect(date).not.toHaveText(before!)
  await expect(page.getByRole('alert')).toHaveCount(0)
}

test('назначение, соглашение, голосование после перезагрузки и реакция общества', async ({
  page,
}) => {
  await open(page)
  await expect(page.locator('.pol-chamber circle')).toHaveCount(100)
  await click(page, 'Правительство')
  const expert = page.getByRole('group', { name: 'Независимый эксперт', exact: true })
  await expert.getByRole('button', { name: 'Назначить' }).click()
  await expect(expert).toContainText('В должности')
  await click(page, 'Парламент')
  await page.getByRole('button', { name: /Труд и солидарность/ }).click()
  await click(page, 'Заключить соглашение')
  await click(page, 'Включить в коалицию')
  await expect(page.getByRole('button', { name: /Труд и солидарность/ })).toContainText(
    'Партнёр кабинета'
  )
  await click(page, 'Внести обещанный закон')
  await expect(page.getByText('Проходит', { exact: true })).toBeVisible()
  await click(page, 'Внести на голосование')
  await expect(button(page, 'Снять с голосования')).toBeVisible()
  await page.reload()
  await click(page, 'Политика')
  await click(page, 'Открыть голосование')
  await expect(button(page, 'Снять с голосования')).toBeEnabled()
  await advance(page)
  await expect(page.locator('.pol-outcome')).toContainText('Соглашение выполнено')
  await expect(page.locator('.pol-outcome')).toContainText('Социальное страхование · Принято')
  await advance(page)
  await click(page, 'Общество')
  await expect(page.locator('.civic-groups > li')).toHaveCount(8)
  await expect(page.locator('.civic-groups')).toContainText('Основная причина')
  await click(page, 'Реформы')
  await click(page, 'Развитие промышленности')
  await expect(page.getByText('23 / 10 / 67 %')).toBeVisible()
  await click(page, 'Внести на голосование')
  await advance(page)
  await click(page, 'Хроника')
  await expect(page.locator('.pol-events')).toContainText('Развитие промышленности · Принято')
  await expect(page.locator('.pol-events')).toContainText('Независимый эксперт')
})

test('отставка, оппозиция, переход союзника и возвращение к власти через вотум', async ({
  page,
}) => {
  await open(page)
  await click(page, 'Выборы')
  await click(page, 'Подать в отставку')
  await expect(role(page)).toContainText('Глава правительства')
  await click(page, 'Подтвердить отставку')
  await expect(role(page)).toContainText('Лидер оппозиции')
  await page.reload()
  await expect(page.locator('.political-alert')).toContainText('Вы в оппозиции')
  await click(page, 'Экономика')
  await click(page, 'Подробное управление')
  await click(page, 'Бюджет')
  await expect(button(page, 'Утвердить план')).toBeDisabled()
  await click(page, 'Наука')
  await expect(button(page, 'Добавить в очередь')).toBeDisabled()
  await click(page, 'Политика')
  await click(page, 'Выборы')
  await click(page, 'Вотум недоверия')
  await expect(button(page, 'Внести на голосование')).toBeDisabled()
  await advance(page)
  await advance(page)
  await advance(page)
  await click(page, 'Парламент')
  await page.getByRole('button', { name: /Национальный блок/ }).click()
  await click(page, 'Заключить соглашение')
  await click(page, 'Пригласить в свой блок')
  await expect(page.getByRole('button', { name: /Национальный блок/ })).toContainText('Ваш союзник')
  await click(page, 'Вотум недоверия')
  await expect(page.getByText('Проходит', { exact: true })).toBeVisible()
  await click(page, 'Внести на голосование')
  await advance(page)
  await expect(role(page)).toContainText('Глава правительства')
  await expect(page.locator('.pol-agenda')).toContainText('Подготовка резерва')
  await click(page, 'Внести обещанный закон')
  await click(page, 'Внести на голосование')
  await advance(page)
  await expect(page.locator('.pol-outcome')).toContainText('Соглашение выполнено')
})

test('мобильный выбор страны по сложности, источник данных и альтернативный режим', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await click(page, 'Государства')
  const level = page.getByRole('combobox', { name: 'Сложность старта' })
  await level.selectOption('severe')
  await expect(page.locator('.directory-card')).toHaveCount(3)
  await expect(page.getByRole('button', { name: /UKR.*Украина/ })).toBeVisible()
  await level.selectOption('normal')
  await page.getByRole('button', { name: /TWN.*Тайвань/ }).click()
  await page.getByText('Исходные данные и прогноз', { exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Валовой импорт энергии')
  await click(page, 'Начать за эту страну')
  await expect(page.getByRole('combobox', { name: 'Государство игрока', exact: true })).toHaveValue(
    'TWN'
  )
  await page.getByRole('combobox', { name: 'Режим сценария' }).selectOption('technocratic')
  await click(page, 'Начать кампанию')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await click(page, 'Политика')
  await expect(page.locator('.pol-banner')).toContainText('Технократический')
  await click(page, 'О показателе · Доверие и легитимность')
  await expect(page.getByRole('dialog')).toContainText('восьми групп')
  await page.keyboard.press('Escape')
  for (const name of [
    'Мандат',
    'Парламент',
    'Реформы',
    'Общество',
    'Правительство',
    'Хроника',
    'Выборы',
  ]) {
    await click(page, name)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await click(page, 'Представить программу')
  // Пока Worker считает ход, кнопка уже заблокирована. Дата появится после записи в IndexedDB.
  await expect(page.getByText('Следующая программа · Апрель 2027', { exact: true })).toBeVisible()
  await expect(button(page, 'Представить программу')).toBeDisabled()
  await page.reload()
  await click(page, 'Политика')
  await expect(page.locator('.pol-banner')).toContainText('Тайвань')
  await click(page, 'Хроника')
  await expect(page.locator('.pol-events')).toContainText('Программа представлена')
})

test('досрочные выборы проходят в назначенный срок и меняют распределение ста мандатов', async ({
  page,
}) => {
  await open(page)
  await click(page, 'Выборы')
  await click(page, 'Досрочные выборы')
  await expect(page.locator('.pol-forecast')).toContainText('Проходит')
  await click(page, 'Внести на голосование')
  await advance(page)
  await click(page, 'Выборы')
  await expect(page.getByRole('region', { name: 'Прогноз выборов' })).toContainText('Апрель 2027')
  await advance(page)
  await expect(page.getByRole('region', { name: 'Последние выборы' })).toContainText(
    'выборов ещё не было'
  )
  await advance(page)
  const results = page.getByRole('region', { name: 'Последние выборы' })
  await expect(results).toContainText('Апрель 2027 · Мандат сохранён')
  await expect(results).toContainText('Мест у прежнего блока68')
  await click(page, 'Мандат')
  await expect(page.locator('.pol-chamber circle')).toHaveCount(100)
  await expect(page.locator('.pol-split')).toContainText('68 / 100')
})
