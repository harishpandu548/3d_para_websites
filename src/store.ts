import { useEffect, useState } from 'react'
import { productById, type Product } from './catalog'

export type Line = { key: string; id: string; size: string; color: string; quantity: number }
const storageKey = 'void-form-bag-v1'
export const maxQuantity = 99

function readBag(): Line[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.flatMap(line => {
      const product = productById[line?.id]
      if (!product || !product.sizes.includes(line.size) || !product.colors.some(color => color.name === line.color)
        || !Number.isInteger(line.quantity) || line.quantity < 1) return []
      return [{ key: lineKey(product.id, line.size, line.color), id: product.id, size: line.size, color: line.color, quantity: Math.min(line.quantity, maxQuantity) }]
    })
  } catch { return [] }
}

function lineKey(id: string, size: string, color: string) { return `${id}|${size}|${color}` }

export function useBag() {
  const [lines, setLines] = useState(readBag)
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(lines)) } catch { /* The bag still works in memory. */ }
  }, [lines])

  const count = lines.reduce((total, line) => total + line.quantity, 0)
  const subtotal = lines.reduce((total, line) => total + productById[line.id].price * line.quantity, 0)
  function add(product: Product, size: string, color: string, quantity: number) {
    const key = lineKey(product.id, size, color)
    const available = maxQuantity - (lines.find(line => line.key === key)?.quantity ?? 0)
    const added = Math.min(quantity, available)
    if (!added) return 0
    setLines(current => {
      const line = current.find(item => item.key === key)
      return line
        ? current.map(item => item.key === key ? { ...item, quantity: Math.min(maxQuantity, item.quantity + added) } : item)
        : [...current, { key, id: product.id, size, color, quantity: added }]
    })
    return added
  }
  function change(key: string, delta: number) {
    setLines(current => current.map(line => line.key === key
      ? { ...line, quantity: Math.min(maxQuantity, Math.max(1, line.quantity + delta)) }
      : line))
  }
  function remove(key: string) { setLines(current => current.filter(line => line.key !== key)) }
  return { lines, count, subtotal, add, change, remove }
}
