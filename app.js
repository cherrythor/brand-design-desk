{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// The page runs on GitHub Pages. The "Brand Design Desk" Chrome extension injects a small bridge
// (extension/bridge.js) that marks <html data-desk-ext> and relays split-view / embed-check requests.
const hasExt = () => document.documentElement.dataset.deskExt === '1';
const EXT = false; // storage lives in this browser's localStorage
let reqId = 0; const pending = {};
window.addEventListener('message', e => { if (e.source !== window || !e.data || e.data.desk !== 'reply') return; const f = pending[e.data.id]; if (f) { delete pending[e.data.id]; f(e.data.result); } });
function ext(type, url) { return new Promise(res => { if (!hasExt()) return res(null); const id = ++reqId; pending[id] = res; window.postMessage({ desk: 'req', id, type, url }, location.origin); setTimeout(() => { if (pending[id]) { delete pending[id]; res(null); } }, 15000); }); }
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmt = d => { if (!d) return ''; const [y,m,dd] = d.split('-'); return dd ? `${+dd} ${MON[m-1]} ${y}` : m ? `${MON[m-1]} ${y}` : y; };
const eff = p => p.date.published || (p.date.press[0] && p.date.press[0].date) || '';
const daysBetween = (a, b) => (new Date(b) - new Date(a)) / 864e5;

let P = null, N = null, S = {}, byStudio = {};
const store = {
  async get() { if (EXT) return await chrome.storage.local.get(['read','readNews','alerts','firstSeen']); try { return JSON.parse(localStorage.desk || '{}'); } catch { return {}; } },
  async set(o) { Object.assign(S, o); if (EXT) return chrome.storage.local.set(o); try { localStorage.desk = JSON.stringify(S); } catch {} }
};

function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 3200); }
function tick() { $('#clock').innerHTML = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()) + '<br>Seoul, ' + new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date()); }

function isNew(p) {
  if ((S.alerts || {})[p.studio] === false) return false;
  if ((S.read || {})[p.id]) return false;
  const f = (S.firstSeen || {})[p.id];
  return !!f && f !== 'baseline' && daysBetween(f, new Date().toISOString().slice(0,10)) <= 14;
}
function dateLine(p) {
  const out = [];
  if (p.date.published) out.push(`Published ${fmt(p.date.published)}`);
  p.date.press.forEach(x => out.push(`Reported ${x.date ? fmt(x.date) : '(date not shown)'} · ${x.outlet}`));
  if (!out.length) out.push('Date not confirmed');
  return out.join(' — ');
}
function sorted() {
  return [...P.projects].sort((a, b) => { const A = eff(a), B = eff(b); if (A && B) return B.localeCompare(A); if (A) return -1; if (B) return 1; return 0; });
}

/* ---------- left column: news cards ---------- */
function renderNav(activeId) {
  const items = N.items;
  const glob = items.filter(i => i.region === 'global').length, kr = items.length - glob;
  let h = `<div class="card card--info"><div>Design news</div><div class="mute">${items.length} picks · ${glob} global, ${kr} Korean outlets · checked ${fmt(N.checked)}</div><span class="ko">해외 ${glob} · 국내 ${kr}</span></div>`;
  for (const n of items) {
    const read = (S.readNews || {})[n.id];
    h += `<a class="card${read ? ' is-read' : ''}${n.id === activeId ? ' is-active' : ''}" href="#n/${n.id}">
      <div class="card__img"><img src="${esc(n.thumb)}" alt="" loading="lazy"></div>
      <div class="card__body"><div class="card__meta">${esc(n.sources.map(s => s.outlet).join(' · '))} · ${fmt(n.date)}</div><div class="card__title">${esc(n.title.en)}</div><span class="ko">${esc(n.title.ko)}</span></div>
      ${read ? '' : '<span class="dot" title="Unread"></span>'}</a>`;
  }
  $('#newsCards').innerHTML = h;
  $('#navFoot').innerHTML = `Content checked ${fmt(P.checked)}. Updated once a day around 09:00 KST by a scheduled task; between runs this is a snapshot.<span class="ko">콘텐츠 확인일 ${esc(P.checked)}. 매일 오전 9시 전후 예약 작업이 갱신하고, 그 사이에는 고정된 상태예요.</span>`;
}

