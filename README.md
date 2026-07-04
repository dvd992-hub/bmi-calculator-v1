# BMI Calculator

A responsive Body Mass Index calculator with metric and imperial input, 9-tier WHO classification, associated health risk indicators, contextual tips, and a hybrid EN/IT language system.

Built entirely with vanilla HTML, CSS and JavaScript — no framework, no build step, no runtime dependencies (beyond the Tabler Icons CDN for icons).

---

## Project structure

```
bmi-calculator/
├── index.html              ← semantic markup, i18n data attributes
├── css/
│   └── style.css           ← layout, components, dark mode, responsive
├── js/
│   ├── i18n.js             ← language detection, loading, DOM injection
│   └── script.js           ← BMI logic, HTML builders, form management
├── i18n/
│   ├── en.json             ← English strings
│   └── it.json             ← Italian strings
├── assets/
│   └── favicon/
│       ├── favicon.svg     ← vector favicon (modern browsers)
│       └── favicon.ico     ← multi-size raster favicon (16 × 16, 32 × 32, 48 × 48)
└── README.md
```

---

## Features

### Unit system
| System | Height | Weight |
|---|---|---|
| Metric | centimetres (cm) | kilograms (kg) |
| Imperial | feet + inches (ft / in) | pounds (lbs) |

A segmented toggle switches between the two systems. Conversion is handled automatically so only one system is visible at a time.

### Optional inputs
| Field | Effect when provided |
|---|---|
| Age < 18 | Warning: BMI should be interpreted with paediatric growth charts |
| Age > 65 | Note: optimal BMI range may differ from the standard WHO range |
| Biological sex | Contextual note on fat distribution differences |

### BMI categories (WHO guidelines)

| Category | BMI range |
|---|---|
| Severe undernutrition | < 16 |
| Moderate undernutrition | 16 – 17 |
| Underweight | 17 – 18.5 |
| Normal weight | 18.5 – 25 |
| Mildly overweight | 25 – 27.5 |
| Overweight | 27.5 – 30 |
| Obesity class I | 30 – 35 |
| Obesity class II | 35 – 40 |
| Obesity class III | > 40 |

### Result blocks
| Block | Content |
|---|---|
| **BMI hero** | Numeric value, category name, one-line description |
| **Stat cards** | Height, weight (in the active unit), ideal weight range, difference from normal |
| **Visual scale** | Segmented colour bar with animated sliding dot |
| **Contextual notices** | Age-specific warnings (minors / older adults) |
| **Risk grid** | Four indicators: cardiovascular, type 2 diabetes, hypertension, joint — each with a colour-coded dot |
| **Tip box** | Actionable advice tailored to the active BMI category |
| **Reset button** | Clears all fields and returns keyboard focus to the first input |

### Language system (hybrid i18n)
1. On first visit, the browser language (`navigator.language`) is used as the default.
2. If the user has previously chosen a language, that choice is read from `localStorage` and takes priority.
3. The **EN / IT** toggle in the page header lets the user override the language at any time; the choice is saved to `localStorage` for future visits.
4. Both locale files are pre-loaded in parallel at startup so switching is instant with no additional network request.

---

## Usage

Open `index.html` directly in any modern browser — no server required.

```bash
# Optional: serve locally to avoid fetch() CORS restrictions on some browsers
npx serve .
# or
python3 -m http.server 8080
```

> **Note:** The i18n module uses `fetch()` to load the JSON locale files. When opening `index.html` as a `file://` URL, some browsers (particularly Chromium-based) block local fetches. Using a local server avoids this.

---

## Browser compatibility

| Browser | Minimum version |
|---|---|
| Chrome / Edge | 88+ |
| Firefox | 85+ |
| Safari | 14+ |
| Safari iOS | 14+ |
| Chrome Android | 88+ |

---

## Code architecture

### `index.html`
Static shell with three areas:

1. **`<header>`** — app title, subtitle, and language toggle.
2. **`<main class="card">`** — two sections:
   - `input-section` — unit toggle, metric/imperial fields, optional age/sex fields.
   - `result-section#result-area` — populated dynamically by `script.js`.
3. **`<footer>`** — WHO disclaimer.

All translatable text uses `data-i18n="key"` attributes. The i18n module reads these on load and on every language switch.

### `css/style.css`
Eight commented sections:

