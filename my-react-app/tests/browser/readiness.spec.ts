import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { test, expect } from '@playwright/test'
import { loadEnv } from 'vite'
import { mockMenu } from './menu-fixture'

test.beforeEach(async ({ page }) => {
  await mockMenu(page)
  await page.route('https://maps.google.com/**', (route) => route.fulfill({ body: '' }))
})

test('home and gallery keep navigation and content inside narrow and wide screens', async ({ page }) => {
  for (const route of ['./', './galeria/']) {
    await page.goto(route)
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 390, 760, 761, 900, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await expect.poll(() => page.evaluate(() => {
        const header = document.querySelector('.header')!
        const home = header.querySelector('a')!.getBoundingClientRect()
        const nav = header.querySelector<HTMLElement>('.nav')!
        const mobile = header.querySelector<HTMLElement>('.mobile-menu-actions')!
        const actions = getComputedStyle(nav).display === 'none' ? mobile : nav
        const bounds = actions.getBoundingClientRect()
        return {
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          overlappingNavigation: home.right + 8 > bounds.left,
          clippedNavigation: bounds.right > window.innerWidth,
        }
      }), { message: `Navigation at ${route}, ${width}px` }).toEqual({
        overflow: false,
        overlappingNavigation: false,
        clippedNavigation: false,
      })
    }
  }
})

test('skip links and legal notices support keyboard access and restore focus', async ({ page }) => {
  await page.goto('./')
  // iOS WebKit's tab traversal depends on the OS keyboard-access setting.
  // Focus the actual skip link and verify its native keyboard activation.
  await page.locator('.skip-link').focus()
  await expect(page.locator('.skip-link')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()

  for (const label of ['Privacidade', 'Termos de utilização']) {
    const trigger = page.getByRole('button', { name: label, exact: true })
    await trigger.click()
    await expect(page.getByRole('dialog', { name: label, exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#site-notice')).not.toBeVisible()
    await expect(trigger).toBeFocused()
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).not.toBe('hidden')
  }
})

test('gallery photos load, cycle in both directions, and return keyboard focus', async ({ page }) => {
  await page.goto('./galeria/')
  await expect(page).toHaveTitle('Galeria | Bean Maputo')
  const photos = page.locator('.gallery-photo')
  for (let index = 0; index < await photos.count(); index++) {
    const image = photos.nth(index).locator('img')
    await image.scrollIntoViewIfNeeded()
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  }
  await photos.first().click()
  const dialog = page.getByRole('dialog', { name: 'Fotografia ampliada' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Anterior' }).click()
  await expect(dialog.locator('[aria-live]')).toHaveText('6 / 6')
  await dialog.getByRole('button', { name: 'Seguinte' }).click()
  await expect(dialog.locator('[aria-live]')).toHaveText('1 / 6')
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(photos.first()).toBeFocused()
})

test('ordering remains usable when browser storage is blocked', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      get() { throw new DOMException('Storage blocked', 'SecurityError') },
    })
  })
  await page.goto('./#menu')
  await page.getByRole('button', { name: 'Adicionar Tostas de abacate ao pedido', exact: true }).click()
  await page.locator('.order-cart-bar').click()
  await expect(page.getByRole('dialog', { name: 'O seu pedido' })).toContainText('430 MT')
  expect(errors).toEqual([])
})

test('the production build includes a direct gallery entry for static hosting', async ({ page }) => {
  const home = await readFile(resolve('dist/index.html'), 'utf8')
  const gallery = await readFile(resolve('dist/galeria/index.html'), 'utf8')
  expect(gallery).toBe(home)
  const response = await page.goto('./galeria/')
  expect(response?.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Pequenos momentos.')
  await page.reload()
  await expect(page).toHaveTitle('Galeria | Bean Maputo')
})

test('the reservation button opens the booking app only when its address is configured', async ({ page }) => {
  const env = { ...loadEnv('production', process.cwd(), 'VITE_'), ...process.env }
  const app = (env.VITE_BOOKING_APP_URL ?? '').trim().replace(/\/+$/, '')
  await page.goto('./')
  const button = page.locator('#reserve-table')
  if (!app) {
    await expect(button).toHaveCount(0)
    return
  }
  await expect(button).toHaveAttribute('href', `${app}/book/${env.VITE_BOOKING_SLUG}`)
  await expect(button).toHaveAttribute('data-nexzo-booking', `${app}/embed/${env.VITE_BOOKING_SLUG}`)
  await expect(page.locator(`script[src="${app}/widget.js"]`)).toHaveCount(1)
})