/* ---------- home ---------- */
function tile(p) {
  const st = byStudio[p.studio];
  return `<a class="tile${(S.read||{})[p.id] ? ' is-read' : ''}" href="#p/${p.id}"><div class="tile__img"><img src="${esc(p.images[0])}" alt="" loading="lazy"></div>
  <div class="tile__cap"><span>${esc(p.title)}${isNew(p) ? '<span class="new">New</span>' : ''}</span> <span class="mute">${esc(st.name)}</span>${p.titleKo ? `<span class="ko">${esc(p.titleKo)}</span>` : ''}</div></a>`;
}
function renderHome() {
  const list = sorted(), hero = list[0], rest = list.slice(1);
  const st = byStudio[hero.studio];
  $('#content').innerHTML = `
  <a class="pcard hero" href="#p/${hero.id}"><div class="hero__img"><img src="${esc(hero.images[0])}" alt=""></div>
    <div class="hero__cap"><div><p class="label">Latest confirmed project${isNew(hero) ? '<span class="new">New</span>' : ''}</p><h2>${esc(hero.title)}</h2><span class="mute">${esc(st.name)} · ${esc(dateLine(hero))}</span>
    <span class="ko">${esc(hero.sum.ko)}</span></div></div></a>
  <p class="sect">Earlier work from followed studios <span class="mute">· ${rest.length}</span><span class="ko">팔로우한 스튜디오의 이전 작업 · 날짜 확인된 순, 미확인은 뒤에</span></p>
  <div class="grid">${rest.map(tile).join('')}</div>`;
}

/* ---------- project detail ---------- */
async function markRead(id) { S.read = { ...(S.read || {}), [id]: Date.now() }; await store.set({ read: S.read }); }
function renderProject(id) {
  const p = P.projects.find(x => x.id === id); if (!p) return renderHome();
  const st = byStudio[p.studio];
  const press = p.date.press.map(x => `<a class="btn" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.outlet)}${x.date ? ' · ' + fmt(x.date) : ''}</a>`).join('');
  $('#content').innerHTML = `<div class="stack">
    <div class="pcard"><div class="hero__img"><img src="${esc(p.images[0])}" alt=""></div></div>
    <div class="pcard"><div class="text"><h1>${esc(p.title)}${p.titleKo ? ' — ' + esc(p.titleKo) : ''}</h1><span class="ko">${esc(p.sum.ko)}</span><p>${esc(p.sum.en)}</p></div>
      <div class="meta"><div><span>Brand</span>${esc(p.brand)}</div><div><span>Studio</span>${esc(st.name)}</div>
      <div><span>Published</span>${p.date.published ? fmt(p.date.published) : 'Not confirmed'}<span class="ko">${esc(p.date.basis)}</span></div>
      <div><span>Reported</span>${p.date.press.length ? p.date.press.map(x => `${esc(x.outlet)} ${x.date ? fmt(x.date) : ''}`).join('<br>') : '—'}</div></div>
      <div class="actions"><button class="btn btn--dark" data-split="${esc(p.url)}">Open in Split View</button><a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">${p.source === 'press' ? 'Source article' : 'Studio page'}</a>${press}</div></div>
    <div class="two">
      <div class="pcard text"><h3>Background · 작업 배경</h3><p>${esc(p.context.en)}</p><span class="ko">${esc(p.context.ko)}</span></div>
      <div class="pcard text"><h3>Design decisions · 디자인 결정</h3><ul>${p.decisions.map(d => `<li>${esc(d.en)}<span class="ko">${esc(d.ko)}</span></li>`).join('')}</ul></div>
    </div>
    <div class="figs">${p.images.slice(1).map((s, i) => `<div class="pcard${i % 3 === 2 ? ' wide' : ''}"><img src="${esc(s)}" alt="" loading="lazy"></div>`).join('')}</div>
    <p class="sect">Images from the official ${p.source === 'press' ? 'press coverage' : 'studio page'}. <span class="ko">${p.source === 'press' ? '공식 보도 자료의 이미지' : '스튜디오 공식 페이지의 이미지'}입니다.</span></p>
  </div>`;
  markRead(p.id);
}

