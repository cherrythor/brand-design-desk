// Runs only on https://cherrythor.github.io/brand-design-desk/*
// Marks the page as extension-enabled and relays two request types to the service worker.
// If the extension was reloaded while this tab stayed open, this old copy can no longer
// reach the extension; it answers "no extension" instead of throwing, and the page falls back.
document.documentElement.dataset.deskExt = '1';
window.addEventListener('message', e => {
  if (e.source !== window || !e.data || e.data.desk !== 'req') return;
  const { id, type, url } = e.data;
  if (!['split', 'frameable'].includes(type) || !/^https:\/\//.test(url)) return;
  const done = result => window.postMessage({ desk: 'reply', id, result }, location.origin);
  try {
    if (!chrome.runtime || !chrome.runtime.id) { delete document.documentElement.dataset.deskExt; return done(null); }
    chrome.runtime.sendMessage({ type, url }).then(done, () => done(null));
  } catch (err) {
    delete document.documentElement.dataset.deskExt;
    done(null);
  }
});
