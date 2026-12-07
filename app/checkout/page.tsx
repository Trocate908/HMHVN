import Link from 'next/link'
import { BottomNav } from '../../components/bottom-nav'
import { Checkout } from '../../components/checkout'
import { createClient } from '../../lib/supabase/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Checkout | Home Haven ZA' }

export default async function CheckoutPage() {
  const client = await createClient()
  const { data, error } = await client.from('store_variants').select('id,price_cents,stock,available')
  return (
    <main className="wrap page with-tabbar">
      <p className="eyebrow">ALMOST THERE</p>
      <h1>Request your order</h1>
      <p>We&apos;ll be in touch to confirm the details.</p>
      <p className="page-back"><Link className="text-link" href="/cart">← Back to cart</Link></p>
      <Checkout variants={data || []} catalogError={!!error} />
      <BottomNav />
    </main>
  )
}
