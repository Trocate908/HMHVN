'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CalendarDays, Home, LogOut, Package, Plus, Receipt, Search, Settings, ShoppingBag, Store, TrendingUp, Users, Wallet, X } from 'lucide-react'
import { money } from '../lib/store'
import { signOut, saveProduct, saveVariant, updateOrder } from '../app/admin/actions'
import { OwnerSettings } from './owner-settings'

type Variant = { id: string; name: string; price_cents: number; stock: number | null; available: boolean }
type Product = { id: string; name: string; description: string; category: string; image_url: string | null; published: boolean; store_variants: Variant[] }
type OrderItem = { id: string; product_name: string; variant_name: string; quantity: number; unit_price_cents: number }
type Order = {
  id: string
  created_at: string
  subtotal_cents: number
  customer_name: string
  customer_phone: string
  customer_email: string
  fulfillment: string
  address: string | null
  notes: string | null
  order_status: string
  payment_status: string
  store_order_items: OrderItem[]
}
export type Customer = {
  id: string
  name: string
  email: string
  phone: string | null
  createdAt: string
  lastSignInAt: string | null
  confirmed: boolean
  orderCount: number
  paidSpendCents: number
  lastOrderAt: string | null
}

const orderStatuses = ['pending', 'confirmed', 'fulfilled', 'cancelled']
const paymentStatuses = ['unpaid', 'arranged', 'paid']
const adminTabs = ['overview', 'orders', 'insights', 'products', 'customers', 'settings'] as const
type AdminTab = (typeof adminTabs)[number]

function isAdminTab(value: string | undefined): value is AdminTab {
  return !!value && adminTabs.includes(value as AdminTab)
}

function statusClass(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9-]/g, '')
}

function shortDate(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

function initials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'HH'
}

function VariantForm({ productId, variant }: { productId: string; variant?: Variant }) {
  return (
    <form action={saveVariant} className="form admin-form">
      <input type="hidden" name="id" value={variant?.id || ''} />
      <input type="hidden" name="product_id" value={productId} />
      <label>
        Option name
        <input name="name" required maxLength={160} defaultValue={variant?.name} />
      </label>
      <label>
        Price in ZAR
        <input name="price" type="number" min="0.01" step="0.01" required defaultValue={variant ? variant.price_cents / 100 : undefined} />
      </label>
      <label>
        Stock (leave blank for made to order)
        <input name="stock" type="number" min="0" defaultValue={variant?.stock ?? ''} />
      </label>
      <label className="check">
        <input type="checkbox" name="available" defaultChecked={variant?.available ?? true} /> Available
      </label>
      <button className="button">{variant ? 'Save option' : 'Add option'}</button>
    </form>
  )
}

function ProductForm({ product }: { product?: Product }) {
  const [preview, setPreview] = useState<string | null>(null)
  const image = preview || product?.image_url || ''

  return (
    <form action={saveProduct} className="form admin-form">
      <input type="hidden" name="id" value={product?.id || ''} />
      <div className="admin-form-grid">
        <label>
          Name
          <input name="name" required maxLength={160} defaultValue={product?.name} placeholder="e.g. Caroline occasional chair" />
        </label>
        <label>
          Category
          <input name="category" maxLength={100} defaultValue={product?.category} placeholder="e.g. Chairs and benches" />
        </label>
      </div>
      {!product && (
        <div className="admin-form-grid">
          <label>
            Starting price in ZAR
            <input name="price" type="number" min="0.01" step="0.01" required placeholder="e.g. 12500" />
          </label>
          <label>
            Option name
            <input name="variant_name" defaultValue="Standard" maxLength={160} required />
          </label>
        </div>
      )}
      <label>
        Description
        <textarea name="description" maxLength={3000} defaultValue={product?.description} placeholder="Describe the size, fabric, colour options and anything the customer should know." />
      </label>
      <div className="admin-form-grid">
        <label>
          Image URL (HTTPS)
          <input type="url" name="image_url" defaultValue={product?.image_url || ''} placeholder="https://..." />
        </label>
        <label>
          Or upload a product photo
          <input
            type="file"
            name="photo"
            accept="image/jpeg,image/png,image/webp"
            onChange={event => {
              const file = event.target.files?.[0]
              setPreview(current => {
                if (current) URL.revokeObjectURL(current)
                return file ? URL.createObjectURL(file) : null
              })
            }}
          />
          <span>JPEG, PNG or WebP, up to 5 MB. Uploading replaces the image URL.</span>
        </label>
      </div>
      {image && (
        <div className="admin-image-preview">
          <img src={image} alt="" />
          <span>{preview ? 'New image preview' : 'Current image'}</span>
        </div>
      )}
      <label className="check">
        <input type="checkbox" name="published" defaultChecked={product?.published ?? false} /> {product ? 'Published' : 'Publish immediately'}
      </label>
      <button className="button">{product ? 'Save product' : 'Create product'}</button>
    </form>
  )
}

