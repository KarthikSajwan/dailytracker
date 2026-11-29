import type { BodyWeight, Workout, WorkoutSet } from './db'
import { addDays, parseDate, weekStart } from './dates'

export const fmtKg = (n: number | null | undefined, digits = 1) =>
  n == null || Number.isNaN(n) ? '–' : `${Number(n.toFixed(digits))}`

export function signed(n: number, digits = 1) {
  const v = Number(n.toFixed(digits))
  return v > 0 ? `+${v}` : `${v}`
}

/** Trailing 7-day average of logged weights, evaluated at each entry. */
export function movingAverage(entries: BodyWeight[], days = 7) {
  return entries.map((e) => {
    const from = addDays(e.date, -(days - 1))
    const win = entries.filter((x) => x.date >= from && x.date <= e.date)
    return { date: e.date, value: win.reduce((s, x) => s + x.weight_kg, 0) / win.length }
  })
}

/** Workout counts for the last `weeks` weeks (oldest first), including the current week. */
export function workoutsPerWeek(workouts: Workout[], weeks: number, todayIso: string) {
  const current = weekStart(todayIso)
  const out: { week: string; count: number }[] = []
  for (let i = weeks - 1; i >= 0; i--) out.push({ week: addDays(current, -7 * i), count: 0 })
  for (const w of workouts) {
    const ws = weekStart(w.date)
    const slot = out.find((o) => o.week === ws)
    if (slot) slot.count++
  }
  return out
}

/** Estimated one-rep max (Epley). */
export const e1rm = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30))

/** Per workout: heaviest completed set and best estimated 1RM for an exercise. */
export function exerciseHistory(exerciseId: string, sets: WorkoutSet[], workouts: Workout[]) {
  const wMap = new Map(workouts.map((w) => [w.id, w]))
  const per = new Map<string, { date: string; top: number; e1rm: number; volume: number; sets: number }>()
  for (const s of sets) {
    if (s.exercise_id !== exerciseId || !s.done || s.weight_kg == null) continue
    const w = wMap.get(s.workout_id)
    if (!w) continue
    const cur = per.get(w.id) ?? { date: w.date, top: 0, e1rm: 0, volume: 0, sets: 0 }
    cur.top = Math.max(cur.top, s.weight_kg)
    cur.e1rm = Math.max(cur.e1rm, e1rm(s.weight_kg, s.reps ?? 1))
    cur.volume += s.weight_kg * (s.reps ?? 0)
    cur.sets++
    per.set(w.id, cur)
  }
  return [...per.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export const dateToX = (iso: string) => parseDate(iso).getTime()

export const fmtX = (x: number) => new Date(x).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
