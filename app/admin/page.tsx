import { createClient } from '../../lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { signIn, signOut } from './actions'
import { StoreHeader, StoreFooter } from '../../components/store-header'
import { AdminDashboard } from '../../components/admin-dashboard'

export const dynamic = 'force-dynamic'

export default async function Admin({ searchParams }: { searchParams: Promise<{ error?: string; settings?: string }> }) {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  const params = await searchParams

  if (!user) {
    return (
      <>
        <StoreHeader />
        <main className="wrap page">
          <p className="eyebrow">HOME HAVEN</p>
          <h1>Owner sign in</h1>
          <form action={signIn} className="form">
            <label>Email<input type="email" name="email" required autoComplete="username" /></label>
            <label>Password<input type="password" name="password" required autoComplete="current-password" /></label>
            {params.error && <p role="alert" className="error">Could not sign in. Check your details or try again later.</p>}
            <button className="button">Sign in</button>
          </form>
        </main>
        <StoreFooter />
      </>
    )
  }

  const { data: isAdmin } = await client.rpc('is_store_admin')
  if (!isAdmin) {
    return (
      <>
        <StoreHeader />
        <main className="wrap page">
          <h1>Access not available</h1>
          <p>This account has not been granted owner access.</p>
          <form action={signOut}><button className="button">Sign out</button></form>
        </main>
        <StoreFooter />
      </>
    )
  }

  const [{ data: products }, { data: orders }] = await Promise.all([
    client.from('store_products').select('*,store_variants(*)').order('created_at', { ascending: false }),
    client.from('store_orders').select('*,store_order_items(*)').order('created_at', { ascending: false }),
  ])

  const visitorCounts = await countVisitors()

  return (
    <>
      <StoreHeader />
      <AdminDashboard
        products={(products || []) as any}
        orders={(orders || []) as any}
        settingsStatus={params.settings}
        authError={params.error}
        visitorTotal={visitorCounts.total}
        visitorToday={visitorCounts.today}
      />
      <StoreFooter />
    </>
  )
}async function countVisitors() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !secret) return { total: 0, today: 0 }
  const supabase = createServiceClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
  const todayKey = new Date().toISOString().slice(0, 10)
  let total = 0
  let today = 0
  let offset = 0
  while (true) {
    const { data, error } = await supabase.storage.from('store-analytics').list('visits', { limit: 1000, offset, sortBy: { column: 'created_at', order: 'desc' } })
    if (error || !data || data.length === 0) break
    total += data.length
    for (const file of data) {
      if (typeof file.created_at === 'string' && file.created_at.startsWith(todayKey)) today += 1
    }
    if (data.length < 1000) break
    offset += 1000
  }
  return { total, today }
}
