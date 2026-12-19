// Public, shareable Kahera guide (guide.html). Same content as the in-app
// Help tab; each step lights up part of a drawn phone screen.
import './guide-shared.css'; // before guide-page.css, so the page's media queries win
import './guide-page.css';
import { TOPICS as ALL_TOPICS, GUIDES as ALL_GUIDES, FAQ as OWNER_FAQ, AGENT_FAQ, pick } from './guide-content.js';

// Two pages share this code: guide.html (owners and staff) and agent-guide.html
// (Kahera's sales agents). Each shows only its own lessons and questions.
const AGENT_PAGE = document.body.dataset.audience === 'agent';
const TOPICS = ALL_TOPICS.filter((tp) => (tp.id === 'agent') === AGENT_PAGE);
const GUIDES = ALL_GUIDES.filter((g) => (g.topic === 'agent') === AGENT_PAGE);
const FAQ = AGENT_PAGE ? AGENT_FAQ : OWNER_FAQ;
import { doneSet, markDone } from './guide.js';
import { ico, TOPIC_ICO, phone, lightUp } from './guide-art.js';
import { startUpdates } from './update-bar.js';

startUpdates();

let L = (localStorage.getItem('suki:lang') || 'tl') === 'tl' ? 'tl' : 'en';
const T = (en, tl) => (L === 'tl' ? tl : en);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (q) => document.querySelector(q);


// ---------------------------------------------------------------- Views
const state = { gid: null, i: 0, q: '' };

function render() {
  const sb = document.querySelector('.gp-search');
  sb && !sb.closest('.gp-top') && $('.gp-top').insertBefore(sb, $('#gsbtn'));
  document.documentElement.lang = L === 'tl' ? 'fil' : 'en';
  document.title = AGENT_PAGE ? T('Kahera agent guide', 'Gabay para sa Kahera agent') : T('Kahera Guide: how to use Kahera', 'Gabay sa Kahera: paano gamitin ang Kahera');
  $('#lang').innerHTML = `<span class="${L === 'tl' ? 'on' : ''}">TL</span><span class="${L === 'en' ? 'on' : ''}">EN</span>`;
  $('#lang').setAttribute('aria-label', T('Lumipat sa Tagalog', 'Switch to English'));
  $('#open').innerHTML = `${T('Register store', 'Mag-rehistro')}${ico('arw', 16)}`;
  $('#signin').textContent = T('Sign in', 'Mag-sign in');
  $('#signin-i').innerHTML = ico('user', 20);
  $('#signin-i').setAttribute('aria-label', T('Sign in', 'Mag-sign in'));
  const LK = { why: T('Why Kahera', 'Bakit Kahera'), how: T('How it works', 'Paano ito gumagana'), guide: T('Guide', 'Gabay'), pricing: T('Pricing', 'Presyo') };
  document.querySelectorAll('.gp-links [data-l]').forEach((a) => (a.textContent = LK[a.dataset.l]));
  $('#gs').placeholder = T('Search the guide', 'Hanapin sa gabay');
  $('#gs').setAttribute('aria-label', T('Search the guide', 'Hanapin sa gabay'));
  $('#gsbtn').setAttribute('aria-label', T('Search', 'Hanapin'));
  $('#gs').value && search($('#gs').value);
  $('#tocbtn').innerHTML = `${ico('list', 18)}<span>${T('Contents', 'Nilalaman')}</span>`;
  $('#sitemenu').innerHTML = ico('menu', 20);
  $('#sitemenu').setAttribute('aria-label', T('Menu', 'Menu'));
  $('#gpback').innerHTML = state.gid ? `${ico('back', 16)}${T('All lessons', 'Lahat ng aralin')}` : `<b>${AGENT_PAGE ? T('Agent guide', 'Gabay ng agent') : T('Guide', 'Gabay')}</b>`;
  $('#open').hidden = AGENT_PAGE;
  $('#gpback').classList.toggle('is-title', !state.gid);
  $('.gp-sheet-card').innerHTML = siteSheet();
  // The agent guide is 4 lessons: no table of contents, the lessons get the full width.
  $('#main').innerHTML = AGENT_PAGE
    ? `<div class="gp-layout gp-solo"><div class="gp-content">${state.gid ? lesson() : home()}</div></div>`
    : `<div class="gp-layout"><aside class="toc" id="toc" aria-label="${T('Table of contents', 'Talaan ng nilalaman')}">${toc()}</aside><div class="toc-scrim" data-toc="close"></div><div class="gp-content">${state.gid ? lesson() : home()}</div></div>`;
  $('#tocbtn').hidden = AGENT_PAGE;
  if (state.gid) paintStep(false);
  else {
    const cp = document.querySelector('.cta .phone');
    cp && requestAnimationFrame(() => lightUp(cp, 'charge'));
  }
  spy();
  placeSearch();
}

