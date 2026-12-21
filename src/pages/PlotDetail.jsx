import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { db, plotsWithValues } from '../db/index'
import { FIELDS } from '../db/fields'
import { fmtDate } from '../lib/calc'
import Layout from '../components/Layout'
import Modal from '../components/Modal'

/** One plot: what's been recorded, what the app worked out from it. */
export default function PlotDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const plotId = parseInt(id)
  const { trials, traits, updatePlot, deletePlot } = useStore()
  const [plot, setPlot] = useState(undefined)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [version, setVersion] = useState(0)   // bump to reload after a change

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const row = await db.plots.get(plotId)
      const trial = row && trials.find(t => t.id === row.trial_id)
      const all = trial ? await plotsWithValues(trial) : []
      if (!cancelled) setPlot(all.find(p => p.id === plotId) ?? null)
    })()
    return () => { cancelled = true }
  }, [plotId, trials, version])

  if (plot === undefined) return null
  if (plot === null) {
    return <Layout back={() => navigate('/')} title="Plot"><p className="p-4 text-gray-500">Plot not found.</p></Layout>
  }

  const trial = trials.find(t => t.id === plot.trial_id)
  const entries = trial.entries ?? []
  const entry = entries.find(e => e.no === plot.entry_no)
  const d = plot.derived
  const allTraitIds = traits.map(t => t.id).join(',')

  const results = [
    ['Grain yield', d.yieldT, 't/ha', d.yieldEstimated ? 'estimated with 80% shelling, no sample yet' : `at ${trial.std_moisture ?? 15}% moisture`],
    ['Grain yield', d.yieldMaund, 'maund/acre'],
    ['Shelling', d.shellingPct, '%'],
    ['Cob weight (tilay)', d.cobWeight, 'g'],
    ['Days to anthesis', d.anthesisDays, 'days'],
    ['Days to silking', d.silkingDays, 'days'],
    ['Anthesis–silking gap', d.asi, 'days'],
    ['Ears per plant', d.earsPerPlant],
    ['Lodging', d.lodgingPct, '%'],
    ['Stand', d.standPct, '% of full'],
  ].filter(r => r[1] != null)

  const show = (f, v) => {
    if (v == null || v === '') return <span className="text-gray-300">—</span>
    if (f.format === 'date') return fmtDate(v)
    return <>{v}{f.unit ? <span className="text-gray-400 text-xs"> {f.unit}</span> : ''}</>
  }

  const saveInfo = async e => {
    e.preventDefault()
    const form = new FormData(e.target)
    await updatePlot(plotId, {
      name: String(form.get('name')).trim() || plot.name,
      rep: Number(form.get('rep')) || plot.rep,
      entry_no: Number(form.get('entry_no')),
    })
    setEditing(false)
    setVersion(v => v + 1)
  }

  return (
    <Layout back={() => navigate(`/trial/${trial.id}`)} title={`Plot ${plot.name}`}
      actions={
        <button onClick={() => setEditing(true)} className="px-3 py-1.5 bg-white/20 rounded-lg text-sm font-medium">
          Change
        </button>
      }>
      <div className="bg-green-700 text-white px-4 pb-4">
        <p className="text-sm text-green-100">
          Rep {plot.rep} · Entry #{plot.entry_no} {entry?.name ?? ''}{entry?.check ? ' (check)' : ''}
        </p>
      </div>

      <div className="px-4 py-4 space-y-4">
        <button onClick={() => navigate(`/collect/${trial.id}?traits=${allTraitIds}&plot=${plot.id}`)}
          className="w-full bg-green-600 text-white font-bold py-3.5 rounded-2xl active:bg-green-700">
          Record / correct values
        </button>

        {results.length > 0 && (
          <section className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
            {results.map(([label, value, unit, note], i) => (
              <div key={i} className="px-4 py-2.5 flex items-baseline gap-3">
                <span className="flex-1 text-sm text-gray-600">
                  {label}{note && <span className="block text-xs text-gray-400">{note}</span>}
                </span>
                <span className="font-bold text-gray-900 tabular-nums">{value}</span>
                <span className="w-20 text-xs text-gray-400">{unit ?? ''}</span>
              </div>
            ))}
          </section>
        )}

        <section className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
          {FIELDS.map(f => (
            <div key={f.key} className="px-4 py-2.5 flex items-baseline gap-3">
              <span className="flex-1 text-sm text-gray-600">{f.name}</span>
              <span className="text-sm font-semibold text-gray-900 text-right max-w-[60%] break-words">{show(f, plot.values[f.key])}</span>
            </div>
          ))}
        </section>

        <button onClick={() => setConfirmDelete(true)} className="w-full py-3 text-sm text-red-600 font-medium">
          Delete this plot
        </button>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Change plot">
        <form onSubmit={saveInfo} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium text-gray-700">Plot number
              <input name="name" defaultValue={plot.name} className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 text-sm" />
            </label>
            <label className="text-sm font-medium text-gray-700">Rep
              <input name="rep" type="number" min={1} defaultValue={plot.rep} className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 text-sm" />
            </label>
          </div>
          <label className="block text-sm font-medium text-gray-700">Entry grown in this plot
            <select name="entry_no" defaultValue={plot.entry_no} className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 text-sm">
              {entries.map(e => <option key={e.no} value={e.no}>#{e.no} {e.name}{e.check ? ' (check)' : ''}</option>)}
            </select>
          </label>
          <button type="submit" className="w-full py-2.5 bg-green-600 rounded-xl text-sm font-semibold text-white">Save</button>
        </form>
      </Modal>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete plot?">
        <p className="text-gray-600 mb-4 text-sm">Plot {plot.name} and everything recorded on it will be deleted.</p>
        <div className="flex gap-3">
          <button onClick={() => setConfirmDelete(false)} className="flex-1 py-2.5 border border-gray-300 rounded-xl text-sm">Cancel</button>
          <button onClick={async () => { await deletePlot(plotId); navigate(`/trial/${trial.id}`) }}
            className="flex-1 py-2.5 bg-red-600 rounded-xl text-sm font-semibold text-white">Delete</button>
        </div>
      </Modal>
    </Layout>
  )
}
