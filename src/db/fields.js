/**
 * The fields recorded in every maize hybrid yield trial: one value per plot,
 * listed in the order they come up in the season.
 *
 * Kept to what decides which hybrid to advance or sell: grain yield (and every
 * measurement needed to calculate it properly), maturity, and standability.
 * Disease, insects and anything unusual go in the Remark.
 *
 * Timing follows Data Agro's own trial notes:
 *   Spring 2026: sown 24 Feb, flowering ~24 Apr, harvested 20 Jun, weighed ~5 Jul
 *   Autumn 2026: sown 18 Aug, flowering ~4 Oct, harvested 14 Dec
 *   Moisture, weighing and shelling ~10–20+ days after harvest.
 *
 * key     — how the code and saved data refer to the field; never rename one.
 * format  — 'date' | 'numeric' | 'integer' | 'text'
 * das     — days after sowing when the field is usually due (drives "Due now")
 * afterHarvest — days after the harvest date when it's due. Once a trial's
 *           harvest date has passed, only fields with this are due.
 * min/max — a warning (not a block) when a value falls outside this range
 */

export const STAGES = {
  flowering: 'Flowering',
  height:    'Plant & ear height',
  harvest:   'At harvest',
  weighing:  'Weighing (after drying)',
  notes:     'Notes',
}

export const FIELDS = [
  {
    key: 'anthesis_date', name: 'Anthesis date', stage: 'flowering', format: 'date',
    das: [40, 80],
    how: 'The date half the plants in the plot are shedding pollen (male flowering).',
  },
  {
    key: 'silking_date', name: 'Silking date', stage: 'flowering', format: 'date',
    das: [40, 85],
    how: 'The date half the plants in the plot show silks (female flowering).',
  },
  {
    key: 'plant_height', name: 'Plant height', unit: 'cm', stage: 'height', format: 'numeric',
    min: 100, max: 350, das: [65, 115],
    how: 'Ground to the base of the tassel on typical plants, any time after flowering. One number for the plot.',
  },
  {
    key: 'ear_height', name: 'Ear height', unit: 'cm', stage: 'height', format: 'numeric',
    min: 30, max: 200, das: [65, 115],
    how: 'Ground to the node of the top ear, on the same plants.',
  },
  {
    key: 'lodged_plants', name: 'Lodged plants', unit: 'plants', stage: 'harvest', format: 'integer',
    min: 0, max: 200, das: [95, 130],
    how: 'Plants leaning more than 45° or broken below the ear, counted just before harvest.',
  },
  {
    key: 'plants_harvested', name: 'Plants harvested', unit: 'plants', stage: 'harvest', format: 'integer',
    min: 1, max: 200, das: [105, 135], afterHarvest: [0, 10],
    how: 'Plants standing in the plot at harvest.',
  },
  {
    key: 'ears_harvested', name: 'Ears harvested', unit: 'ears', stage: 'harvest', format: 'integer',
    min: 1, max: 300, das: [105, 135], afterHarvest: [0, 10],
    how: 'Ears picked from the plot.',
  },
  {
    key: 'field_weight', name: 'Field weight', unit: 'kg/plot', stage: 'weighing', format: 'numeric',
    min: 0.5, max: 40, das: [115, 170], afterHarvest: [5, 40],
    how: 'All ears from the plot weighed together, on the same day you take the moisture.',
  },
  {
    key: 'moisture', name: 'Grain moisture', unit: '%', stage: 'weighing', format: 'numeric',
    min: 5, max: 40, das: [115, 170], afterHarvest: [5, 40],
    how: 'Moisture meter on grain from the plot, the same day as the field weight. Yield is corrected with it.',
  },
  {
    key: 'sample_ear_weight', name: 'Sample ear weight', unit: 'g', stage: 'weighing', format: 'numeric',
    min: 50, max: 5000, das: [115, 170], afterHarvest: [5, 40],
    how: 'Weigh a sample of ears from the plot. Use the same number of ears for every plot.',
  },
  {
    key: 'sample_grain_weight', name: 'Sample grain weight', unit: 'g', stage: 'weighing', format: 'numeric',
    min: 40, max: 5000, das: [115, 170], afterHarvest: [5, 40],
    how: 'Shell those same ears and weigh the grain. The app works out shelling % and the cob weight.',
  },
  {
    key: 'remark', name: 'Remark', stage: 'notes', format: 'text',
    how: 'Anything unusual: disease, insect damage, missing plants, waterlogging, birds.',
  },
]

export const FIELD_KEYS = FIELDS.map(f => f.key)
