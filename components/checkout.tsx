'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { type CartItem, money, readCart, saveCart } from '../lib/store'
export function Checkout({ variants, catalogError }: { variants: { id: string; price_cents: number; stock: number | null; available: boolean }[]; catalogError: boolean }) {
 const [items, setItems] = useState<CartItem[] | null>(null); const [fulfillment, setFulfillment] = useState('delivery'); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false); const [reference, setReference] = useState('')
 const attempt = useRef<{ body: string; key: string } | null>(null)
 useEffect(() => { setItems(readCart()) }, [])
 async function submit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault(); if (!items?.length || busy) return
  const form = new FormData(event.currentTarget)
  const customer = Object.fromEntries(form.entries())
  const body = JSON.stringify({ customer, items: items.map(i => ({variantId: i.variantId, quantity: i.quantity, priceCents: i.priceCents})) })
  if (!attempt.current || attempt.current.body !== body) attempt.current = { body, key: crypto.randomUUID() }
  setBusy(true); setMessage('')
  try { const response = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': attempt.current.key }, body }); const data = await response.json(); if (!response.ok) { setMessage(data.error || 'We could not submit your request. Please try again.'); return } saveCart([]); setItems([]); setReference(data.reference) } catch { setMessage('We could not confirm your request. Please retry without changing the form to avoid a duplicate.') } finally { setBusy(false) }
 }
 if (reference) return <div className="empty"><p className="eyebrow">REQUEST RECEIVED</p><h2>Thank you for choosing Home Haven.</h2><p>Your request is pending confirmation. We&apos;ll contact you to arrange payment and delivery or collection.</p><p>Reference: <strong>{reference}</strong></p><Link href="/shop" className="button">Continue browsing</Link></div>
 if (!items) return <p>Loading checkout…</p>
 if (!items.length) return <div className="empty"><h2>Your cart is empty.</h2><Link href="/shop" className="button">Explore the collection</Link></div>
 if (catalogError) return <div className="empty"><h2>We couldn&apos;t check availability.</h2><p>Please try again later or contact us on WhatsApp.</p><a className="button" href="https://wa.me/27815416612">Chat on WhatsApp</a></div>
 const stale = items.some(i => { const current = variants.find(v => v.id === i.variantId); return !current || !current.available || current.price_cents !== i.priceCents || (current.stock !== null && current.stock < i.quantity) })
 if (stale) return <div className="empty"><h2>Your cart needs an update.</h2><p>An item&apos;s price or availability has changed. Remove it from your cart and add it again from the shop.</p><Link className="button" href="/cart">Review cart</Link></div>
 return <div className="cart-layout"><form className="form" onSubmit={submit}><h2>Your details</h2><label>Full name<input name="name" required maxLength={120} autoComplete="name" /></label><label>Phone number<input name="phone" type="tel" required minLength={5} maxLength={40} autoComplete="tel" /></label><label>Email address <span>(optional)</span><input name="email" type="email" maxLength={254} autoComplete="email" /></label><label>How would you like to receive your order?<select name="fulfillment" value={fulfillment} onChange={e => setFulfillment(e.target.value)}><option value="delivery">Delivery — to be confirmed</option><option value="collection">Collection — to be confirmed</option></select></label>{fulfillment === 'delivery' && <label>Delivery address<input name="address" required maxLength={500} autoComplete="street-address" /></label>}<label>Anything else? <span>(optional)</span><textarea name="notes" maxLength={1000} rows={4} /></label><p>By placing this request, you agree that we may use these details to contact you about your order.</p>{message && <p role="alert" className="error">{message}</p>}<button className="button" disabled={busy}>{busy ? 'Sending request…' : 'Place order request'}</button></form><aside className="summary"><h2>Your selection</h2>{items.map(i => <div className="summary-line" key={i.variantId}><span>{i.productName} · {i.variantName} × {i.quantity}</span><strong>{money(i.priceCents * i.quantity)}</strong></div>)}<div className="summary-line"><span>Product subtotal</span><strong>{money(items.reduce((n,i) => n+i.priceCents*i.quantity,0))}</strong></div><p>Payment, delivery charges and final confirmation are arranged later. No payment is taken now. Prices and availability are checked when you submit.</p><Link href="/cart" className="text-link">Edit cart →</Link></aside></div>
}
