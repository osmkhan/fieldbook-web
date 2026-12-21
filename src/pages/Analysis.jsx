import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { plotsWithValues } from '../db/index'
import { entrySummary } from '../lib/calc'
import Layout from '../components/Layout'

/**
 * Results: every hybrid ranked by grain yield (averaged over its reps,
 * corrected to the trial's standard moisture) against the check hybrids.
 */
export default function Analysis() {
  const { trialId } = useParams()
  const navigate = useNavigate()
  const { trials } = useStore()
  const tid = parseInt(trialId)
  const trial = trials.find(t => t.id === tid)
  const [summary, setSummary] = useState(null)
  const [unit, setUnit] = useState('t')          // 't' = t/ha, 'm' = maund/acre
  const [open, setOpen] = useState(null)

  useEffect(() => {
    if (trial) plotsWithValues(trial).then(plots => setSummary(entrySummary(plots, trial.entries ?? [])))
  }, [trial])

  if (!trial) return <Layout back={() => navigate('/')} title="Results"><p className="p-4 text-gray-500">Trial not found.</p></Layout>
  if (!summary) return null

  const { rows, checkYield, checkMaund } = summary
  const y = r => (unit === 't' ? r.yieldT : r.yieldMaund)
  const unitLabel = unit === 't' ? 't/ha' : 'maund/acre'
  const max = Math.max(...rows.map(r => y(r) ?? 0), 0.001)
  const withYield = rows.filter(r => r.yieldT != null).length

  const detail = r => [
    ['Moisture at weighing', r.moisture, '%'],
    ['Days to anthesis', r.anthesisDays, ''],
    ['Days to silking', r.silkingDays, ''],
    ['Anthesis–silking gap', r.asi, 'days'],
    ['Plant height', r.plantHeight, 'cm'],
    ['Ear height', r.earHeight, 'cm'],
    ['Lodging', r.lodgingPct, '%'],
    ['Ears per plant', r.earsPerPlant, ''],
    ['Shelling', r.shellingPct, '%'],
  ].filter(d => d[1] != null)

  return (
    <Layout back={() => navigate(`/trial/${tid}`)} title="Results">
      <div className="px-4 py-4 space-y-3">
        <div className="flex items-start gap-3">
          <p className="flex-1 text-xs text-gray-500">
            Yield at {trial.std_moisture ?? 15}% moisture, averaged over reps.
            {checkYield != null
              ? <> Checks average <b className="text-gray-800">{unit === 't' ? checkYield : checkMaund} {unitLabel}</b>.</>
              : ' Mark check hybrids under Entries to compare against them.'}
          </p>
          <div className="flex rounded-lg border border-gray-300 overflow-hidden text-xs font-semibold shrink-0">
            {[['t', 't/ha'], ['m', 'maund/acre']].map(([k, label]) => (
              <button key={k} onClick={() => setUnit(k)}
                className={`px-2.5 py-1.5 ${unit === k ? 'bg-green-600 text-white' : 'bg-white text-gray-600'}`}>{label}</button>
            ))}
          </div>
        </div>

        {withYield === 0 && (
          <p className="bg-white border border-gray-200 rounded-2xl p-4 text-sm text-gray-600">
            No yields yet. A plot's yield appears once it has a field weight and moisture
            (and plot layout on the trial). Other averages show below as they come in.
          </p>
        )}

        {rows.map((r, i) => (
          <button key={r.no} onClick={() => setOpen(open === r.no ? null : r.no)}
            className={`w-full text-left bg-white rounded-2xl border p-3 ${r.check ? 'border-amber-300' : 'border-gray-200'}`}>
            <div className="flex items-baseline gap-2">
              <span className="w-6 text-sm font-bold text-gray-400 tabular-nums">{r.yieldT != null ? i + 1 : ''}</span>
              <span className="flex-1 min-w-0 truncate font-semibold text-gray-900">
                {r.name} <span className="text-xs font-normal text-gray-400">#{r.no}</span>
                {r.check && <span className="ml-1 text-xs font-semibold text-amber-600">check</span>}
              </span>
              <span className="font-bold tabular-nums text-gray-900">{y(r) ?? '—'}</span>
              {r.vsCheck != null && !r.check && (
                <span className={`text-xs font-bold tabular-nums w-12 text-right ${r.vsCheck >= 100 ? 'text-green-700' : 'text-red-600'}`}>
                  {r.vsCheck}%
                </span>
              )}
            </div>
            <div className="mt-2 ml-8 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className={`h-full ${r.check ? 'bg-amber-400' : 'bg-green-500'}`} style={{ width: `${((y(r) ?? 0) / max) * 100}%` }} />
            </div>
            <p className="mt-1.5 ml-8 text-xs text-gray-500">
              {[r.moisture != null && `${r.moisture}% moist.`,
                r.silkingDays != null && `silk day ${r.silkingDays}`,
                r.lodgingPct != null && `${r.lodgingPct}% lodged`,
                `${r.reps}/${r.plots} reps weighed`,
                r.estimated && '80% shelling assumed on some plots',
              ].filter(Boolean).join(' · ')}
            </p>
            {open === r.no && detail(r).length > 0 && (
              <dl className="mt-2 ml-8 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                {detail(r).map(([label, v, u]) => (
                  <div key={label} className="contents">
                    <dt className="text-gray-500">{label}</dt>
                    <dd className="text-gray-900 font-semibold tabular-nums">{v} {u}</dd>
                  </div>
                ))}
              </dl>
            )}
          </button>
        ))}
        <p className="text-xs text-gray-400 pt-2">
          % = yield as a share of the checks' average. Rank on more than one site and season before advancing a hybrid.
        </p>
      </div>
    </Layout>
  )
}
