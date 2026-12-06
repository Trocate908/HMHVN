'use client'

import { createBrowserClient } from '@supabase/ssr'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { StoreFooter, StoreHeader } from '../../../components/store-header'

export default function OwnerSetup() {
  const router = useRouter()
  const started = useRef(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const client = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { detectSessionInUrl: false },
    cookieOptions: { secure: process.env.NODE_ENV === 'production' },
  })

  useEffect(() => {
    if (started.current) return
    started.current = true
    async function acceptInvite() {
      const params = new URLSearchParams(window.location.hash.slice(1))
      const accessToken = params.get('access_token')
      const refreshToken = params.get('refresh_token')
      const type = params.get('type')
      window.history.replaceState(null, '', window.location.pathname)
      if (!accessToken || !refreshToken || type !== 'invite') {
        setStatus('unavailable')
        return
      }
      const { error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
      if (error) { setStatus('unavailable'); return }
      const { data: { user } } = await client.auth.getUser()
      const { data: isAdmin } = await client.rpc('is_store_admin')
      setStatus(user && isAdmin ? 'ready' : 'unavailable')
    }
    void acceptInvite()
  }, [client])

  async function savePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') || '')
    if (password.length < 12 || password.length > 72 || password !== form.get('confirm')) {
      setMessage('Use 12–72 characters and make sure both passwords match.')
      return
    }
    setSaving(true)
    const { error } = await client.auth.updateUser({ password })
    if (error) { setMessage('Could not save your password. Please try again.'); setSaving(false); return }
    router.replace('/admin')
    router.refresh()
  }

  return <><StoreHeader /><main className="wrap page"><p className="eyebrow">HOME HAVEN</p><h1>Set up owner access</h1>
    {status === 'loading' && <p>Checking your invitation…</p>}
    {status === 'unavailable' && <p role="alert">This invitation is invalid, expired, or owner access is not yet available. Please request a new invitation.</p>}
    {status === 'ready' && <form className="form" onSubmit={savePassword}><p>Choose a password for your owner account.</p><label>New password<input type="password" name="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label><label>Confirm password<input type="password" name="confirm" autoComplete="new-password" minLength={12} maxLength={72} required /></label>{message && <p role="alert" className="error">{message}</p>}<button className="button" disabled={saving}>{saving ? 'Saving…' : 'Save password'}</button></form>}
  </main><StoreFooter /></>
}
