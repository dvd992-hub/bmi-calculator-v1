/**
 * i18n.js — Internationalisation module
 *
 * Strategy (hybrid):
 *  1. On first visit, detect the browser language via navigator.language.
 *     Supported languages: 'en' (default) and 'it'.
 *  2. If the user has previously chosen a language manually, that choice
 *     is stored in localStorage under the key 'bmi_lang' and takes
 *     priority over the browser default.
 *  3. The language toggle in the nav always overrides both and persists
 *     the new choice to localStorage.
 *
 * Usage:
 *  - Any HTML element with a [data-i18n="key"] attribute will have its
 *    textContent replaced with the matching string from the active locale.
 *  - Call t('key') anywhere in JS to get a translated string.
 *  - Call setLang('en'|'it') to switch language at runtime.
 *
 * File structure expected:
 *  i18n/en.json
 *  i18n/it.json
 */

/* ── Module-level state ─────────────────────────────────────── */

/** Currently active language code ('en' or 'it'). */
let currentLang = 'en';

/**
 * In-memory cache of loaded translation objects.
 * Keyed by language code so each locale is fetched only once.
 * @type {Object.<string, Object>}
 */
const translations = {};

/** Supported language codes. */
const SUPPORTED_LANGS = ['en', 'it'];

/** localStorage key used to persist the user's manual language choice. */
const STORAGE_KEY = 'bmi_lang';


/* ── Language detection ─────────────────────────────────────── */

/**
 * Determines the initial language to use, following this priority order:
 *  1. Value stored in localStorage (previous manual choice).
 *  2. Browser language (navigator.language), normalised to 2-char code.
 *  3. Default fallback: 'en'.
 *
 * @returns {string} A supported language code ('en' or 'it').
 */
function detectInitialLang() {
  // 1. Persisted manual choice
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && SUPPORTED_LANGS.includes(stored)) return stored;

  // 2. Browser language (e.g. 'it-IT' → 'it', 'en-GB' → 'en')
  const browserLang = (navigator.language || '').slice(0, 2).toLowerCase();
  if (SUPPORTED_LANGS.includes(browserLang)) return browserLang;

  // 3. Fallback
  return 'en';
}


/* ── Translation loader ─────────────────────────────────────── */

/**
 * Fetches a translation file and caches it.
 * Uses async/await over fetch; falls back to an empty object on error
 * so the UI still renders (just without translated strings).
 *
 * @param {string} lang - Language code to load ('en' or 'it').
 * @returns {Promise<Object>} Parsed translation object.
 */
async function loadTranslations(lang) {
  // Return cached version if already loaded
  if (translations[lang]) return translations[lang];

  try {
    const response = await fetch(`i18n/${lang}.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    translations[lang] = await response.json();
  } catch (err) {
    console.warn(`[i18n] Failed to load "${lang}.json":`, err);
    translations[lang] = {};
  }

  return translations[lang];
}


/* ── DOM injection ──────────────────────────────────────────── */

/**
 * Walks the document for elements with [data-i18n] attributes and
 * sets their textContent to the matching translation string.
 *
 * Also handles <option> elements and <select> re-selection after update.
 *
 * @param {Object} dict - Translation dictionary for the active locale.
 */
function applyTranslationsToDOM(dict) {
  // Update all elements that carry a [data-i18n] key
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const value = resolveDotPath(dict, key);
    if (value !== undefined) el.textContent = value;
  });

  // Sync the <html lang> attribute for accessibility and SEO
  document.documentElement.lang = currentLang;

  // Update the language toggle button states (aria-pressed + active class)
  SUPPORTED_LANGS.forEach(lang => {
    const btn = document.getElementById(`btn-lang-${lang}`);
    if (!btn) return;
    const isActive = lang === currentLang;
    btn.setAttribute('aria-pressed', isActive);
    btn.classList.toggle('active', isActive);
  });
}

/**
 * Resolves a dot-separated key path against a nested object.
 * Supports flat keys ('app_title') and nested paths ('categories.normal.name').
 *
 * @param {Object} obj  - The translation dictionary.
 * @param {string} path - Dot-separated key path.
 * @returns {string|undefined} The resolved string, or undefined if not found.
 */
function resolveDotPath(obj, path) {
  return path.split('.').reduce((acc, key) => {
    return acc && typeof acc === 'object' ? acc[key] : undefined;
  }, obj);
}


/* ── Public API ─────────────────────────────────────────────── */

/**
 * Returns the translated string for the given key in the active locale.
 * Falls back to the English string, then to the key itself if not found.
 *
 * @param {string} key - Dot-separated translation key (e.g. 'risks.high').
 * @returns {string} Translated string (or key as last resort).
 */
function t(key) {
  const dict = translations[currentLang] || {};
  const value = resolveDotPath(dict, key);
  if (value !== undefined) return value;

  // Fallback to English
  const fallback = resolveDotPath(translations['en'] || {}, key);
  if (fallback !== undefined) return fallback;

  return key; // Last resort: return the raw key
}

/**
 * Switches the active language, persists the choice, updates the DOM,
 * and triggers a re-render of the dynamic result section (if present).
 *
 * @param {string} lang - Target language code ('en' or 'it').
 */
async function setLang(lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return;

  // Persist the manual choice to localStorage
  localStorage.setItem(STORAGE_KEY, lang);
  currentLang = lang;

  // Load translations if not yet cached
  await loadTranslations(lang);

  // Apply to static DOM elements
  applyTranslationsToDOM(translations[lang]);

  // Re-render the dynamic result section if the calc function exists
  // (script.js is loaded after i18n.js, so calc may not yet be defined
  // during the initial load — the check prevents a ReferenceError)
  if (typeof calc === 'function') calc();
}


/* ── Initialisation ─────────────────────────────────────────── */

/**
 * Entry point — called automatically on script load.
 * Detects the language, loads both locale files in parallel (so switching
 * is instant without a second fetch), and applies the initial translations.
 */
(async function initI18n() {
  currentLang = detectInitialLang();

  // Pre-load both locales in parallel for instant language switching
  await Promise.all(SUPPORTED_LANGS.map(loadTranslations));

  // Apply the active locale to the DOM
  applyTranslationsToDOM(translations[currentLang]);
})();
