import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { plotsWithValues, today } from '../db/index'
import { FIELDS } from '../db/fields'
import { plotArea, daysBetween, fmtDate, seasonLabel } from '../lib/calc'
import Layout from '../components/Layout'
import Modal from '../components/Modal'
import TrialForm from '../components/TrialForm'

const MEASURED = FIELDS.filter(f => f.key !== 'remark')

export default function TrialDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { trials, updateTrial } = useStore()
  const tid = parseInt(id)
  const trial = trials.find(t => t.id === tid)
  const [plots, setPlots] = useState(null)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    if (trial) plotsWithValues(trial).then(setPlots)
  }, [trial])

  if (!trial) {
    return <Layout back={() => navigate('/')} title="Trial"><p className="p-4 text-gray-500">Trial not found.</p></Layout>
  }

  const entries = trial.entries ?? []
  const entryName = Object.fromEntries(entries.map(e => [e.no, e]))
  const day = daysBetween(trial.sowing_date, today())
  const area = plotArea(trial)
  const reps = [...new Set((plots ?? []).map(p => p.rep))].sort((a, b) => a - b)

  const save = async form => {
    await updateTrial(tid, form)
    setEditing(false)
  }

  return (
    <Layout
      back={() => navigate('/')}
      title={trial.name}
      actions={
        <button onClick={() => setEditing(true)} aria-label="Edit trial"
          className="px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-sm font-medium">
          Edit
        </button>
      }
    >
      <div className="bg-green-700 text-white px-4 pb-4 space-y-1">
        <p className="text-sm text-green-100 ">
          {[seasonLabel(trial), trial.site].filter(Boolean).join(' · ')}
        </p>
        <p className="text-sm">
          {trial.sowing_date
            ? <>Sown {fmtDate(trial.sowing_date)}{day != null && day >= 0 && !trial.harvest_date ? ` · day ${day}` : ''}</>
            : 'No sowing date yet. Tap Edit to add it.'}
          {trial.harvest_date ? ` · harvested ${fmtDate(trial.harvest_date)}` : ''}
        </p>
        <p className="text-xs text-green-200">
          {trial.rows_per_plot ?? '?'} rows × {trial.row_length_m ?? '?'} m
          {area ? ` · ${area.toFixed(1)} m² per plot` : ''} · yield at {trial.std_moisture ?? 15}% moisture
        </p>
      </div>

      <div className="px-4 py-4 space-y-4">
        {plots && plots.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-5 text-center">
            <h2 className="font-semibold text-gray-900">No plots yet</h2>
            <p className="text-sm text-gray-500 mt-1 mb-4">List your hybrids once; the app lays out every rep.</p>
            <button onClick={() => navigate(`/trial/${tid}/setup`)}
              className="bg-green-600 text-white px-6 py-3 rounded-xl font-semibold">
              Set up plots
            </button>
          </div>
        ) : plots && (
          <>
            <button onClick={() => navigate(`/trial/${tid}/record`)}
              className="w-full bg-green-600 text-white text-lg font-bold py-4 rounded-2xl active:bg-green-700">
              Start recording
            </button>
            <div className="grid grid-cols-3 gap-2">
              {[['Results', 'analysis'], ['Entries', 'setup'], ['Export', 'export']].map(([label, path]) => (
                <button key={path} onClick={() => navigate(`/trial/${tid}/${path}`)}
                  className="py-3 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 active:bg-gray-50">
                  {label}
                </button>
              ))}
            </div>

            {reps.map(rep => (
              <section key={rep}>
                <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Rep {rep}</h2>
                <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
                  {plots.filter(p => p.rep === rep).map(p => {
                    const filled = MEASURED.filter(f => p.values[f.key] != null && p.values[f.key] !== '').length
                    const e = entryName[p.entry_no]
                    return (
                      <button key={p.id} onClick={() => navigate(`/plot/${p.id}`)}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left active:bg-gray-50">
                        <span className="w-12 font-bold text-gray-900 tabular-nums">{p.name}</span>
                        <span className="flex-1 min-w-0 text-sm text-gray-700 truncate">
                          <span className="text-gray-400">#{p.entry_no}</span> {e?.name ?? ''}
                          {e?.check && <span className="ml-1 text-amber-600 font-semibold">check</span>}
                        </span>
                        <span className="text-right shrink-0">
                          {p.derived.yieldT != null
                            ? <span className="text-sm font-semibold text-green-700 tabular-nums">{p.derived.yieldT} t/ha</span>
                            : <span className="text-xs text-gray-400 tabular-nums">{filled}/{MEASURED.length}</span>}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>
            ))}
          </>
        )}
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit trial">
        <TrialForm initial={trial} onSave={save} onCancel={() => setEditing(false)} />
      </Modal>
    </Layout>
  )
}
