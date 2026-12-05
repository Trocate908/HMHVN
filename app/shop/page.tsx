import { createClient } from '../../lib/supabase/server'
import { StoreHeader, StoreFooter } from '../../components/store-header'
import { Catalog } from '../../components/catalog'
import type { Product } from '../../lib/store'
export const dynamic = 'force-dynamic'
export default async function ShopPage() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('store_products').select('id,name,description,category,image_url,store_variants(id,name,price_cents,stock,available)').eq('published', true).order('created_at', { ascending: false })
  return <><StoreHeader /><main><section className="shop-intro"><p className="eyebrow">THE HOME HAVEN COLLECTION</p><h1>Make room for <em>living.</em></h1><p>Thoughtful pieces for the spaces and moments that matter. Find your new favourite, made to feel right at home.</p></section><Catalog products={(data || []) as Product[]} error={!!error} /></main><StoreFooter /></>
}
