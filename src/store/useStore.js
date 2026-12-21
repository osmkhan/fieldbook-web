import { create } from 'zustand'
import { db, syncFields, today } from '../db/index'
import { FIELD_KEYS } from '../db/fields'

export const useStore = create((set) => ({
  trials: [],
  plots: [],
  traits: [],
  observations: [],
  loading: false,

  init: async () => {
    await syncFields()
    const [trials, allTraits] = await Promise.all([
      db.trials.toArray(),
      db.traits.toArray(),
    ])
    // Only the current fields, in the order of db/fields.js.
    const traits = FIELD_KEYS.map(k => allTraits.find(t => t.key === k)).filter(Boolean)
    set({ trials, traits })
  },

  // Trials
  addTrial: async (data) => {
    const id = await db.trials.add({ ...data, created_at: new Date().toISOString() })
    const trial = await db.trials.get(id)
    set(s => ({ trials: [...s.trials, trial] }))
    return trial
  },
  updateTrial: async (id, data) => {
    await db.trials.update(id, data)
    set(s => ({ trials: s.trials.map(t => t.id === id ? { ...t, ...data } : t) }))
  },
  deleteTrial: async (id) => {
    const plotIds = (await db.plots.where('trial_id').equals(id).toArray()).map(p => p.id)
    await db.observations.where('plot_id').anyOf(plotIds).delete()
    await db.plots.where('trial_id').equals(id).delete()
    await db.trial_traits.where('trial_id').equals(id).delete()
    await db.weather_notes.where('trial_id').equals(id).delete()
    await db.trials.delete(id)
    set(s => ({ trials: s.trials.filter(t => t.id !== id) }))
  },

  // Plots
  loadPlots: async (trial_id) => {
    const plots = await db.plots.where('trial_id').equals(trial_id).toArray()
    set({ plots })
    return plots
  },
  addPlot: async (data) => {
    const id = await db.plots.add(data)
    const plot = await db.plots.get(id)
    set(s => ({ plots: [...s.plots, plot] }))
    return plot
  },
  updatePlot: async (id, data) => {
    await db.plots.update(id, data)
    set(s => ({ plots: s.plots.map(p => p.id === id ? { ...p, ...data } : p) }))
  },
  deletePlot: async (id) => {
    await db.observations.where('plot_id').equals(id).delete()
    await db.plots.delete(id)
    set(s => ({ plots: s.plots.filter(p => p.id !== id) }))
  },

  /**
   * Lay out a trial: one plot per entry in every rep. Plot numbers follow the
   * usual scheme, rep number × 100 + position (Rep 1: 101, 102…; Rep 2: 201…).
   * With `randomize`, entry order is shuffled within reps 2 and up; Rep 1 stays
   * in entry order. Change any plot's entry afterwards to match the field.
   */
  createPlots: async (trial_id, entryCount, reps, randomize) => {
    const rows = []
    for (let rep = 1; rep <= reps; rep++) {
      const order = Array.from({ length: entryCount }, (_, i) => i + 1)
      if (randomize && rep > 1) {
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]]
        }
      }
      order.forEach((entry_no, i) => rows.push({
        trial_id, rep, entry_no,
        name: String(rep * 100 + i + 1),
        sort_order: rep * 1000 + i,
      }))
    }
    await db.plots.bulkAdd(rows)
    const plots = await db.plots.where('trial_id').equals(trial_id).toArray()
    set({ plots })
    return plots
  },

  // Observations
  loadObservations: async (plot_id) => {
    const observations = await db.observations.where('plot_id').equals(plot_id).toArray()
    set({ observations })
    return observations
  },
  loadAllObservations: async (trial_id) => {
    const plots = await db.plots.where('trial_id').equals(trial_id).toArray()
    const plotIds = plots.map(p => p.id)
    const observations = await db.observations.where('plot_id').anyOf(plotIds).toArray()
    set({ observations })
    return observations
  },
  /**
   * Save one observation. Keyed by (plot, trait, DATE) — recording the same trait
   * on a later date creates a new row rather than destroying the earlier reading,
   * so repeated measurements through the season build a history.
   *
   * value    — the number, date or text stored
   * readings — individual readings from older builds; null now (one value per plot)
   * status   — 'recorded' | 'na'  ('na' = checked, genuinely not available)
   */
  saveObservation: async ({ plot_id, trait_id, value, readings = null, status = 'recorded', notes = '', date }) => {
    const on = date ?? today()
    const isEmpty = status === 'recorded' && (value === '' || value == null) &&
                    (!readings || readings.length === 0)
    const row = { plot_id, trait_id, value: String(value ?? ''), readings, status, notes, observed_on: on }

    // Look up and write inside ONE read-write transaction. Collect saves on every
    // keystroke; as separate steps, a second quick save could
    // look before the first had written, miss the row, and insert a duplicate
    // for the same plot/trait/day. IndexedDB runs overlapping read-write
    // transactions one after another, so each save now sees the previous one.
    const { existing, obs } = await db.transaction('rw', db.observations, async () => {
      const existing = await db.observations
        .where('[plot_id+trait_id+observed_on]').equals([plot_id, trait_id, on])
        .first()

      // Clearing a value deletes the row rather than storing a blank observation.
      if (isEmpty) {
        if (existing) await db.observations.delete(existing.id)
        return { existing, obs: null }
      }
      if (existing) {
        await db.observations.update(existing.id, row)
        return { existing, obs: { ...existing, ...row } }
      }
      const id = await db.observations.add(row)
      return { existing, obs: { ...row, id } }
    })

    if (!obs) {
      set(s => ({ observations: s.observations.filter(o => o.id !== existing?.id) }))
      return null
    }
    set(s => ({ observations: [...s.observations.filter(o => o.id !== obs.id), obs] }))
    return obs
  },
}))
