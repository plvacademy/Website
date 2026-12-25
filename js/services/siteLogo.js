/**
 * PLV — the logo picked in the dashboard ("Logo" tab of the content sheet: key + value, the row `current`).
 * js/logo.js accepts only the names it knows; no row = its default logo.
 */
export function applyLogo(rows) {
  const row = rows.find((r) => r.key === 'current');
  window.PLV_LOGO.choose(row && typeof row.value === 'string' ? row.value.trim() : '');
}
