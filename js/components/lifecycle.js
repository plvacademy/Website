/**
 * PLV — page lifecycle. The site changes page without reloading the document (see router.js), so everything a page adds
 * outside its own HTML (window/document listeners, timers, animation loops) must end when the visitor leaves it.
 * Listeners: pass { signal: pageSignal() }. Anything else: onPageEnd(fn). After an await: if (signal.aborted) return;
 */
let ctl = new AbortController();
let started = false;

export const pageSignal = () => ctl.signal;
export const onPageEnd = (fn) => ctl.signal.addEventListener('abort', fn, { once: true });

/** Every page script ends with definePage(page): it runs at once on a normal page load; later pages are run by the router. */
export function definePage(page) {
  if (started) return;
  started = true;
  page(ctl.signal);
}
export function endPage() {
  ctl.abort();
  ctl = new AbortController();
}
