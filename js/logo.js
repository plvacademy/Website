/* PLV — the logo of the whole site. THE ONLY PLACE that knows the logo files: every page, the registration screens and the
   chat button read it from here. In the HTML a logo is <img data-logo="onDark"> (no src). This small classic script runs
   first, so the logo is there from the first paint.
   The owner picks one of these logos in the dashboard (Website Content > Logo); services/siteLogo.js passes the choice on.
   Only a NAME from this list is ever accepted, never an address. To add a logo: put its two files in assets/images, add a
   line here, and add the same name to LOGOS in dashboard/js/config.js and LOGO_IDS in apps-script/Registration.gs. */
(function () {
  var DIR = 'assets/images/', STORE = 'plv.logo.v1';
  // [white text: header, footer, area screen, chat button | navy text: registration form and success screens]
  var SETS = {
    original: ['Logo.png?v=2', 'Logo-dark.png?v=2'],
    christmas: ['Logo-newyear.png?v=1', 'Logo-newyear-dark.png?v=1'], // version-03.1
    hat: ['Logo-newyear-hat.png?v=1', 'Logo-newyear-hat-dark.png?v=1'], // version-01.1
    fireworks: ['Logo-newyear-fireworks.png?v=1', 'Logo-newyear-fireworks-dark.png?v=1'], // version-02.1
  };
  var DEFAULT = 'christmas'; // shown when nothing has been chosen in the dashboard
  var LOGO = { icon: DIR + 'Logo.png?v=2' }; // browser tab: the plain logo, seasonal details are lost at this size
  var current = '', turn = 0;

  function known(id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(SETS, id); }
  function use(id) { current = id; LOGO.onDark = DIR + SETS[id][0]; LOGO.onLight = DIR + SETS[id][1]; }
  function apply(root) {
    root.querySelectorAll('[data-logo]').forEach(function (n) {
      var attr = n.tagName === 'LINK' ? 'href' : 'src', url = LOGO[n.dataset.logo];
      if (url && n.getAttribute(attr) !== url) n.setAttribute(attr, url);
    });
  }
  /** Switches every logo together, once both new pictures are loaded (a missing file changes nothing). */
  function choose(id) {
    var next = known(id) ? id : DEFAULT, mine = ++turn;
    if (next === current) { remember(next); return; }
    var left = 2;
    SETS[next].forEach(function (file) {
      var img = new Image();
      img.onload = function () {
        if (--left || mine !== turn) return;
        use(next); apply(document); remember(next);
      };
      img.src = DIR + file;
    });
  }
  function remember(id) { try { localStorage.setItem(STORE, id); } catch (e) { /* private mode: fine */ } }

  // The logo of the last visit shows at once; the sheet's answer corrects it if the owner changed it since.
  var last = null;
  try { last = localStorage.getItem(STORE); } catch (e) { /* storage unavailable */ }
  use(known(last) ? last : DEFAULT);
  window.PLV_LOGO = { urls: LOGO, apply: apply, choose: choose };

  // Fill each logo as soon as the browser reads its tag.
  var seen = new MutationObserver(function () { apply(document); });
  seen.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () { apply(document); seen.disconnect(); });
})();
