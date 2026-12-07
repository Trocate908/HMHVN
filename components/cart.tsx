'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { type CartItem, money, readCart, saveCart, readOrders, rememberOrder } from '../lib/store'

type TrackedOrder = {
  reference: string
  createdAt: string
  orderStatus: string
  paymentStatus: string
  fulfillment: string
  subtotalCents: number
  items: { id: string; productName: string; variantName: string; quantity: number; unitPriceCents: number }[]
}

type TrackResult = { order?: TrackedOrder; error?: string }

const referencePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const statusLabels: Record<string, string> = { pending: 'Request received', confirmed: 'Confirmed', fulfilled: 'Completed', cancelled: 'Cancelled' }
const paymentLabels: Record<string, string> = { unpaid: 'Payment to be arranged', arranged: 'Payment arranged', paid: 'Paid' }
const steps = [
  { key: 'pending', label: 'Requested' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'fulfilled', label: 'Completed' },
]

async function fetchOrder(reference: string): Promise<TrackResult> {
  try {
    const response = await fetch(`/api/orders/track?reference=${encodeURIComponent(reference)}`, { cache: 'no-store' })
    const data = await response.json().catch(() => null)
    if (!response.ok || !data?.order) return { error: data?.error || 'We could not find that order.' }
    return { order: data.order as TrackedOrder }
  } catch {
    return { error: 'Tracking is unavailable right now. Please try again.' }
  }
}

