/**
 * script.js — BMI Calculator — main application logic
 *
 * File structure:
 *  1.  Configuration data (BMI categories, scale segments, risk colour map)
 *  2.  Unit system management (metric / imperial)
 *  3.  BMI calculation helpers
 *  4.  Category lookup
 *  5.  Formatting utilities
 *  6.  HTML builder functions
 *      6a. Hero (BMI number + category + description)
 *      6b. Stat cards (height, weight, ideal range, difference)
 *      6c. Visual scale (segmented bar + sliding dot)
 *      6d. Contextual notices (age warnings)
 *      6e. Risk grid (cardiovascular, diabetes, hypertension, joint)
 *      6f. Tip box (contextual advice)
 *      6g. Reset button
 *  7.  Main render function (calc)
 *  8.  Form reset
 *  9.  Initialisation
 *
 * Dependencies:
 *  - js/i18n.js  must be loaded before this file (provides t() and setLang())
 */


/* ================================================================
   1. CONFIGURATION DATA
================================================================ */

/**
 * BMI category table following WHO guidelines.
 *
 * Each entry defines:
 *  @property {number}  maxBmi     - Upper threshold (inclusive). Use Infinity for the last entry.
 *  @property {string}  key        - i18n key within the "categories" namespace (e.g. 'normal').
 *  @property {string}  color      - Hex colour used for the BMI number, category label and tip icon.
 *  @property {number}  pct        - Position (0–100) of the dot on the visual scale.
 *  @property {Object}  risks      - Risk levels keyed by type; values are i18n keys within "risks".
 */
const BMI_CATEGORIES = [
  {
    maxBmi: 16,
    key:    'severe_undernutrition',
    color:  '#042C53',
    pct:    3,
    risks: { cv: 'low', diabete: 'very_low', ipert: 'very_low', articolare: 'very_low' }
  },
  {
    maxBmi: 17,
    key:    'moderate_undernutrition',
    color:  '#185FA5',
    pct:    7,
    risks: { cv: 'low', diabete: 'low', ipert: 'low', articolare: 'low' }
  },
  {
    maxBmi: 18.5,
    key:    'underweight',
    color:  '#378ADD',
    pct:    14,
    risks: { cv: 'moderate', diabete: 'low', ipert: 'low', articolare: 'low' }
  },
  {
    maxBmi: 25,
    key:    'normal',
    color:  '#3B6D11',
    pct:    36,
    risks: { cv: 'normal', diabete: 'normal', ipert: 'normal', articolare: 'normal' }
  },
  {
    maxBmi: 27.5,
    key:    'overweight_mild',
    color:  '#BA7517',
    pct:    55,
    risks: { cv: 'slightly_high', diabete: 'increased', ipert: 'increased', articolare: 'increased' }
  },
  {
    maxBmi: 30,
    key:    'overweight',
    color:  '#854F0B',
    pct:    65,
    risks: { cv: 'high', diabete: 'high', ipert: 'high', articolare: 'high' }
  },
  {
    maxBmi: 35,
    key:    'obese_1',
    color:  '#D85A30',
    pct:    74,
    risks: { cv: 'high', diabete: 'very_high', ipert: 'very_high', articolare: 'very_high' }
  },
  {
    maxBmi: 40,
    key:    'obese_2',
    color:  '#993C1D',
    pct:    84,
    risks: { cv: 'very_high', diabete: 'very_high', ipert: 'very_high', articolare: 'severe' }
  },
  {
    maxBmi: Infinity,
    key:    'obese_3',
    color:  '#501313',
    pct:    94,
    risks: { cv: 'severe', diabete: 'severe', ipert: 'severe', articolare: 'severe' }
  }
];

/**
 * Segments for the visual BMI scale bar.
 * Each segment has a relative width (flex) and a fill colour.
 * Together they form a continuous gradient from undernutrition to severe obesity.
 */
const SCALE_SEGMENTS = [
  { flex: 8,  color: '#042C53' }, // Severe undernutrition
  { flex: 8,  color: '#185FA5' }, // Moderate undernutrition
  { flex: 8,  color: '#85B7EB' }, // Underweight
  { flex: 12, color: '#97C459' }, // Normal weight
  { flex: 10, color: '#EF9F27' }, // Mildly overweight
  { flex: 8,  color: '#BA7517' }, // Overweight
  { flex: 10, color: '#D85A30' }, // Obesity I
  { flex: 10, color: '#993C1D' }, // Obesity II
  { flex: 16, color: '#501313' }, // Obesity III
];

