'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createBrowserSupabase } from '../../../lib/supabase/browser'

function safeNext(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/profile'
}

export default function AuthCallbackPage() {
  const router = useRouter()
  const started = useRef(false)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    const url = new URL(window.location.href)
    const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
    const next = safeNext(url.searchParams.get('next') || hash.get('next'))
    const client = createBrowserSupabase({ detectSessionInUrl: false })

    function backToSignIn() {
      window.history.replaceState(null, '', url.pathname)
      router.replace('/profile?error=link')
    }

    async function finish(supabase: SupabaseClient) {
      const accessToken = hash.get('access_token')
      const refreshToken = hash.get('refresh_token')
      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
        if (error) { backToSignIn(); return }
        window.history.replaceState(null, '', url.pathname)
        router.replace(next)
        return
      }

      const code = url.searchParams.get('code')
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code)
        if (error) { backToSignIn(); return }
        window.history.replaceState(null, '', url.pathname)
        router.replace(next)
        return
      }

      backToSignIn()
    }

    if (!client) { setUnavailable(true); return }
    void finish(client)
  }, [router])

  if (unavailable) {
    return (
      <main className="wrap page">
        <p className="eyebrow">YOUR ACCOUNT</p>
        <h1>Sign-in isn&apos;t available here</h1>
        <div className="account-card">
          <p>Accounts have not been configured on this preview yet. You can still add items to your cart and place an order as a guest.</p>
          <Link className="button" href="/shop">Explore the collection</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="wrap page">
      <p className="eyebrow">YOUR ACCOUNT</p>
      <h1>Signing you in…</h1>
      <p className="order-loading">One moment while we confirm your email.</p>
    </main>
  )
}
