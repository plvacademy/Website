/**
 * PLV — falling snow over the whole site.
 * One fixed canvas under the header, the mobile menu and the chat button. It never takes clicks or taps, and does not run
 * for visitors who ask their device for reduced motion. The canvas lives outside <body>, so it stays while router.js
 * changes the page. Switch the snow off with FEATURES.snow in js/config.js.
 */
import { CONFIG } from '../config.js?v=51';

async function initSnow() {
  const canvas = document.createElement('canvas');
  canvas.id = 'snow';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:98;pointer-events:none';
  document.documentElement.append(canvas); // the body may not exist yet

  let send;
  if (canvas.transferControlToOffscreen && window.Worker) {
    const worker = new Worker(new URL('./snow-worker.js?v=51', import.meta.url), { type: 'module' });
    const off = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: off }, [off]);
    send = (m) => worker.postMessage(m);
  } else {
    const { createSnow } = await import('./snow-core.js?v=51');
    const snow = createSnow(canvas, (s) => Object.assign(document.createElement('canvas'), { width: s, height: s }));
    send = (m) => { if (m.size) snow.resize(m.size); if ('run' in m) snow.run(m.run); };
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let last = '';
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const s = { w, h, dpr: Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.5), areaW: Math.max(screen.width, w), areaH: Math.max(screen.height, h) };
    if (JSON.stringify(s) !== last) { last = JSON.stringify(s); send({ size: s }); }
  };
  const update = () => send({ run: !calm.matches && !document.hidden });
  size(); update();
  new ResizeObserver(size).observe(canvas);
  calm.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
}

if (CONFIG.FEATURES.snow) initSnow();
