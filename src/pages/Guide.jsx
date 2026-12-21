import { FIELDS, STAGES } from '../db/fields'
import Layout from '../components/Layout'

const when = f =>
  f.afterHarvest ? `${f.afterHarvest[0]}–${f.afterHarvest[1]} days after harvest`
  : f.das ? `day ${f.das[0]}–${f.das[1]} after sowing` : 'any time'

/** How to take each measurement, when, and how the app turns them into yield. */
export default function Guide() {
  const stages = Object.keys(STAGES)
  return (
    <Layout title="Guide">
      <div className="px-4 py-4 space-y-5">
        <p className="text-sm text-gray-600">
          One value per plot for every field. The app works out days to flowering,
          shelling, cob weight and yield, so don't calculate those by hand.
        </p>

        {stages.map(stage => (
          <section key={stage}>
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">{STAGES[stage]}</h2>
            <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
              {FIELDS.filter(f => f.stage === stage).map(f => (
                <div key={f.key} className="px-4 py-3">
                  <div className="flex items-baseline gap-2">
                    <span className="flex-1 font-semibold text-gray-900">{f.name}</span>
                    {f.unit && <span className="text-xs text-gray-500">{f.unit}</span>}
                  </div>
                  <p className="text-sm text-gray-600 mt-0.5">{f.how}</p>
                  {f.stage !== 'notes' && <p className="text-xs text-green-700 mt-1">Usually {when(f)}</p>}
                </div>
              ))}
            </div>
          </section>
        ))}

        <section className="bg-white rounded-2xl border border-gray-200 p-4 text-sm text-gray-700 space-y-2">
          <h2 className="font-semibold text-gray-900">How yield is worked out</h2>
          <p><b>Shelling %</b> = sample grain weight ÷ sample ear weight × 100. The difference is the cob (tilay).</p>
          <p><b>Grain in the plot</b> = field weight × shelling %.</p>
          <p><b>Corrected to standard moisture</b> = grain × (100 − moisture) ÷ (100 − standard moisture, usually 15).</p>
          <p><b>Yield (t/ha)</b> = corrected grain (kg) ÷ plot area (m²) × 10. <b>Maund/acre</b> = t/ha × 10.1.</p>
          <p className="text-xs text-gray-500">
            Each plot's own shelling sample is used. Without one the app assumes 80% and marks the
            yield as estimated, because a fixed figure favours hybrids with heavy cobs.
          </p>
        </section>
      </div>
    </Layout>
  )
}
