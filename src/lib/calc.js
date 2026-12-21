/**
 * Everything the app calculates from what's recorded. Pure functions, no
 * database, so each formula can be read and checked on its own.
 *
 * `v` is one plot's recorded values keyed by field key (see db/fields.js),
 * e.g. { field_weight: '6.177', moisture: '8.7', ... }. Missing values give null.
 */

export const MAUND_KG = 40          // 1 maund
export const ACRE_HA = 0.404686     // 1 acre in hectares
export const DEFAULT_SHELLING = 0.8 // used only when a plot has no shelling sample

const num = x => (x === '' || x == null || isNaN(Number(x)) ? null : Number(x))
const round = (x, dp = 1) => (x == null ? null : Math.round(x * 10 ** dp) / 10 ** dp)

/** { season: 'spring', year: 2026 } → 'Spring 2026' */
export const seasonLabel = t =>
  `${t?.season ? t.season[0].toUpperCase() + t.season.slice(1) : ''} ${t?.year ?? ''}`.trim()

/** '2026-02-24' → '24 Feb 2026' */
export const fmtDate = d =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

/** Whole days from one ISO date (YYYY-MM-DD) to another. */
export function daysBetween(from, to) {
  if (!from || !to) return null
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
}

/** Harvested area of one plot in m²: rows × row length × row spacing. */
export function plotArea(trial) {
  const rows = num(trial?.rows_per_plot), len = num(trial?.row_length_m), gap = num(trial?.row_spacing_cm)
  if (!rows || !len || !gap) return null
  return rows * len * (gap / 100)
}

/** Plants a full stand would have: rows × (row length ÷ plant spacing). */
export function expectedPlants(trial) {
  const rows = num(trial?.rows_per_plot), len = num(trial?.row_length_m), gap = num(trial?.plant_spacing_cm)
  if (!rows || !len || !gap) return null
  return rows * Math.round((len * 100) / gap)
}

/**
 * Derived values for one plot.
 *
 * Shelling %  = sample grain weight ÷ sample ear weight × 100
 * Cob weight  = sample ear weight − sample grain weight  (the "tilay" column)
 * Grain yield (t/ha, at the trial's standard moisture):
 *     field weight (kg) × shelling fraction             → grain kg in the plot
 *     × (100 − moisture) ÷ (100 − standard moisture)    → corrected to standard moisture
 *     ÷ plot area (m²) × 10                             → t/ha
 * Each plot's own shelling sample is used. A fixed 80% is only a fallback, and
 * the result is marked as an estimate, because a fixed figure favours hybrids
 * with heavy cobs over ones that actually yield more grain.
 */
export function derive(v, trial) {
  const sowing = trial?.sowing_date
  const anthesisDays = daysBetween(sowing, v.anthesis_date)
  const silkingDays = daysBetween(sowing, v.silking_date)

  const ear = num(v.sample_ear_weight), grain = num(v.sample_grain_weight)
  const measuredShelling = ear && grain != null && grain <= ear ? grain / ear : null
  const shelling = measuredShelling ?? DEFAULT_SHELLING

  const fw = num(v.field_weight), moist = num(v.moisture)
  const std = num(trial?.std_moisture) ?? 15
  const area = plotArea(trial)
  let yieldT = null
  if (fw != null && moist != null && area) {
    const grainKg = fw * shelling * (100 - moist) / (100 - std)
    yieldT = grainKg / area * 10
  }

  const plants = num(v.plants_harvested), ears = num(v.ears_harvested), lodged = num(v.lodged_plants)
  const expected = expectedPlants(trial)

  return {
    anthesisDays,
    silkingDays,
    asi: anthesisDays != null && silkingDays != null ? silkingDays - anthesisDays : null,
    shellingPct: measuredShelling != null ? round(measuredShelling * 100) : null,
    cobWeight: ear != null && grain != null ? round(ear - grain, 0) : null,
    yieldT: round(yieldT, 2),
    yieldMaund: yieldT == null ? null : round(yieldT * 1000 * ACRE_HA / MAUND_KG, 1),
    yieldEstimated: yieldT != null && measuredShelling == null,
    earsPerPlant: plants && ears != null ? round(ears / plants, 2) : null,
    lodgingPct: plants && lodged != null ? round(lodged / plants * 100) : null,
    standPct: plants != null && expected ? round(plants / expected * 100, 0) : null,
  }
}

const mean = xs => {
  const ok = xs.filter(x => x != null)
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null
}

/**
 * One row per entry (hybrid), averaged over its plots in every rep, ranked by
 * yield. `vsCheck` is the entry's yield as % of the average of the check
 * hybrids (100 = same as the checks).
 *
 * plots   — [{ entry_no, values, derived }]
 * entries — trial.entries: [{ no, name, check }]
 */
export function entrySummary(plots, entries) {
  const rows = entries.map(e => {
    const mine = plots.filter(p => p.entry_no === e.no)
    const m = k => mean(mine.map(p => p.derived[k]))
    const mv = k => mean(mine.map(p => num(p.values[k])))
    return {
      no: e.no,
      name: e.name,
      check: !!e.check,
      reps: mine.filter(p => p.derived.yieldT != null).length,
      plots: mine.length,
      yieldT: round(m('yieldT'), 2),
      yieldMaund: round(m('yieldMaund'), 1),
      estimated: mine.some(p => p.derived.yieldEstimated),
      moisture: round(mv('moisture')),
      anthesisDays: round(m('anthesisDays')),
      silkingDays: round(m('silkingDays')),
      asi: round(m('asi')),
      plantHeight: round(mv('plant_height'), 0),
      earHeight: round(mv('ear_height'), 0),
      lodgingPct: round(m('lodgingPct')),
      earsPerPlant: round(m('earsPerPlant'), 2),
      shellingPct: round(m('shellingPct')),
    }
  })

  const checkYield = mean(rows.filter(r => r.check).map(r => r.yieldT))
  for (const r of rows) {
    r.vsCheck = checkYield && r.yieldT != null ? round(r.yieldT / checkYield * 100, 0) : null
  }
  rows.sort((a, b) => (b.yieldT ?? -1) - (a.yieldT ?? -1))
  return {
    rows,
    checkYield: round(checkYield, 2),
    checkMaund: checkYield == null ? null : round(checkYield * 1000 * ACRE_HA / MAUND_KG, 1),
  }
}
