import Link from 'next/link'
import { ShoppingBag, ArrowLeft } from 'lucide-react'
export function StoreHeader() {
  return <><div className="announcement">Made for the moments that feel like home</div><header className="header"><Link className="wordmark" href="/">HOME HAVEN <small>ZA</small></Link><nav aria-label="Store navigation"><Link href="/">Our story</Link><Link href="/shop">Shop furniture</Link><Link className="bag-link" href="/cart"><ShoppingBag size={19} aria-hidden="true" /> Cart</Link></nav></header></>
}
export function StoreFooter() { return <footer className="footer"><div><div className="wordmark">HOME HAVEN <small>ZA</small></div><p>Furniture made for living.</p></div><div><p>Visit us at 375 Pretorius St, Pretoria</p><a href="https://wa.me/27815416612">Chat with us on WhatsApp</a></div><Link href="/" className="back"><ArrowLeft size={16} /> Back to our website</Link></footer> }
