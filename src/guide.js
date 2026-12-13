// In-app guide: the Help tab, the "Show me" tour that points at real
// buttons, and the one-time welcome. Content lives in guide-content.js.
// Everything here is self-contained: it reads the DOM the app renders and
// presses tab buttons the same way a person would. Guide markup carries
// data-notl because it brings its own Tagalog.
import './guide.css';
import { TOPICS, FAQ, guidesFor, pick } from './guide-content.js';
import { ico as aico, TOPIC_ICO, phone, lightUp } from './guide-art.js';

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
// Looks and reads like the public guide page (guide.html): the same lesson
// cards, the same lesson view with the drawn phone, and the same questions
// list. On top of that, each lesson can "Show me in the app".
let ctxNow = { role: 'owner', cloud: false };
const hl = { gid: null, i: 0 }; // the lesson open in Help, if any

const ROLE_TAG = (g) => (g.who && !g.who.includes('cashier') ? `<span class="tag">${g.who.length === 1 ? T('Owner', 'May-ari') : T('Owner & manager', 'May-ari at manager')}</span>` : '');
const canTour = (g) => !g.acct && !g.noTour && g.steps.some((s) => s.tab || s.sel);
// The demo store has no account, but its Help still lists the account-only
// lessons (staff, plan, referrals) so people see what they get by registering.
// Those are marked "acct": readable, with no "Show me in the app".
function helpGuides(ctx = ctxNow) {
  if (ctx.cloud) return guidesFor(ctx);
  const here = new Set(guidesFor(ctx).map((g) => g.id));
  return guidesFor({ ...ctx, cloud: true }).map((g) => (here.has(g.id) ? g : { ...g, acct: true }));
}
const ACCT_TAG = () => `<span class="tag acct">${T('Registered stores', 'Para sa naka-register')}</span>`;

export function helpView(ctx) {
  ctxNow = ctx;
  const gs = helpGuides(ctx);
  if (hl.gid && !gs.some((g) => g.id === hl.gid)) hl.gid = null;
  hl.gid && queueMicrotask(paintHelpStep); // the app puts the markup in place first
  return `<div class="khelp" data-notl>${hl.gid ? helpLesson(gs) : helpHome(gs)}</div>`;
}

function helpHome(gs) {
  const L = lang(), done = doneSet();
  const nDone = gs.filter((g) => done.has(g.id)).length;
  const topics = TOPICS.map((tp) => {
    const list = gs.filter((g) => g.topic === tp.id);
    if (!list.length) return '';
    const [tt, td] = pick(L, tp);
    return `<section class="topic" id="kt-${tp.id}"><div class="topic-h"><span class="tico">${aico(TOPIC_ICO[tp.id], 20)}</span><div><h2>${esc(tt)}</h2><p>${esc(td)}</p></div></div>
      <div class="gcards">${list.map((g) => {
        const [t, d] = pick(L, g);
        const text = (t + ' ' + d + ' ' + g.steps.map((s) => pick(L, s).join(' ')).join(' ')).toLowerCase();
        return `<button class="gcard ${done.has(g.id) ? 'done' : ''}" data-gact="open" data-id="${g.id}" data-text="${esc(text)}">
          <span class="ck">${aico('check', 13)}</span>
          <b>${esc(t)}</b><span class="d">${esc(d)}</span>
          <span class="meta"><span>${g.steps.length} ${T('steps', 'hakbang')} · ${g.mins} min</span>${g.acct ? ACCT_TAG() : ROLE_TAG(g)}</span>
        </button>`;
      }).join('')}</div></section>`;
  }).join('');
  const faq = FAQ.map((f, i) => { const [q, a] = pick(L, f); return `<div class="qa" data-text="${esc((q + ' ' + a).toLowerCase())}"><h3><button class="qa-q" id="kqq-${i}" aria-expanded="false" aria-controls="kqa-${i}"><span>${esc(q)}</span><span class="qa-i" aria-hidden="true"></span></button></h3><div class="qa-a" id="kqa-${i}" role="region" aria-labelledby="kqq-${i}"><div><p>${esc(a)}</p></div></div></div>`; }).join('');
  return `<section class="khero">
    <h2>${T('Learn Kahera in a few minutes.', 'Matutunan ang Kahera sa ilang minuto lang.')}</h2>
    <p class="klede">${T('Short, step-by-step lessons. Tap a lesson to follow along on the phone, or let Kahera point at the real buttons.', 'Maiikling aralin. Pumili ng aralin at sundan sa phone, o hayaang ituro ng Kahera ang totoong mga button.')}</p>
    <div class="khero-a">
      <button class="btn primary lg" data-gact="tour" data-id="tour">${aico('play', 18)}${T('Take the 1-minute tour', 'Subukan ang 1-minutong tour')}</button>
      <div class="searchbar khq">${aico('search', 18)}<input id="khq" type="search" placeholder="${T('Search the guide: utang, sukli, GCash…', 'Hanapin sa gabay: utang, sukli, GCash…')}" autocomplete="off" aria-label="${T('Search the guide', 'Hanapin sa gabay')}"></div>
    </div>
    <div class="prog"><div class="bar"><span style="width:${gs.length ? Math.round((nDone / gs.length) * 100) : 0}%"></span></div><small>${T(`${nDone} of ${gs.length} lessons done`, `${nDone} sa ${gs.length} aralin ang tapos`)}</small></div>
  </section>
  <p class="none khq-none" hidden>${T('No lesson matches that. Try another word.', 'Walang tugmang aralin. Subukan ang ibang salita.')}</p>
  ${topics}
  <section class="topic" id="kt-faq"><div class="topic-h"><span class="tico">${aico('help', 20)}</span><div><h2>${T('Common questions', 'Mga madalas itanong')}</h2><p>${T('Quick answers to what store owners ask us most.', 'Mabilis na sagot sa madalas itanong ng mga may-ari.')}</p></div></div>
    <div class="gfaq">${faq}</div></section>
  <p class="kshare"><a href="/guide.html" target="_blank" rel="noopener">${aico('ext', 16)}${T('Open the full guide to share', 'Buksan ang buong gabay na maibabahagi')}</a></p>`;
}