/**
 * Maps i18n risk level keys to their display hex colour.
 * Used by getRiskColor() to colour each dot in the risk grid.
 */
const RISK_COLOR_MAP = {
  very_low:     '#85B7EB',
  low:          '#639922',
  normal:       '#3B6D11',
  moderate:     '#639922',
  slightly_high:'#BA7517',
  increased:    '#BA7517',
  high:         '#854F0B',
  very_high:    '#D85A30',
  severe:       '#993C1D'
};


/* ================================================================
   2. UNIT SYSTEM MANAGEMENT
================================================================ */

/** Currently active measurement system. */
let currentUnit = 'metric';

/**
 * Switches the active unit system, updates toggle button states and
 * shows/hides the corresponding input fields.
 *
 * @param {'metric'|'imperial'} unit - Target unit system.
 */
function setUnit(unit) {
  currentUnit = unit;

  // Show the correct field group
  document.getElementById('metric-fields').style.display   = unit === 'metric'   ? 'grid' : 'none';
  document.getElementById('imperial-fields').style.display = unit === 'imperial' ? 'grid' : 'none';

  // Sync toggle button visual state and aria-pressed attribute
  document.getElementById('btn-metric').classList.toggle('active', unit === 'metric');
  document.getElementById('btn-imperial').classList.toggle('active', unit === 'imperial');
  document.getElementById('btn-metric').setAttribute('aria-pressed',   unit === 'metric');
  document.getElementById('btn-imperial').setAttribute('aria-pressed', unit === 'imperial');

  // Recalculate (fields may be empty after switching, which shows the placeholder)
  calc();
}

/**
 * Reads the current form values and always returns them as kg and cm,
 * performing unit conversion when the imperial system is active.
 *
 * @returns {{ h: number, w: number }} Height in cm and weight in kg.
 */
function getMetricValues() {
  if (currentUnit === 'metric') {
    return {
      h: parseFloat(document.getElementById('m-h').value),
      w: parseFloat(document.getElementById('m-w').value)
    };
  }

  // Imperial → metric conversion
  const ft   = parseFloat(document.getElementById('i-ft').value)  || 0;
  const inch = parseFloat(document.getElementById('i-in').value)  || 0;
  const lbs  = parseFloat(document.getElementById('i-lbs').value);

  return {
    h: (ft * 12 + inch) * 2.54,  // 1 inch = 2.54 cm
    w: lbs * 0.453592             // 1 lb   = 0.453592 kg
  };
}


/* ================================================================
   3. BMI CALCULATION HELPERS
================================================================ */

/**
 * Computes BMI using the WHO formula: weight[kg] / height[m]².
 *
 * @param {number} weightKg - Weight in kilograms.
 * @param {number} heightCm - Height in centimetres.
 * @returns {number} Raw BMI value (not rounded).
 */
