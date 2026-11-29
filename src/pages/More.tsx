import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { clearLocalData, db, SYNCED_TABLES } from '../lib/db'
import { toISODate } from '../lib/dates'
import { getSyncStatus, onSyncStatus, pendingCount, syncNow, type SyncStatus } from '../lib/sync'
import { supabase } from '../lib/supabase'
import { Sheet } from '../components/Sheet'
import { IconBack, IconChevron, IconSync } from '../components/Icons'

function useSyncStatus() {
  const [s, setS] = useState<SyncStatus>(getSyncStatus())
  useEffect(() => onSyncStatus(setS), [])
  return s
}

export function More({ email }: { email: string }) {
  const status = useSyncStatus()
  const pending = useLiveQuery(pendingCount, [])
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [pwOpen, setPwOpen] = useState(params.get('reset') === '1')
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone

  const statusText =
    status.state === 'syncing' ? 'Syncing…'
    : status.state === 'offline' ? 'Offline. Changes are saved on this phone.'
    : status.state === 'error' ? `Sync error: ${status.error}`
    : status.lastSynced ? `Synced ${new Date(status.lastSynced).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
    : 'Not synced yet'

  async function exportData() {
    const out: Record<string, unknown> = { exported_at: new Date().toISOString(), unit: 'kg' }
    for (const t of SYNCED_TABLES) out[t] = (await db.table(t).toArray()).filter((r) => !r.deleted).map(({ dirty: _d, ...r }) => r)
    const file = new File([JSON.stringify(out, null, 2)], `daily-tracker-${toISODate(new Date())}.json`, { type: 'application/json' })
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Daily Tracker export' }); return } catch { /* cancelled */ }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }

  async function signOut() {
    if (pending && !confirm(`${pending} change${pending > 1 ? 's have' : ' has'} not synced yet and will be lost. Sign out anyway?`)) return
    await supabase.auth.signOut()
    await clearLocalData()
  }

  return (
    <>
      <header>
        <button className="icon-btn" style={{ marginLeft: -12 }} onClick={() => navigate(-1)} aria-label="Back"><IconBack /></button>
        <p className="eyebrow">{email}</p>
        <h1 className="title">Settings</h1>
      </header>

      <section className="card" style={{ gap: 10 }}>
        <div className="row-between">
          <div style={{ minWidth: 0 }}>
            <p className="label">Sync</p>
            <p className={`small ${status.state === 'error' ? 'neg' : ''}`} style={{ marginTop: 6, wordBreak: 'break-word' }}>{statusText}</p>
            {!!pending && <p className="small muted mono" style={{ marginTop: 2 }}>{pending} CHANGE{pending > 1 ? 'S' : ''} WAITING</p>}
          </div>
          <button type="button" className="pill ghost" onClick={() => syncNow()} disabled={status.state === 'syncing'}><IconSync /> Sync</button>
        </div>
      </section>

      <div className="list">
        <Link to="/settings/tasks" className="row"><span className="grow t">Checklist tasks</span><IconChevron className="chev" /></Link>
        <Link to="/settings/exercises" className="row"><span className="grow t">Exercises & machines</span><IconChevron className="chev" /></Link>
        <button className="row" onClick={exportData}><span className="grow t">Export data (JSON)</span><IconChevron className="chev" /></button>
      </div>

      <div className="list">
        <div className="row"><span className="grow t">Units</span><span className="v">KG</span></div>
        <button className="row" onClick={() => setPwOpen(true)}><span className="grow t">Change password</span><IconChevron className="chev" /></button>
        <button className="row" onClick={signOut}><span className="grow t neg">Sign out</span></button>
      </div>

      {!standalone && (
        <p className="notice"><strong>Install on iPhone:</strong> open this page in Safari, tap Share, then <em>Add to Home Screen</em>.</p>
      )}
      <p className="center mono small muted">DAILY TRACKER · V{__APP_VERSION__}</p>

      {pwOpen && <ChangePassword onClose={() => { setPwOpen(false); if (params.get('reset')) setParams({}) }} />}
    </>
  )
}

function ChangePassword({ onClose }: { onClose: () => void }) {
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) setErr(error.message)
    else { setMsg('Password updated.'); setTimeout(onClose, 900) }
  }
  return (
    <Sheet title="Set a new password" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="npw">New password</label>
          <input id="npw" className="input" type="password" autoComplete="new-password" minLength={6} required value={pw} onChange={(e) => setPw(e.target.value)} />
        </div>
        {err && <p className="error-text">{err}</p>}
        {msg && <p className="notice">{msg}</p>}
        <button className="btn block">Save password</button>
      </form>
    </Sheet>
  )
}
