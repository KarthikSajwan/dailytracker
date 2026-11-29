import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Exercise, type Workout, type WorkoutSet } from './db'

const alive = <T extends { deleted: boolean }>(r: T) => !r.deleted

export function useTasks() {
  return useLiveQuery(
    async () => (await db.tasks.toArray()).filter((t) => alive(t) && !t.archived).sort((a, b) => a.sort_order - b.sort_order),
    [],
  )
}

/** task_id -> done, for one day */
export function useChecks(date: string) {
  return useLiveQuery(async () => {
    const rows = await db.task_checks.where('date').equals(date).toArray()
    const map: Record<string, boolean> = {}
    for (const r of rows) if (alive(r) && r.done) map[r.task_id] = true
    return map
  }, [date])
}

/** date -> set of task_ids done, for dates >= from */
export function useChecksSince(from: string) {
  return useLiveQuery(async () => {
    const rows = await db.task_checks.where('date').aboveOrEqual(from).toArray()
    const map = new Map<string, Set<string>>()
    for (const r of rows) {
      if (!alive(r) || !r.done) continue
      if (!map.has(r.date)) map.set(r.date, new Set())
      map.get(r.date)!.add(r.task_id)
    }
    return map
  }, [from])
}

export function useMachines() {
  return useLiveQuery(
    async () => (await db.machines.toArray()).filter(alive).sort((a, b) => a.name.localeCompare(b.name)),
    [],
  )
}

export function useExercises(includeArchived = false) {
  return useLiveQuery(
    async () =>
      (await db.exercises.toArray())
        .filter((e) => alive(e) && (includeArchived || !e.archived))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [includeArchived],
  )
}

export function useWorkouts() {
  return useLiveQuery(
    async () => (await db.workouts.toArray()).filter(alive).sort((a, b) => b.started_at.localeCompare(a.started_at)),
    [],
  )
}

export function useWorkout(id: string | undefined) {
  return useLiveQuery(async () => (id ? db.workouts.get(id) : undefined), [id])
}

export function useSets(workoutId: string | undefined) {
  return useLiveQuery(
    async () =>
      workoutId
        ? (await db.sets.where('workout_id').equals(workoutId).toArray())
            .filter(alive)
            .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.set_no - b.set_no)
        : [],
    [workoutId],
  )
}

export function useAllSets() {
  return useLiveQuery(async () => (await db.sets.toArray()).filter((s) => alive(s) && s.done), [])
}

export function useBodyWeights() {
  return useLiveQuery(
    async () => (await db.body_weights.toArray()).filter(alive).sort((a, b) => a.date.localeCompare(b.date)),
    [],
  )
}

export function useGoals() {
  return useLiveQuery(async () => (await db.goals.toArray()).filter((g) => alive(g) && !g.archived), [])
}

/** The completed sets of the most recent other workout that included this exercise. */
export async function lastSessionSets(
  exerciseId: string,
  excludeWorkoutId?: string,
): Promise<{ workout: Workout; sets: WorkoutSet[] } | null> {
  const sets = (await db.sets.where('exercise_id').equals(exerciseId).toArray()).filter(
    (s) => alive(s) && s.done && s.workout_id !== excludeWorkoutId,
  )
  if (!sets.length) return null
  const byWorkout = new Map<string, WorkoutSet[]>()
  for (const s of sets) {
    if (!byWorkout.has(s.workout_id)) byWorkout.set(s.workout_id, [])
    byWorkout.get(s.workout_id)!.push(s)
  }
  const workouts = (await db.workouts.bulkGet([...byWorkout.keys()])).filter(
    (w): w is Workout => !!w && !w.deleted,
  )
  if (!workouts.length) return null
  workouts.sort((a, b) => b.started_at.localeCompare(a.started_at))
  const w = workouts[0]
  return { workout: w, sets: byWorkout.get(w.id)!.sort((a, b) => a.set_no - b.set_no) }
}

export function exerciseLabel(e: Exercise | undefined, machines: { id: string; name: string }[] | undefined) {
  if (!e) return 'Unknown exercise'
  const m = e.machine_id ? machines?.find((x) => x.id === e.machine_id) : undefined
  return m ? `${e.name} · ${m.name}` : e.name
}