| Section | Content |
|---|---|
| 1 | CSS custom properties (colour palette, typography, border radii, transitions) |
| 2 | Page layout and centred wrapper |
| 3 | App header and footer |
| 4 | Main card |
| 5 | Input section (unit toggle, field grid, language toggle) |
| 6 | Result section (hero, stat cards, scale, notices, risk grid, tip, reset) |
| 7 | Responsive overrides (< 480 px) |
| 8 | Accessibility helpers (focus ring, `prefers-reduced-motion`, `.sr-only`) |

Dark mode is handled entirely via `@media (prefers-color-scheme: dark)` — no JavaScript involved.

### `js/i18n.js`
Self-contained i18n module with a simple public API:

| Symbol | Description |
|---|---|
| `t(key)` | Returns the translated string for `key` in the active locale |
| `setLang(lang)` | Switches language, persists to `localStorage`, updates the DOM |
| `currentLang` | Module-level variable holding the active language code |

Internally it:
- Detects the initial language (`localStorage` → `navigator.language` → `'en'`).
- Fetches both locale files in parallel on startup (instant switching, no extra fetch on toggle).
- Resolves dot-separated key paths (e.g. `categories.normal.name`) for nested JSON.
- Updates `<html lang>` for accessibility and SEO on every language change.

### `js/script.js`
Organised into nine commented sections. Key design choices:

**Data-driven categories** — `BMI_CATEGORIES` is a plain array of objects. Adding a new tier only requires adding one entry; no logic changes elsewhere.

**i18n-aware builders** — every HTML builder function (6a–6g) calls `t()` for all visible strings, so a language switch with `calc()` re-renders everything correctly.

**Single render call** — `calc()` assembles all HTML builder outputs into one string and assigns it to `innerHTML` in a single operation to minimise reflows.

**Unit conversion in one place** — `getMetricValues()` is the only function that reads the form. All downstream logic works exclusively in kg and cm.

---

## Customisation

### Adding or editing a BMI category
Edit `BMI_CATEGORIES` in `js/script.js`. Required properties:

```js
{
  maxBmi: 25,           // upper threshold; use Infinity for the last entry
  key:    'normal',     // i18n key within the "categories" namespace
  color:  '#3B6D11',   // hex colour for the hero and tip icon
  pct:    36,           // dot position on the scale (0–100)
  risks: {
    cv:         'normal',  // i18n key within the "risks" namespace
    diabete:    'normal',
    ipert:      'normal',
    articolare: 'normal'
  }
}
```

Then add the matching `categories.<key>.name`, `.desc`, and `.tip` strings to both `i18n/en.json` and `i18n/it.json`.

### Adding a new language
1. Create `i18n/<code>.json` with the same structure as `en.json`.
2. Add `<code>` to the `SUPPORTED_LANGS` array in `js/i18n.js`.
3. Add a toggle button in `index.html`:
   ```html
   <button class="lang-btn" id="btn-lang-<code>" onclick="setLang('<code>')" aria-pressed="false">XX</button>
   ```

### Theming
All colours are defined as CSS custom properties in the `:root` block of `style.css`. Category-specific colours live in `BMI_CATEGORIES[].color` in `script.js`.

---

## Known limitations

- BMI is a population-level screening index. It does not account for muscle mass, bone density, fat distribution, or other clinical variables.
- Risk levels are estimates based on WHO population studies; they do not replace an individual clinical assessment.
- BMI has known interpretation limits for children, adolescents, and older adults (indicated by the contextual notices in the app).
- The i18n module uses `fetch()` to load locale files, which may be blocked when opening `index.html` as a `file://` URL in some browsers. Use a local server (`npx serve .`) to avoid this.

---

## Changelog

### v2.0.0
- Refactored to multi-file structure (`css/`, `js/`, `i18n/`, `assets/favicon/`)
- Added hybrid i18n system (EN / IT) with `navigator.language` auto-detection and `localStorage` persistence
- All code and comments rewritten in English
- Added SVG + multi-size ICO favicon
- 9-tier WHO category table (was 5 tiers in v1)
- Added biological sex note card in stat grid
- All visible strings now driven by `i18n/*.json` — zero hardcoded UI text in JS

### v1.0.0
- Initial release — single-file, Italian only

---

## License

Released under the MIT License. Free to use, modify, and distribute.
