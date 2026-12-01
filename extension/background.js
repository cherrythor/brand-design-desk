// Brand Design Desk — service worker
// 1) Toolbar click opens (or focuses) the dashboard tab.
// 2) "split": opens a URL in Chrome's native Split View next to the dashboard,
//    reusing the existing right-hand tab when the dashboard is already split.
// 3) "frameable": reads a page's response headers to tell whether it allows embedding.

const DASH = 'https://cherrythor.github.io/brand-design-desk/';

// Adds a "Brand Design Desk" bookmark to the bookmarks bar once (on install/reload), unless one exists.
chrome.runtime.onInstalled.addListener(async () => {
  try {
    const found = await chrome.bookmarks.search({ url: DASH });
    if (found.length) return;
    const [root] = await chrome.bookmarks.getTree();
    const bar = root.children.find(n => n.folderType === 'bookmarks-bar') || root.children[0];
    await chrome.bookmarks.create({ parentId: bar.id, title: 'Brand Design Desk', url: DASH, index: 0 });
  } catch (e) { /* bookmarks unavailable: nothing to do */ }
});

chrome.action.onClicked.addListener(async () => {
  const [t] = await chrome.tabs.query({ url: DASH + '*' });
  if (t) { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); }
  else { await chrome.tabs.create({ url: DASH }); }
});

async function openSplit(dashTabId, url) {
  const dash = await chrome.tabs.get(dashTabId);
  const sid = dash.splitViewId;
  if (typeof sid === 'number' && sid !== -1) {
    const tabs = await chrome.tabs.query({ windowId: dash.windowId });
    const partner = tabs.find(t => t.splitViewId === sid && t.id !== dash.id);
    if (partner) { await chrome.tabs.update(partner.id, { url }); return { mode: 'reused', tabId: partner.id }; }
  }
  try {
    const t = await chrome.tabs.create({ url, splitWithTabId: dash.id });
    return { mode: 'split', tabId: t.id };
  } catch (e) {
    const t = await chrome.tabs.create({ url, index: dash.index + 1, windowId: dash.windowId });
    return { mode: 'fallback', tabId: t.id, error: String(e && e.message || e) };
  }
}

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
  if (msg.type === 'split') { openSplit(sender.tab.id, msg.url).then(reply, e => reply({ mode: 'error', error: String(e) })); return true; }
  if (msg.type === 'frameable') { frameable(msg.url).then(reply); return true; }
});
