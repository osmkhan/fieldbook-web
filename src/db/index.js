import Dexie from 'dexie'
import { FIELDS } from './fields'
import { derive } from '../lib/calc'

export const db = new Dexie('FieldBookDB')

db.version(1).stores({
  trials:        '++id, name, crop, season, year, created_at',
  plots:         '++id, trial_id, name, variety, rep',
  traits:        '++id, crop, name, stage',
  trial_traits:  '[trial_id+trait_id], trial_id, trait_id',
  observations:  '++id, plot_id, trait_id, observed_on, [plot_id+trait_id]',
  weather_notes: '++id, trial_id, date',
})

// v2 — observations become one-per-(plot, trait, DAY) instead of one-per-(plot, trait).
// Measuring the same trait again later no longer destroys the earlier reading.
// Adds `readings` (individual plant measurements) and `status` ('recorded' | 'na').
db.version(2).stores({
  trials:        '++id, name, crop, season, year, created_at',
  plots:         '++id, trial_id, name, variety, rep, sort_order',
  traits:        '++id, crop, name, stage',
  trial_traits:  '[trial_id+trait_id], trial_id, trait_id',
  observations:  '++id, plot_id, trait_id, observed_on, [plot_id+trait_id], [plot_id+trait_id+observed_on]',
  weather_notes: '++id, trial_id, date',
}).upgrade(async tx => {
  await tx.table('observations').toCollection().modify(o => {
    if (o.readings === undefined) o.readings = null
    if (o.status === undefined) o.status = o.value === 'NA' ? 'na' : 'recorded'
    if (!o.observed_on) o.observed_on = new Date().toISOString().split('T')[0]
  })
  await tx.table('plots').toCollection().modify((p, ref) => {
    if (p.sort_order === undefined) p.sort_order = ref.value.id ?? 0
  })
})

// v3 — the lean field set (db/fields.js). Plots gain an entry number (the
// hybrid they grow); trial-level sowing date, layout and entry list live on the
// trial record. Fields are looked up by their `key`.
db.version(3).stores({
  trials:        '++id, name, season, year, created_at',
  plots:         '++id, trial_id, name, rep, entry_no, sort_order',
  traits:        '++id, key, name, stage',
  trial_traits:  '[trial_id+trait_id], trial_id, trait_id',
  observations:  '++id, plot_id, trait_id, observed_on, [plot_id+trait_id], [plot_id+trait_id+observed_on]',
  weather_notes: '++id, trial_id, date',
})

/**
 * Keep the traits table in step with db/fields.js on every start. Fields from
 * older builds (no `key`) are marked retired: hidden, but their saved data stays.
 */
export async function syncFields() {
  await db.transaction('rw', db.traits, async () => {
    const existing = await db.traits.toArray()
    const byKey = new Map(existing.filter(t => t.key).map(t => [t.key, t]))
    for (const def of FIELDS) {
      const row = byKey.get(def.key)
      if (row) await db.traits.put({ ...def, id: row.id, retired: false })
      else await db.traits.add({ ...def, retired: false })
    }
    for (const t of existing) {
      if (!t.key && !t.retired) await db.traits.update(t.id, { retired: true })
    }
  })
}

// The phone's local date (YYYY-MM-DD). toISOString() would give the UTC date,
// which in Pakistan is still "yesterday" until 5 am.
export const today = () => new Date().toLocaleDateString('en-CA')

/**
 * Collapse an observation list to the most recent entry per (plot, trait).
 * Used by every read-only view: plot detail, analysis, export.
 */
export function latestByPlotTrait(observations) {
  const out = {}
  for (const o of observations) {
    const key = `${o.plot_id}:${o.trait_id}`
    if (!out[key] || (o.observed_on ?? '') >= (out[key].observed_on ?? '')) out[key] = o
  }
  return out
}

/**
 * A trial's plots, each with its latest value for every field (by key) and the
 * derived numbers from lib/calc.js. Sorted in plot order.
 */
export async function plotsWithValues(trial) {
  const [plots, traits] = await Promise.all([
    db.plots.where('trial_id').equals(trial.id).toArray(),
    db.traits.toArray(),
  ])
  const keyOf = Object.fromEntries(traits.filter(t => t.key).map(t => [t.id, t.key]))
  const obs = await db.observations.where('plot_id').anyOf(plots.map(p => p.id)).toArray()
  const latest = latestByPlotTrait(obs.filter(o => o.status !== 'na'))
  return plots
    .sort((a, b) => (a.sort_order ?? a.id) - (b.sort_order ?? b.id))
    .map(p => {
      const values = {}
      for (const o of Object.values(latest)) {
        if (o.plot_id === p.id && keyOf[o.trait_id]) values[keyOf[o.trait_id]] = o.value
      }
      return { ...p, values, derived: derive(values, trial) }
    })
}
