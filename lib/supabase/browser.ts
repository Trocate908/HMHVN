import { createBrowserClient } from '@supabase/ssr'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

export function createBrowserSupabase({ detectSessionInUrl = false }: { detectSessionInUrl?: boolean } = {}) {
  if (!url || !key) return null
  return createBrowserClient(url, key, {
    auth: { detectSessionInUrl },
    cookieOptions: { secure: process.env.NODE_ENV === 'production' },
  })
}