/* ---------- news detail ---------- */
async function frameable(url, fallback) {
  const r = await ext('frameable', url);
  if (r) return r;
  return { ok: !!fallback, why: fallback ? 'checked 2026-12-01' : 'blocks embedding (checked 2026-12-01)' };
}
async function renderNews(id) {
  const n = N.items.find(x => x.id === id); if (!n) return renderHome();
  S.readNews = { ...(S.readNews || {}), [n.id]: Date.now() }; store.set({ readNews: S.readNews });
  renderNav(n.id);
  const rel = n.project ? P.projects.find(p => p.id === n.project) : null;
  $('#content').innerHTML = `<div class="stack">
    <div class="pcard"><div class="hero__img"><img src="${esc(n.images[0])}" alt=""></div></div>
    <div class="pcard"><div class="text">
      <p class="label">${esc(n.sources.map(s => s.outlet).join(' · '))} · ${fmt(n.date)} · ${n.kind === 'rebrand' ? 'Rebrand' : 'Design practice'}</p>
      <h1>${esc(n.title.en)}</h1><span class="ko">${esc(n.title.ko)}</span>
      ${n.outletSummary ? `<blockquote class="outlet">“${esc(n.outletSummary.text)}”<small>Outlet’s own summary — ${esc(n.outletSummary.outlet)} · 매체가 쓴 요약</small></blockquote>` : ''}
      <h3>What happened · 무슨 일이 있었나 <span class="mute">— dashboard summary</span></h3><p>${esc(n.happened.en)}</p><span class="ko">${esc(n.happened.ko)}</span>
    </div></div>
    <div class="two">
      <div class="pcard text"><h3>What changed · 구체적으로 무엇을 바꿨나</h3><ul>${n.changed.map(d => `<li>${esc(d.en)}<span class="ko">${esc(d.ko)}</span></li>`).join('')}</ul></div>
      <div class="pcard text"><h3>Worth noticing as a design director · 디자인 디렉터로서 눈여겨볼 점 <span class="mute">— dashboard commentary</span></h3><p>${esc(n.notice.en)}</p><span class="ko">${esc(n.notice.ko)}</span>
      ${n.debate ? `<h3 style="margin-top:20px">How the coverage differs · 매체별 관점</h3><p>${esc(n.debate.en)}</p><span class="ko">${esc(n.debate.ko)}</span>` : ''}
      ${rel ? `<p style="margin-top:16px"><a class="btn" href="#p/${rel.id}">Studio project: ${esc(rel.title)} · ${esc(byStudio[rel.studio].name)}</a></p>` : ''}</div>
    </div>
    <div class="figs">${n.images.slice(1).map(s => `<div class="pcard"><img src="${esc(s)}" alt="" loading="lazy"></div>`).join('')}</div>
    <div class="pcard"><div class="text" style="padding-bottom:8px"><h3>Original sources · 원문</h3></div>
      ${n.sources.map((s, i) => `<div class="src" data-i="${i}"><div>${esc(s.outlet)}${s.date ? ' · ' + fmt(s.date) : ''}${s.subscriber ? `<span class="ko">Subscriber-only review. Your Brand New subscription isn’t connected here, so it isn’t summarised. · 구독자 전용 리뷰로, 아직 연결되지 않아 요약에 포함하지 않았어요.</span>` : ''}<span class="ko embedstate">Checking whether this page can be shown here… · 삽입 가능 여부 확인 중</span></div>
      <div class="row" style="display:flex;gap:8px;flex-shrink:0"><button class="btn btn--dark" data-split="${esc(s.url)}">Open in Split View</button></div></div>`).join('')}
    </div>
    <div id="embed"></div>
  </div>`;
  window.scrollTo(0, 0);
  let embedded = false;
  for (const [i, s] of n.sources.entries()) {
    const row = document.querySelector(`.src[data-i="${i}"]`);
    const r = await frameable(s.url, s.embed);
    if (!row.isConnected) return;
    const st = row.querySelector('.embedstate');
    if (r && r.ok && !s.subscriber) {
      st.textContent = 'Can be read inside the dashboard. · 대시보드 안에서 바로 읽을 수 있어요.';
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Read here'; b.onclick = () => embed(s); row.querySelector('.row').prepend(b);
      if (!embedded) { embed(s); embedded = true; }
    } else {
      st.textContent = `This site blocks embedding (${r ? r.why : 'unknown'}). Use the summary above or Split View. · 이 사이트는 외부 삽입을 막아요. 위 요약이나 분할 뷰를 이용하세요.`;
    }
  }
}
function embed(s) {
  $('#embed').innerHTML = `<div class="pcard"><div class="framebar"><span>${esc(s.outlet)} — original page</span><button class="btn" data-split="${esc(s.url)}">Open in Split View</button></div><iframe class="frame" src="${esc(s.url)}" referrerpolicy="no-referrer" loading="lazy"></iframe></div>`;
}

