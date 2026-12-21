import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { db } from '../db/index'
import Layout from '../components/Layout'

/**
 * Entries (the hybrids in the trial) and, the first time, the plot layout.
 *
 * Type or paste one hybrid per line in entry order; entry numbers follow the
 * line order. Tap an entry to mark it as a check (the commercial hybrids new
 * ones are compared against). Once plots exist, this screen only edits names
 * and checks; the plot layout stays as it is.
 */
export default function PlotSetup() {
  const { trialId } = useParams()
  const navigate = useNavigate()
  const { trials, updateTrial, createPlots } = useStore()
  const tid = parseInt(trialId)
  const trial = trials.find(t => t.id === tid)

  const [text, setText] = useState((trial?.entries ?? []).map(e => e.name).join('\n'))
  const [checks, setChecks] = useState(new Set((trial?.entries ?? []).filter(e => e.check).map(e => e.no)))
  const [reps, setReps] = useState(3)
  const [randomize, setRandomize] = useState(true)
  const [plotCount, setPlotCount] = useState(null)

  useEffect(() => { db.plots.where('trial_id').equals(tid).count().then(setPlotCount) }, [tid])

  if (!trial) return <Layout back={() => navigate('/')} title="Entries"><p className="p-4 text-gray-500">Trial not found.</p></Layout>

  const names = text.split('\n').map(s => s.trim()).filter(Boolean)
  const entries = names.map((name, i) => ({ no: i + 1, name, check: checks.has(i + 1) }))
  const hasPlots = plotCount > 0
  // Once plots exist they refer to entry numbers, so the number of entries is fixed.
  const fixedCount = hasPlots ? (trial.entries ?? []).length : null
  const countOk = !hasPlots || entries.length === fixedCount

  const toggleCheck = no => setChecks(s => {
    const next = new Set(s)
    if (next.has(no)) next.delete(no); else next.add(no)
    return next
  })

  const save = async () => {
    await updateTrial(tid, { entries })
    if (!hasPlots) await createPlots(tid, entries.length, reps, randomize)
    navigate(`/trial/${tid}`)
  }

  const last = entries.length
  return (
    <Layout back={() => navigate(`/trial/${tid}`)} title={hasPlots ? 'Entries' : 'Set up plots'} hideNav>
      <div className="px-4 py-4 space-y-5 pb-32">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Hybrids, one per line, in entry order</label>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={8}
            placeholder={'DA-101\nDA-102\nDK-6789\n…'}
            className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm font-mono outline-none focus:border-green-500" />
          {hasPlots && !countOk && (
            <p className="text-xs text-red-600 mt-1">
              The plots are laid out for {fixedCount} entries. Rename them here, but keep {fixedCount} lines.
            </p>
          )}
        </div>

        {entries.length > 0 && (
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Tap the check hybrids</p>
            <div className="flex flex-wrap gap-2">
              {entries.map(e => (
                <button key={e.no} onClick={() => toggleCheck(e.no)}
                  className={`px-3 py-2 rounded-xl text-sm border-2 ${e.check
                    ? 'bg-amber-50 border-amber-400 text-amber-800 font-semibold'
                    : 'bg-white border-gray-200 text-gray-700'}`}>
                  <span className="text-gray-400">#{e.no}</span> {e.name}{e.check ? ' · check' : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {!hasPlots && plotCount != null && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-gray-700 flex-1">Reps</label>
              <input type="number" inputMode="numeric" min={1} max={9} value={reps}
                onChange={e => setReps(Math.max(1, Math.min(9, Number(e.target.value) || 1)))}
                className="w-20 border border-gray-300 rounded-xl px-3 py-2 text-sm text-center" />
            </div>
            <label className="flex items-start gap-3 text-sm text-gray-700">
              <input type="checkbox" checked={randomize} onChange={e => setRandomize(e.target.checked)} className="mt-1 w-4 h-4" />
              <span>Randomise the entry order in Rep 2 and up<br />
                <span className="text-xs text-gray-400">Rep 1 stays in entry order. You can change any plot's entry afterwards to match the field.</span>
              </span>
            </label>
            {last > 0 && (
              <p className="text-sm text-gray-600 bg-gray-100 rounded-xl px-3 py-2">
                {last} entries × {reps} {reps === 1 ? 'rep' : 'reps'} = <b>{last * reps} plots</b>, numbered{' '}
                {Array.from({ length: Math.min(reps, 3) }, (_, i) => `${(i + 1) * 100 + 1}–${(i + 1) * 100 + last}`).join(', ')}
                {reps > 3 ? '…' : ''}
              </p>
            )}
            {last > 99 && <p className="text-xs text-red-600">Up to 99 entries per rep.</p>}
          </div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-200 safe-bottom">
        <button onClick={save} disabled={!entries.length || !countOk || last > 99 || plotCount == null}
          className="w-full bg-green-600 disabled:bg-gray-300 text-white text-lg font-bold py-4 rounded-2xl active:bg-green-700">
          {hasPlots ? 'Save entries' : `Create ${last * reps || ''} plots`}
        </button>
      </div>
    </Layout>
  )
}
