import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { today } from '../db/index'
import { STAGES } from '../db/fields'
import { daysBetween } from '../lib/calc'
import Layout from '../components/Layout'

/** Rough crop stage from days after sowing, using the windows in db/fields.js. */
function stageName(day, harvested) {
  if (harvested) return 'Harvested: time to weigh, take moisture and shell'
  if (day < 40) return 'Before flowering'
  if (day <= 80) return 'Flowering'
  if (day < 105) return 'Grain fill'
  return 'Harvest time'
}

/**
 * Is a field due today? Before harvest it goes by days after sowing. Once the
 * harvest date has passed, only post-harvest fields (counts, weighing) are due,
 * by days since harvest.
 */
function isDue(field, trial, day) {
  const sinceHarvest = daysBetween(trial.harvest_date, today())
  if (sinceHarvest != null && sinceHarvest >= 0) {
    return !!field.afterHarvest && sinceHarvest >= field.afterHarvest[0] && sinceHarvest <= field.afterHarvest[1]
  }
  return !!field.das && day >= field.das[0] && day <= field.das[1]
}

/**
 * "What are you recording?" Pick the fields for this round once, then Collect
 * walks every plot showing only those. One field gives a single pass across
 * the trial; several gives everything at each plot before moving on.
 */
export default function Session() {
  const { trialId } = useParams()
  const navigate = useNavigate()
  const { trials, plots, traits, loadPlots } = useStore()
  const tid = parseInt(trialId)
  const trial = trials.find(t => t.id === tid)
  const [selected, setSelected] = useState([])

  useEffect(() => { loadPlots(tid) }, [tid])

  const trialPlots = plots.filter(p => p.trial_id === tid)
  const day = daysBetween(trial?.sowing_date, today())
  const harvested = !!trial?.harvest_date && trial.harvest_date <= today()

  const due = useMemo(
    () => (trial && day != null ? traits.filter(t => isDue(t, trial, day)) : []),
    [traits, trial, day]
  )
  const others = traits.filter(t => !due.includes(t))
  const grouped = others.reduce((acc, t) => { (acc[t.stage] ??= []).push(t); return acc }, {})

  // Nothing is pre-ticked: a round is usually two or three fields, and
  // un-ticking a long pre-filled list is more work than ticking a few.
  const toggle = id => setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]))
  const pickAll = list => setSelected(s => [...new Set([...s, ...list.map(t => t.id)])])

  if (!trial) return <Layout back={() => navigate('/')} title="Record"><p className="p-4 text-gray-500">Trial not found.</p></Layout>

  const start = () => selected.length && navigate(`/collect/${trialId}?traits=${selected.join(',')}`)

  return (
    <Layout back={() => navigate(`/trial/${trialId}`)} title="What are you recording?" hideNav>
      <div className="pb-32">
        {day != null && day >= 0 && (
          <div className="px-4 py-3 bg-green-50 border-b border-green-100">
            <p className="text-sm text-green-900 font-semibold">{stageName(day, harvested)}</p>
            <p className="text-xs text-green-700 mt-0.5">Day {day} after sowing · {trialPlots.length} plots</p>
          </div>
        )}
        {due.length > 0 && <Group title="Due now" list={due} selected={selected} toggle={toggle} pickAll={pickAll} />}
        {Object.entries(grouped).map(([stage, list]) => (
          <Group key={stage} title={STAGES[stage] ?? stage} list={list} selected={selected} toggle={toggle} pickAll={pickAll} />
        ))}
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-200 safe-bottom">
        <button onClick={start} disabled={!selected.length || !trialPlots.length}
          className="w-full bg-green-600 disabled:bg-gray-300 text-white text-lg font-bold py-4 rounded-2xl active:bg-green-700">
          {trialPlots.length === 0 ? 'Set up plots first'
            : selected.length ? `Start — ${selected.length} ${selected.length === 1 ? 'field' : 'fields'}`
            : 'Pick at least one'}
        </button>
      </div>
    </Layout>
  )
}

function Group({ title, list, selected, toggle, pickAll }) {
  return (
    <div>
      <div className="flex items-baseline px-4 pt-5 pb-2">
        <h2 className="flex-1 text-xs font-bold text-gray-400 uppercase tracking-wide">{title}</h2>
        {list.length > 1 && (
          <button onClick={() => pickAll(list)} className="text-xs font-semibold text-green-700">Pick all</button>
        )}
      </div>
      {list.map(t => <Row key={t.id} t={t} on={selected.includes(t.id)} toggle={toggle} />)}
    </div>
  )
}

function Row({ t, on, toggle }) {
  return (
    <button onClick={() => toggle(t.id)}
      className={`w-full flex items-center gap-3 px-4 py-4 text-left border-b border-gray-100 active:bg-gray-50 ${on ? 'bg-green-50' : 'bg-white'}`}>
      <span className={`w-7 h-7 rounded-md border-2 flex items-center justify-center shrink-0 ${on ? 'bg-green-600 border-green-600' : 'border-gray-300'}`}>
        {on && (
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        )}
      </span>
      <span className="flex-1">
        <span className="block text-base font-medium text-gray-900">{t.name}</span>
        {t.unit && <span className="block text-xs text-gray-500 mt-0.5">{t.unit}</span>}
      </span>
    </button>
  )
}
