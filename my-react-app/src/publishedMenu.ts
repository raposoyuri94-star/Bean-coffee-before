import { createOrderCatalog } from './order'
import type { MenuCategory } from './data/menu'
import type { MenuProduct } from './order'

export function parsePublishedMenu(value: unknown): MenuCategory[] {
  if (!value || typeof value !== 'object' || !Array.isArray((value as { categories?: unknown }).categories)) throw Error('Invalid menu')
  const data = value as { categories: { id: string; name: string; items: (MenuProduct & { available: boolean; group: string })[] }[] }
  if (data.categories.length > 30) throw Error('Too many categories')
  let count = 0
  const categories = data.categories.map(category => {
    if (!category || typeof category.id !== 'string' || typeof category.name !== 'string' || !Array.isArray(category.items)) throw Error('Invalid category')
    const groups = new Map<string, MenuProduct[]>()
    for (const item of category.items) {
      if (++count > 500 || !item || typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.description !== 'string' || typeof item.group !== 'string' || typeof item.available !== 'boolean' || typeof item.price !== 'number' || !Number.isFinite(item.price) || item.price < 0) throw Error('Invalid item')
      if (!item.available) continue
      const group = groups.get(item.group) ?? []
      group.push({ id: item.id, name: item.name, description: item.description, price: item.price })
      groups.set(item.group, group)
    }
    if ([...groups.keys()].every(name => !name)) return { id: category.id, name: category.name, items: groups.get('') ?? [] }
    return { id: category.id, name: category.name, groups: [...groups].map(([name, items]) => ({ name, items })) }
  })
  createOrderCatalog(categories.flatMap(c => c.groups ? c.groups.flatMap(g => g.items) : c.items ?? []))
  return categories
}
