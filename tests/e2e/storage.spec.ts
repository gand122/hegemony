import { expect, test, type Page } from '@playwright/test'

// Условные игровые данные. Каждый изолированный браузерный контекст получает свой слот.
async function slotVersion(page: Page, fixture: 'read' | 'legacy' | 'future') {
  return page.evaluate(
    (mode) =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('hegemony-campaign')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const tx = db.transaction('slots', mode === 'read' ? 'readonly' : 'readwrite')
          const table = tx.objectStore('slots')
          const request = table.get('active')
          let result: number
          request.onsuccess = () => {
            const row = request.result
            if (mode === 'legacy') {
              const { date, countries, player, reports, seed } = row.save.state
              const ids = ['RUS', 'CHN', 'USA', 'DEU', 'IND', 'BRA']
              row.save = {
                version: 1,
                state: {
                  ruleset: 'foundation-1',
                  seed,
                  player,
                  // В v1 нет отдельных полей займов и погашения долга.
                  reports: reports.map(
                    (r: {
                      turn: number
                      opening: number
                      income: number
                      spent: number
                      closing: number
                      borrowed?: number
                      repaid?: number
                    }) => ({
                      turn: r.turn,
                      opening: r.opening,
                      income: r.income + (r.borrowed ?? 0),
                      spent: r.spent + (r.repaid ?? 0),
                      closing: r.closing,
                    })
                  ),
                  treasury: Object.fromEntries(
                    ids.map((id) => [id, countries[id].economy.treasury])
                  ),
                  year: date.year,
                  month: date.month,
                },
              }
              table.put(row)
            }
            if (mode === 'future') {
              row.save = { version: 99, payload: 'future-format-fixture' }
              table.put(row)
            }
            result = row.save.version
          }
          tx.oncomplete = () => {
            db.close()
            resolve(result)
          }
          tx.onabort = () => {
            db.close()
            reject(tx.error)
          }
        }
      }),
    fixture
  )
}

test('миграция активного слота исполняется при штатной загрузке', async ({ page }) => {
  await page.goto('./')
  const next = page.getByRole('button', { name: 'Завершить месяц' })
  await next.click()
  await expect(page.getByTestId('game-date')).toHaveText('01 февраля 2027')
  await slotVersion(page, 'legacy')
  await page.reload()
  await expect(page.getByTestId('game-date')).toHaveText('01 февраля 2027')
  expect(await slotVersion(page, 'read')).toBe(7)
  await next.click()
  await expect(page.getByTestId('game-date')).toHaveText('01 марта 2027')
})

test('несовместимое сохранение переживает загрузку и повторное чтение', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('game-date')).toBeVisible()
  await slotVersion(page, 'future')
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('более новой версии игры')
  await expect(page.getByRole('button', { name: 'Завершить месяц' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Прочитать сохранение ещё раз' }).click()
  await expect(page.getByRole('alert')).toContainText('более новой версии игры')
  expect(await slotVersion(page, 'read')).toBe(99)
})

test('ошибка записи не публикует и не сохраняет частичный ход', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('game-date')).toHaveText('01 января 2027')
  await page.evaluate(() => {
    Object.defineProperty(IDBObjectStore.prototype, 'put', {
      value() {
        throw new DOMException('fixture-quota', 'QuotaExceededError')
      },
    })
  })
  await page.getByRole('button', { name: 'Завершить месяц' }).click()
  await expect(page.getByRole('alert')).toContainText('IndexedDB')
  await expect(page.getByTestId('game-date')).toHaveText('01 января 2027')
  await page.reload()
  await expect(page.getByTestId('game-date')).toHaveText('01 января 2027')
  await page.getByRole('button', { name: 'Завершить месяц' }).click()
  await expect(page.getByTestId('game-date')).toHaveText('01 февраля 2027')
})
