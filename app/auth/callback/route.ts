import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '../../../lib/supabase/server'

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  if (code) {
    const client = await createClient()
    await client.auth.exchangeCodeForSession(code)
  }
  return NextResponse.redirect(new URL('/admin/setup', request.url))
}