function shortDate(value: string | number) {
  return new Date(value).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

function OrderCard({ reference, savedAt, result }: { reference: string; savedAt: number; result?: TrackResult }) {
  const short = reference.slice(0, 8).toUpperCase()
  const heading = (
    <div>
      <p className="order-ref">Order {short}</p>
      <p className="order-date">{result?.order ? shortDate(result.order.createdAt) : `Saved ${shortDate(savedAt)}`}</p>
    </div>
  )

  if (!result) {
    return <article className="order-card"><div className="order-top">{heading}</div><p className="order-loading">Checking the latest status…</p></article>
  }

  const order = result.order
  if (!order) {
    return <article className="order-card"><div className="order-top">{heading}</div><p role="alert" className="error">{result.error}</p></article>
  }

  const cancelled = order.orderStatus === 'cancelled'
  const current = steps.findIndex(step => step.key === order.orderStatus)

  return (
    <article className="order-card">
      <div className="order-top">
        {heading}
        <span className={`status-chip status-${cancelled ? 'cancelled' : order.orderStatus}`}>{statusLabels[order.orderStatus] || order.orderStatus}</span>
      </div>
      {cancelled ? (
        <p className="order-cancelled">This order was cancelled. Contact us if you would like to reopen it.</p>
      ) : (
        <ol className="order-steps">
          {steps.map((step, index) => (
            <li key={step.key} className={index < current ? 'done' : index === current ? 'current' : ''}>{step.label}</li>
          ))}
        </ol>
      )}
      <ul className="order-items">
        {order.items.map(item => (
          <li key={item.id}><span>{item.productName} · {item.variantName} × {item.quantity}</span><strong>{money(item.unitPriceCents * item.quantity)}</strong></li>
        ))}
      </ul>
      <div className="order-total"><span>Subtotal</span><strong>{money(order.subtotalCents)}</strong></div>
      <p className="order-payment">
        {order.fulfillment === 'collection' ? 'Collection' : 'Delivery'} · {paymentLabels[order.paymentStatus] || order.paymentStatus}
      </p>
    </article>
  )
}

export function Cart() {
  const [tab, setTab] = useState<'cart' | 'orders'>('cart')
  const [items, setItems] = useState<CartItem[] | null>(null)
  const [saved, setSaved] = useState<{ reference: string; createdAt: number }[]>([])
  const [tracked, setTracked] = useState<Record<string, TrackResult>>({})
  const [reference, setReference] = useState('')
  const [lookupError, setLookupError] = useState('')
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    const sync = () => setItems(readCart())
    sync()
    setSaved(readOrders())
    window.addEventListener('cart-changed', sync)
    return () => window.removeEventListener('cart-changed', sync)
  }, [])

  useEffect(() => {
    let active = true
    saved.forEach(entry => {
      void fetchOrder(entry.reference).then(result => {
        if (active) setTracked(current => ({ ...current, [entry.reference]: result }))
      })
    })
    return () => { active = false }
  }, [saved])

  function update(next: CartItem[]) {
    setItems(next)
    saveCart(next)
  }

  function setQuantity(variantId: string, quantity: number) {
    if (!items) return
    update(items.map(item => item.variantId === variantId ? { ...item, quantity: Math.max(1, Math.min(20, quantity)) } : item))
  }

  async function lookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = reference.trim().toLowerCase()
    setLookupError('')
    if (!referencePattern.test(value)) {
      setLookupError('Paste the full order reference from your confirmation screen.')
      return
    }
    setChecking(true)
    const result = await fetchOrder(value)
    setChecking(false)
    if (result.error) { setLookupError(result.error); return }
    setTracked(current => ({ ...current, [value]: result }))
    rememberOrder(value)
    setSaved(readOrders())
    setReference('')
  }

  const count = items?.reduce((total, item) => total + item.quantity, 0) || 0
  const subtotal = items?.reduce((total, item) => total + item.priceCents * item.quantity, 0) || 0

  return (
    <div className="cart-orders">
      <div className="tabbar" role="tablist" aria-label="Cart and orders">
        <button type="button" role="tab" aria-selected={tab === 'cart'} onClick={() => setTab('cart')}>Cart{count ? ` (${count})` : ''}</button>
        <button type="button" role="tab" aria-selected={tab === 'orders'} onClick={() => setTab('orders')}>My orders{saved.length ? ` (${saved.length})` : ''}</button>
      </div>

      {tab === 'cart' ? (
        !items ? <p className="order-loading">Loading your cart…</p>
          : !items.length ? (
            <div className="empty">
              <h2>Your cart is waiting.</h2>
              <p>Let&apos;s find something you love.</p>
              <Link className="button" href="/shop">Explore the collection</Link>
            </div>
          ) : (
            <div className="cart-layout">
              <div>
                {items.map(item => (
                  <div className="cart-item" key={item.variantId}>
                    <div>
                      <h3>{item.productName}</h3>
                      <p className="cart-item-variant">{item.variantName}</p>
                      <button className="cart-remove" type="button" onClick={() => update(items.filter(i => i.variantId !== item.variantId))}>
                        <Trash2 size={15} aria-hidden="true" /> Remove
                      </button>
                    </div>
                    <div className="cart-item-side">
                      <div className="qty">
                        <button type="button" aria-label={`Decrease quantity of ${item.productName}`} onClick={() => setQuantity(item.variantId, item.quantity - 1)}><Minus size={15} aria-hidden="true" /></button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button type="button" aria-label={`Increase quantity of ${item.productName}`} onClick={() => setQuantity(item.variantId, item.quantity + 1)}><Plus size={15} aria-hidden="true" /></button>
                      </div>
                      <strong>{money(item.priceCents * item.quantity)}</strong>
                    </div>
                  </div>
                ))}
              </div>
              <aside className="summary">
                <h2>Order summary</h2>
                <div className="summary-line"><span>Product subtotal</span><strong>{money(subtotal)}</strong></div>
                <p>Delivery and payment will be arranged with you after your request. Prices and availability are confirmed at checkout.</p>
                <Link href="/checkout" className="button">Continue to checkout</Link>
                <button type="button" className="text-link tab-link" onClick={() => setTab('orders')}>Track an order →</button>
                <Link href="/shop" className="tab-link">Continue shopping →</Link>
              </aside>
            </div>
          )
      ) : (
        <section className="orders">
          <form className="track-form" onSubmit={lookup}>
            <label htmlFor="track-reference">Track an order</label>
            <div className="track-row">
              <input id="track-reference" value={reference} onChange={e => { setReference(e.target.value); setLookupError('') }} placeholder="Paste your order reference" autoComplete="off" spellCheck={false} />
              <button className="button" disabled={checking}>{checking ? 'Checking…' : 'Track'}</button>
            </div>
            {lookupError && <p role="alert" className="error">{lookupError}</p>}
            <p className="track-hint">Orders placed on this device appear below automatically. You can also paste the full reference from your confirmation.</p>
          </form>
          {saved.length === 0 ? (
            <div className="empty">
              <h2>No orders yet.</h2>
              <p>When you place an order request, you can follow its progress here — from request received to delivery.</p>
              <Link className="button" href="/shop">Explore the collection</Link>
            </div>
          ) : (
            <div className="order-list">
              {saved.map(entry => <OrderCard key={entry.reference} reference={entry.reference} savedAt={entry.createdAt} result={tracked[entry.reference]} />)}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
