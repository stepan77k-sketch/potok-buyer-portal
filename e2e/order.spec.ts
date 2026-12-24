import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Заявка № 853933' })).toBeVisible()
})

test('10 строк и оригинальный PDF по кнопке', async ({ page }) => {
  await expect(page.locator('tbody tr')).toHaveCount(10)
  await expect(page.locator('tbody .matched')).toHaveCount(9)
  await expect(page.locator('.amount')).toHaveText('131 786 ₽')
  await expect(page.getByText('Не оплачен')).toBeVisible()
  const downloaded = page.waitForEvent('download')
  await page.getByRole('link', { name: /Скачать счёт/ }).click()
  const file = await downloaded
  expect(file.suggestedFilename()).toBe('invoice-demo.pdf')
  expect(
    readFileSync(await file.path()).equals(readFileSync('public/materials/invoice-demo.pdf')),
  ).toBe(true)
})

test('подбор, фильтры, поиск, пустой результат и сброс', async ({ page }) => {
  const rows = page.locator('tbody tr')
  await page.getByRole('button', { name: 'Тройник DN160/110 45°' }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Тройник DN160/110 45°')
  await expect(rows).toContainText('4 шт.')
  await expect(rows).not.toContainText('₽')
  await expect(page.locator('.amount')).toHaveText('131 786 ₽')
  await page.getByRole('button', { name: /Подобраны/ }).click()
  await expect(rows).toHaveCount(9)
  await page.getByRole('searchbox').fill('DEMO-008')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('48 700 ₽')
  await expect(rows).toContainText('5–7 раб. дней')
  await expect(page.locator('.amount')).toHaveText('131 786 ₽')
  await page.getByRole('searchbox').fill('другое')
  await page.getByRole('button', { name: 'Показать все позиции' }).click()
  await expect(rows).toHaveCount(10)
})

test('состав после поиска, клавиатура и возврат фокуса', async ({ page }) => {
  await page.getByRole('searchbox').fill('DEMO-008')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('48 700 ₽')
  const trigger = page.getByRole('button', { name: 'Состав счёта и сроки' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const modal = page.getByRole('dialog', { name: 'Что входит в счёт' })
  await expect(modal.getByRole('button', { name: 'Закрыть' })).toBeFocused()
  await expect(modal).toContainText('Отгрузка после оплаты')
  await expect(modal.locator('dt span')).toHaveText([
    '2–3 рабочих дня', '5–7 рабочих дней', 'Всего в счёте',
  ])
  await expect(modal.locator('dt small')).toHaveText(['7 позиций', '2 позиции', '9 позиций'])
  await expect(modal.locator('dd')).toHaveText(['65 844 ₽', '65 942 ₽', '131 786 ₽'])
  await expect(modal).toContainText('Не входит в счёт')
  await expect(modal).toContainText('Тройник DN160/110 45° · 4 шт.')
  await expect(modal).toContainText('Уточняем цену и срок отгрузки')
  await page.keyboard.press('Escape')
  await expect(modal).not.toBeVisible()
  await expect(trigger).toBeFocused()
  await expect(page.getByRole('searchbox')).toHaveValue('DEMO-008')
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: /Скачать счёт/ }).click()
  expect(readFileSync(await (await download).path()).equals(readFileSync('public/materials/invoice-demo.pdf'))).toBe(true)
  await expect(page.getByText('Не оплачен')).toBeVisible()
})

test('демо меняет состояние, согласование не меняет оплату', async ({ page }) => {
  const demo = page.getByRole('button', { name: /Демо/ })
  await demo.click()
  await page.getByRole('button', { name: 'Принята' }).click()
  await expect(page.locator('tbody .pending')).toHaveCount(10)
  await expect(page.getByRole('link', { name: /Скачать счёт/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Состав счёта и сроки' })).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText('DEMO-853933')
  await expect(page.locator('body')).not.toContainText('₽')
  await demo.click()
  await page.getByRole('button', { name: 'Согласование' }).click()
  await page.getByRole('button', { name: 'Согласовать 9 позиций' }).click()
  await page.getByRole('button', { name: 'Отмена' }).click()
  await expect(page).toHaveURL(/stage=review/)
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await page.getByRole('button', { name: 'Согласовать 9 позиций' }).click()
  await page.getByRole('button', { name: 'Подтвердить' }).click()
  await expect(page).toHaveURL(/stage=approved/)
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: /Скачать счёт/ }).click()
  expect(readFileSync(await (await download).path()).equals(readFileSync('public/materials/invoice-demo.pdf'))).toBe(true)
  await expect(page.getByText('Не оплачен')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Предложение согласовано' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/stage=review/)
})

test('реквизиты, история и выход по Escape', async ({ page }) => {
  const buyer = page.getByRole('button', { name: /Реквизиты покупателя/ })
  await buyer.click()
  await expect(page.locator('dialog dd')).toHaveText([
    'ООО Учебный покупатель', '0000000000', '000000000', 'Учебный адрес, дом 0', 'buyer@example.com',
  ])
  await page.keyboard.press('Escape')
  await expect(buyer).toBeFocused()
  await page.getByRole('button', { name: 'Все реквизиты' }).click()
  const modal = page.getByRole('dialog')
  await expect(modal).toContainText('buyer@example.com')
  await expect(modal).toContainText('Учебный адрес, дом 0')
  await page.keyboard.press('Escape')
  await expect(modal).not.toBeVisible()
  await page.getByRole('button', { name: 'История заявки' }).click()
  await expect(modal).toContainText('Согласование')
  await page.getByRole('button', { name: 'Закрыть' }).click()
  await expect(modal).not.toBeVisible()
})

test('в узком окне все строки помещаются без горизонтальной прокрутки', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 360, 390, 430, 740, 768, 820, 991, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    const overflows = await page.evaluate(() => {
      const blocks = document.querySelectorAll(
        'html, .status-body, .invoice-card, .items, .payer-strip, .filters, tbody tr, .product, .title-row, .top-inner',
      )
      return Array.from(blocks)
        .filter((x) => x.scrollWidth > x.clientWidth + 1)
        .map((x) => x.className || x.nodeName)
    })
    expect(overflows, `Ширина ${width}px`).toEqual([])
    if ([320, 390, 768, 1440].includes(width)) {
      await page.getByRole('button', { name: 'Состав счёта и сроки' }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
      await dialog.getByRole('button', { name: 'Закрыть' }).click()
    }
  }
})
