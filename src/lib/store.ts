// Write helpers. Every write lands locally first (inside a transaction so
// rapid back-to-back edits to the same row can't clobber each other), then
// schedules a background sync.
import { db, type Base, type SyncedTable } from './db'
import { currentUserId, scheduleSync } from './sync'

// crypto.randomUUID only exists on HTTPS/localhost; plain-http LAN testing on a phone needs the fallback.
export const newId = (): string =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
        (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16))

type Row<T> = Omit<T, 'user_id' | 'updated_at' | 'deleted' | 'dirty' | 'server_updated_at'> &
  Partial<Pick<Base, 'deleted'>>

const stamp = () => new Date().toISOString()

/** Insert a row, or merge over an existing row with the same id. */
export async function save<T extends Base>(table: SyncedTable, row: Row<T>): Promise<void> {
  const t = db.table<Base, string>(table)
  const user_id = currentUserId()
  await db.transaction('rw', t, async () => {
    const existing = await t.get(row.id)
    await t.put({ deleted: false, ...existing, ...row, user_id, updated_at: stamp(), dirty: 1 } as Base)
  })
  scheduleSync()
}

export async function saveMany<T extends Base>(table: SyncedTable, rows: Row<T>[]): Promise<void> {
  const t = db.table<Base, string>(table)
  const user_id = currentUserId()
  const updated_at = stamp()
  await db.transaction('rw', t, async () => {
    for (const row of rows) {
      const existing = await t.get(row.id)
      await t.put({ deleted: false, ...existing, ...row, user_id, updated_at, dirty: 1 } as Base)
    }
  })
  scheduleSync()
}

/** Patch fields on existing rows. */
export async function patch<T extends Base>(table: SyncedTable, ids: string | string[], changes: Partial<T>) {
  const t = db.table<Base, string>(table)
  const updated_at = stamp()
  await db.transaction('rw', t, async () => {
    for (const id of Array.isArray(ids) ? ids : [ids]) {
      const existing = await t.get(id)
      if (existing) await t.put({ ...existing, ...changes, updated_at, dirty: 1 } as Base)
    }
  })
  scheduleSync()
}

/** Soft delete so the deletion reaches other devices. */
export function remove(table: SyncedTable, ids: string | string[]) {
  return patch(table, ids, { deleted: true })
}
