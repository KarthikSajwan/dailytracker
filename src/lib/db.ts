import Dexie, { type Table } from 'dexie'

// Fields every synced row has. `dirty` is local-only (1 = needs pushing).
export interface Base {
  id: string
  user_id: string
  updated_at: string
  deleted: boolean
  dirty?: 0 | 1
  server_updated_at?: string
}

export interface Task extends Base { name: string; sort_order: number; archived: boolean }
export interface TaskCheck extends Base { task_id: string; date: string; done: boolean }
export interface Machine extends Base { name: string; notes: string | null }
export interface Exercise extends Base { name: string; machine_id: string | null; notes: string | null; archived: boolean }
export interface Workout extends Base { date: string; name: string | null; started_at: string; ended_at: string | null; notes: string | null }
export interface WorkoutSet extends Base {
  workout_id: string
  exercise_id: string
  set_no: number
  reps: number | null
  weight_kg: number | null
  done: boolean
  created_at: string
}
export interface BodyWeight extends Base { date: string; weight_kg: number }
export type GoalKind = 'weight' | 'workouts_per_week' | 'lift' | 'checklist'
export interface Goal extends Base {
  kind: GoalKind
  title: string | null
  target: number
  start_value: number | null
  start_date: string
  target_date: string | null
  exercise_id: string | null
  target_reps: number | null
  archived: boolean
}
export interface Meta { key: string; value: unknown }

export const SYNCED_TABLES = [
  'tasks', 'task_checks', 'machines', 'exercises', 'workouts', 'sets', 'body_weights', 'goals',
] as const
export type SyncedTable = (typeof SYNCED_TABLES)[number]

class TrackerDB extends Dexie {
  tasks!: Table<Task, string>
  task_checks!: Table<TaskCheck, string>
  machines!: Table<Machine, string>
  exercises!: Table<Exercise, string>
  workouts!: Table<Workout, string>
  sets!: Table<WorkoutSet, string>
  body_weights!: Table<BodyWeight, string>
  goals!: Table<Goal, string>
  meta!: Table<Meta, string>

  constructor() {
    super('daily-tracker')
    this.version(1).stores({
      tasks: '&id, dirty',
      task_checks: '&id, dirty, date, task_id',
      machines: '&id, dirty',
      exercises: '&id, dirty',
      workouts: '&id, dirty, date, started_at',
      sets: '&id, dirty, workout_id, exercise_id',
      body_weights: '&id, dirty, date',
      goals: '&id, dirty',
      meta: '&key',
    })
  }
}

export const db = new TrackerDB()

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined
}
export async function setMeta(key: string, value: unknown) {
  await db.meta.put({ key, value })
}

export async function clearLocalData() {
  await db.transaction('rw', [...SYNCED_TABLES.map((t) => db.table(t)), db.meta], async () => {
    for (const t of SYNCED_TABLES) await db.table(t).clear()
    await db.meta.clear()
  })
}