// One search box: it lives on the guide home, under the title. (The header has none.)
function placeSearch() {
  const slot = document.querySelector('.hero-search');
  if (!slot) return;
  const sb = document.querySelector('.gp-search');
  slot.replaceWith(sb);
  $('#gs').placeholder = AGENT_PAGE ? T('Search: withdraw, code, Yearly…', 'Hanapin: withdraw, code, Yearly…') : T('Search the guide: utang, sukli, GCash…', 'Hanapin sa gabay: utang, sukli, GCash…');
}


// Site menu (the same ☰ as the rest of Kahera's public pages). Lesson contents have their own labeled button.
function siteSheet() {
  const row = (href, label, cur) => `<a class="gp-sheet-li" href="${href}" ${cur ? 'aria-current="page" data-sheet="close"' : ''}><b>${label}</b>${ico('arw', 16)}</a>`;
  return `<div class="gp-sheet-h"><h3 id="sitesheet-h">${T('Menu', 'Menu')}</h3><button class="iconbtn" data-sheet="close" aria-label="${T('Close', 'Isara')}">${ico('x', 18)}</button></div>
  <nav class="gp-sheet-list">${row('/#why', T('Why Kahera', 'Bakit Kahera'))}${row('/#how', T('How it works', 'Paano ito gumagana'))}${row('#', T('Guide', 'Gabay'), true)}${row('/#pricing', T('Pricing', 'Presyo'))}</nav>
  <div class="gp-sheet-foot"><a class="btn ghost" href="/#signin">${T('Sign in', 'Mag-sign in')}</a><a class="btn primary" href="/#register">${T('Register store', 'Mag-rehistro')}</a></div>`;
}
function sheetOpen(on) {
  $('#sitesheet').hidden = !on;
  document.body.classList.toggle('sheet-open', on);
  $('#sitemenu').setAttribute('aria-expanded', String(on));
  if (on) $('.gp-sheet-card .iconbtn').focus();
  else $('#sitemenu').focus();
}

