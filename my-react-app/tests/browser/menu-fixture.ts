import type { Page } from '@playwright/test'
import { menuCategories } from '../../src/data/menu'
export const fixtureMenu = { currency: 'MZN', updatedAt: 1, categories: menuCategories.map(c => ({ id: c.id, name: c.name, items: c.groups ? c.groups.flatMap(g => g.items.map(i => ({ ...i, group: g.name, available: true }))) : (c.items ?? []).map(i => ({ ...i, group: '', available: true })) })) }
export async function mockMenu(page: Page) { await page.route('**/api/menu/**', route => route.fulfill({ json: fixtureMenu })) }