export function AdminDashboard({
  products,
  orders,
  customers,
  settingsStatus,
  authError,
  visitorTotal = 0,
  visitorToday = 0,
  initialTab,
}: {
  products: Product[]
  orders: Order[]
  customers: Customer[]
  settingsStatus?: string
  authError?: string
  visitorTotal?: number
  visitorToday?: number
  initialTab?: string
}) {
  const [productQuery, setProductQuery] = useState('')
  const [productFilter, setProductFilter] = useState<'all' | 'published' | 'draft'>('all')
  const [orderQuery, setOrderQuery] = useState('')
  const [orderStatus, setOrderStatus] = useState('all')
  const [customerQuery, setCustomerQuery] = useState('')
  const [activeTab, setActiveTab] = useState<AdminTab>(() => isAdminTab(initialTab) ? initialTab : 'overview')
  const [showAddProduct, setShowAddProduct] = useState(products.length === 0)

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const publishedCount = products.filter(product => product.published).length
  const draftCount = products.length - publishedCount
  const pendingOrders = orders.filter(order => order.order_status === 'pending').length
  const activeOrders = orders.filter(order => order.order_status !== 'cancelled')
  const paidOrders = activeOrders.filter(order => order.payment_status === 'paid')
  const unpaidActiveOrders = activeOrders.length - paidOrders.length
  const revenueCents = paidOrders.reduce((total, order) => total + order.subtotal_cents, 0)
  const paidRate = activeOrders.length ? Math.round((paidOrders.length / activeOrders.length) * 100) : 0

  const topProducts = useMemo(() => {
    const totals = new Map<string, { name: string; quantity: number; revenue: number; image: string | null }>()
    for (const order of orders) {
      if (order.order_status === 'cancelled' || order.payment_status !== 'paid') continue
      for (const item of order.store_order_items) {
        const current = totals.get(item.product_name) || {
          name: item.product_name,
          quantity: 0,
          revenue: 0,
          image: products.find(product => product.name === item.product_name)?.image_url || null,
        }
        current.quantity += item.quantity
        current.revenue += item.quantity * item.unit_price_cents
        totals.set(item.product_name, current)
      }
    }
    return [...totals.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 3)
  }, [orders, products])

  const orderChannels = useMemo(() => {
    const totals = new Map<string, number>()
    for (const order of orders) {
      const label = order.fulfillment ? order.fulfillment.toLowerCase() : 'unspecified'
      totals.set(label, (totals.get(label) || 0) + 1)
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count }))
  }, [orders])

  const recentOrders = orders.slice(0, 4)

  const filteredProducts = useMemo(() => {
    const term = productQuery.trim().toLowerCase()
    return products.filter(product => {
      if (productFilter === 'published' && !product.published) return false
      if (productFilter === 'draft' && product.published) return false
      if (!term) return true
      return `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(term)
    })
  }, [products, productQuery, productFilter])

  const filteredOrders = useMemo(() => {
    const term = orderQuery.trim().toLowerCase()
    return orders.filter(order => {
      if (orderStatus !== 'all' && order.order_status !== orderStatus) return false
      if (!term) return true
      return `${order.id} ${order.customer_name} ${order.customer_phone} ${order.customer_email} ${order.fulfillment}`.toLowerCase().includes(term)
    })
  }, [orders, orderQuery, orderStatus])

  const filteredCustomers = useMemo(() => {
    const term = customerQuery.trim().toLowerCase()
    if (!term) return customers
    return customers.filter(customer => `${customer.name} ${customer.email} ${customer.phone || ''}`.toLowerCase().includes(term))
  }, [customers, customerQuery])

  return (
    <main className="wrap page admin-page">
      <div className="admin-shell">
        <header className="admin-topbar">
          <div className="admin-brand">
            <span className="admin-brand-mark"><Store size={20} aria-hidden="true" /></span>
            <div>
              <strong>Home Haven</strong>
              <span>Admin dashboard</span>
            </div>
          </div>
          <div className="admin-topbar-actions">
            <button type="button" className="admin-add-product-top" onClick={() => { selectTab('products'); setShowAddProduct(true) }}><Plus size={15} aria-hidden="true" /> Add product</button>
            <Link href="/shop" className="admin-shop-link">View shop <ArrowRight size={14} aria-hidden="true" /></Link>
            <form action={signOut}>
              <button className="admin-signout"><LogOut size={15} aria-hidden="true" /> Sign out</button>
            </form>
          </div>
        </header>

        {authError && <p role="alert" className="error">Could not sign in. Check your details or try again later.</p>}

        <section className="admin-overview" id="admin-overview" hidden={activeTab !== 'overview'}>
          <div className="admin-overview-head">
            <div>
              <p className="eyebrow">OWNER DASHBOARD</p>
              <h1>Overview</h1>
              <p>Welcome back. Here’s how your store is performing.</p>
            </div>
            <span className="admin-period"><CalendarDays size={15} aria-hidden="true" /> All time</span>
          </div>

          <div className="admin-metrics">
            <article className="admin-metric metric-sage">
              <div className="admin-metric-top">
                <span>Total visitors</span>
                <span className="admin-metric-icon"><Users size={18} aria-hidden="true" /></span>
              </div>
              <strong>{visitorTotal.toLocaleString('en-ZA')}</strong>
              <small><b>+{visitorToday.toLocaleString('en-ZA')}</b> visits today</small>
            </article>
            <article className="admin-metric metric-gold">
              <div className="admin-metric-top">
                <span>Total orders</span>
                <span className="admin-metric-icon"><ShoppingBag size={18} aria-hidden="true" /></span>
              </div>
              <strong>{orders.length.toLocaleString('en-ZA')}</strong>
              <small><b>{pendingOrders}</b> pending confirmation</small>
            </article>
            <article className="admin-metric metric-green">
              <div className="admin-metric-top">
                <span>Paid revenue</span>
                <span className="admin-metric-icon"><Wallet size={18} aria-hidden="true" /></span>
              </div>
              <strong>{money(revenueCents)}</strong>
              <small><b>{paidOrders.length}</b> paid orders</small>
            </article>
            <article className="admin-metric metric-clay">
              <div className="admin-metric-top">
                <span>Paid rate</span>
                <span className="admin-metric-icon"><TrendingUp size={18} aria-hidden="true" /></span>
              </div>
              <strong>{paidRate}%</strong>
              <small><b>{unpaidActiveOrders}</b> active awaiting payment</small>
            </article>
          </div>
        </section>

        <div className="admin-insights" id="admin-insights" hidden={activeTab !== 'insights'}>
          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <h2>Order channels</h2>
                <p>How customers are receiving their orders.</p>
              </div>
              <span className="admin-live">Live</span>
            </div>
            {orderChannels.length === 0 ? (
              <p className="admin-panel-empty">No order data yet.</p>
            ) : (
              <div className="admin-channel-list">
                {orderChannels.map((channel, index) => {
                  const percent = Math.round((channel.count / Math.max(orders.length, 1)) * 100)
                  return (
                    <div className="admin-channel" key={channel.label}>
                      <div className="admin-channel-row">
                        <span>{channel.label}</span>
                        <strong>{percent}%</strong>
                      </div>
                      <div className="admin-channel-track">
                        <span className={`admin-channel-bar bar-${index % 4}`} style={{ width: `${percent}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <h2>Top products</h2>
                <p>Best sellers by paid order value.</p>
              </div>
              <Link href="#products" className="admin-panel-link">See all <ArrowRight size={14} aria-hidden="true" /></Link>
            </div>
            {topProducts.length === 0 ? (
              <p className="admin-panel-empty">No paid product sales yet.</p>
            ) : (
              <div className="admin-top-list">
                {topProducts.map(product => (
                  <div className="admin-top-item" key={product.name}>
                    {product.image ? (
                      <img src={product.image} alt="" className="admin-top-thumb" />
                    ) : (
                      <span className="admin-top-thumb admin-top-thumb-empty"><ShoppingBag size={17} aria-hidden="true" /></span>
                    )}
                    <div>
                      <strong>{product.name}</strong>
                      <span>{product.quantity} sold</span>
                    </div>
                    <b>{money(product.revenue)}</b>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="admin-panel admin-recent" hidden={activeTab !== 'overview'}>
          <div className="admin-panel-head">
            <div>
              <h2>Recent orders</h2>
              <p>The latest requests from your storefront.</p>
            </div>
            <Link href="#orders" className="admin-panel-link">View all <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="admin-panel-empty">No orders yet.</p>
          ) : (
            <div className="admin-recent-list">
              {recentOrders.map(order => (
                <a href={`#order-${order.id}`} className="admin-recent-row" key={order.id}>
                  <span className="admin-avatar">{order.customer_name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'HH'}</span>
                  <div className="admin-recent-person">
                    <strong>{order.customer_name}</strong>
                    <span>#{order.id.slice(0, 8)} · {new Date(order.created_at).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}</span>
                  </div>
                  <span className="admin-recent-amount">{money(order.subtotal_cents)}</span>
                  <span className={`admin-badge status-${statusClass(order.order_status)}`}>{order.order_status}</span>
                </a>
              ))}
            </div>
          )}
        </section>

      <div hidden={activeTab !== 'settings'}>
        <OwnerSettings status={settingsStatus} />
      </div>

      <section className="admin-section" id="orders" hidden={activeTab !== 'orders'}>
        <div className="admin-section-head">
          <div>
            <h2>Orders</h2>
            <p>Update fulfillment and payment status as orders progress.</p>
          </div>
          <div className="admin-toolbar">
            <label className="admin-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={orderQuery}
                onChange={event => setOrderQuery(event.target.value)}
                placeholder="Search orders"
                aria-label="Search orders"
              />
              {orderQuery && (
                <button type="button" onClick={() => setOrderQuery('')} aria-label="Clear order search">
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </label>
            <select value={orderStatus} onChange={event => setOrderStatus(event.target.value)} aria-label="Filter orders by status">
              <option value="all">All statuses</option>
              {orderStatuses.map(status => <option key={status} value={status}>{status}</option>)}
            </select>
          </div>
        </div>

        {!orders.length && <p className="admin-empty">No orders yet.</p>}
        {orders.length > 0 && filteredOrders.length === 0 && <p className="admin-empty">No orders match these filters.</p>}

        <div className="admin-list">
          {filteredOrders.map(order => (
            <article className="admin-card admin-order" id={`order-${order.id}`} key={order.id}>
              <div className="admin-card-head">
                <div>
                  <h3>Order {order.id.slice(0, 8)}</h3>
                  <p>{new Date(order.created_at).toLocaleString('en-ZA')} · {money(order.subtotal_cents)}</p>
                </div>
                <div className="admin-badges">
                  <span className={`admin-badge status-${statusClass(order.order_status)}`}>{order.order_status}</span>
                  <span className={`admin-badge payment-${statusClass(order.payment_status)}`}>{order.payment_status}</span>
                </div>
              </div>

              <div className="admin-order-details">
                <p><strong>{order.customer_name}</strong> · {order.customer_phone}</p>
                <p>{order.customer_email}</p>
                <p>{order.fulfillment}{order.address ? ` · ${order.address}` : ''}</p>
                {order.notes && <p className="admin-note">{order.notes}</p>}
              </div>

              <ul className="admin-order-items">
                {order.store_order_items.map(item => (
                  <li key={item.id}>
                    <span>{item.product_name} — {item.variant_name}</span>
                    <span>× {item.quantity} · {money(item.unit_price_cents)} each</span>
                  </li>
                ))}
              </ul>

              <form action={updateOrder} className="admin-inline">
                <input type="hidden" name="id" value={order.id} />
                <label>
                  Order status
                  <select name="order_status" defaultValue={order.order_status}>
                    {orderStatuses.map(status => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <label>
                  Payment status
                  <select name="payment_status" defaultValue={order.payment_status}>
                    {paymentStatuses.map(status => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <button className="button">Save status</button>
              </form>
            </article>
          ))}
        </div>
      </section>

      <section className="admin-section" id="products" hidden={activeTab !== 'products'}>
        <div className="admin-section-head">
          <div>
            <h2>Products</h2>
            <p>New products start as drafts. Add at least one option, verify its price, then publish.</p>
          </div>
          <div className="admin-toolbar">
            <button type="button" className="admin-add-product" onClick={() => setShowAddProduct(true)}><Plus size={16} aria-hidden="true" /> Add product</button>
            <label className="admin-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={productQuery}
                onChange={event => setProductQuery(event.target.value)}
                placeholder="Search products"
                aria-label="Search products"
              />
              {productQuery && (
                <button type="button" onClick={() => setProductQuery('')} aria-label="Clear product search">
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </label>
            <div className="admin-chips" role="group" aria-label="Filter products by status">
              {(['all', 'published', 'draft'] as const).map(filter => (
                <button
                  key={filter}
                  type="button"
                  className={productFilter === filter ? 'admin-chip active' : 'admin-chip'}
                  aria-pressed={productFilter === filter}
                  onClick={() => setProductFilter(filter)}
                >
                  {filter === 'all' ? 'All' : filter === 'published' ? 'Published' : 'Drafts'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {showAddProduct && (
          <div className="admin-quick-add">
            <div className="admin-quick-add-head">
              <div>
                <span className="eyebrow">NEW PRODUCT</span>
                <h3>Add a product</h3>
                <p>Add the photo, price and details once. It stays a draft unless you tick publish.</p>
              </div>
              <button type="button" className="admin-quick-add-close" onClick={() => setShowAddProduct(false)} aria-label="Close add product form"><X size={18} aria-hidden="true" /></button>
            </div>
            <ProductForm />
          </div>
        )}

        {!products.length && <p className="admin-empty">No products yet.</p>}
        {products.length > 0 && filteredProducts.length === 0 && <p className="admin-empty">No products match these filters.</p>}

        <div className="admin-list">
          {filteredProducts.map(product => (
            <details className="admin-card admin-product" id={`product-${product.id}`} key={product.id}>
              <summary>
                <div className="admin-product-summary">
                  {product.image_url ? (
                    <img src={product.image_url} alt="" className="admin-thumb" />
                  ) : (
                    <span className="admin-thumb admin-thumb-empty"><ShoppingBag size={18} aria-hidden="true" /></span>
                  )}
                  <div>
                    <strong>{product.name}</strong>
                    <span>{product.category || 'Uncategorised'} · {product.store_variants.length} option{product.store_variants.length === 1 ? '' : 's'}</span>
                  </div>
                </div>
                <div className="admin-badges">
                  <span className={product.published ? 'admin-badge status-published' : 'admin-badge status-draft'}>{product.published ? 'Published' : 'Draft'}</span>
                </div>
              </summary>

              <ProductForm product={product} />

              <h3>Options</h3>
              <div className="admin-variants">
                {product.store_variants.map(variant => (
                  <div className="admin-variant" key={variant.id}>
                    <div className="admin-variant-head">
                      <strong>{variant.name}</strong>
                      <span>{money(variant.price_cents)}{variant.stock === null ? ' · made to order' : ` · ${variant.stock} in stock`}</span>
                      <span className={variant.available ? 'admin-badge status-confirmed' : 'admin-badge status-cancelled'}>{variant.available ? 'Available' : 'Unavailable'}</span>
                    </div>
                    <VariantForm productId={product.id} variant={variant} />
                  </div>
                ))}
              </div>
              <details className="admin-add-option">
                <summary>Add an option</summary>
                <VariantForm productId={product.id} />
              </details>
            </details>
          ))}
        </div>
      </section>

      <section className="admin-section" id="customers" hidden={activeTab !== 'customers'}>
        <div className="admin-section-head">
          <div>
            <h2>Customers</h2>
            <p>Registered shoppers and their order history.</p>
          </div>
          <div className="admin-toolbar">
            <label className="admin-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={customerQuery}
                onChange={event => setCustomerQuery(event.target.value)}
                placeholder="Search customers"
                aria-label="Search customers"
              />
              {customerQuery && (
                <button type="button" onClick={() => setCustomerQuery('')} aria-label="Clear customer search">
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </label>
          </div>
        </div>

        {!customers.length && <p className="admin-empty">No customer accounts yet.</p>}
        {customers.length > 0 && filteredCustomers.length === 0 && <p className="admin-empty">No customers match this search.</p>}

        <div className="admin-customer-list">
          {filteredCustomers.map(customer => (
            <article className="admin-card admin-customer" key={customer.id}>
              <div className="admin-customer-head">
                <span className="admin-avatar">{initials(customer.name)}</span>
                <div className="admin-customer-identity">
                  <strong>{customer.name}</strong>
                  <span>{customer.email}</span>
                </div>
                <span className={`admin-badge ${customer.confirmed ? 'status-confirmed' : 'status-pending'}`}>{customer.confirmed ? 'Verified' : 'Unverified'}</span>
              </div>
              <div className="admin-customer-meta">
                <div><span>Joined</span><strong>{shortDate(customer.createdAt)}</strong></div>
                <div><span>Last sign in</span><strong>{shortDate(customer.lastSignInAt)}</strong></div>
                <div><span>Orders</span><strong>{customer.orderCount}</strong></div>
                <div><span>Paid spend</span><strong>{money(customer.paidSpendCents)}</strong></div>
              </div>
              <div className="admin-customer-actions">
                <a href={`mailto:${customer.email}`}>Email</a>
                {customer.phone && <a href={`https://wa.me/${customer.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp</a>}
                <button type="button" onClick={() => { setOrderQuery(customer.email); selectTab('orders') }}>View orders</button>
                <span className="admin-customer-last">Last order {shortDate(customer.lastOrderAt)}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <p className="admin-back">
        <Link href="/shop">View the public shop <ArrowRight size={15} aria-hidden="true" /></Link>
      </p>

      <nav className="admin-bottom-nav" aria-label="Admin sections">
        <button type="button" className={activeTab === 'overview' ? 'active' : undefined} aria-current={activeTab === 'overview' ? 'page' : undefined} onClick={() => selectTab('overview')}><Home size={20} aria-hidden="true" /><span>Overview</span></button>
        <button type="button" className={activeTab === 'orders' ? 'active' : undefined} aria-current={activeTab === 'orders' ? 'page' : undefined} onClick={() => selectTab('orders')}><Receipt size={20} aria-hidden="true" /><span>Orders</span></button>
        <button type="button" className={activeTab === 'insights' ? 'active' : undefined} aria-current={activeTab === 'insights' ? 'page' : undefined} onClick={() => selectTab('insights')}><TrendingUp size={20} aria-hidden="true" /><span>Insights</span></button>
        <button type="button" className={activeTab === 'products' ? 'active' : undefined} aria-current={activeTab === 'products' ? 'page' : undefined} onClick={() => selectTab('products')}><Package size={20} aria-hidden="true" /><span>Products</span></button>
        <button type="button" className={activeTab === 'customers' ? 'active' : undefined} aria-current={activeTab === 'customers' ? 'page' : undefined} onClick={() => selectTab('customers')}><Users size={20} aria-hidden="true" /><span>Customers</span></button>
        <button type="button" className={activeTab === 'settings' ? 'active' : undefined} aria-current={activeTab === 'settings' ? 'page' : undefined} onClick={() => selectTab('settings')}><Settings size={20} aria-hidden="true" /><span>Settings</span></button>
      </nav>
      </div>
    </main>
  )
}