// Left-hand table of contents: every topic and its lessons.
function toc() {
  const done = doneSet();
  const n = GUIDES.filter((g) => done.has(g.id)).length;
  return `<div class="toc-h"><b>${T('Contents', 'Nilalaman')}</b><button class="iconbtn toc-x" data-toc="close" aria-label="${T('Close', 'Isara')}">${ico('x', 18)}</button></div>
  <a class="toc-home ${state.gid ? '' : 'on'}" href="#">${ico('store', 16)}${T('Guide home', 'Simula ng gabay')}</a>
  ${TOPICS.map((tp) => {
    const gs = GUIDES.filter((g) => g.topic === tp.id);
    const open = !state.gid || gs.some((g) => g.id === state.gid);
    return `<div class="toc-sec" data-topic="${tp.id}"><a class="toc-t" href="#t-${tp.id}">${ico(TOPIC_ICO[tp.id], 16)}<span>${esc(pick(L, tp)[0])}</span></a>
    <ol class="toc-l">${gs.map((g) => `<li><a href="#${g.id}" class="${g.id === state.gid ? 'on' : ''} ${done.has(g.id) ? 'done' : ''}" ${g.id === state.gid ? 'aria-current="page"' : ''}><span class="toc-ck">${ico('check', 11)}</span><span>${esc(pick(L, g)[0])}</span></a></li>`).join('')}</ol></div>`;
  }).join('')}
  <a class="toc-t toc-faq" href="#faq">${ico('help', 16)}<span>${T('Common questions', 'Mga madalas itanong')}</span></a>
  <div class="toc-prog"><div class="bar"><span style="width:${Math.round((n / GUIDES.length) * 100)}%"></span></div><small class="num">${n}/${GUIDES.length} ${T('done', 'tapos')}</small></div>`;
}
function refreshToc() {
  const el = $('#toc');
  el && (el.innerHTML = toc());
}
function tocOpen(on) {
  document.body.classList.toggle('toc-open', on);
  $('#tocbtn').setAttribute('aria-expanded', String(on));
  if (on) {
    const cur = document.querySelector('#toc a.on');
    cur && cur.scrollIntoView({ block: 'center' });
  }
}
// On the home page, light up the topic being read.
let spyObs;
function spy() {
  spyObs && spyObs.disconnect();
  if (state.gid || !('IntersectionObserver' in window)) return;
  spyObs = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      const id = e.target.id.replace(/^t-/, '');
      document.querySelectorAll('#toc .toc-sec, #toc .toc-faq').forEach((x) => x.classList.toggle('cur', x.dataset.topic === id || (id === 'faq' && x.classList.contains('toc-faq'))));
    });
  }, { rootMargin: '-35% 0px -60% 0px' });
  document.querySelectorAll('.topic').forEach((t) => spyObs.observe(t));
}

