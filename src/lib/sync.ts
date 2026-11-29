// Offline-first sync with Supabase.
//
// Local edits are written to IndexedDB immediately with dirty = 1.
// A sync pushes dirty rows (upsert) and then pulls rows changed on the server
// since the last cursor. Conflicts resolve by newest `updated_at` (the server
// trigger also refuses stale writes and hands back its newer row).
import { db, getMeta, setMeta, SYNCED_TABLES, type Base, type SyncedTable } from './db'
import { supabase } from './supabase'

export type SyncState = 'idle' | 'syncing' | 'offline' | 'error'
export interface SyncStatus { state: SyncState; lastSynced: string | null; error: string | null }

let userId: string | null = null
let running = false
let again = false
let timer: ReturnType<typeof setTimeout> | undefined
let status: SyncStatus = { state: 'idle', lastSynced: null, error: null }
const listeners = new Set<(s: SyncStatus) => void>()

function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch }
  listeners.forEach((l) => l(status))
}
export function getSyncStatus() { return status }
export function onSyncStatus(fn: (s: SyncStatus) => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export function setSyncUser(id: string | null) { userId = id }
export function currentUserId(): string {
  if (!userId) throw new Error('Not signed in')
  return userId
}

export function scheduleSync(delay = 1200) {
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), delay)
}

const time = (s: string | undefined | null) => (s ? Date.parse(s) : 0)

function toServer(row: Base): Record<string, unknown> {
  const { dirty: _d, server_updated_at: _s, ...rest } = row
  return rest
}

async function push(table: SyncedTable) {
  const t = db.table<Base, string>(table)
  const rows = await t.where('dirty').equals(1).toArray()
  for (let i = 0; i < rows.length; i += 200) {
    const batch = rows.slice(i, i + 200)
    const { data, error } = await supabase
      .from(table)
      .upsert(batch.map(toServer), { onConflict: 'user_id,id' })
      .select()
    if (error) throw new Error(`${table}: ${error.message}`)
    await db.transaction('rw', t, async () => {
      for (const remote of (data ?? []) as Base[]) {
        const local = await t.get(remote.id)
        // Edited again while the request was in flight: keep it dirty for the next round.
        if (local && time(local.updated_at) > time(remote.updated_at)) continue
        await t.put({ ...remote, dirty: 0 })
      }
    })
  }
}

async function pull(table: SyncedTable) {
  const t = db.table<Base, string>(table)
  const cursorKey = `cursor:${table}`
  const cursor = await getMeta<string>(cursorKey)
  // Small overlap guards against rows committed slightly out of order.
  const since = cursor ? new Date(time(cursor) - 5000).toISOString() : '1970-01-01T00:00:00Z'
  let maxSeen = cursor ?? null
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .gt('server_updated_at', since)
      .order('server_updated_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    const rows = (data ?? []) as Base[]
    await db.transaction('rw', t, async () => {
      for (const remote of rows) {
        const local = await t.get(remote.id)
        if (local?.dirty && time(local.updated_at) > time(remote.updated_at)) continue
        await t.put({ ...remote, dirty: 0 })
        if (!maxSeen || time(remote.server_updated_at) > time(maxSeen)) maxSeen = remote.server_updated_at!
      }
    })
    if (rows.length < PAGE) break
  }
  if (maxSeen) await setMeta(cursorKey, maxSeen)
}

export async function syncNow(): Promise<void> {
  if (!userId) return
  if (!navigator.onLine) { setStatus({ state: 'offline' }); return }
  if (running) { again = true; return }
  running = true
  setStatus({ state: 'syncing', error: null })
  try {
    for (const table of SYNCED_TABLES) await push(table)
    for (const table of SYNCED_TABLES) await pull(table)
    await seedDefaultsOnce()
    setStatus({ state: 'idle', lastSynced: new Date().toISOString() })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    setStatus({ state: navigator.onLine ? 'error' : 'offline', error: msg })
  } finally {
    running = false
    if (again) { again = false; scheduleSync(300) }
  }
}

export async function pendingCount(): Promise<number> {
  let n = 0
  for (const table of SYNCED_TABLES) n += await db.table(table).where('dirty').equals(1).count()
  return n
}

const DEFAULT_TASKS = ['Drink 3L of water', '10,000 steps', 'Stretch / mobility 10 min', 'Hit protein target', 'Sleep 7+ hours']

// After the very first successful pull, give brand-new accounts a starter checklist.
// Fixed ids mean two devices seeding at once cannot create duplicates.
async function seedDefaultsOnce() {
  if (await getMeta<boolean>('seeded')) return
  if ((await db.tasks.count()) === 0) {
    const now = new Date().toISOString()
    await db.tasks.bulkPut(
      DEFAULT_TASKS.map((name, i) => ({
        id: `default-${i + 1}`, user_id: userId!, updated_at: now, deleted: false, dirty: 1 as const,
        name, sort_order: i, archived: false,
      })),
    )
    scheduleSync(100)
  }
  await setMeta('seeded', true)
}

// Keep in sync automatically while the app is open.
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => scheduleSync(200))
  window.addEventListener('offline', () => setStatus({ state: 'offline' }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') scheduleSync(200)
  })
  setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow()
  }, 60_000)
}
