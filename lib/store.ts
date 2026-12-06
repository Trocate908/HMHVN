export type Variant = { id: string; name: string; price_cents: number; stock: number | null; available: boolean }
export type Product = { id: string; name: string; description: string; category: string; image_url: string | null; store_variants: Variant[] }
export type CartItem = { variantId: string; productName: string; variantName: string; priceCents: number; quantity: number }
export const money = (cents: number) => new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 2 }).format(cents / 100)
export const cartKey = 'home-haven-cart-v1'
export function readCart(): CartItem[] {
  try {
    const value = JSON.parse(localStorage.getItem(cartKey) || '[]')
    if (!Array.isArray(value)) return []
    return value.filter((item): item is CartItem => item && typeof item.variantId === 'string' && typeof item.productName === 'string' && typeof item.variantName === 'string' && Number.isSafeInteger(item.priceCents) && item.priceCents > 0 && Number.isSafeInteger(item.quantity) && item.quantity > 0 && item.quantity <= 20).slice(0, 30)
  } catch { return [] }
}
export function saveCart(items: CartItem[]) { localStorage.setItem(cartKey, JSON.stringify(items)); window.dispatchEvent(new Event('cart-changed')) }
