(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.BrightdeskPlannerTypography = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const FONT_FAMILIES = Object.freeze([
    'Inter',
    'Roboto',
    'Open Sans',
    'IBM Plex Sans',
    'Playfair Display',
    'Archivo',
    'Geist Mono',
    'Carter One',
    'Aptos',
    'Aptos Display',
    'Aptos Mono',
    'Aptos Narrow',
    'Aptos Serif'
  ]);
  const ALLOWED_FAMILIES = new Set(FONT_FAMILIES);
  const SYSTEM_ONLY_FAMILIES = new Set([
    'Aptos',
    'Aptos Display',
    'Aptos Mono',
    'Aptos Narrow',
    'Aptos Serif'
  ]);

  function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function normalizeFontFamily(value) {
    return typeof value === 'string' && ALLOWED_FAMILIES.has(value) ? value : null;
  }

  function fontFamilyLabel(value) {
    const family = normalizeFontFamily(value);
    if (!family) return '';
    return SYSTEM_ONLY_FAMILIES.has(family)
      ? family + ' (system font, if installed)'
      : family;
  }

  function fontFamilyStack(value) {
    const family = normalizeFontFamily(value);
    if (!family || family === 'Inter') return '"Inter", system-ui, sans-serif';
    return '"' + family + '", "Inter", system-ui, sans-serif';
  }

  function setPlanFontFamily(plan, value) {
    if (!isRecord(plan)) throw new TypeError('A plan object is required.');
    return { ...plan, fontFamily: normalizeFontFamily(value) };
  }

  function getPlanFontFamily(plan) {
    return isRecord(plan) ? normalizeFontFamily(plan.fontFamily) : null;
  }

  return Object.freeze({
    FONT_FAMILIES,
    normalizeFontFamily,
    fontFamilyLabel,
    fontFamilyStack,
    setPlanFontFamily,
    getPlanFontFamily
  });
});
