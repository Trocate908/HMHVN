import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

const referencePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const noStore = { 'Cache-Control': 'no-store' }

export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get('reference')?.trim() || ''
  if (!referencePattern.test(reference)) return NextResponse.json({ error: 'Please check the order reference.' }, { status: 400, headers: noStore })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !secret) return NextResponse.json({ error: 'Order tracking is temporarily unavailable.' }, { status: 503, headers: noStore })
  const supabase = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await supabase
    .from('store_orders')
    .select('id,created_at,order_status,payment_status,fulfillment,subtotal_cents,store_order_items(id,product_name,variant_name,quantity,unit_price_cents)')
    .eq('id', reference)
    .maybeSingle()
  if (error) return NextResponse.json({ error: 'Order tracking is temporarily unavailable.' }, { status: 503, headers: noStore })
  if (!data) return NextResponse.json({ error: 'We could not find an order with that reference.' }, { status: 404, headers: noStore })
  return NextResponse.json({
    order: {
      reference: data.id,
      createdAt: data.created_at,
      orderStatus: data.order_status,
      paymentStatus: data.payment_status,
      fulfillment: data.fulfillment,
      subtotalCents: data.subtotal_cents,
      items: (data.store_order_items || []).map((item: { id: string; product_name: string; variant_name: string; quantity: number; unit_price_cents: number }) => ({
        id: item.id,
        productName: item.product_name,
        variantName: item.variant_name,
        quantity: item.quantity,
        unitPriceCents: item.unit_price_cents,
      })),
    },
  }, { headers: noStore })
}
