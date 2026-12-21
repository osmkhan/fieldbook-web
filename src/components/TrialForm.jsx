import { useState } from 'react'
import { plotArea, expectedPlants } from '../lib/calc'

const SEASONS = ['spring', 'autumn']

// Defaults are Data Agro's usual layout: 2 rows × 5 m, rows 2 ft apart,
// plants 8 in apart. Yield is reported at 15% grain moisture.
const BLANK = {
  name: '', season: 'spring', year: new Date().getFullYear(), site: '',
  sowing_date: '', harvest_date: '',
  rows_per_plot: 2, row_length_m: 5, row_spacing_cm: 61, plant_spacing_cm: 20,
  std_moisture: 15, notes: '',
}

const input = 'w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:border-green-500'

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  )
}

/** New trial and Edit trial. `initial` is the trial being edited, if any. */
export default function TrialForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({ ...BLANK, ...initial })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const num = k => e => set(k, e.target.value === '' ? '' : Number(e.target.value))

  const area = plotArea(form)
  const stand = expectedPlants(form)

  return (
    <form onSubmit={e => { e.preventDefault(); onSave(form) }} className="space-y-4">
      <Field label="Trial name *">
        <input required value={form.name} onChange={e => set('name', e.target.value)}
          placeholder="e.g. Hybrid yield trial Spring 2027" className={input} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Season">
          <select value={form.season} onChange={e => set('season', e.target.value)} className={input}>
            {SEASONS.map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
        </Field>
        <Field label="Year">
          <input type="number" value={form.year} onChange={num('year')} min={2000} max={2100} className={input} />
        </Field>
      </div>

      <Field label="Site">
        <input value={form.site} onChange={e => set('site', e.target.value)}
          placeholder="e.g. Sahiwal farm, block B" className={input} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Sowing date *">
          <input required type="date" value={form.sowing_date} onChange={e => set('sowing_date', e.target.value)} className={input} />
        </Field>
        <Field label="Harvest date">
          <input type="date" value={form.harvest_date} onChange={e => set('harvest_date', e.target.value)} className={input} />
        </Field>
      </div>

      <fieldset className="border border-gray-200 rounded-xl p-3 space-y-3">
        <legend className="px-1 text-sm font-medium text-gray-700">Plot layout</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Rows per plot">
            <input type="number" inputMode="numeric" min={1} value={form.rows_per_plot} onChange={num('rows_per_plot')} className={input} />
          </Field>
          <Field label="Row length (m)">
            <input type="number" inputMode="decimal" step="any" min={0} value={form.row_length_m} onChange={num('row_length_m')} className={input} />
          </Field>
          <Field label="Row to row (cm)" hint="2 ft = 61 cm">
            <input type="number" inputMode="decimal" step="any" min={0} value={form.row_spacing_cm} onChange={num('row_spacing_cm')} className={input} />
          </Field>
          <Field label="Plant to plant (cm)" hint="8 in = 20 cm">
            <input type="number" inputMode="decimal" step="any" min={0} value={form.plant_spacing_cm} onChange={num('plant_spacing_cm')} className={input} />
          </Field>
        </div>
        <p className="text-xs text-gray-500">
          {area ? `Plot area ${area.toFixed(1)} m²` : 'Plot area needs rows, length and row spacing'}
          {stand ? ` · full stand ${stand} plants` : ''}
        </p>
      </fieldset>

      <Field label="Report yield at moisture (%)" hint="Yields are corrected to this grain moisture so hybrids compare fairly.">
        <input type="number" inputMode="decimal" step="any" min={0} max={30} value={form.std_moisture} onChange={num('std_moisture')} className={input} />
      </Field>

      <Field label="Notes">
        <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2}
          className={`${input} resize-none`} />
      </Field>

      <div className="flex gap-3 pt-2">
        <button type="button" onClick={onCancel}
          className="flex-1 py-2.5 border border-gray-300 rounded-xl text-sm font-medium text-gray-700">
          Cancel
        </button>
        <button type="submit" className="flex-1 py-2.5 bg-green-600 rounded-xl text-sm font-semibold text-white">
          {initial ? 'Save changes' : 'Create trial'}
        </button>
      </div>
    </form>
  )
}
