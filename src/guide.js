// In-app guide: the Help tab, the "Show me" tour that points at real
// buttons, and the one-time welcome. Content lives in guide-content.js.
// Everything here is self-contained: it reads the DOM the app renders and
// presses tab buttons the same way a person would. Guide markup carries
// data-notl because it brings its own Tagalog.
import './guide.css';
import { TOPICS, FAQ, guidesFor, pick } from './guide-content.js';

const DONE_KEY = 'kahera:guides:done';
const WELCOME_KEY = 'kahera:guide:welcomed';
const lang = () => (localStorage.getItem('suki:lang') || 'tl') === 'tl' ? 'tl' : 'en';
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const T = (en, tl) => (lang() === 'tl' ? tl : en);

export function doneSet() {
  try { return new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]')); } catch { return new Set(); }
}
export function markDone(id) {
  const d = doneSet();
  d.add(id);
  try { localStorage.setItem(DONE_KEY, JSON.stringify([...d])); } catch {}
}

const ICO = {
  play: '<path d="M8 5v14l11-7z"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const ico = (n, s = 18) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;

// ---------------------------------------------------------------- Help tab
let ctxNow = { role: 'owner', cloud: false };

export function helpView(ctx) {
  ctxNow = ctx;
  const L = lang(), done = doneSet(), gs = guidesFor(ctx);
  const total = gs.length, nDone = gs.filter((g) => done.has(g.id)).length;
  const card = (g) => {
    const [t, d] = pick(L, g);
    const canTour = !g.noTour && g.steps.some((s) => s.tab || s.sel);
    return `<details class="kgd" data-gid="${g.id}" data-text="${esc((t + ' ' + d + ' ' + g.steps.map((s) => pick(L, s).join(' ')).join(' ')).toLowerCase())}">
  <summary><span class="kgd-ck ${done.has(g.id) ? 'on' : ''}">${ico('check', 14)}</span><span class="kgd-t"><b>${esc(t)}</b><small>${esc(d)}</small></span><span class="kgd-m num">${g.mins} min</span>${ico('chev', 16)}</summary>
  <ol class="kgd-steps">${g.steps.map((s) => { const [st, sb] = pick(L, s); return `<li><b>${esc(st)}</b><span>${esc(sb)}</span></li>`; }).join('')}</ol>
  <div class="kgd-a">${canTour ? `<button class="btn primary" data-gact="tour" data-id="${g.id}">${ico('play', 16)}${T('Show me in the app', 'Ipakita sa app')}</button>` : ''}<button class="btn ghost" data-gact="done" data-id="${g.id}">${done.has(g.id) ? T('Done', 'Tapos na') : T('Mark as done', 'Tapos ko na')}</button></div>
</details>`;
  };
  const topics = TOPICS.map((tp) => {
    const list = gs.filter((g) => g.topic === tp.id);
    if (!list.length) return '';
    const [tt, td] = pick(L, tp);
    return `<section class="panel kgtopic"><h3>${esc(tt)}</h3><p class="hint">${esc(td)}</p><div class="kgd-list">${list.map(card).join('')}</div></section>`;
  }).join('');
  const faq = FAQ.map((f) => { const [q, a] = pick(L, f); return `<details class="kgd kfaq" data-text="${esc((q + ' ' + a).toLowerCase())}"><summary><span class="kgd-t"><b>${esc(q)}</b></span>${ico('chev', 16)}</summary><p>${esc(a)}</p></details>`; }).join('');
  return `<div class="khelp" data-notl>
  <section class="panel khero">
    <div><p class="eyebrow">${T('New here?', 'Bago ka rito?')}</p><h3>${T('Take the 1-minute tour', 'Subukan ang 1-minutong tour')}</h3>
    <p class="hint">${T('Kahera points at each button and tells you what it does.', 'Ituturo ng Kahera ang bawat button at kung para saan ito.')}</p></div>
    <div class="khero-a"><button class="btn primary lg" data-gact="tour" data-id="tour">${ico('play', 18)}${T('Start the tour', 'Simulan ang tour')}</button>
    <a class="btn ghost" href="/guide.html" target="_blank" rel="noopener">${ico('ext', 16)}${T('Full guide to share', 'Buong gabay na maibabahagi')}</a></div>
    <div class="kprog" aria-label="${T('Guides done', 'Mga natapos na gabay')}"><span style="width:${total ? Math.round((nDone / total) * 100) : 0}%"></span></div>
    <small class="hint num">${T(`${nDone} of ${total} guides done`, `${nDone} sa ${total} gabay ang tapos`)}</small>
  </section>
  <div class="searchbar khq">${ico('search', 20)}<input id="khq" type="search" placeholder="${T('Search the guides, e.g. utang, sukli, GCash', 'Hanapin sa gabay, hal. utang, sukli, GCash')}" autocomplete="off" aria-label="${T('Search the guides', 'Hanapin sa gabay')}"></div>
  <p class="hint khq-none" hidden>${T('No guide matches that. Try another word.', 'Walang tugmang gabay. Subukan ang ibang salita.')}</p>
  ${topics}
  <section class="panel kgtopic"><h3>${T('Common questions', 'Mga madalas itanong')}</h3><div class="kgd-list">${faq}</div></section>
</div>`;
}

function filterHelp(q) {
  q = q.trim().toLowerCase();
  let any = false;
  document.querySelectorAll('.khelp .kgtopic').forEach((sec) => {
    let n = 0;
    sec.querySelectorAll('.kgd').forEach((d) => {
      const hit = !q || q.split(/\s+/).every((w) => d.dataset.text.includes(w));
      d.hidden = !hit;
      if (hit) n++;
      if (q && hit && !d.classList.contains('kfaq')) d.open = q.length > 2 && n === 1;
    });
    sec.hidden = !n;
    any = any || n > 0;
  });
  const none = document.querySelector('.khq-none');
  none && (none.hidden = any);
}

// ---------------------------------------------------------------- Tour
let tour = null;
// Pointing hand; its fingertip is at (15, 6) inside the 36px box.
export const HAND = `<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-.5V8.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1-6 6h-1.2a6 6 0 0 1-4.6-2.2L3.6 15.2a1.6 1.6 0 0 1 2.4-2.1L9 15z" fill="#fff" stroke="#0F1A17" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

const visible = (el) => {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none' && el.closest('[hidden]') == null;
};
function find(sels) {
  for (const s of sels || []) {
    const list = s.startsWith('nav:')
      ? [`.nav [data-act="tab"][data-t="${s.slice(4)}"]`, `.bottomnav [data-act="tab"][data-t="${s.slice(4)}"]`]
      : [s];
    for (const q of list) {
      let els;
      try { els = document.querySelectorAll(q); } catch { continue; }
      for (const el of els) if (visible(el)) return el;
    }
  }
  return null;
}
function goTab(t) {
  const st = document.querySelector('.shell');
  if (!t || !st) return;
  const cur = document.querySelector(`[data-act="tab"][data-t="${t}"].on`);
  if (cur) return;
  const b = document.querySelector(`[data-act="tab"][data-t="${t}"]`);
  b && b.click();
}

export function startTour(id, ctx = ctxNow) {
  const g = guidesFor(ctx).find((x) => x.id === id);
  if (!g || !g.steps.length) return;
  endTour(false);
  const m = document.querySelector('#modal.open .scrim');
  m && m.click();
  const root = document.createElement('div');
  root.className = 'ktour';
  root.setAttribute('data-notl', '');
  root.innerHTML = `<div class="ktour-block"></div><div class="ktour-spot"></div><div class="ktour-hand" aria-hidden="true"><i></i>${HAND}</div><div class="ktour-tip" role="dialog" aria-modal="true" aria-live="polite"></div>`;
  document.body.appendChild(root);
  tour = { g, i: 0, root, el: null, raf: 0, prevFocus: document.activeElement, fromHelp: !!document.querySelector('.khelp') };
  document.addEventListener('keydown', onKey, true);
  showStep(0);
  loop();
}

function onKey(e) {
  if (!tour) return;
  if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), endTour(false));
  else if (e.key === 'ArrowRight') (e.preventDefault(), next(1));
  else if (e.key === 'ArrowLeft') (e.preventDefault(), next(-1));
}
function next(d) {
  if (!tour) return;
  const n = tour.i + d;
  if (n >= tour.g.steps.length) return endTour(true);
  if (n < 0) return;
  showStep(n);
}

function showStep(i) {
  const { g, root } = tour;
  tour.i = i;
  const s = g.steps[i], L = lang(), [t, b] = pick(L, s), last = i === g.steps.length - 1;
  s.tab && goTab(s.tab);
  const tip = root.querySelector('.ktour-tip');
  tip.innerHTML = `<div class="ktour-h"><span class="num">${i + 1} / ${g.steps.length}</span><button class="iconbtn" data-gact="tourEnd" aria-label="${T('Close the guide', 'Isara ang gabay')}">${ico('x', 16)}</button></div>
  <h4>${esc(t)}</h4><p>${esc(b)}</p>
  <div class="ktour-dots">${g.steps.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'was' : ''}"></i>`).join('')}</div>
  <div class="ktour-a">${i ? `<button class="btn ghost" data-gact="tourBack">${T('Back', 'Bumalik')}</button>` : `<span></span>`}<button class="btn primary" data-gact="tourNext" data-autofocus>${last ? T('Done', 'Tapos na') : T('Next', 'Susunod')}</button></div>`;
  tour.el = null;
  // Let the tab render, then find and scroll to the target.
  requestAnimationFrame(() => setTimeout(() => {
    if (!tour || tour.i !== i) return;
    const el = find(s.sel);
    tour.el = el;
    if (el) {
      const r = el.getBoundingClientRect();
      (r.top < 70 || r.bottom > innerHeight - 70) && el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    tip.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
  }, s.tab ? 120 : 0));
}

function place() {
  if (!tour) return;
  const { root } = tour;
  const spot = root.querySelector('.ktour-spot'), tip = root.querySelector('.ktour-tip'), hand = root.querySelector('.ktour-hand');
  let el = tour.el;
  if (el && !el.isConnected) el = tour.el = find(tour.g.steps[tour.i].sel); // re-rendered
  const W = innerWidth, H = innerHeight, phone = W < 640;
  const tw = Math.min(360, W - 24), th = tip.offsetHeight;
  if (!el || !visible(el)) {
    root.classList.add('centered');
    hand.classList.remove('on');
    spot.style.cssText = '';
    tip.style.cssText = phone ? '' : `left:${(W - tw) / 2}px;top:${Math.max(12, (H - th) / 2)}px;width:${tw}px`;
    return;
  }
  root.classList.remove('centered');
  const r = el.getBoundingClientRect(), pad = 6;
  const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
  const w = Math.min(W - 8, r.width + pad * 2), h = Math.min(H - 8, r.height + pad * 2);
  spot.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  // Point at the middle of small targets, near the top-left of big ones.
  const hx = Math.round(r.left + Math.min(r.width / 2, 90)), hy = Math.round(r.top + Math.min(r.height / 2, 70));
  if (hand.dataset.at !== hx + ',' + hy) {
    hand.dataset.at = hx + ',' + hy;
    hand.classList.contains('on') || hand.getBoundingClientRect();
    hand.style.transform = `translate(${hx - 15}px,${hy - 6}px)`;
  }
  hand.classList.add('on');
  if (phone) {
    // Dock to the bottom, or the top when the target sits low.
    tip.style.cssText = r.top + r.height / 2 > H * 0.55 ? 'top:12px;bottom:auto' : '';
    return;
  }
  let tx, ty;
  if (r.right + 16 + tw < W && r.height > 200) ((tx = r.right + 16), (ty = r.top));
  else if (r.bottom + 14 + th < H) ((tx = r.left), (ty = r.bottom + 14));
  else if (r.top - 14 - th > 0) ((tx = r.left), (ty = r.top - 14 - th));
  else if (r.right + 16 + tw < W) ((tx = r.right + 16), (ty = r.top));
  else ((tx = r.left - 16 - tw), (ty = r.top));
  tx = Math.min(Math.max(12, tx), W - tw - 12);
  ty = Math.min(Math.max(12, ty), H - th - 12);
  tip.style.cssText = `left:${tx}px;top:${ty}px;width:${tw}px`;
}
function loop() {
  if (!tour) return;
  place();
  tour.raf = requestAnimationFrame(loop);
}

function endTour(finished) {
  if (!tour) return;
  const { g, root, raf, prevFocus, fromHelp } = tour;
  cancelAnimationFrame(raf);
  root.remove();
  document.removeEventListener('keydown', onKey, true);
  tour = null;
  if (finished) {
    markDone(g.id);
    toast(T('Nice! Find more guides in Help.', 'Ayos! May iba pang gabay sa Help.'));
  }
  if (fromHelp) {
    document.querySelector('.khelp') ? refreshHelp() : goTab('help');
    const d = document.querySelector(`.khelp [data-gid="${g.id}"]`);
    d && ((d.open = true), d.scrollIntoView({ block: 'center' }));
  } else prevFocus && prevFocus.isConnected && prevFocus.focus?.({ preventScroll: true });
}

function refreshHelp() {
  const t = document.getElementById('tab');
  t && document.querySelector('.khelp') && (t.innerHTML = helpView(ctxNow));
}
function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------------------------------------------------------------- Welcome
// Once per phone, the first time a store opens. Skipped for automated
// browsers so the e2e tests are not blocked.
export function maybeWelcome(ctx) {
  if (navigator.webdriver || tour || document.querySelector('.kwelcome')) return;
  try {
    if (localStorage.getItem(WELCOME_KEY)) return;
    localStorage.setItem(WELCOME_KEY, String(Date.now()));
  } catch { return; }
  ctxNow = ctx;
  const w = document.createElement('div');
  w.className = 'kwelcome';
  w.setAttribute('data-notl', '');
  w.innerHTML = `<div class="kwelcome-card" role="dialog" aria-modal="true" aria-labelledby="kwt">
    <div class="kwelcome-badge">${ico('play', 22)}</div>
    <h3 id="kwt">${T('Welcome to Kahera!', 'Maligayang pagdating sa Kahera!')}</h3>
    <p>${T('Want a quick tour? It takes one minute, and you can find every guide later in Help.', 'Gusto mo ng mabilis na tour? Isang minuto lang, at makikita mo ang lahat ng gabay sa Help.')}</p>
    <button class="btn primary lg block" data-gact="welcomeGo" data-autofocus>${T('Show me around', 'Sige, ipakita')}</button>
    <button class="btn ghost block" data-gact="welcomeNo">${T('Not now', 'Mamaya na lang')}</button>
  </div>`;
  setTimeout(() => {
    if (!document.querySelector('.shell')) return;
    document.body.appendChild(w);
    w.querySelector('[data-autofocus]').focus();
  }, 600);
}

// ---------------------------------------------------------------- Events
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-gact]');
  if (!b) return;
  e.preventDefault();
  const a = b.dataset.gact;
  if (a === 'tour') startTour(b.dataset.id);
  else if (a === 'tourNext') next(1);
  else if (a === 'tourBack') next(-1);
  else if (a === 'tourEnd') endTour(false);
  else if (a === 'done') (markDone(b.dataset.id), refreshHelp());
  else if (a === 'welcomeGo' || a === 'welcomeNo') {
    document.querySelector('.kwelcome')?.remove();
    a === 'welcomeGo' ? startTour('tour') : toast(T('Guides are in Help any time.', 'Nasa Help ang mga gabay kahit kailan.'));
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'khq') filterHelp(e.target.value);
});