function home() {
  const done = doneSet();
  const n = GUIDES.filter((g) => done.has(g.id)).length;
  return `<section class="hero">
    ${AGENT_PAGE ? `<p class="eyebrow">${T('Kahera agent guide', 'Gabay para sa Kahera agent')}</p>
    <h1>${T('Sign up stores. Earn on every payment.', 'Mag-sign up ng tindahan. Kumita sa bawat bayad.')}</h1>
    <p class="lede">${T('Help sari-sari stores start with Kahera and get ₱100 when a store makes its first monthly payment, then a share of each payment after. No joining fee. Apply here and get your agent code at once.', 'Tulungan ang mga sari-sari store na magsimula sa Kahera. May ₱100 ka kapag nagbayad ang tindahan ng unang buwanang plan, at may bahagi ka sa bawat bayad pagkatapos. Walang joining fee. Mag-apply dito at kunin agad ang agent code mo.')}</p>
    <div class="hero-a">
      <a class="btn primary lg" href="/#agent">${ico('user', 18)}${T('Become an agent', 'Maging agent')}</a>
      <button class="btn ghost lg" style="color:var(--ink)" data-go="agent-earn">${ico('play', 18)}${T('How agents earn', 'Paano kumikita ang agent')}</button>
      <a class="btn ghost lg" style="color:var(--ink)" href="/#signin">${T('Already an agent? Sign in', 'Agent ka na? Mag-sign in')}</a>` : `<p class="eyebrow">${T('Kahera Guide', 'Gabay sa Kahera')}</p>
    <h1>${T('Learn your store system in a few minutes.', 'Matutunan ang Kahera sa ilang minuto lang.')}</h1>
    <p class="lede">${T('Short, step-by-step lessons for owners and cashiers of sari-sari stores. Tap a lesson and follow along on the phone.', 'Maiikling aralin para sa may-ari at kahera ng sari-sari store. Pumili ng aralin at sundan sa phone.')}</p>
    <div class="hero-a">
      <button class="btn primary lg" data-go="tour">${ico('play', 18)}${T('Start with the quick tour', 'Magsimula sa mabilis na tour')}</button>`}
      ${AGENT_PAGE ? '' : `<button class="hero-search" data-focus-search>${ico('search', 18)}<span>${T('Search the guide: utang, sukli, GCash…', 'Hanapin sa gabay: utang, sukli, GCash…')}</span><kbd>/</kbd></button>`}
    </div>
  </section>
  <nav class="topics" aria-label="${T('Topics', 'Mga paksa')}">${TOPICS.map((tp) => `<a href="#t-${tp.id}">${ico(TOPIC_ICO[tp.id], 16)}${esc(pick(L, tp)[0])}</a>`).join('')}<a href="#faq">${ico('help', 16)}${T('Questions', 'Mga tanong')}</a></nav>
  <div class="prog home-prog"><div class="bar"><span style="width:${Math.round((n / GUIDES.length) * 100)}%"></span></div><small>${T(`${n} of ${GUIDES.length} lessons done`, `${n} sa ${GUIDES.length} aralin ang tapos`)}</small></div>
  <p class="none" hidden>${T('No lesson matches that. Try another word.', 'Walang tugmang aralin. Subukan ang ibang salita.')}</p>
  ${TOPICS.map((tp) => {
    const [tt, td] = pick(L, tp);
    const gs = GUIDES.filter((g) => g.topic === tp.id);
    return `<section class="topic" id="t-${tp.id}"><div class="topic-h"><span class="tico">${ico(TOPIC_ICO[tp.id], 20)}</span><div><h2>${esc(tt)}</h2><p>${esc(td)}</p></div></div>
      <div class="gcards">${gs.map((g) => {
        const [t, d] = pick(L, g);
        const text = (t + ' ' + d + ' ' + g.steps.map((s) => pick(L, s).join(' ')).join(' ')).toLowerCase();
        return `<a class="gcard ${done.has(g.id) ? 'done' : ''}" href="#${g.id}" data-text="${esc(text)}">
          <span class="ck">${ico('check', 13)}</span>
          <b>${esc(t)}</b><span class="d">${esc(d)}</span>
          <span class="meta"><span>${g.steps.length} ${T('steps', 'hakbang')} · ${g.mins} min</span>${!AGENT_PAGE && g.who && !g.who.includes('cashier') ? `<span class="tag">${g.who[0] === 'agent' ? T('Agent', 'Agent') : g.who.length === 1 ? T('Owner', 'May-ari') : T('Owner & manager', 'May-ari at manager')}</span>` : ''}</span>
        </a>`;
      }).join('')}</div></section>`;
  }).join('')}
  <section class="topic" id="faq"><div class="topic-h"><span class="tico">${ico('help', 20)}</span><div><h2>${T('Common questions', 'Mga madalas itanong')}</h2><p>${AGENT_PAGE ? T('Quick answers to what agents ask us most.', 'Mabilis na sagot sa madalas itanong ng mga agent.') : T('Quick answers to what store owners ask us most.', 'Mabilis na sagot sa madalas itanong ng mga may-ari.')}</p></div></div>
    <div class="gfaq">${FAQ.map((f, i) => { const [q, a] = pick(L, f); return `<div class="qa" data-text="${esc((q + ' ' + a).toLowerCase())}"><h3><button class="qa-q" id="qq-${i}" aria-expanded="false" aria-controls="qa-${i}"><span>${esc(q)}</span><span class="qa-i" aria-hidden="true"></span></button></h3><div class="qa-a" id="qa-${i}" role="region" aria-labelledby="qq-${i}"><div><p>${esc(a)}</p></div></div></div>`; }).join('')}</div></section>
  ${cta()}`;
}

