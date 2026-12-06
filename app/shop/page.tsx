import { ArrowDownRight, ArrowUpRight, MapPin, MessageCircle, Palette } from 'lucide-react'
import { createClient } from '../../lib/supabase/server'
import { StoreHeader, StoreFooter } from '../../components/store-header'
import { Catalog } from '../../components/catalog'
import type { Product } from '../../lib/store'

export const dynamic = 'force-dynamic'

export default async function ShopPage() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('store_products').select('id,name,description,category,image_url,store_variants(id,name,price_cents,stock,available)').eq('published', true).order('created_at', { ascending: false })

  return (
    <div className="shop-page">
      <StoreHeader />
      <main>
        <section className="shop-hero" aria-labelledby="shop-title">
          <div className="shop-hero-copy">
            <p className="shop-kicker"><span /> THE HOME HAVEN COLLECTION</p>
            <h1 id="shop-title">Good living<br /><em>starts at home.</em></h1>
            <p className="shop-hero-description">Furniture for slow mornings, long conversations, and all the moments in between.</p>
            <div className="shop-hero-actions">
              <a className="shop-primary" href="#collection">Explore the collection <ArrowDownRight size={18} aria-hidden="true" /></a>
              <a className="shop-secondary" href="/#visit">Visit our showroom <ArrowUpRight size={16} aria-hidden="true" /></a>
            </div>
            <p className="shop-hero-note">MADE FOR YOUR SPACE <span>•</span> LOVED FOR YEARS</p>
          </div>
          <div className="shop-hero-image">
            <img src="/video-tour-poster.webp" alt="A comfortable sofa in the Home Haven showroom" />
            <div className="shop-image-caption"><span>THE ART OF FEELING AT HOME</span><span>PRETORIA, SOUTH AFRICA</span></div>
          </div>
        </section>
        <div className="shop-benefits" aria-label="Shopping with Home Haven">
          <div><Palette size={20} aria-hidden="true" /><span><strong>Made your way</strong><small>Choose your colours &amp; materials</small></span></div>
          <div><MapPin size={20} aria-hidden="true" /><span><strong>See it in person</strong><small>Visit our Pretoria showroom</small></span></div>
          <div><MessageCircle size={20} aria-hidden="true" /><span><strong>Here to help</strong><small>Let&apos;s find your perfect piece</small></span></div>
        </div>
        <Catalog products={(data || []) as Product[]} error={!!error} />
        <section className="shop-help">
          <div><p className="shop-kicker">A LITTLE HELP FROM US</p><h2>Let&apos;s make it feel like home.</h2><p>Have a space in mind? Tell us what you&apos;re looking for and we&apos;ll help you find the right fit.</p></div>
          <a href="https://wa.me/27815416612" className="shop-help-link">Chat with us <ArrowUpRight size={18} aria-hidden="true" /></a>
        </section>
      </main>
      <StoreFooter />
    </div>
  )
}
