// All "date" values are local calendar days as 'YYYY-MM-DD'. Weeks start on Monday.

export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function today(): string {
  return toISODate(new Date())
}

export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, n: number): string {
  const d = parseDate(iso)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

export function weekStart(iso: string): string {
  const d = parseDate(iso)
  const dow = (d.getDay() + 6) % 7 // Monday = 0
  d.setDate(d.getDate() - dow)
  return toISODate(d)
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86_400_000)
}

const short = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const long = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
const withYear = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export function fmtShort(iso: string) {
  return short.format(parseDate(iso))
}
export function fmtLong(iso: string) {
  return long.format(parseDate(iso))
}
export function fmtWithYear(iso: string) {
  return withYear.format(parseDate(iso))
}
export function fmtRelative(iso: string): string {
  const diff = daysBetween(iso, today())
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff < 7 && diff > 0) return `${diff} days ago`
  return parseDate(iso).getFullYear() === new Date().getFullYear() ? fmtShort(iso) : fmtWithYear(iso)
}

export function fmtDuration(ms: number): string {
  const mins = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h ? `${h}h ${m}m` : `${m}m`
}
