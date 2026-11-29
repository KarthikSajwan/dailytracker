import { useState, type FormEvent } from 'react'
import type { BodyWeight } from '../lib/db'
import { today } from '../lib/dates'
import { save } from '../lib/store'
import { fmtKg } from '../lib/stats'
import { Sheet } from './Sheet'

export function LogWeightSheet({ entries, onClose }: { entries: BodyWeight[]; onClose: () => void }) {
  const max = today()
  const [d, setD] = useState(max)
  const existing = entries.find((e) => e.date === d)
  const [value, setValue] = useState(existing ? String(existing.weight_kg) : '')
  const n = parseFloat(value.replace(',', '.'))
  const last = entries.at(-1)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!(n > 0)) return
    await save<BodyWeight>('body_weights', { id: `bw:${d}`, date: d, weight_kg: n })
    onClose()
  }

  return (
    <Sheet title="Log weight" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="lw-kg">Weight · kg</label>
          <input id="lw-kg" className="input mono" inputMode="decimal" autoFocus value={value}
            placeholder={last ? fmtKg(last.weight_kg) : '78.4'} onChange={(e) => setValue(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="lw-date">Date</label>
          <input id="lw-date" className="input mono" type="date" value={d} max={max}
            onChange={(e) => {
              setD(e.target.value)
              const ex = entries.find((x) => x.date === e.target.value)
              setValue(ex ? String(ex.weight_kg) : '')
            }} />
        </div>
        <button className="btn block" disabled={!(n > 0)}><span className="dot" />{existing ? 'Update' : 'Save'}</button>
      </form>
    </Sheet>
  )
}