/* ---------- all projects (masonry) ---------- */
let filter = 'all';
function renderAll() {
  const q = ($('#q').value || '').trim().toLowerCase();
  $('#filters').innerHTML = [['all','All'],['global','Global'],['asia','Korea & Asia'],['new','New']].map(([k, l]) => `<button class="chip${filter === k ? ' on' : ''}" data-f="${k}">${l}</button>`).join('');
  let list = sorted().filter(p => {
    const st = byStudio[p.studio];
    if (filter === 'global' && st.region !== 'global') return false;
    if (filter === 'asia' && st.region !== 'asia') return false;
    if (filter === 'new' && !isNew(p)) return false;
    return !q || (p.title + ' ' + p.brand + ' ' + st.name + ' ' + (p.titleKo || '') + ' ' + p.sum.en + ' ' + p.sum.ko).toLowerCase().includes(q);
  });
  const box = $('#masonry'), W = Math.min(box.clientWidth, document.documentElement.clientWidth - 16), g = 8;
  const cols = W >= 1200 ? 4 : W >= 800 ? 3 : 2, cw = (W - g * (cols - 1)) / cols;
  const H = new Array(cols).fill(0), RG = ['3/4','1/1','3/2','4/5','16/10','2/3','5/4'], RA = ['4/3','1/1','3/4','4/3'];
  let gi = 0, ai = 0, html = '';
  for (const p of list) {
    const st = byStudio[p.studio], global = st.region === 'global';
    const span = global && cols >= 3 && gi % 4 === 0 ? 2 : 1;
    const ratio = global ? RG[gi % RG.length] : RA[ai % RA.length];
    global ? gi++ : ai++;
    const [rw, rh] = ratio.split('/').map(Number), w = cw * span + g * (span - 1), h = w * rh / rw + 52;
    let c = 0;
    if (span === 1) c = H.indexOf(Math.min(...H));
    else { let best = Infinity; for (let i = 0; i < cols - 1; i++) { const m = Math.max(H[i], H[i + 1]); if (m < best) { best = m; c = i; } } }
    const top = span === 1 ? H[c] : Math.max(H[c], H[c + 1]);
    for (let i = c; i < c + span; i++) H[i] = top + h + g;
    html += `<a class="m-item" href="#p/${p.id}" style="left:${c * (cw + g)}px;top:${top}px;width:${w}px"><div class="m-img" style="aspect-ratio:${ratio}"><img src="${esc(p.images[0])}" alt="" loading="lazy"></div>
      <div class="m-cap">${esc(p.title)}${isNew(p) ? '<span class="new">New</span>' : ''}<br><span class="mute">${esc(st.name)} · ${esc(p.sum.en.length > 70 ? p.sum.en.slice(0, 68) + '…' : p.sum.en)}</span></div></a>`;
  }
  box.style.height = Math.max(...H) + 'px';
  box.innerHTML = html || '<p class="mute">Nothing matches.</p>';
}

/* ---------- studios sheet ---------- */
function renderStudios() {
  const counts = {}; P.projects.forEach(p => counts[p.studio] = (counts[p.studio] || 0) + 1);
  $('#studioList').innerHTML = P.studios.map(s => `<div class="srow"><div><a href="${esc(s.work)}" target="_blank" rel="noopener">${esc(s.name)}</a> <span class="mute">· ${counts[s.id] || 0} in view</span>${s.note ? `<span class="ko">${esc(s.note)}</span>` : ''}</div>
    <button class="switch" role="switch" aria-checked="${(S.alerts || {})[s.id] !== false}" data-studio="${s.id}" aria-label="Alerts for ${esc(s.name)}"></button></div>`).join('');
  $('#sourceNote').innerHTML = `Brand New subscriber feed: <b>not connected</b>. Subscriber-only reviews are linked but not summarised.<span class="ko">Brand New 구독 피드: 연결 안 됨. 구독자 전용 리뷰는 링크만 걸고 요약하지 않아요.</span>`;
}

