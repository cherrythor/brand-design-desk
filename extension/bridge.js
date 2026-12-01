// Runs only on https://cherrythor.github.io/brand-design-desk/*
// Marks the page as extension-enabled and relays two request types to the service worker.
document.documentElement.dataset.deskExt = '1';
window.addEventListener('message', e => {
  if (e.source !== window || !e.data || e.data.desk !== 'req') return;
  const { id, type, url } = e.data;
  if (!['split', 'frameable'].includes(type) || !/^https:\/\//.test(url)) return;
  chrome.runtime.sendMessage({ type, url }).then(
    result => window.postMessage({ desk: 'reply', id, result }, location.origin),
    () => window.postMessage({ desk: 'reply', id, result: null }, location.origin)
  );
});