function helpLesson(gs) {
  const L = lang(), g = gs.find((x) => x.id === hl.gid);
  const [t, d] = pick(L, g);
  const tp = TOPICS.find((x) => x.id === g.topic);
  const nx = gs[gs.indexOf(g) + 1];
  return `<div class="lesson">
    <button class="backlink" data-gact="home">${aico('back', 16)}${T('All lessons', 'Lahat ng aralin')}</button>
    <div class="l-grid">
      <div class="l-phone">${phone(g.steps[0].art, g.steps[0].hl)}</div>
      <div class="l-text">
        <p class="keb">${esc(pick(L, tp)[0])} · ${g.mins} min</p>
        <h2>${esc(t)}</h2><p class="klede">${esc(d)}</p>
        ${g.acct ? `<p class="kacct">${T('This needs a registered store. The demo store has no account, so you can read the steps here and try it after you register.', 'Kailangan ito ng naka-register na tindahan. Walang account ang demo store, kaya basahin muna ang mga hakbang dito at subukan pagka-register.')}</p>` : ''}
        ${canTour(g) ? `<button class="btn ghost kshow" data-gact="tour" data-id="${g.id}">${aico('play', 16)}${T('Show me in the app', 'Ipakita sa app')}</button>` : ''}
        <ol class="l-steps">${g.steps.map((s, k) => { const [st, sb] = pick(L, s); return `<li data-k="${k}"><button class="l-step" data-gact="step" data-k="${k}" aria-expanded="false"><span class="n num">${k + 1}</span><span class="tt"><b>${esc(st)}</b><span>${esc(sb)}</span></span></button></li>`; }).join('')}</ol>
        <div class="l-nav"><button class="btn ghost" data-gact="move" data-d="-1">${aico('back', 16)}${T('Back', 'Bumalik')}</button><span class="num l-count"></span><button class="btn primary" data-gact="move" data-d="1"></button></div>
        <div class="l-end" hidden><div class="ring">${aico('check', 22)}</div><div><b>${T('Lesson done!', 'Tapos ang aralin!')}</b><span>${T('Try it now in Kahera, or keep learning.', 'Subukan na sa Kahera, o magpatuloy.')}</span></div>
          ${nx ? `<button class="btn primary" data-gact="open" data-id="${nx.id}">${T('Next', 'Susunod')}: ${esc(pick(L, nx)[0])}${aico('chev', 16)}</button>` : `<button class="btn primary" data-gact="home">${T('Back to all lessons', 'Bumalik sa lahat ng aralin')}</button>`}</div>
      </div>
    </div>
  </div>`;
}

