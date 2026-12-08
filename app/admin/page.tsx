import { createClient } from '../../lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { signIn, signOut } from './actions'
import { StoreHeader, StoreFooter } from '../../components/store-header'
import { AdminDashboard, type Customer } from '../../components/admin-dashboard'

export const dynamic = 'force-dynamic'

export default async function Admin({ searchParams }: { searchParams: Promise<{ error?: string; settings?: string; tab?: string }> }) {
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
  const customerList = await listCustomers((orders || []) as CustomerOrder[])

  return (
    <>
      <AdminDashboard
        products={(products || []) as any}
        orders={(orders || []) as any}
        customers={customerList}
        settingsStatus={params.settings}
        authError={params.error}
        visitorTotal={visitorCounts.total}
        visitorToday={visitorCounts.today}
        initialTab={params.tab}
      />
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
type CustomerOrder = {
  customer_email?: string | null
  customer_phone?: string | null
  subtotal_cents: number
  order_status: string
  payment_status: string
  created_at: string
}

type AuthUser = {
  id: string
  email?: string | null
  phone?: string | null
  created_at: string
  last_sign_in_at?: string | null
  email_confirmed_at?: string | null
  confirmed_at?: string | null
  user_metadata?: Record<string, unknown>
}

async function listCustomers(orders: CustomerOrder[]): Promise<Customer[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !secret) return []
  const supabase = createServiceClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: ownerRows } = await supabase.from('store_admins').select('user_id')
  const ownerIds = new Set((ownerRows || []).map((row: { user_id: string }) => row.user_id))
  const stats = new Map<string, { count: number; paid: number; lastOrderAt: string | null; phone: string | null }>()
  for (const order of orders) {
    const email = (order.customer_email || '').trim().toLowerCase()
    if (!email) continue
    const current = stats.get(email) || { count: 0, paid: 0, lastOrderAt: null, phone: null }
    current.count += 1
    if (order.payment_status === 'paid' && order.order_status !== 'cancelled') current.paid += order.subtotal_cents
    if (!current.lastOrderAt || order.created_at > current.lastOrderAt) current.lastOrderAt = order.created_at
    if (order.customer_phone) current.phone = order.customer_phone
    stats.set(email, current)
  }

  const users: AuthUser[] = []
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 })
    if (error || !data?.users?.length) break
    users.push(...(data.users as unknown as AuthUser[]))
    if (data.users.length < 200) break
  }

  return users
    .filter(user => Boolean(user.email) && !ownerIds.has(user.id))
    .map(user => {
      const email = (user.email || '').toLowerCase()
      const stat = stats.get(email)
      const fullName = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : ''
      const fallback = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
      return {
        id: user.id,
        name: fullName || fallback || 'Customer',
        email,
        phone: user.phone || stat?.phone || null,
        createdAt: user.created_at,
        lastSignInAt: user.last_sign_in_at || null,
        confirmed: Boolean(user.email_confirmed_at || user.confirmed_at),
        orderCount: stat?.count || 0,
        paidSpendCents: stat?.paid || 0,
        lastOrderAt: stat?.lastOrderAt || null,
      }
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}
