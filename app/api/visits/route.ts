import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !secret) return new NextResponse(null, { status: 204 })

  let path = '/'
  try {
    const body = await request.json()
    if (typeof body?.path === 'string' && body.path.length < 200) path = body.path
  } catch {}

  const supabase = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
  const filename = `visits/${randomUUID()}.json`
  const payload = JSON.stringify({ path, created_at: new Date().toISOString() })
  await supabase.storage.from('store-analytics').upload(filename, payload, {
    contentType: 'application/json',
    upsert: false,
  })
  return new NextResponse(null, { status: 204 })
}