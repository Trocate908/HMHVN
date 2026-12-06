import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

const hash = (value: string) => createHash('sha256').update(value).digest('hex')
export async function POST(request: Request) {
  const length = Number(request.headers.get('content-length') || '0')
  if (length > 20000) return NextResponse.json({ error: 'Request too large.' }, { status: 413 })
  const key = request.headers.get('idempotency-key') || ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  let body: { customer?: Record<string, unknown>; items?: unknown[] }
  try { const raw = await request.text(); if (raw.length > 20000) throw new Error('too large'); body = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }) }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  const customer = body.customer
  if (!customer || typeof customer.name !== 'string' || typeof customer.phone !== 'string' || typeof customer.fulfillment !== 'string' || !Array.isArray(body.items) || !body.items.length || body.items.length > 30) return NextResponse.json({ error: 'Please check your details and cart.' }, { status: 400 })
  const forwarded = request.headers.get('x-vercel-forwarded-for') || (process.env.NODE_ENV === 'development' ? 'development' : '')
  if (!forwarded) return NextResponse.json({ error: 'Order service is temporarily unavailable. Please contact us on WhatsApp.' }, { status: 503 })
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const rateKey = hash(forwarded.split(',')[0].trim())
  const { data: allowed, error: rateError } = await supabase.rpc('check_store_order_rate', { p_key: rateKey })
  if (rateError) return NextResponse.json({ error: 'Order service is temporarily unavailable. Please try again later.' }, { status: 503 })
  if (!allowed) return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
  const { data, error } = await supabase.rpc('place_store_order', { p_key: key, p_hash: hash(JSON.stringify(body)), p_rate_key: rateKey, p_customer: customer, p_items: body.items })
  if (error) return NextResponse.json({ error: error.message.includes('item unavailable') ? 'An item is unavailable or its price has changed. Please return to the shop and update your cart.' : error.message.includes('too many requests') ? 'Too many requests. Please try again later.' : 'We could not place your request. Please check your details or contact us on WhatsApp.' }, { status: 400 })
  return NextResponse.json({ reference: data })
}
