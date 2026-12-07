'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { User } from '@supabase/supabase-js'
import { ArrowRight, LogOut } from 'lucide-react'
import { createBrowserSupabase } from '../lib/supabase/browser'
import { readOrders } from '../lib/store'

function friendlyError(message: string) {
  const text = message.toLowerCase()
  if (text.includes('invalid login credentials')) return 'That email and password don’t match our records.'
  if (text.includes('already registered') || text.includes('already been registered')) return 'An account with this email already exists. Try signing in instead.'
  if (text.includes('email not confirmed')) return 'Please confirm your email address first — check your inbox for the code.'
  if (text.includes('password should be')) return 'Use a password of at least 8 characters.'
  if (text.includes('token has expired') || text.includes('invalid token') || text.includes('invalid otp') || text.includes('otp')) return 'That code didn’t match, or it has expired. Request a new one and try again.'
  if (text.includes('rate limit') || text.includes('too many')) return 'Too many attempts. Please wait a moment and try again.'
  return 'That didn’t work. Please check your details and try again.'
}

function longDate(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function displayName(user: User) {
  const full = user.user_metadata?.full_name
  if (typeof full === 'string' && full.trim()) return full.trim()
  const local = (user.email || '').split('@')[0]
  if (!local) return 'Account'
  return local.replace(/[._-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
}

export function Account() {
  const [client] = useState(() => createBrowserSupabase())
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [orders, setOrders] = useState<number | null>(null)
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [step, setStep] = useState<'form' | 'code'>('form')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!client) { setReady(true); return }
    let active = true
    client.auth.getUser()
      .then(({ data }) => { if (active) { setUser(data.user ?? null); setReady(true) } })
      .catch(() => { if (active) setReady(true) })
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [client])

  useEffect(() => {
    if (!user) { setOrders(null); return }
    const update = () => setOrders(readOrders().length)
    update()
    window.addEventListener('orders-changed', update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener('orders-changed', update)
      window.removeEventListener('storage', update)
    }
  }, [user])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(value => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const flag = params.get('error')
    if (!flag) return
    setError(flag === 'link'
      ? 'That sign-in link has expired or was already used. Sign in with your password, or create the account again to get a fresh link.'
      : 'We couldn’t complete that sign-in. Please try again.')
    params.delete('error')
    const rest = params.toString()
    window.history.replaceState(null, '', window.location.pathname + (rest ? `?${rest}` : ''))
  }, [])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || busy) return
    setBusy(true)
    setError('')
    setMessage('')
    const trimmed = email.trim()

    if (mode === 'signin') {
      const { error: signInError } = await client.auth.signInWithPassword({ email: trimmed, password })
      setBusy(false)
      if (signInError) {
        if (signInError.message.toLowerCase().includes('email not confirmed')) {
          setPassword('')
          setSentTo(trimmed)
          setCode('')
          setStep('code')
          setCooldown(45)
          setMessage('Your email isn’t confirmed yet — we’ve sent you a fresh code.')
          void client.auth.resend({ type: 'signup', email: trimmed })
          return
        }
        setError(friendlyError(signInError.message))
        return
      }
      setPassword('')
      return
    }

    const { data, error: signUpError } = await client.auth.signUp({
      email: trimmed,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/profile` },
    })
    setBusy(false)
    if (signUpError) { setError(friendlyError(signUpError.message)); return }
    setPassword('')

    if (data.session) return

    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setMode('signin')
      setError('That email already has an account — sign in with your password instead.')
      return
    }

    setSentTo(trimmed)
    setCode('')
    setCooldown(45)
    setStep('code')
  }

  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || busy) return
    const token = code.replace(/\D/g, '')
    if (token.length !== 6) { setError('Enter the 6-digit code from your email.'); return }
    setBusy(true)
    setError('')
    const { error: verifyError } = await client.auth.verifyOtp({ email: sentTo, token, type: 'signup' })
    setBusy(false)
    if (verifyError) { setError(friendlyError(verifyError.message)); return }
    setCode('')
    setStep('form')
  }

  async function resend() {
    if (!client || busy || cooldown > 0) return
    setBusy(true)
    setError('')
    setMessage('')
    const { error: resendError } = await client.auth.resend({ type: 'signup', email: sentTo })
    setBusy(false)
    if (resendError) { setError(friendlyError(resendError.message)); return }
    setCooldown(45)
    setMessage('A new code is on its way.')
  }

  function backToForm() {
    setStep('form')
    setCode('')
    setError('')
    setMessage('')
  }

  async function signOut() {
    if (!client) return
    await client.auth.signOut()
    setUser(null)
    setMode('signin')
    setStep('form')
    setEmail('')
    setPassword('')
    setMessage('')
    setError('')
  }

  if (!ready) {
    return <div className="account-card"><p className="order-loading">Checking your account…</p></div>
  }

  if (!client) {
    return (
      <div className="account-card">
        <h2>Sign in</h2>
        <p className="account-sub">Accounts aren’t available on this preview. You can still order as a guest.</p>
        <Link className="button" href="/shop">Explore the collection</Link>
      </div>
    )
  }

  if (user) {
    const initial = (user.email || displayName(user)).trim().charAt(0).toUpperCase()
    const verified = Boolean(user.email_confirmed_at || user.confirmed_at)
    return (
      <div className="dashboard">
        <header className="dash-head">
          <span className="dash-avatar" aria-hidden="true">{initial}</span>
          <div className="dash-identity">
            <p>Your account</p>
            <h2>{displayName(user)}</h2>
            <span>{user.email}</span>
          </div>
          <button className="dash-logout" type="button" onClick={signOut}>
            <LogOut size={15} aria-hidden="true" /> Log out
          </button>
        </header>

        <div className="dash-body">
          <section className="dash-panel" aria-labelledby="dash-details">
            <h3 id="dash-details">Account details</h3>
            <dl className="dash-list">
              <div><dt>Email</dt><dd>{user.email}</dd></div>
              <div>
                <dt>Status</dt>
                <dd>{verified ? <span className="dash-badge">Verified</span> : 'Pending verification'}</dd>
              </div>
              <div><dt>Member since</dt><dd>{longDate(user.created_at)}</dd></div>
            </dl>
          </section>

          <section className="dash-panel" aria-labelledby="dash-shortcuts">
            <h3 id="dash-shortcuts">Shortcuts</h3>
            <div className="dash-links">
              <Link className="dash-link" href="/cart">
                <span>Cart &amp; order requests{orders ? ` (${orders})` : ''}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="dash-link" href="/shop">
                <span>Continue shopping</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    )
  }

  if (step === 'code') {
    return (
      <div className="account-card">
        <h2>Confirm your email</h2>
        <p className="account-sub">We sent a 6-digit code to <strong>{sentTo}</strong>. Enter it below — or use the link in the same email.</p>
        <form className="form account-form" onSubmit={verify}>
          <label>
            Confirmation code
            <input
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              required
              autoFocus
            />
          </label>
          {error && <p role="alert" className="error">{error}</p>}
          {message && <p role="status" className="notice">{message}</p>}
          <button className="button" disabled={busy}>{busy ? 'Verifying…' : 'Verify & sign in'}</button>
        </form>
        <p className="account-switch">
          <button type="button" className="text-link" onClick={resend} disabled={busy || cooldown > 0}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
          <span aria-hidden="true"> · </span>
          <button type="button" className="text-link" onClick={backToForm}>Use a different email</button>
        </p>
      </div>
    )
  }

  return (
    <div className="account-card">
      <h2>{mode === 'signin' ? 'Sign in' : 'Create account'}</h2>
      <form className="form account-form" onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" maxLength={254} /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} maxLength={72} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} /></label>
        {error && <p role="alert" className="error">{error}</p>}
        {message && <p role="status" className="notice">{message}</p>}
        <button className="button" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
      </form>
      <p className="account-switch">
        {mode === 'signin' ? 'New here?' : 'Already have an account?'}{' '}
        <button type="button" className="text-link" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setMessage('') }}>
          {mode === 'signin' ? 'Create an account' : 'Sign in'}
        </button>
      </p>
    </div>
  )
}
