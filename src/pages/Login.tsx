import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { InstallPrompt } from '../components/InstallPrompt'

export function Login() {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null); setNotice(null)
    const redirectTo = window.location.origin + window.location.pathname
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
        if (error) throw error
        if (!data.session) setNotice('Check your email to confirm your account, then sign in here.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
        if (error) throw error
        setNotice('If that email has an account, a reset link is on its way.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <img className="logo" src="./icons/icon-192.png" alt="" />
      <p className="eyebrow">Daily tracker</p>
      <h1 className="title">{mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Reset password' : 'Welcome back'}</h1>
      <p className="lead">Checklist, workouts, weight and goals, synced across your devices.</p>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {mode !== 'reset' && (
          <div className="field">
            <label htmlFor="pw">Password</label>
            <input id="pw" className="input" type="password" minLength={6} required
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        )}
        {error && <p className="error-text">{error}</p>}
        {notice && <p className="notice">{notice}</p>}
        <button className="btn block" disabled={busy}>
          <span className="dot" />
          {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
        </button>
      </form>
      <div className="center" style={{ marginTop: 16 }}>
        {mode === 'signin' ? (
          <>
            <button className="link" onClick={() => setMode('signup')}>Create an account</button>
            <button className="link" onClick={() => setMode('reset')}>Forgot password?</button>
          </>
        ) : (
          <button className="link" onClick={() => setMode('signin')}>Back to sign in</button>
        )}
      </div>
      <div style={{ marginTop: 28 }}><InstallPrompt /></div>
    </div>
  )
}
