'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Search, ShoppingBag } from 'lucide-react'
import type { Product } from '../lib/store'
import { money, readCart, saveCart } from '../lib/store'

function ProductCard({ product }: { product: Product }) {
  const variants = product.store_variants.filter(v => v.available && (v.stock === null || v.stock > 0))
  const [variantId, setVariantId] = useState(variants[0]?.id || '')
  const [added, setAdded] = useState(false)
  const selected = variants.find(v => v.id === variantId)
  function add() {
    if (!selected) return
    const cart = readCart(); const current = cart.find(i => i.variantId === selected.id)
    if (current) current.quantity = Math.min(current.quantity + 1, 20)
    else cart.push({ variantId: selected.id, productName: product.name, variantName: selected.name, priceCents: selected.price_cents, quantity: 1 })
    saveCart(cart); setAdded(true)
  }
  return (
    <article className="product-card">
      <div className="product-image">{product.image_url ? <img src={product.image_url} alt={product.name} /> : <span>HOME HAVEN</span>}</div>
      <div className="product-copy">
        <p className="product-category">{product.category || 'Furniture'}</p>
        <div className="product-title-row"><h3>{product.name}</h3>{selected && <strong>{money(selected.price_cents)}</strong>}</div>
        {product.description && <p className="product-description">{product.description}</p>}
        {variants.length > 0 ? <>
          <label className="sr-only" htmlFor={`variant-${product.id}`}>Choose an option for {product.name}</label>
          <select id={`variant-${product.id}`} value={variantId} onChange={e => { setVariantId(e.target.value); setAdded(false) }}>{variants.map(v => <option key={v.id} value={v.id}>{v.name} — {money(v.price_cents)}</option>)}</select>
          <button className="button" onClick={add}><ShoppingBag size={17} aria-hidden="true" /> {added ? 'Added to cart' : 'Add to cart'}</button>
        </> : <a className="button outline" href="https://wa.me/27815416612">Enquire on WhatsApp</a>}
      </div>
    </article>
  )
}

export function Catalog({ products, error }: { products: Product[]; error: boolean }) {
  const [search, setSearch] = useState(''); const [category, setCategory] = useState('All')
  const categories = useMemo(() => ['All', ...new Set(products.map(p => p.category).filter(Boolean))], [products])
  const filtered = products.filter(p => (category === 'All' || p.category === category) && `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(search.toLowerCase()))
  return (
    <section id="collection" className="catalog wrap">
      <div className="catalog-head"><div><p className="shop-kicker">THOUGHTFULLY CHOSEN FOR YOU</p><h2>Find your kind of comfort.</h2><p className="catalog-subtitle">Explore pieces made to be lived in and loved.</p></div><Link href="/cart" className="catalog-cart">View your cart <ArrowRight size={17} aria-hidden="true" /></Link></div>
      <div className="shop-filters">
        <label className="shop-search"><span>Search the collection</span><div><Search size={19} aria-hidden="true" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or category" /></div></label>
        <label className="shop-category"><span>Browse by category</span><select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
      </div>
      {error ? <div className="shop-empty"><p className="shop-kicker">WE&apos;RE HERE TO HELP</p><h3>We couldn&apos;t load the collection.</h3><p>Please try again later or contact us on WhatsApp.</p><a className="shop-primary" href="https://wa.me/27815416612">Chat with us <ArrowRight size={17} aria-hidden="true" /></a></div> : filtered.length === 0 ? <div className="shop-empty"><div className="empty-icon"><ShoppingBag size={25} aria-hidden="true" /></div><p className="shop-kicker">{products.length ? 'NOT QUITE THE RIGHT FIT?' : 'SOMETHING GOOD IS COMING'}</p><h3>{products.length ? 'No pieces match your search.' : 'Our online collection is coming soon.'}</h3><p>{products.length ? 'Try another search or category to discover more pieces.' : 'We’re getting our online shelves ready. In the meantime, explore our existing collection or chat with us about your perfect piece.'}</p><div className="empty-actions">{products.length ? <button className="shop-primary" onClick={() => { setSearch(''); setCategory('All') }}>Clear filters <ArrowRight size={17} aria-hidden="true" /></button> : <a className="shop-primary" href="/#catalog">Explore our collection <ArrowRight size={17} aria-hidden="true" /></a>}<a className="shop-empty-link" href="https://wa.me/27815416612">Chat on WhatsApp <ArrowRight size={16} aria-hidden="true" /></a></div></div> : <><p className="shop-result-count" aria-live="polite">Showing {filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}</p><div className="products">{filtered.map(p => <ProductCard key={p.id} product={p} />)}</div></>}
    </section>
  )
}
