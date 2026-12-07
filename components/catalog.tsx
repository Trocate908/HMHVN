'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, MessageCircle, Search, ShoppingBag, X } from 'lucide-react'
import type { Product } from '../lib/store'
import { money, readCart, saveCart } from '../lib/store'

const WHATSAPP = 'https://wa.me/27815416612'

function lowestPrice(product: Product) {
  const prices = product.store_variants.map(v => v.price_cents).filter(price => Number.isFinite(price) && price > 0)
  return prices.length ? Math.min(...prices) : 0
}

function ProductCard({ product, onOpen }: { product: Product; onOpen: (product: Product) => void }) {
  const variants = product.store_variants.filter(v => v.available && (v.stock === null || v.stock > 0))
  const [variantId, setVariantId] = useState(variants[0]?.id || '')
  const [added, setAdded] = useState(false)
  const selected = variants.find(v => v.id === variantId) || variants[0]
  const price = selected?.price_cents ?? lowestPrice(product)

  function add() {
    if (!selected) return
    const cart = readCart()
    const current = cart.find(i => i.variantId === selected.id)
    if (current) current.quantity = Math.min(current.quantity + 1, 20)
    else cart.push({ variantId: selected.id, productName: product.name, variantName: selected.name, priceCents: selected.price_cents, quantity: 1 })
    saveCart(cart)
    setAdded(true)
  }

  return (
    <article className="product-card">
      <div className="product-image" role="button" tabIndex={0} aria-label={`View ${product.name}`} onClick={() => onOpen(product)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(product) } }}>
        {product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" /> : <span>{product.name}</span>}
        {product.store_variants.length === 0 && <span className="product-badge">Enquire</span>}
      </div>
      <div className="product-copy">
        <p className="product-price">{money(price)}</p>
        <h3 className="product-name">{product.name}</h3>
        {product.category && <p className="product-category">{product.category}</p>}
        {variants.length > 0 ? (
          <>
            {variants.length > 1 && (
              <select
                value={selected?.id || ''}
                aria-label={`Choose an option for ${product.name}`}
                onChange={event => { setVariantId(event.target.value); setAdded(false) }}
              >
                {variants.map(v => <option key={v.id} value={v.id}>{v.name} — {money(v.price_cents)}</option>)}
              </select>
            )}
            <button className={added ? 'product-add added' : 'product-add'} onClick={add} aria-live="polite">
              {added ? <><Check size={15} aria-hidden="true" /> Added</> : <><ShoppingBag size={15} aria-hidden="true" /> Add to cart</>}
            </button>
          </>
        ) : (
          <a className="product-add" href={WHATSAPP}>
            Enquire <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  )
}

function ProductDetail({ product, onClose }: { product: Product; onClose: () => void }) {
  const variants = product.store_variants.filter(v => v.available && (v.stock === null || v.stock > 0))
  const [variantId, setVariantId] = useState(variants[0]?.id || '')
  const [added, setAdded] = useState(false)
  const selected = variants.find(v => v.id === variantId) || variants[0]
  const price = selected?.price_cents ?? lowestPrice(product)

  function add() {
    if (!selected) return
    const cart = readCart()
    const current = cart.find(i => i.variantId === selected.id)
    if (current) current.quantity = Math.min(current.quantity + 1, 20)
    else cart.push({ variantId: selected.id, productName: product.name, variantName: selected.name, priceCents: selected.price_cents, quantity: 1 })
    saveCart(cart)
    setAdded(true)
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  return (
    <div className="product-modal" role="dialog" aria-modal="true" aria-label={product.name} onClick={onClose}>
      <div className="product-modal-panel" onClick={event => event.stopPropagation()}>
        <button className="product-modal-close" type="button" onClick={onClose} aria-label="Close product details">
          <X size={18} aria-hidden="true" />
        </button>
        <div className="product-modal-image">
          {product.image_url ? <img src={product.image_url} alt={product.name} /> : <span>{product.name}</span>}
        </div>
        <div className="product-modal-copy">
          {product.category && <p className="product-category">{product.category}</p>}
          <h2 className="product-modal-name">{product.name}</h2>
          {product.description && <p className="product-modal-desc">{product.description}</p>}
          <p className="product-price">{money(price)}</p>
          {variants.length > 0 ? (
            <>
              {variants.length > 1 && (
                <select
                  value={selected?.id || ''}
                  aria-label={`Choose an option for ${product.name}`}
                  onChange={event => { setVariantId(event.target.value); setAdded(false) }}
                >
                  {variants.map(v => <option key={v.id} value={v.id}>{v.name} — {money(v.price_cents)}</option>)}
                </select>
              )}
              <button className={added ? 'product-add added' : 'product-add'} onClick={add} aria-live="polite">
                {added ? <><Check size={15} aria-hidden="true" /> Added</> : <><ShoppingBag size={15} aria-hidden="true" /> Add to cart</>}
              </button>
            </>
          ) : (
            <a className="product-add" href={WHATSAPP}>
              Enquire <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          )}
          <a className="product-modal-whatsapp" href={`${WHATSAPP}?text=${encodeURIComponent(`Hi Home Haven, I am interested in ${product.name} (${money(price)}). Is it available?`)}`} target="_blank" rel="noopener">
            Ask on WhatsApp <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  )
}

export function Catalog({ products, error }: { products: Product[]; error: boolean }) {
  const [query, setQuery] = useState('')
  const [openProduct, setOpenProduct] = useState<Product | null>(null)
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState('featured')

  const categories = useMemo(() => {
    const seen: string[] = []
    products.forEach(product => {
      const name = (product.category || '').trim()
      if (name && !seen.includes(name)) seen.push(name)
    })
    return ['All', ...seen.sort((a, b) => a.localeCompare(b))]
  }, [products])

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase()
    const list = products.filter(product => {
      if (category !== 'All' && (product.category || '').trim() !== category) return false
      if (!term) return true
      return `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(term)
    })
    if (sort === 'price-asc') return [...list].sort((a, b) => lowestPrice(a) - lowestPrice(b))
    if (sort === 'price-desc') return [...list].sort((a, b) => lowestPrice(b) - lowestPrice(a))
    if (sort === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [products, query, category, sort])

  return (
    <>
      <div className="shop-bar">
        <div className="shop-bar-top wrap">
          <Link className="shop-brand" href="/">
            HOME HAVEN <small>PRETORIA</small>
          </Link>
          <form className="shop-search" role="search" onSubmit={event => event.preventDefault()}>
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search the collection"
              aria-label="Search products"
              disabled={error}
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </form>
        </div>

        {!error && products.length > 0 && (
          <>
            {categories.length > 1 && (
              <div className="shop-chips" role="group" aria-label="Filter by category">
                {categories.map(name => (
                  <button
                    key={name}
                    type="button"
                    className="shop-chip"
                    aria-pressed={category === name}
                    onClick={() => setCategory(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
            <div className="shop-tools wrap">
              <p aria-live="polite"><strong>{visible.length}</strong> {visible.length === 1 ? 'item' : 'items'}</p>
              <label className="shop-sort">
                Sort
                <select value={sort} onChange={event => setSort(event.target.value)} aria-label="Sort products">
                  <option value="featured">Featured</option>
                  <option value="price-asc">Price: low to high</option>
                  <option value="price-desc">Price: high to low</option>
                  <option value="name">Name: A–Z</option>
                </select>
              </label>
            </div>
          </>
        )}
      </div>

      <section id="collection" className="shop-grid wrap">
        {error ? (
          <div className="shop-empty">
            <div className="empty-icon"><ShoppingBag size={22} aria-hidden="true" /></div>
            <h3>We couldn&apos;t load the collection.</h3>
            <p>Please try again in a moment, or chat with us and we&apos;ll show you what&apos;s available.</p>
            <div className="empty-actions">
              <a className="shop-primary" href={WHATSAPP}>Chat with us <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
          </div>
        ) : products.length === 0 ? (
          <div className="shop-empty">
            <div className="empty-icon"><ShoppingBag size={22} aria-hidden="true" /></div>
            <h3>Our online collection is coming soon.</h3>
            <p>We&apos;re getting our online shelves ready. In the meantime, visit the showroom or chat with us about your perfect piece.</p>
            <div className="empty-actions">
              <a className="shop-primary" href={WHATSAPP}>Chat with us <MessageCircle size={16} aria-hidden="true" /></a>
              <a className="shop-empty-link" href="/#visit">Visit the showroom <ArrowUpRight size={15} aria-hidden="true" /></a>
            </div>
          </div>
        ) : visible.length === 0 ? (
          <div className="shop-empty">
            <div className="empty-icon"><Search size={22} aria-hidden="true" /></div>
            <h3>No matches found.</h3>
            <p>Try a different word, or browse another category.</p>
            <div className="empty-actions">
              <button className="shop-primary" type="button" onClick={() => { setQuery(''); setCategory('All') }}>Clear filters</button>
            </div>
          </div>
        ) : (
          <div className="products">{visible.map(product => <ProductCard key={product.id} product={product} onOpen={setOpenProduct} />)}</div>
        )}
      </section>
      {openProduct && <ProductDetail product={openProduct} onClose={() => setOpenProduct(null)} />}
    </>
  )
}
