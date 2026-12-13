import { test, expect } from '@playwright/test'
import { ORDER_STORAGE_KEY } from '../../src/order'
const dish = { id: 'tostas-de-abacate', name: 'Tosta publicada', description: 'Receita da casa', price: 475, available: true, group: '' }
const menu = (price = 475, available = true) => ({ currency: 'MZN', updatedAt: price, categories: [{ id: 'breakfast', name: 'Menu publicado', items: [{ ...dish, price, available }] }] })
test('remote prices update and a saved cart survives delayed menu loading', async ({ page }) => {
  await page.addInitScript(({ key }) => { if (!sessionStorage.getItem(key)) sessionStorage.setItem(key, JSON.stringify({ 'tostas-de-abacate': 2 })) }, { key: ORDER_STORAGE_KEY })
  let price = 475
  await page.route('**/api/menu/**', async route => { await new Promise(resolve => setTimeout(resolve, 250)); await route.fulfill({ json: menu(price) }) })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: dish.name, exact: true })).toBeVisible()
  await expect(page.locator('.menu-item strong')).toHaveText('475 MT')
  await page.locator('#start-order').click()
  await expect(page.getByRole('dialog')).toContainText('950 MT')
  await page.keyboard.press('Escape')
  price = 500
  await page.reload()
  await expect(page.locator('.menu-item strong')).toHaveText('500 MT')
  await page.locator('#start-order').click()
  await expect(page.getByRole('dialog')).toContainText(/1\s*000 MT/)
})
test('unavailable dishes cannot be ordered and API failure never restores old prices', async ({ page }) => {
  let failed = false
  await page.route('**/api/menu/**', route => failed ? route.fulfill({ status: 503, json: { error: 'Unavailable' } }) : route.fulfill({ json: menu(475, false) }))
  await page.goto('./')
  await expect(page.getByRole('button', { name: 'Menu publicado', exact: true })).toBeVisible()
  await expect(page.locator('.menu-item')).toHaveCount(0)
  failed = true
  await page.reload()
  await expect(page.locator('.menu-load-status')).toContainText('temporariamente')
  await expect(page.locator('.menu-item')).toHaveCount(0)
  await expect(page.locator('.menu-category-controls button')).toHaveCount(0)
})