function cta() {
  const card = (cls, icon, b, sm) => `<div class="cta-card ${cls}"><span class="cc-i">${ico(icon, 16)}</span><span><b>${b}</b><small>${sm}</small></span></div>`;
  return `<section class="cta">
    <div class="cta-copy">
      ${AGENT_PAGE ? `<p class="cta-eb">${T('Before your next visit', 'Bago ang susunod mong bisita')}</p>
      <h2>${T('Practise your pitch on the demo store.', 'Mag-practice gamit ang demo store.')}</h2>
      <p>${T('Show owners a real sale, sukli and utang on your own phone. The demo store already has paninda, and nothing you do there touches a real store.', 'Ipakita sa may-ari ang totoong benta, sukli at utang sa sarili mong phone. May paninda na ang demo store, at walang epekto sa totoong tindahan ang gagawin mo roon.')}</p>` : `<p class="cta-eb">${T('Free to try', 'Libreng subukan')}</p>
      <h2>${T('Run your tindahan the easy way.', 'Patakbuhin ang tindahan nang madali.')}</h2>
      <p>${T('Play with the demo store first. It already has paninda, sales and utang, and nothing you do there touches a real store.', 'Subukan muna ang demo store. May paninda, benta at utang na ito, at walang epekto sa totoong tindahan ang gagawin mo roon.')}</p>`}
      <div class="cta-a"><a class="cta-btn" href="/">${T('Try the demo store', 'Subukan ang demo store')}${ico('chev', 18)}</a>${AGENT_PAGE ? `<a class="cta-link" href="/#agent">${T('Become an agent', 'Maging agent')}</a>` : `<a class="cta-link" href="/">${T('Register your store', 'I-register ang tindahan')}</a>`}</div>
      <ul class="cta-pts">${[T('Free trial', 'Libreng trial'), T('Works without internet', 'Gumagana kahit walang internet'), T('Tagalog and English', 'Tagalog at English')].map((x) => `<li>${ico('check', 14)}${x}</li>`).join('')}</ul>
    </div>
    <div class="cta-art" aria-hidden="true">
      <div class="cta-phone">${phone('pay', 'charge')}</div>
      ${card('c1', 'check', T('Sale complete', 'Tapos ang benta'), T('Sukli ₱44.00', 'Sukli ₱44.00'))}
      ${card('c2', 'users', T('Aling Rosa paid', 'Nagbayad si Aling Rosa'), T('₱100 utang, ₱140 left', '₱100 sa utang, ₱140 na lang'))}
      ${card('c3 warn', 'box', 'Tide Powder 66g', T('3 left. Time to restock', '3 na lang. Mag-restock na'))}
    </div>
  </section>`;
}

function lesson() {
  const g = GUIDES.find((x) => x.id === state.gid);
  const [t, d] = pick(L, g);
  const tp = TOPICS.find((x) => x.id === g.topic);
  const idx = GUIDES.indexOf(g), nx = GUIDES[idx + 1];
  return `<div class="lesson">
    <a class="backlink" href="#">${ico('back', 16)}${T('All lessons', 'Lahat ng aralin')}</a>
    <div class="l-grid">
      <div class="l-cap" aria-live="polite"></div>
      <div class="l-phone">${phone(g.steps[0].art, g.steps[0].hl)}</div>
      <div class="l-text">
        <p class="eyebrow">${esc(pick(L, tp)[0])} · ${g.mins} min</p>
        <h1>${esc(t)}</h1><p class="lede">${esc(d)}</p>
        <ol class="l-steps">${g.steps.map((s, k) => { const [st, sb] = pick(L, s); return `<li data-k="${k}"><button class="l-step" data-step="${k}" aria-expanded="false"><span class="n num">${k + 1}</span><span class="tt"><b>${esc(st)}</b><span>${esc(sb)}</span></span></button></li>`; }).join('')}</ol>
        <div class="l-nav"><button class="btn ghost" data-move="-1">${ico('back', 16)}${T('Back', 'Bumalik')}</button><span class="num l-count"></span><button class="btn primary" data-move="1"></button></div>
        <div class="l-end" hidden><div class="ring">${ico('check', 22)}</div><div><b>${T('Lesson done!', 'Tapos ang aralin!')}</b><span>${T('Try it now in Kahera, or keep learning.', 'Subukan na sa Kahera, o magpatuloy.')}</span></div>
          ${nx ? `<a class="btn primary" href="#${nx.id}">${T('Next', 'Susunod')}: ${esc(pick(L, nx)[0])}${ico('chev', 16)}</a>` : `<a class="btn primary" href="#">${T('Back to all lessons', 'Bumalik sa lahat ng aralin')}</a>`}</div>
        ${g.noTour ? '' : `<p class="hint">${T('Inside Kahera, open Help and tap "Show me in the app" on this lesson. Kahera will point at the real buttons.', 'Sa loob ng Kahera, buksan ang Help at pindutin ang "Ipakita sa app" sa araling ito. Ituturo ng Kahera ang totoong mga button.')}</p>`}
      </div>
    </div>
  </div>`;
}

