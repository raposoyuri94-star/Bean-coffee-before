import { useEffect, useMemo, useState } from 'react'
import { menuCategories } from './data/menu'
import { createOrderCatalog } from './order'
import { parsePublishedMenu } from './publishedMenu'
import type { MenuCategory } from './data/menu'

const app = (import.meta.env.VITE_BOOKING_APP_URL ?? '').trim().replace(/\/+$/, '')
const slug = (import.meta.env.VITE_BOOKING_SLUG ?? '').trim()
const remote = !!app && !!slug

export function usePublishedMenu() {
  const [state, setState] = useState<{ categories: MenuCategory[]; loading: boolean; failed: boolean; version: string }>({ categories: remote ? [] : menuCategories, loading: remote, failed: false, version: 'initial' })
  useEffect(() => {
    if (!remote) return
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)
    let active = true
    fetch(`${app}/api/menu/${encodeURIComponent(slug)}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw Error('Menu unavailable')
        const value = await response.json()
        const categories = parsePublishedMenu(value)
        if (active) setState({ categories, loading: false, failed: false, version: String(value.updatedAt ?? 'published') })
      })
      .catch(() => { if (active) setState({ categories: [], loading: false, failed: true, version: 'unavailable' }) })
      .finally(() => clearTimeout(timeout))
    return () => { active = false; clearTimeout(timeout); controller.abort() }
  }, [])
  const catalog = useMemo(() => createOrderCatalog(state.categories.flatMap(c => c.groups ? c.groups.flatMap(g => g.items) : c.items ?? [])), [state.categories])
  return { ...state, catalog }
}
