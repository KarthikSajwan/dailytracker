import { useEffect, useState } from 'react'
import { today } from './dates'

/** Current local date that rolls over at midnight / when the app is reopened. */
export function useToday() {
  const [d, setD] = useState(today)
  useEffect(() => {
    const tick = () => setD(today())
    const id = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [])
  return d
}
