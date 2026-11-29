import { db, type Workout, type WorkoutSet } from './db'
import { today } from './dates'
import { lastSessionSets } from './queries'
import { newId, patch, remove, save, saveMany } from './store'

export async function startWorkout(name: string | null = null): Promise<string> {
  const existing = (await db.workouts.toArray()).find((w) => !w.deleted && !w.ended_at)
  if (existing) return existing.id
  const id = newId()
  await save<Workout>('workouts', { id, date: today(), name, started_at: new Date().toISOString(), ended_at: null, notes: null })
  return id
}

/** Adds an exercise with sets pre-filled from the last session it was done. */
export async function addExercise(workoutId: string, exerciseId: string) {
  const last = await lastSessionSets(exerciseId, workoutId)
  const template = last?.sets.length ? last.sets : [{ reps: null, weight_kg: null }]
  const base = Date.now()
  await saveMany<WorkoutSet>(
    'sets',
    template.map((s, i) => ({
      id: newId(), workout_id: workoutId, exercise_id: exerciseId, set_no: i + 1,
      reps: s.reps, weight_kg: s.weight_kg, done: false, created_at: new Date(base + i).toISOString(),
    })),
  )
}

export async function addSet(workoutId: string, exerciseId: string, sets: WorkoutSet[]) {
  const prev = sets.at(-1)
  await save<WorkoutSet>('sets', {
    id: newId(), workout_id: workoutId, exercise_id: exerciseId,
    set_no: (prev?.set_no ?? 0) + 1, reps: prev?.reps ?? null, weight_kg: prev?.weight_kg ?? null,
    done: false, created_at: new Date().toISOString(),
  })
}

export async function finishWorkout(workoutId: string, sets: WorkoutSet[]) {
  const unticked = sets.filter((s) => !s.done).map((s) => s.id)
  if (unticked.length) await remove('sets', unticked)
  await patch<Workout>('workouts', workoutId, { ended_at: new Date().toISOString() })
}

export async function deleteWorkout(workoutId: string, sets: WorkoutSet[]) {
  if (sets.length) await remove('sets', sets.map((s) => s.id))
  await remove('workouts', workoutId)
}

/** Start a new workout containing the same exercises as a past one. */
export async function repeatWorkout(source: Workout, sets: WorkoutSet[]): Promise<string> {
  const id = await startWorkout(source.name)
  const order: string[] = []
  for (const s of sets) if (s.done && !order.includes(s.exercise_id)) order.push(s.exercise_id)
  for (const ex of order) await addExercise(id, ex)
  return id
}