function computeBMI(weightKg, heightCm) {
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

/**
 * Computes the ideal weight range for a given height.
 * The "normal weight" WHO range is BMI 18.5 – 24.9.
 *
 * @param {number} heightCm - Height in centimetres.
 * @returns {{ min: number, max: number }} Ideal weight range in kg.
 */
function computeIdealWeightRange(heightCm) {
  const heightM = heightCm / 100;
  return {
    min: 18.5 * heightM * heightM,
    max: 24.9 * heightM * heightM
  };
}


/* ================================================================
   4. CATEGORY LOOKUP
================================================================ */

/**
 * Finds and returns the matching BMI category entry for a given BMI value.
 * Iterates BMI_CATEGORIES in order and returns the first entry where
 * bmi <= maxBmi (the last entry uses Infinity to catch all remaining values).
 *
 * @param {number} bmi - Calculated BMI value.
 * @returns {Object} Matching entry from BMI_CATEGORIES.
 */
function getCategory(bmi) {
  return BMI_CATEGORIES.find(cat => bmi <= cat.maxBmi);
}


/* ================================================================
   5. FORMATTING UTILITIES
================================================================ */

/**
 * Returns the hex colour for a given risk level key.
 *
 * @param {string} riskKey - i18n key (e.g. 'high', 'normal').
 * @returns {string} Hex colour string.
 */
function getRiskColor(riskKey) {
  return RISK_COLOR_MAP[riskKey] || '#888780';
}

/**
 * Formats a weight value in the currently active unit system.
 *
 * @param {number} kg - Weight in kilograms.
 * @returns {string} Formatted weight string with unit label (e.g. "72.3 kg" or "159.4 lbs").
 */
function formatWeight(kg) {
  if (currentUnit === 'metric') {
    return `${kg.toFixed(1)} ${t('unit_kg')}`;
  }
  return `${(kg / 0.453592).toFixed(1)} ${t('unit_lbs')}`;
}

/**
 * Formats a height value in the currently active unit system.
 *
 * @param {number} cm - Height in centimetres.
 * @returns {string} Formatted height string (e.g. "175 cm" or "5ft 9in").
 */
function formatHeight(cm) {
  if (currentUnit === 'metric') {
    return `${Math.round(cm)} ${t('unit_cm')}`;
  }
  const totalInches = cm / 2.54;
  const ft   = Math.floor(totalInches / 12);
  const inch = Math.round(totalInches % 12);
  return `${ft}${t('unit_ft')} ${inch}${t('unit_in')}`;
}


/* ================================================================
   6. HTML BUILDER FUNCTIONS
================================================================ */

/**
 * 6a — Builds the hero block (large BMI number, category name, short description).
 *
 * @param {number} bmi       - Calculated BMI value.
 * @param {Object} category  - Matching entry from BMI_CATEGORIES.
 * @returns {string} HTML string.
 */
function buildHeroHTML(bmi, category) {
  const name = t(`categories.${category.key}.name`);
  const desc = t(`categories.${category.key}.desc`);

  return `
    <div class="bmi-hero">
      <div class="bmi-number" style="color:${category.color}">${bmi.toFixed(1)}</div>
      <div class="bmi-info">
        <div class="bmi-category" style="color:${category.color}">${name}</div>
        <div class="bmi-description">${desc}</div>
      </div>
    </div>
  `;
}

/**
 * 6b — Builds the stat cards grid (height, weight, ideal range, difference from normal).
 * Optionally appends a biological sex note card when sex is provided.
 *
 * @param {number} weightKg  - Weight in kg.
 * @param {number} heightCm  - Height in cm.
 * @param {number} bmi       - Calculated BMI.
 * @param {Object} category  - Matching entry from BMI_CATEGORIES.
 * @param {string} sex       - Biological sex ('m', 'f', or '' if not provided).
 * @returns {string} HTML string.
 */
function buildStatsHTML(weightKg, heightCm, bmi, category, sex) {
  const ideal = computeIdealWeightRange(heightCm);

  // ── Difference card ──
  // Shows whether weight is optimal, and how much needs to be gained or lost.
  let diffCard = '';

  if (bmi >= 18.5 && bmi < 25) {
    // Weight is already in the normal range
    diffCard = `
      <div class="stat-card">
        <div class="stat-card__label">${t('stat_difference')}</div>
        <div class="stat-card__value" style="color:#3B6D11">${t('stat_optimal')}</div>
      </div>`;

  } else if (bmi < 18.5) {
    // Below normal range — show how much weight needs to be gained
    const toGain = ideal.min - weightKg;
    diffCard = `
      <div class="stat-card">
        <div class="stat-card__label">${t('stat_to_gain')}</div>
        <div class="stat-card__value" style="color:${category.color}">${formatWeight(toGain)}</div>
      </div>`;

  } else {
    // Above normal range — show the excess weight estimate
    const excess = weightKg - ideal.max;
    diffCard = `
      <div class="stat-card">
        <div class="stat-card__label">${t('stat_excess')}</div>
        <div class="stat-card__value" style="color:${category.color}">${formatWeight(excess)}</div>
      </div>`;
  }

  // ── Sex note card (optional) ──
  let sexCard = '';
  if (sex === 'f') {
    sexCard = `
      <div class="stat-card">
        <div class="stat-card__label">${t('sex_note_label')}</div>
        <div class="stat-card__value">${t('sex_note_female')}</div>
      </div>`;
  } else if (sex === 'm') {
    sexCard = `
      <div class="stat-card">
        <div class="stat-card__label">${t('sex_note_label')}</div>
        <div class="stat-card__value">${t('sex_note_male')}</div>
      </div>`;
  }

  return `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-card__label">${t('stat_height')}</div>
        <div class="stat-card__value">${formatHeight(heightCm)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">${t('stat_weight')}</div>
        <div class="stat-card__value">${formatWeight(weightKg)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">${t('stat_ideal_range')}</div>
        <div class="stat-card__value">${formatWeight(ideal.min)} – ${formatWeight(ideal.max)}</div>
      </div>
      ${diffCard}
      ${sexCard}
    </div>
  `;
}

/**
 * 6c — Builds the visual BMI scale.
 * Renders a segmented colour bar with a sliding dot indicating the current position.
 *
 * @param {number} pct   - Dot position as a percentage (0–100).
 * @param {string} color - Border colour of the dot.
 * @returns {string} HTML string.
 */
function buildScaleHTML(pct, color) {
  // Build the coloured segments from the SCALE_SEGMENTS configuration
  const segmentsHTML = SCALE_SEGMENTS
    .map(s => `<div class="scale-segment" style="flex:${s.flex};background:${s.color}"></div>`)
    .join('');

  // Clamp the dot position to visible area (prevents it from sitting outside the bar)
  const clampedPct = Math.max(2, Math.min(97, pct));

  return `
    <div class="scale-wrap">
      <div class="scale-segments">${segmentsHTML}</div>
      <div class="scale-dot-row">
        <div class="scale-dot" style="left:${clampedPct}%;border-color:${color}"></div>
      </div>
      <div class="scale-ticks">
        <span>${t('scale_label_left')}</span>
        <span>${t('scale_label_center')}</span>
        <span>${t('scale_label_right_1')}</span>
        <span>${t('scale_label_right_2')}</span>
      </div>
    </div>
  `;
}

/**
 * 6d — Builds contextual notice boxes based on the user's age.
 *
 * Notices shown:
 *  - Under 18: BMI interpretation requires paediatric growth charts.
 *  - Over 65: optimal BMI range may differ from the standard WHO range.
 *
 * @param {number|null} age - Age in years, or null if not provided.
 * @returns {string} HTML string (empty string if no notice applies).
 */
function buildAgeNoticeHTML(age) {
  if (!age) return '';

  if (age < 18) {
    return `
      <div class="notice-box notice-box--warning">
        <i class="ti ti-alert-triangle" aria-hidden="true"></i>
        <span>${t('notice_youth_text')}</span>
      </div>`;
  }

  if (age > 65) {
    return `
      <div class="notice-box notice-box--info">
        <i class="ti ti-info-circle" aria-hidden="true"></i>
        <span>${t('notice_elderly_text')}</span>
      </div>`;
  }

  return '';
}

/**
 * 6e — Builds the associated risk grid.
 * Shows four health risk indicators, each with a coloured dot and a level label.
 *
 * @param {Object} risks - Risk object from the active BMI category entry.
 *                         Keys: cv, diabete, ipert, articolare.
 *                         Values: i18n keys within the "risks" namespace.
 * @returns {string} HTML string.
 */
function buildRiskGridHTML(risks) {
  // Define the four risk indicators with their i18n label keys
  const riskItems = [
    { labelKey: 'risk_cardiovascular', riskKey: risks.cv },
    { labelKey: 'risk_diabetes',       riskKey: risks.diabete },
    { labelKey: 'risk_hypertension',   riskKey: risks.ipert },
    { labelKey: 'risk_joint',          riskKey: risks.articolare }
  ];

  const itemsHTML = riskItems.map(item => {
    const dotColor   = getRiskColor(item.riskKey);
    const levelLabel = t(`risks.${item.riskKey}`);
    return `
      <div class="risk-item">
        <div class="risk-dot" style="background:${dotColor}"></div>
        <div>
          <div class="risk-label">${t(item.labelKey)}</div>
          <div class="risk-value">${levelLabel}</div>
        </div>
      </div>`;
  }).join('');

  return `
    <p class="risk-section-title">${t('risk_section_title')}</p>
    <div class="risk-grid">${itemsHTML}</div>
  `;
}

/**
 * 6f — Builds the contextual tip box.
 *
 * @param {Object} category - Matching entry from BMI_CATEGORIES.
 * @returns {string} HTML string.
 */
function buildTipHTML(category) {
  const tip = t(`categories.${category.key}.tip`);
  return `
    <div class="tip-box">
      <i class="ti ti-info-circle" style="color:${category.color}" aria-hidden="true"></i>
      <span>${tip}</span>
    </div>
  `;
}

/**
 * 6g — Builds the reset button.
 *
 * @returns {string} HTML string.
 */
function buildResetButtonHTML() {
  return `
    <button class="reset-btn" onclick="resetForm()" aria-label="Reset all fields">
      <i class="ti ti-refresh" aria-hidden="true"></i>
      ${t('btn_reset')}
    </button>
  `;
}


/* ================================================================
   7. MAIN RENDER FUNCTION
================================================================ */

/**
 * Core calculation and render function.
 * Called on every input change, unit switch, language switch, or sex change.
 *
 * Workflow:
 *  1. Read and convert form values to metric.
 *  2. Validate the values (presence + plausible range).
 *  3. Compute BMI and look up the matching category.
 *  4. Assemble all HTML blocks and inject them into #result-area.
 */
function calc() {
  const { h, w } = getMetricValues();
  const age = parseInt(document.getElementById('age').value) || null;
  const sex = document.getElementById('sex').value;

  const resultArea = document.getElementById('result-area');

  // ── Input validation ──
  // Checks that values are present, parseable, and within plausible human ranges.
  const isValid = h && w
    && !isNaN(h) && !isNaN(w)
    && h >= 50  && h <= 250  // height: 50 cm – 250 cm
    && w >= 10  && w <= 300; // weight: 10 kg – 300 kg

  if (!isValid) {
    // Show the placeholder if inputs are empty or out of range
    resultArea.innerHTML = `
      <div class="placeholder" id="placeholder">
        <i class="ti ti-arrow-up" aria-hidden="true"></i>
        <span>${t('placeholder')}</span>
      </div>`;
    return;
  }

  // ── Computation ──
  const bmi      = computeBMI(w, h);
  const category = getCategory(bmi);

  // ── DOM update ──
  // Concatenate all HTML builder outputs and inject in one operation
  // to minimise reflows.
  resultArea.innerHTML = [
    buildHeroHTML(bmi, category),
    buildStatsHTML(w, h, bmi, category, sex),
    buildScaleHTML(category.pct, category.color),
    buildAgeNoticeHTML(age),
    buildRiskGridHTML(category.risks),
    buildTipHTML(category),
    buildResetButtonHTML()
  ].join('');
}


/* ================================================================
   8. FORM RESET
================================================================ */

/**
 * Clears all input fields and returns the result area to the placeholder state.
 * Moves keyboard focus to the first visible height field for accessibility.
 */
function resetForm() {
  // Clear metric fields
  document.getElementById('m-h').value = '';
  document.getElementById('m-w').value = '';

  // Clear imperial fields
  document.getElementById('i-ft').value  = '';
  document.getElementById('i-in').value  = '';
  document.getElementById('i-lbs').value = '';

  // Clear optional fields
  document.getElementById('age').value = '';
  document.getElementById('sex').value = '';

  // Trigger re-render (will show the placeholder)
  calc();

  // Return focus to the first height field for keyboard/screen reader users
  const firstField = currentUnit === 'metric'
    ? document.getElementById('m-h')
    : document.getElementById('i-ft');
  firstField.focus();
}


/* ================================================================
   9. INITIALISATION
================================================================ */

/**
 * Runs once on page load.
 *  - Sets the default unit system to metric.
 *  - Attaches Enter-key listeners to all number inputs so the user
 *    can trigger a calculation without clicking/tabbing away.
 */
(function init() {
  // Default to the metric system
  setUnit('metric');

  // Allow pressing Enter on any number input to trigger calc()
  document.querySelectorAll('input[type="number"]').forEach(input => {
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') calc();
    });
  });
})();
