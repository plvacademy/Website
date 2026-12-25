/**
 * PLV — moves between the site's own pages without reloading the document, so the snow never stops.
 * The next page's HTML is fetched, its <body> takes the place of the current one and its script runs. The address bar,
 * Back / Forward, page title and scroll position work as usual. Anything unexpected falls back to a normal page load.
 */
import { applyTranslations } from '../i18n.js?v=51';
import { endPage, pageSignal } from './lifecycle.js?v=51';

const PAGES = /\/(?:(?:index|programs|coaches|coach|gallery|feedback)\.html)?$/;
const BASE = new URL('../../', import.meta.url).pathname;
const VERSION = new URL(import.meta.url).search;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const pathOf = (u) => u.pathname.replace(/\/index\.html$/, '/');
const isOurs = (u) => u.origin === location.origin && PAGES.test(u.pathname) && u.pathname.replace(/[^/]*$/, '') === BASE;

const docs = new Map(); // path -> Promise<html text>
function getPage(u) {
  const key = pathOf(u);
  if (!docs.has(key)) {
    const p = fetch(u.pathname, { signal: AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); });
    p.catch(() => docs.delete(key));
    docs.set(key, p);
  }
  return docs.get(key);
}

/** True when the page can be opened (it is then already fetched). */
export const pageReady = (href) => getPage(new URL(href, location.href)).then(() => true, () => false);

const sheetsOf = (root) => [...root.querySelectorAll('link[rel="stylesheet"]')];
const isLocalSheet = (l) => l.getAttribute('href').startsWith('css/');

/** Adds the page's missing stylesheets switched off (media) and waits until they are ready. They stay, so it happens once. */
const sheetReady = new Map(); // href -> Promise
function loadSheets(next) {
  const have = new Set(sheetsOf(document).map((l) => l.getAttribute('href')));
  return Promise.all(sheetsOf(next).map((l) => {
    const href = l.getAttribute('href');
    if (have.has(href)) return sheetReady.get(href);
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = href;
    if (!isLocalSheet(l)) { document.head.append(link); return null; } // fonts: not worth waiting for
    link.media = 'not all';
    const ready = new Promise((ok, fail) => {
      link.onload = ok;
      link.onerror = () => { link.remove(); sheetReady.delete(href); fail(new Error('stylesheet')); };
    });
    ready.catch(() => {});
    sheetReady.set(href, ready);
    document.head.append(link);
    return ready;
  }));
}

function swap(next) {
  endPage();
  const html = document.documentElement, page = next.documentElement.dataset.page;
  if (page) html.dataset.page = page; else delete html.dataset.page;
  html.classList.remove('reveal-ready', 'gp-lock');
  html.classList.toggle('ch-js', page === 'coaches' || page === 'gallery'); // same rule as boot.js

  const body = document.importNode(next.body, true);
  body.querySelectorAll('script, noscript').forEach((s) => s.remove());
  window.PLV_LOGO.apply(body);
  applyTranslations(body); // the visitor's language from the first frame
  const wanted = new Set(sheetsOf(next).map((l) => l.getAttribute('href')));
  sheetsOf(document).filter(isLocalSheet).forEach((l) => { l.media = wanted.has(l.getAttribute('href')) ? 'all' : 'not all'; });
  document.body.replaceWith(body);
  document.dispatchEvent(new Event('plv:page')); // boot.js: missing-logo fallbacks

  if (!calm.matches) {
    [...body.children].filter((n) => n.matches('main, footer, .flow-wrap'))
      .forEach((n) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }));
  }
}

const jump = (top) => window.scrollTo({ top, left: 0, behavior: 'instant' });
const rememberScroll = () => history.replaceState({ ...history.state, y: Math.round(scrollY) }, '');

let turn = 0;
let shown = pathOf(location) + location.search;

/** Opens one of the site's pages. mode: 'push' (a link) or 'pop' (Back / Forward). */
export async function navigate(href, { mode = 'push', y = 0 } = {}) {
  const u = new URL(href, location.href);
  const mine = ++turn;
  if (!isOurs(u)) { location.href = u.href; return; }
  try {
    const next = new DOMParser().parseFromString(await getPage(u), 'text/html');
    const entry = [...next.querySelectorAll('body script[type="module"][data-page-script]')].pop();
    const src = entry && new URL(entry.getAttribute('src'), u);
    if (!src || src.search !== VERSION) throw new Error('page of another site version');
    const [, mod] = await Promise.all([loadSheets(next), import(src.href)]);
    if (mine !== turn) return; // another link was pressed meanwhile

    if (mode === 'push') { rememberScroll(); history.pushState({ y: 0 }, '', u.href); }
    history.scrollRestoration = 'manual';
    shown = pathOf(u) + u.search;
    swap(next);
    jump(0);
    mod.default(pageSignal());
    const target = u.hash && document.getElementById(decodeURIComponent(u.hash.slice(1)));
    if (mode === 'pop') jump(y);
    else if (target) target.scrollIntoView({ behavior: 'instant' });
    // Screen readers and the Tab key continue from the new page.
    const main = document.querySelector('main');
    if (main) { main.tabIndex = -1; main.style.outline = 'none'; main.focus({ preventScroll: true }); }
  } catch (err) {
    if (mine !== turn) return;
    console.warn('[PLV:router]', err && err.message);
    if (mode === 'pop') location.reload(); else location.href = u.href;
  }
}

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
  const u = new URL(a.href, location.href);
  if (!isOurs(u)) return;
  if (pathOf(u) + u.search === shown) {
    if (u.hash) return; // a section of this page: the browser scrolls to it
    e.preventDefault(); window.scrollTo({ top: 0 });
    return;
  }
  e.preventDefault();
  navigate(u.href);
});

addEventListener('popstate', (e) => {
  if (pathOf(location) + location.search === shown) return; // only the #section changed
  navigate(location.href, { mode: 'pop', y: (e.state && e.state.y) || 0 });
});
let scrollTimer = 0;
addEventListener('scroll', () => { clearTimeout(scrollTimer); scrollTimer = setTimeout(() => { if (pathOf(location) + location.search === shown) rememberScroll(); }, 200); }, { passive: true });

/* The other pages are fetched quietly once this one is ready, so a tap opens them at once. */
const warm = (href) => {
  const u = new URL(href, location.href);
  if (!isOurs(u) || pathOf(u) === pathOf(location)) return;
  getPage(u).then((text) => {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    loadSheets(doc).catch(() => {});
    doc.querySelectorAll('script[data-page-script]').forEach((s) => {
      const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = s.getAttribute('src'); document.head.append(l);
    });
  }).catch(() => {});
};
if (!(navigator.connection && navigator.connection.saveData)) {
  const all = () => ['index', 'programs', 'coaches', 'coach', 'gallery', 'feedback'].forEach((p) => warm(`${BASE}${p}.html`));
  addEventListener('load', () => setTimeout(all, 1200), { once: true });
  if (document.readyState === 'complete') setTimeout(all, 1200);
}
