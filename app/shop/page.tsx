import { createClient } from '../../lib/supabase/server'
import { BottomNav } from '../../components/bottom-nav'
import { Catalog } from '../../components/catalog'
import type { Product } from '../../lib/store'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Shop | Home Haven ZA', description: 'Explore furniture from Home Haven ZA in Pretoria.' }

export default async function ShopPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  let products: Product[] = []
  let failed = !configured

  if (configured) {
    const supabase = await createClient()
    const { data, error } = await supabase.from('store_products').select('id,name,description,category,image_url,store_variants(id,name,price_cents,stock,available)').eq('published', true).order('created_at', { ascending: false })
    products = (data || []) as Product[]
    // Show products in a different random order on every page load.
    for (let i = products.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[products[i], products[j]] = [products[j], products[i]]
    }
    failed = Boolean(error)
  }

  return (
    <div className="shop-page with-tabbar">
      <main>
        <h1 id="shop-title" className="sr-only">Shop all furniture</h1>
        <Catalog products={products} error={failed} />
      </main>
      <BottomNav />
    </div>
  )
}
