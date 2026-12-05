'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { type CartItem, money, readCart, saveCart } from '../lib/store'
export function Cart() {
 const [items, setItems] = useState<CartItem[] | null>(null)
 useEffect(() => { setItems(readCart()) }, [])
 function update(next: CartItem[]) { setItems(next); saveCart(next) }
 if (!items) return <p>Loading your cart…</p>
 if (!items.length) return <div className="empty"><h2>Your cart is waiting.</h2><p>Let&apos;s find something you love.</p><Link className="button" href="/shop">Explore the collection</Link></div>
 return <div className="cart-layout"><div>{items.map(item => <div className="cart-row" key={item.variantId}><div><h3>{item.productName}</h3><p>{item.variantName}</p><button className="link-button" onClick={() => update(items.filter(i => i.variantId !== item.variantId))}>Remove</button></div><div><label htmlFor={`qty-${item.variantId}`}>Quantity</label><input id={`qty-${item.variantId}`} type="number" min="1" max="20" value={item.quantity} onChange={e => update(items.map(i => i.variantId === item.variantId ? { ...i, quantity: Math.max(1, Math.min(20, Number(e.target.value) || 1)) } : i))} /><strong>{money(item.priceCents * item.quantity)}</strong></div></div>)}</div><aside className="summary"><h2>Order summary</h2><div className="summary-line"><span>Product subtotal</span><strong>{money(items.reduce((n, i) => n + i.priceCents * i.quantity, 0))}</strong></div><p>Delivery and payment will be arranged with you after your request. Prices and availability are confirmed at checkout.</p><Link href="/checkout" className="button">Continue to checkout</Link><Link href="/shop" className="text-link">Continue shopping →</Link></aside></div>
}
