import { useCallback, useEffect, useState } from 'react'
import { MAX_ORDER_QUANTITY, ORDER_STORAGE_KEY, orderTotal, restoreOrder } from './order'
import type { OrderLine, OrderProduct } from './order'

export function useOrderCart(catalog: ReadonlyMap<string, OrderProduct>, ready = true) {
  const [stored] = useState(() => {
    try { return sessionStorage.getItem(ORDER_STORAGE_KEY) } catch { return null }
  })
  // Keep saved IDs until the remote catalog arrives; an empty loading catalog must not erase the cart.
  const [edited, setQuantities] = useState<Record<string, number> | null>(null)
  const quantities = edited ?? restoreOrder(stored, catalog)
  useEffect(() => {
    if (!ready) return
    try {
      const valid = restoreOrder(JSON.stringify(quantities), catalog)
      if (Object.keys(valid).length) sessionStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(valid))
      else sessionStorage.removeItem(ORDER_STORAGE_KEY)
    } catch {
      // Ordering still works when browser storage is unavailable.
    }
  }, [quantities, catalog, ready])

  const setQuantity = useCallback((id: string, quantity: number) => {
    if (!catalog.has(id) || !Number.isFinite(quantity)) return
    const nextQuantity = Math.max(0, Math.min(MAX_ORDER_QUANTITY, Math.floor(quantity)))
    setQuantities(previous => {
      previous = previous ?? restoreOrder(stored, catalog)
      if ((previous[id] ?? 0) === nextQuantity) return previous
      const next = { ...previous }
      if (nextQuantity) next[id] = nextQuantity
      else delete next[id]
      return next
    })
  }, [catalog, stored])

  const lines: OrderLine[] = Object.entries(quantities).flatMap(([id, quantity]) => {
    const product = catalog.get(id)
    return product ? [{ product, quantity }] : []
  })

  return {
    quantities,
    setQuantity,
    lines,
    count: lines.reduce((count, line) => count + line.quantity, 0),
    total: orderTotal(lines),
  }
}
