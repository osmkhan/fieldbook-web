import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import * as XLSX from 'xlsx'
import { useStore } from '../store/useStore'
import { plotsWithValues } from '../db/index'
import { FIELDS } from '../db/fields'
import { entrySummary } from '../lib/calc'
import Layout from '../components/Layout'

/** One row per plot: recorded values, then what the app worked out. */
function plotRows(trial, plots) {
  const entry = Object.fromEntries((trial.entries ?? []).map(e => [e.no, e]))
  return plots.map(p => {
    const row = {
      Rep: p.rep, Plot: p.name, Entry: p.entry_no,
      Hybrid: entry[p.entry_no]?.name ?? '', Check: entry[p.entry_no]?.check ? 'yes' : '',
    }
    for (const f of FIELDS) row[f.unit ? `${f.name} (${f.unit})` : f.name] = p.values[f.key] ?? ''
    const d = p.derived
    Object.assign(row, {
      'Days to anthesis': d.anthesisDays ?? '',
      'Days to silking': d.silkingDays ?? '',
      'ASI (days)': d.asi ?? '',
      'Shelling (%)': d.shellingPct ?? '',
      'Cob weight (g)': d.cobWeight ?? '',
      'Ears per plant': d.earsPerPlant ?? '',
      'Lodging (%)': d.lodgingPct ?? '',
      'Stand (% of full)': d.standPct ?? '',
      [`Yield (t/ha @${trial.std_moisture ?? 15}%)`]: d.yieldT ?? '',
      'Yield (maund/acre)': d.yieldMaund ?? '',
      'Yield estimated (no shelling sample)': d.yieldEstimated ? 'yes' : '',
    })
    return row
  })
}

function resultRows(trial, plots) {
  const { rows } = entrySummary(plots, trial.entries ?? [])
  return rows.map((r, i) => ({
    Rank: r.yieldT != null ? i + 1 : '', Entry: r.no, Hybrid: r.name, Check: r.check ? 'yes' : '',
    [`Yield (t/ha @${trial.std_moisture ?? 15}%)`]: r.yieldT ?? '', 'Yield (maund/acre)': r.yieldMaund ?? '',
    '% of checks': r.vsCheck ?? '', 'Reps weighed': r.reps, 'Moisture (%)': r.moisture ?? '',
    'Days to anthesis': r.anthesisDays ?? '', 'Days to silking': r.silkingDays ?? '', 'ASI (days)': r.asi ?? '',
    'Plant height (cm)': r.plantHeight ?? '', 'Ear height (cm)': r.earHeight ?? '', 'Lodging (%)': r.lodgingPct ?? '',
    'Ears per plant': r.earsPerPlant ?? '', 'Shelling (%)': r.shellingPct ?? '',
  }))
}

const fileBase = trial => `${trial.name}`.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '_') || 'trial'

export default function Export() {
  const { trialId } = useParams()
  const navigate = useNavigate()
  const { trials } = useStore()
  const trial = trials.find(t => t.id === parseInt(trialId))
  const [busy, setBusy] = useState(false)

  if (!trial) return <Layout back={() => navigate('/')} title="Export"><p className="p-4 text-gray-500">Trial not found.</p></Layout>

  const excel = async () => {
    setBusy(true)
    const plots = await plotsWithValues(trial)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resultRows(trial, plots)), 'Results')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(plotRows(trial, plots)), 'Plots')
    XLSX.writeFile(wb, `${fileBase(trial)}.xlsx`)
    setBusy(false)
  }

  const csv = async () => {
    setBusy(true)
    const plots = await plotsWithValues(trial)
    const ws = XLSX.utils.json_to_sheet(plotRows(trial, plots))
    const blob = new Blob(['\ufeff' + XLSX.utils.sheet_to_csv(ws)], { type: 'text/csv;charset=utf-8' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${fileBase(trial)}_plots.csv` })
    a.click()
    URL.revokeObjectURL(a.href)
    setBusy(false)
  }

  return (
    <Layout back={() => navigate(`/trial/${trial.id}`)} title="Export">
      <div className="px-4 py-4 space-y-3">
        <p className="text-sm text-gray-600">
          The data lives only on this phone. Export it regularly, and always before clearing the browser or changing phones.
        </p>
        <button onClick={excel} disabled={busy}
          className="w-full text-left bg-white border border-gray-200 rounded-2xl p-4 active:bg-gray-50 disabled:opacity-50">
          <span className="block font-semibold text-gray-900">Export as Excel</span>
          <span className="block text-xs text-gray-500 mt-0.5">Results sheet (hybrids ranked by yield) and Plots sheet (every plot, every value)</span>
        </button>
        <button onClick={csv} disabled={busy}
          className="w-full text-left bg-white border border-gray-200 rounded-2xl p-4 active:bg-gray-50 disabled:opacity-50">
          <span className="block font-semibold text-gray-900">Export as CSV</span>
          <span className="block text-xs text-gray-500 mt-0.5">Plots only, one row per plot</span>
        </button>
      </div>
    </Layout>
  )
}
