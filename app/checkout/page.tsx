import { StoreHeader, StoreFooter } from '../../components/store-header'
import { Checkout } from '../../components/checkout'
import { createClient } from '../../lib/supabase/server'
export const dynamic = 'force-dynamic'
export default async function CheckoutPage() {
 const client = await createClient()
 const { data, error } = await client.from('store_variants').select('id,price_cents,stock,available')
 return <><StoreHeader /><main className="wrap page"><p className="eyebrow">ALMOST THERE</p><h1>Request your order</h1><p>We&apos;ll be in touch to confirm the details.</p><Checkout variants={data || []} catalogError={!!error} /></main><StoreFooter /></>
}