/* ---------- embed check (#check) ---------- */
async function renderCheck() {
  const rows = [];
  N.items.forEach(n => n.sources.forEach(s => rows.push({ n, s })));
  $('#content').innerHTML = `<div class="pcard text"><h1>Embed check</h1><span class="ko">원문을 대시보드 안에 띄울 수 있는지 매체별 확인</span><ul id="chk"></ul></div>`;
  for (const { n, s } of rows) {
    const r = await frameable(s.url, s.embed);
    const li = document.createElement('li');
    li.textContent = `${r && r.ok ? 'EMBEDS' : 'BLOCKED'} — ${s.outlet} — ${n.title.en}${r && !r.ok ? ' (' + r.why + ')' : ''}`;
    li.dataset.ok = r && r.ok ? '1' : '0';
    $('#chk') && $('#chk').append(li);
  }
  const done = document.createElement('li'); done.id = 'chkdone'; done.textContent = 'Done.'; $('#chk') && $('#chk').append(done);
}

/* ---------- router & events ---------- */
function route() {
  const h = location.hash.slice(1);
  const all = h === 'all';
  $('#wrapper').hidden = all; $('#allView').hidden = !all;
  if (all) { renderAll(); window.scrollTo(0, 0); return; }
  if (h.startsWith('p/')) { renderNav(); renderProject(h.slice(2)); window.scrollTo(0, 0); return; }
  if (h.startsWith('n/')) { renderNews(h.slice(2)); return; }
  if (h === 'check') { renderNav(); renderCheck(); return; }
  renderNav(); renderHome();
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-split]');
  if (b) {
    e.preventDefault();
    const r = await ext('split', b.dataset.split);
    if (!r) { window.open(b.dataset.split, '_blank', 'noopener'); toast('Split View needs the Brand Design Desk extension — opened in a new tab · 분할 뷰는 확장이 필요해 새 탭으로 열었어요'); return; }
    toast(r.mode === 'split' ? 'Opened in Split View · 분할 뷰로 열었어요' : r.mode === 'reused' ? 'Loaded in the right-hand pane · 오른쪽 칸에서 열었어요' : 'Split View unavailable — opened as a tab next to this one · 분할 뷰를 쓸 수 없어 옆 탭으로 열었어요');
    return;
  }
  const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; renderAll(); return; }
  const sw = e.target.closest('[data-studio]');
  if (sw) { const on = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', on); S.alerts = { ...(S.alerts || {}), [sw.dataset.studio]: on }; await store.set({ alerts: S.alerts }); return; }
});
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') { const c = e.target.closest('.figs .pcard'); if (c) c.remove(); else e.target.style.visibility = 'hidden'; } }, true);
$('#studiosBtn').onclick = () => { renderStudios(); $('#sheet').hidden = false; };
$('#sheetClose').onclick = () => { $('#sheet').hidden = true; route(); };
$('#sheet').onclick = e => { if (e.target.id === 'sheet') { $('#sheet').hidden = true; route(); } };
$('#q').oninput = () => renderAll();
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (location.hash === '#all') renderAll(); }, 120); });
window.addEventListener('hashchange', route);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && location.hash === '#all') location.hash = '#home'; });

(async () => {
  [P, N] = await Promise.all([fetch('data/projects.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()), fetch('data/news.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json())]);
  P.studios.forEach(s => byStudio[s.id] = s);
  S = await store.get() || {};
  const fs = { ...(S.firstSeen || {}) }, first = !S.firstSeen, today = new Date().toISOString().slice(0, 10);
  for (const p of P.projects) if (!fs[p.id]) {
    const d = eff(p);
    fs[p.id] = !first ? today : (d.length === 10 && daysBetween(d, P.checked) <= 14 ? d : 'baseline');
  }
  await store.set({ firstSeen: fs });
  tick(); setInterval(tick, 1000);
  route();
})();
}
