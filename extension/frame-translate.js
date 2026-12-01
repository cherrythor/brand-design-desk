// LMNT Design Desk — translate an embedded original in place.
// Runs in every https frame but does nothing unless the frame is shown inside the dashboard
// and the dashboard asks for it. Translation uses Chrome's on-device Translator API, so the
// article text never leaves this computer. "Original" puts every text back exactly as it was.
(() => {
  const DASH = 'https://cherrythor.github.io';
  if (window === top) return;
  const anc = location.ancestorOrigins ? [...location.ancestorOrigins] : [];
  if (anc[anc.length - 1] !== DASH) return;

  const originals = new Map();   // Text node -> original string
  let on = false, translator = null, mo = null, from = 'en', to = 'ko';
  const say = (state, extra = {}) => parent.postMessage({ desk: 'tr-status', state, href: location.href, ...extra }, DASH);
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'INPUT', 'SVG']);

  function textNodes(root) {
    const out = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !/[A-Za-z]{2,}/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        const el = n.parentElement;
        if (!el || SKIP.has(el.tagName) || el.closest('[translate="no"]')) return NodeFilter.FILTER_REJECT;
        return originals.has(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    while (w.nextNode()) out.push(w.currentNode);
    return out;
  }

  async function translateNodes(nodes) {
    // Visible text first, so the part being read changes first.
    const vh = innerHeight;
    const pos = n => { const r = n.parentElement.getBoundingClientRect(); return r.bottom < 0 ? 1e6 + -r.bottom : r.top; };
    nodes.sort((a, b) => pos(a) - pos(b));
    for (const n of nodes) {
      if (!on) return;
      const src = n.nodeValue; const lead = src.match(/^\s*/)[0], tail = src.match(/\s*$/)[0];
      try {
        const t = await translator.translate(src.trim());
        if (!on) return;
        originals.set(n, src);
        n.nodeValue = lead + t + tail;
      } catch (e) { /* leave this piece in the original language */ }
    }
  }

  async function start(msg) {
    if (on) return;
    from = msg.from || 'en'; to = msg.to || 'ko';
    if (!('Translator' in self)) return say('unsupported');
    try {
      const a = await Translator.availability({ sourceLanguage: from, targetLanguage: to });
      if (a === 'unavailable') return say('unsupported');
      translator = await Translator.create({ sourceLanguage: from, targetLanguage: to });
    } catch (e) { return say('error', { error: String(e && e.message || e) }); }
    on = true; say('working');
    await translateNodes(textNodes(document.body));
    if (!on) return;
    say('done');
    mo = new MutationObserver(ms => { if (!on) return; const add = []; ms.forEach(m => m.addedNodes.forEach(x => { if (x.nodeType === 1) add.push(...textNodes(x)); })); if (add.length) translateNodes(add); });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  function stop() {
    on = false; if (mo) mo.disconnect(); mo = null;
    for (const [n, v] of originals) n.nodeValue = v;
    originals.clear(); say('original');
  }

  window.addEventListener('message', e => {
    if (e.origin !== DASH || !e.data || e.data.desk !== 'tr') return;
    e.data.on ? start(e.data) : stop();
  });
  say('ready');
})();
