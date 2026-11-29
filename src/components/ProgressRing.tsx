export function ProgressBar({ value, thick = false }: { value: number; thick?: boolean }) {
  const v = Math.max(0, Math.min(1, value))
  return (
    <div className={`bar ${thick ? 'thick' : ''}`} role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${v * 100}%` }} />
    </div>
  )
}
