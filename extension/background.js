// LMNT Design Desk — service worker
// 1) Toolbar click opens (or focuses) the dashboard tab.
// 2) "frameable": reads a page's response headers to tell whether it allows embedding.

const DASH = 'https://cherrythor.github.io/brand-design-desk/';

chrome.action.onClicked.addListener(async () => {
  const [t] = await chrome.tabs.query({ url: DASH + '*' });
  if (t) { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); }
  else { await chrome.tabs.create({ url: DASH }); }
});

async function frameable(url) {
  const key = 'frame:' + url;
  const cached = (await chrome.storage.local.get(key))[key];
  if (cached && Date.now() - cached.t < 7 * 864e5) return cached.v;
  let v;
  try {
    const r = await fetch(url, { method: 'GET', redirect: 'follow', credentials: 'omit' });
    const xfo = (r.headers.get('x-frame-options') || '').toLowerCase();
    const csp = (r.headers.get('content-security-policy') || '').toLowerCase();
    const fa = (csp.match(/frame-ancestors([^;]*)/) || [])[1];
    let ok = true, why = 'no blocking headers';
    if (xfo) { ok = false; why = 'X-Frame-Options: ' + xfo; }
    if (fa !== undefined) {
      const v2 = fa.trim();
      if (!(v2 === '*' || v2.split(/\s+/).includes('*'))) { ok = false; why = 'CSP frame-ancestors ' + v2; }
    }
    if (!r.ok) { ok = false; why = 'HTTP ' + r.status; }
    v = { ok, why };
  } catch (e) { v = { ok: false, why: 'fetch failed' }; }
  await chrome.storage.local.set({ [key]: { t: Date.now(), v } });
  return v;
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type === 'frameable') { frameable(msg.url).then(reply); return true; }
});
