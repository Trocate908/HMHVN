'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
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
  return <article className="product-card"><div className="product-image">{product.image_url ? <img src={product.image_url} alt={product.name} /> : <span>HOME HAVEN</span>}</div><div className="product-copy"><p className="eyebrow">{product.category || 'FURNITURE'}</p><h3>{product.name}</h3><p>{product.description}</p>{variants.length > 0 ? <><label className="sr-only" htmlFor={`variant-${product.id}`}>Choose an option for {product.name}</label><select id={`variant-${product.id}`} value={variantId} onChange={e => { setVariantId(e.target.value); setAdded(false) }}>{variants.map(v => <option key={v.id} value={v.id}>{v.name} — {money(v.price_cents)}</option>)}</select><button className="button" onClick={add}>{added ? 'Added to cart' : 'Add to cart'}</button></> : <a className="button outline" href="https://wa.me/27815416612">Enquire on WhatsApp</a>}</div></article>
}
export function Catalog({ products, error }: { products: Product[]; error: boolean }) {
 const [search, setSearch] = useState(''); const [category, setCategory] = useState('All')
 const categories = useMemo(() => ['All', ...new Set(products.map(p => p.category).filter(Boolean))], [products])
 const filtered = products.filter(p => (category === 'All' || p.category === category) && `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(search.toLowerCase()))
 return <section className="catalog wrap"><div className="catalog-head"><div><p className="eyebrow">FIND YOUR PIECE</p><h2>Furniture for your home</h2></div><Link href="/cart" className="text-link">View your cart →</Link></div><div className="filters"><label>Search furniture<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or category" /></label><label>Category<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label></div>{error ? <div className="empty"><h3>We couldn&apos;t load the collection.</h3><p>Please try again later or contact us on WhatsApp.</p></div> : filtered.length === 0 ? <div className="empty"><h3>{products.length ? 'No pieces match your search.' : 'Our online collection is coming soon.'}</h3><p>{products.length ? 'Try another search or category.' : 'In the meantime, explore our existing collection or ask us about a custom piece.'}</p><a className="button" href="/#catalog">Explore our collection</a> <a className="text-link" href="https://wa.me/27815416612">Chat on WhatsApp →</a></div> : <div className="products">{filtered.map(p => <ProductCard key={p.id} product={p} />)}</div>}</section>
}