// On phones the lesson phone is as big as fits between the step caption and the Back/Next bar.
function fitPhone() {
  const ph = $('.l-phone');
  if (!ph) return;
  if (innerWidth >= 900) return ph.style.removeProperty('--ps');
  const room = innerHeight - $('.gp-top').offsetHeight - ($('.l-nav').offsetHeight || 70) - $('.l-cap').offsetHeight - 106;
  ph.style.setProperty('--ps', Math.max(0.5, Math.min(1, room / 600, (innerWidth - 36) / 322)).toFixed(3));
}
addEventListener('resize', () => state.gid && fitPhone());

function paintStep(scroll = true) {
  const g = GUIDES.find((x) => x.id === state.gid);
  const s = g.steps[state.i], last = state.i === g.steps.length - 1;
  const ph = $('.l-phone');
  const cur = ph.querySelector('.phone');
  if (!cur || cur.dataset.art !== s.art) {
    ph.innerHTML = phone(s.art, s.hl);
    ph.querySelector('.phone').dataset.art = s.art;
  }
  lightUp(ph.querySelector('.phone'), s.hl);
  document.querySelectorAll('.l-steps li').forEach((li, k) => {
    li.classList.toggle('on', k === state.i);
    li.classList.toggle('was', k < state.i);
    li.querySelector('button').setAttribute('aria-expanded', String(k === state.i));
  });
  $('.l-count').textContent = `${state.i + 1} / ${g.steps.length}`;
  $('[data-move="-1"]').disabled = state.i === 0;
  $('[data-move="1"]').innerHTML = last ? `${T('Finish', 'Tapusin')}${ico('check', 16)}` : `${T('Next', 'Susunod')}${ico('chev', 16)}`;
  const [ct, cb] = pick(L, s);
  $('.l-cap').innerHTML = `<span class="n num">${state.i + 1}</span><span class="tt"><b>${esc(ct)}</b><span>${esc(cb)}</span></span>`;
  fitPhone();
  if (scroll && innerWidth < 900) {
    // On phones, keep the picture in view: the step's caption sits right above it.
    const top = $('.l-cap').getBoundingClientRect().top + scrollY - $('.gp-top').offsetHeight - 10;
    scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
}

function move(d) {
  const g = GUIDES.find((x) => x.id === state.gid);
  const n = state.i + d;
  if (n >= g.steps.length) {
    markDone(g.id);
    refreshToc();
    $('.l-end').hidden = false;
    $('.l-nav').hidden = true;
    $('.l-end .btn').focus();
    return;
  }
  if (n < 0) return;
  state.i = n;
  paintStep();
}

function filter() {
  const q = state.q.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
  let any = false;
  document.querySelectorAll('.topic').forEach((sec) => {
    let n = 0;
    sec.querySelectorAll('[data-text]').forEach((c) => {
      const hit = words.every((w) => c.dataset.text.includes(w));
      c.hidden = !hit;
      hit && n++;
    });
    sec.hidden = !n;
    any = any || n > 0;
  });
  $('.none').hidden = any;
  $('.topics').hidden = !!q;
}

// ---------------------------------------------------------------- Search (top bar)
// Searches English and Tagalog at once; shows lessons, steps and questions.
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const INDEX = [];
GUIDES.forEach((g) => {
  INDEX.push({ kind: 'lesson', g, step: null, text: norm([g.en, g.tl].flat().join(' ')), w: 3 });
  g.steps.forEach((st, k) => INDEX.push({ kind: 'step', g, step: k, text: norm([st.en, st.tl].flat().join(' ')), w: 1 }));
});
FAQ.forEach((f, k) => INDEX.push({ kind: 'faq', k, text: norm([f.en, f.tl].flat().join(' ')), w: 2 }));
let hits = [], act = -1;

function mark(text, words) {
  let out = esc(text);
  words.forEach((w) => {
    if (w.length < 2) return;
    out = out.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<mark>$1</mark>');
  });
  return out;
}
function snippet(text, words) {
  const n = norm(text), i = Math.max(0, ...words.map((w) => n.indexOf(w)));
  // Start at a word boundary a little before the match.
  const a = i < 50 ? 0 : text.lastIndexOf(' ', i - 25) + 1;
  let b = Math.min(text.length, a + 120);
  b < text.length && (b = text.lastIndexOf(' ', b) > a ? text.lastIndexOf(' ', b) : b);
  return (a ? '…' : '') + text.slice(a, b) + (b < text.length ? '…' : '');
}
function search(q) {
  const box = $('#gs-list'), input = $('#gs');
  const words = norm(q).trim().split(/\s+/).filter(Boolean);
  act = -1;
  if (!words.length) return closeSearch(false);
  const seen = new Set();
  hits = INDEX.filter((x) => words.every((w) => x.text.includes(w)))
    .map((x) => ({ ...x, score: x.w * 10 + (x.kind !== 'faq' && words.some((w) => norm(pick(L, x.step == null ? x.g : x.g.steps[x.step])[0]).includes(w)) ? 5 : 0) }))
    .sort((a, b) => b.score - a.score)
    .filter((x) => {
      // one row per lesson: its title match, or its best step
      const key = x.kind === 'faq' ? 'f' + x.k : x.g.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
  box.innerHTML = hits.length
    ? hits.map((x, i) => {
        if (x.kind === 'faq') {
          const [fq, fa] = pick(L, FAQ[x.k]);
          return `<li role="option" id="gs-${i}" data-hit="${i}"><span class="gs-i">${ico('help', 16)}</span><span class="gs-t"><b>${mark(fq, words)}</b><small>${mark(snippet(fa, words), words)}</small></span><span class="gs-k">${T('Question', 'Tanong')}</span></li>`;
        }
        const [t] = pick(L, x.g), st = x.step != null ? pick(L, x.g.steps[x.step]) : null;
        const sub = st ? `${T('Step', 'Hakbang')} ${x.step + 1}: ${st[0]}. ${snippet(st[1], words)}` : pick(L, x.g)[1];
        return `<li role="option" id="gs-${i}" data-hit="${i}"><span class="gs-i">${ico(TOPIC_ICO[x.g.topic], 16)}</span><span class="gs-t"><b>${mark(t, words)}</b><small>${mark(sub, words)}</small></span><span class="gs-k">${esc(pick(L, TOPICS.find((tp) => tp.id === x.g.topic))[0])}</span></li>`;
      }).join('')
    : `<li class="gs-none">${T('Nothing found. Try another word, like "utang" or "sukli".', 'Walang nahanap. Subukan ang ibang salita, gaya ng "utang" o "sukli".')}</li>`;
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  input.removeAttribute('aria-activedescendant');
}
function closeSearch(clear) {
  const box = $('#gs-list'), input = $('#gs');
  box.hidden = true;
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
  if (clear) input.value = '';
}
function moveHit(d) {
  const items = document.querySelectorAll('#gs-list [data-hit]');
  if (!items.length) return;
  act = (act + d + items.length) % items.length;
  items.forEach((el, i) => el.classList.toggle('act', i === act));
  items[act].scrollIntoView({ block: 'nearest' });
  $('#gs').setAttribute('aria-activedescendant', items[act].id);
}
function openHit(i) {
  const x = hits[i];
  if (!x) return;
  closeSearch(true);
  $('#gs').blur();
  document.body.classList.remove('search-open');
  if (x.kind === 'faq') {
    const go = () => {
      const qa = document.querySelectorAll('.qa')[x.k];
      if (!qa) return;
      qa.classList.add('open');
      qa.querySelector('.qa-q').setAttribute('aria-expanded', 'true');
      qa.scrollIntoView({ block: 'center' });
    };
    if (state.gid || !$('.qa')) ((location.hash = 'faq'), setTimeout(go, 50));
    else go();
    return;
  }
  if (state.gid === x.g.id) {
    state.i = x.step || 0;
    $('.l-end').hidden = true;
    $('.l-nav').hidden = false;
    paintStep();
    return;
  }
  state.jump = x.step;
  location.hash = x.g.id;
}

function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  const g = GUIDES.find((x) => x.id === h);
  const was = state.gid;
  state.gid = g ? g.id : null;
  state.i = g && state.jump != null ? Math.min(state.jump, g.steps.length - 1) : 0;
  state.jump = null;
  if (!g && h && document.getElementById(h) && !was) return; // in-page topic link
  render();
  if (g) scrollTo(0, 0);
  else if (h && document.getElementById(h)) document.getElementById(h).scrollIntoView();
  else if (was) scrollTo(0, 0);
}

// ---------------------------------------------------------------- Events
addEventListener('hashchange', route);
document.addEventListener('click', (e) => {
  const qa = e.target.closest('.qa-q');
  if (qa) {
    const open = qa.getAttribute('aria-expanded') !== 'true';
    qa.setAttribute('aria-expanded', String(open));
    qa.closest('.qa').classList.toggle('open', open);
    return;
  }
  if (e.target.closest('#sitemenu')) return sheetOpen(true);
  if (e.target.closest('[data-sheet="close"]')) sheetOpen(false);
  if (e.target.closest('#tocbtn')) return tocOpen(!document.body.classList.contains('toc-open'));
  if (e.target.closest('[data-toc="close"]') || e.target.closest('#toc a')) tocOpen(false);
  const t = e.target.closest('[data-go],[data-step],[data-move],#lang');
  if (!t) return;
  if (t.id === 'lang') {
    L = L === 'tl' ? 'en' : 'tl';
    try { localStorage.setItem('suki:lang', L); } catch {}
    const i = state.i;
    render();
    if (state.gid) ((state.i = i), paintStep(false));
  } else if (t.dataset.go) location.hash = t.dataset.go;
  else if (t.dataset.step) ((state.i = +t.dataset.step), ($('.l-end').hidden = true), ($('.l-nav').hidden = false), paintStep());
  else if (t.dataset.move) move(+t.dataset.move);
});
document.addEventListener('click', (e) => {
  const hit = e.target.closest('[data-hit]');
  if (hit) return openHit(+hit.dataset.hit);
  if (e.target.closest('[data-focus-search]')) return focusSearch();
  if (e.target.closest('#gsbtn')) return document.body.classList.contains('search-open') ? (document.body.classList.remove('search-open'), closeSearch(true)) : focusSearch();
  if (!e.target.closest('.gp-search')) closeSearch(false);
});
function focusSearch() {
  if (!document.querySelector('.hero-a .gp-search')) return;
  document.body.classList.add('search-open');
  const i = $('#gs');
  i.focus();
  i.value && search(i.value);
}
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'gs') {
    if (e.key === 'ArrowDown') (e.preventDefault(), moveHit(1));
    else if (e.key === 'ArrowUp') (e.preventDefault(), moveHit(-1));
    else if (e.key === 'Enter') (e.preventDefault(), openHit(act < 0 ? 0 : act));
    else if (e.key === 'Escape') (closeSearch(true), e.target.blur(), document.body.classList.remove('search-open'));
    return;
  }
  if (e.key === '/' && !e.target.matches('input,textarea')) (e.preventDefault(), focusSearch());
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'gs') search(e.target.value);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('sheet-open')) return sheetOpen(false);
  if (e.key === 'Escape' && document.body.classList.contains('toc-open')) return tocOpen(false);
  if (!state.gid || e.target.matches('input,textarea')) return;
  if (e.key === 'ArrowRight') move(1);
  else if (e.key === 'ArrowLeft') move(-1);
});

route();

// Same loading screen as the app: hold it briefly so the logo animation can play, then fade it out.
(function hidePre() {
  const pre = document.getElementById('pre');
  if (!pre) return;
  const min = matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 1600;
  setTimeout(() => {
    pre.classList.add('done');
    setTimeout(() => pre.remove(), 800);
  }, Math.max(0, min - performance.now()));
})();