function paintHelpStep() {
  const g = helpGuides().find((x) => x.id === hl.gid), root = document.querySelector('.khelp .lesson');
  if (!g || !root) return;
  const s = g.steps[hl.i], last = hl.i === g.steps.length - 1, ph = root.querySelector('.l-phone');
  let cur = ph.querySelector('.phone');
  if (!cur || cur.dataset.art !== String(s.art)) {
    ph.innerHTML = phone(s.art, s.hl);
    cur = ph.querySelector('.phone');
    cur.dataset.art = String(s.art);
  }
  lightUp(cur, s.hl);
  root.querySelectorAll('.l-steps li').forEach((li, k) => {
    li.classList.toggle('on', k === hl.i);
    li.classList.toggle('was', k < hl.i);
    li.querySelector('button').setAttribute('aria-expanded', String(k === hl.i));
  });
  root.querySelector('.l-count').textContent = `${hl.i + 1} / ${g.steps.length}`;
  root.querySelector('[data-d="-1"]').disabled = hl.i === 0;
  root.querySelector('[data-d="1"]').innerHTML = last ? `${T('Finish', 'Tapusin')}${aico('check', 16)}` : `${T('Next', 'Susunod')}${aico('chev', 16)}`;
}

function helpMove(d) {
  const g = helpGuides().find((x) => x.id === hl.gid), root = document.querySelector('.khelp .lesson');
  if (!g || !root) return;
  if (d > 0 && hl.i === g.steps.length - 1) {
    markDone(g.id);
    root.querySelector('.l-end').hidden = false;
    root.querySelector('.l-nav').hidden = true;
    root.querySelector('.l-end .btn')?.focus({ preventScroll: true });
    return;
  }
  hl.i = Math.max(0, Math.min(g.steps.length - 1, hl.i + d));
  paintHelpStep();
}

function openHelp(gid) {
  hl.gid = gid;
  hl.i = 0;
  refreshHelp();
  document.querySelector('.khelp')?.scrollIntoView({ block: 'start' });
  scrollTo(0, 0);
}

function filterHelp(q) {
  q = q.trim().toLowerCase();
  let any = false;
  document.querySelectorAll('.khelp .topic').forEach((sec) => {
    let n = 0;
    sec.querySelectorAll('.gcard,.qa').forEach((d) => {
      const hit = !q || q.split(/\s+/).every((w) => d.dataset.text.includes(w));
      d.hidden = !hit;
      if (hit) n++;
    });
    sec.hidden = !n;
    any = any || n > 0;
  });
  const none = document.querySelector('.khq-none');
  none && (none.hidden = any);
}

// ---------------------------------------------------------------- Tour
let tour = null;
export { HAND } from './guide-art.js';
import { HAND } from './guide-art.js';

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

// Settings is a menu of pages: open the one a step talks about.
function goSettings(sec) {
  const open = document.querySelector('.kset-page');
  if (open && open.dataset.sec === sec) return;
  open && document.querySelector('.kset-back')?.click();
  sec && document.querySelector(`[data-act="setSec"][data-k="${sec}"]`)?.click();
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
  s.sec != null && goSettings(s.sec);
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
    if (g.id !== 'tour' || hl.gid) ((hl.gid = g.id), (hl.i = 0));
    document.querySelector('.khelp') ? refreshHelp() : goTab('help');
  } else prevFocus && prevFocus.isConnected && prevFocus.focus?.({ preventScroll: true });
}

function refreshHelp() {
  const t = document.getElementById('tab');
  if (!t || !document.querySelector('.khelp')) return;
  t.innerHTML = helpView(ctxNow);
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
  else if (a === 'open') openHelp(b.dataset.id);
  else if (a === 'home') ((hl.gid = null), refreshHelp(), scrollTo(0, 0));
  else if (a === 'step') {
    hl.i = +b.dataset.k;
    const r = document.querySelector('.khelp .lesson');
    r && ((r.querySelector('.l-end').hidden = true), (r.querySelector('.l-nav').hidden = false));
    paintHelpStep();
  } else if (a === 'move') helpMove(+b.dataset.d);
  else if (a === 'welcomeGo' || a === 'welcomeNo') {
    document.querySelector('.kwelcome')?.remove();
    a === 'welcomeGo' ? startTour('tour') : toast(T('Guides are in Help any time.', 'Nasa Help ang mga gabay kahit kailan.'));
  }
});
document.addEventListener('click', (e) => {
  const qa = e.target.closest('.khelp .qa-q');
  if (!qa) return;
  const open = qa.getAttribute('aria-expanded') !== 'true';
  qa.setAttribute('aria-expanded', String(open));
  qa.closest('.qa').classList.toggle('open', open);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'khq') filterHelp(e.target.value);
});
document.addEventListener('keydown', (e) => {
  if (!hl.gid || tour || !document.querySelector('.khelp .lesson') || e.target.matches('input,textarea,select')) return;
  if (e.key === 'ArrowRight') helpMove(1);
  else if (e.key === 'ArrowLeft') helpMove(-1);
});
