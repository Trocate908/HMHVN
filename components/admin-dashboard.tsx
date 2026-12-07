'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Package, Receipt, Search, ShoppingBag, Store, Users, X } from 'lucide-react'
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

const orderStatuses = ['pending', 'confirmed', 'fulfilled', 'cancelled']
const paymentStatuses = ['unpaid', 'arranged', 'paid']

function statusClass(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9-]/g, '')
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
  return (
    <form action={saveProduct} className="form admin-form">
      <input type="hidden" name="id" value={product?.id || ''} />
      <div className="admin-form-grid">
        <label>
          Name
          <input name="name" required maxLength={160} defaultValue={product?.name} />
        </label>
        <label>
          Category
          <input name="category" maxLength={100} defaultValue={product?.category} />
        </label>
      </div>
      <label>
        Description
        <textarea name="description" maxLength={3000} defaultValue={product?.description} />
      </label>
      <div className="admin-form-grid">
        <label>
          Image URL (HTTPS)
          <input type="url" name="image_url" defaultValue={product?.image_url || ''} />
        </label>
        <label>
          Or upload a product photo
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" />
          <span>JPEG, PNG or WebP, up to 5 MB</span>
        </label>
      </div>
      {product?.image_url && (
        <div className="admin-image-preview">
          <img src={product.image_url} alt="" />
          <span>Current image</span>
        </div>
      )}
      {product && (
        <label className="check">
          <input type="checkbox" name="published" defaultChecked={product.published} /> Published
        </label>
      )}
      <button className="button">{product ? 'Save product' : 'Create product'}</button>
    </form>
  )
}

export function AdminDashboard({
  products,
  orders,
  settingsStatus,
  authError,
  visitorTotal = 0,
  visitorToday = 0,
}: {
  products: Product[]
  orders: Order[]
  settingsStatus?: string
  authError?: string
  visitorTotal?: number
  visitorToday?: number
}) {
  const [productQuery, setProductQuery] = useState('')
  const [productFilter, setProductFilter] = useState<'all' | 'published' | 'draft'>('all')
  const [orderQuery, setOrderQuery] = useState('')
  const [orderStatus, setOrderStatus] = useState('all')

  const publishedCount = products.filter(product => product.published).length
  const draftCount = products.length - publishedCount
  const pendingOrders = orders.filter(order => order.order_status === 'pending').length
  const unpaidOrders = orders.filter(order => order.payment_status !== 'paid').length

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

  return (
    <main className="wrap page admin-page">
      <div className="admin-heading">
        <div>
          <p className="eyebrow">OWNER DASHBOARD</p>
          <h1>Manage your store</h1>
          <p>Review products, options and order requests from one place.</p>
        </div>
        <form action={signOut}>
          <button className="button outline">Sign out</button>
        </form>
      </div>

      {authError && <p role="alert" className="error">Could not sign in. Check your details or try again later.</p>}

      <div className="admin-stats">
        <div className="admin-stat">
          <Package size={18} aria-hidden="true" />
          <div>
            <strong>{products.length}</strong>
            <span>Products</span>
          </div>
        </div>
        <div className="admin-stat">
          <Store size={18} aria-hidden="true" />
          <div>
            <strong>{publishedCount}</strong>
            <span>Published</span>
          </div>
        </div>
        <div className="admin-stat">
          <ShoppingBag size={18} aria-hidden="true" />
          <div>
            <strong>{draftCount}</strong>
            <span>Drafts</span>
          </div>
        </div>
        <div className="admin-stat">
          <Receipt size={18} aria-hidden="true" />
          <div>
            <strong>{orders.length}</strong>
            <span>Orders</span>
          </div>
        </div>
        <div className="admin-stat">
          <Receipt size={18} aria-hidden="true" />
          <div>
            <strong>{pendingOrders}</strong>
            <span>Pending</span>
          </div>
        </div>
        <div className="admin-stat">
          <Receipt size={18} aria-hidden="true" />
          <div>
            <strong>{unpaidOrders}</strong>
            <span>Unpaid</span>
          </div>
        </div>
        <div className="admin-stat">
          <Users size={18} aria-hidden="true" />
          <div>
            <strong>{visitorTotal}</strong>
            <span>Total visits</span>
          </div>
        </div>
        <div className="admin-stat">
          <Users size={18} aria-hidden="true" />
          <div>
            <strong>{visitorToday}</strong>
            <span>Visits today</span>
          </div>
        </div>
      </div>

      <OwnerSettings status={settingsStatus} />

      <section className="admin-section">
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
            <article className="admin-card admin-order" key={order.id}>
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

      <section className="admin-section">
        <div className="admin-section-head">
          <div>
            <h2>Products</h2>
            <p>New products start as drafts. Add at least one option, verify its price, then publish.</p>
          </div>
          <div className="admin-toolbar">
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

        <details className="admin-card admin-add-card">
          <summary>Add a product</summary>
          <ProductForm />
        </details>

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

      <p className="admin-back">
        <Link href="/shop">View the public shop <ArrowRight size={15} aria-hidden="true" /></Link>
      </p>
    </main>
  )
}