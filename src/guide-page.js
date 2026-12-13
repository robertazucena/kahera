// Public, shareable Kahera guide (guide.html). Same content as the in-app
// Help tab; each step lights up part of a drawn phone screen.
import './guide-page.css';
import { TOPICS as ALL_TOPICS, GUIDES as ALL_GUIDES, FAQ as OWNER_FAQ, AGENT_FAQ, pick } from './guide-content.js';

// Two pages share this code: guide.html (owners and staff) and agent-guide.html
// (Kahera's sales agents). Each shows only its own lessons and questions.
const AGENT_PAGE = document.body.dataset.audience === 'agent';
const TOPICS = ALL_TOPICS.filter((tp) => (tp.id === 'agent') === AGENT_PAGE);
const GUIDES = ALL_GUIDES.filter((g) => (g.topic === 'agent') === AGENT_PAGE);
const FAQ = AGENT_PAGE ? AGENT_FAQ : OWNER_FAQ;
import { doneSet, markDone, HAND } from './guide.js';
import { startUpdates } from './update-bar.js';

startUpdates();

let L = (localStorage.getItem('suki:lang') || 'tl') === 'tl' ? 'tl' : 'en';
const T = (en, tl) => (L === 'tl' ? tl : en);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (q) => document.querySelector(q);

const P = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  arw: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  sell: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  chart: '<path d="M4 20V11M10 20V5M16 20v-7M2 20h20"/>',
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  gear: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  wallet: '<path d="M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3"/><circle cx="16" cy="13.5" r="1.2"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M3 9h18v1.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 13v7h14v-7M10 20v-4h4v4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17.3v.2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .6-8 6 6 0 0 0-11.4 1.5A3.3 3.3 0 0 0 7 18z"/>',
  off: '<path d="M7 18h10M3 3l18 18M17.6 10a6 6 0 0 0-8.9-4.3M6.2 11.5A3.3 3.3 0 0 0 7 18"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  mail: '<path d="M3 6h18v12H3z"/><path d="m3 7 9 6 9-6"/>',
};
const ico = (n, s = 18) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
const TOPIC_ICO = { start: 'store', sell: 'sell', utang: 'users', money: 'wallet', settings: 'gear', agent: 'users' };

// ---------------------------------------------------------------- Phone mock screens
// Each returns inner HTML; data-hl marks the parts a step can light up.
const peso = (n) => '₱' + n;
const tile = (n, p, c) => `<div class="m-tile"><i style="background:${c}"></i><b>${n}</b><em>${peso(p)}</em></div>`;
const row = (a, b, extra = '') => `<div class="m-row ${extra}"><span>${a}</span><span>${b}</span></div>`;
const btn = (t, hl, cls = '') => `<div class="m-btn ${cls}" ${hl ? `data-hl="${hl}"` : ''}>${t}</div>`;
const field = (lbl, val, hl) => `<div class="m-field" ${hl ? `data-hl="${hl}"` : ''}><small>${lbl}</small><div>${val}</div></div>`;
const seg = (on, hl = 'method') => `<div class="m-seg" data-hl="${hl}">${['Cash', 'GCash', 'BPI', 'Utang'].map((x) => `<span class="${x === on ? 'on' : ''}">${x}</span>`).join('')}</div>`;

const ART = {
  nav: () => `<div class="m-title"><b>Sell</b></div>
    <div class="m-search">${ico('search', 13)}Search products</div>
    <div class="m-tiles">${tile('Pancit Canton', 18, '#F3C75B')}${tile('Coke Mismo', 20, '#E06B5A')}${tile('Kopiko', 10, '#9C6B4E')}${tile('Eggs', 9, '#F1E3C4')}</div>
    <div class="m-note">${T('Your store at a glance', 'Ang tindahan mo')}</div>`,
  sell: () => `<div class="m-title"><b>Sell</b></div>
    <div class="m-search" data-hl="q">${ico('search', 13)}Search products</div>
    <div class="m-chips" data-hl="q"><span class="on">All</span><span>Drinks</span><span>Noodles</span><span>Snacks</span></div>
    <div class="m-tiles" data-hl="grid">${tile('Pancit Canton', 18, '#F3C75B')}${tile('Coke Mismo', 20, '#E06B5A')}${tile('Kopiko', 10, '#9C6B4E')}${tile('Eggs', 9, '#F1E3C4')}${tile('Bear Brand', 12, '#5E8FD6')}${tile('Skyflakes', 8, '#9EC27E')}</div>
    <div class="m-cartbar" data-hl="cart"><span>Review sale, 3 items</span><b>${peso('56.00')}</b></div>`,
  pay: () => `<div class="m-title"><b>Current sale</b><small>3 items</small></div>
    ${row('Pancit Canton ×2', peso('36.00'))}${row('Coke Mismo ×1', peso('20.00'))}
    <div class="m-total"><span>Total</span><b>${peso('56.00')}</b></div>
    ${seg('Cash')}
    ${field('Cash received', '₱100', 'cash')}
    <div class="m-quick" data-hl="cash"><span>Exact</span><span class="on">₱100</span><span>₱200</span><span>₱500</span></div>
    <div class="m-sukli" data-hl="charge"><span>Sukli</span><b>${peso('44.00')}</b></div>
    ${btn('Charge ₱56.00', 'charge', 'pri')}`,
  qr: () => `<div class="m-title"><b>Current sale</b></div>
    <div class="m-total"><span>Total</span><b>${peso('56.00')}</b></div>
    ${seg('GCash')}
    <div class="m-qr" data-hl="qr">${ico('qr', 34)}<span>Show GCash QR</span></div>
    ${field('Reference no.', '1029 384 756', 'ref')}
    ${btn('Charge ₱56.00', 'charge', 'pri')}`,
  utpick: () => `<div class="m-title"><b>Current sale</b></div>
    <div class="m-total"><span>Total</span><b>${peso('56.00')}</b></div>
    ${seg('Utang')}
    <div class="m-list" data-hl="cust"><div class="m-li sel"><b>Aling Rosa</b><small>Utang now ₱240 · limit ₱500</small></div><div class="m-li"><b>Mang Jun</b><small>${peso(80)}</small></div><div class="m-li add">${ico('plus', 12)}New customer</div></div>
    <div class="m-warn" data-hl="limit">${T('Stays under the ₱500 limit', 'Pasok pa sa ₱500 na limit')}</div>
    ${btn('Charge ₱56.00', 'charge', 'pri')}`,
  products: () => `<div class="m-title" data-hl="tab"><b>Products</b><small>Inventory</small></div>
    <div class="m-btns">${btn(ico('plus', 12) + 'Add product', 'add', 'pri')}${btn('Add common items', 'sample')}</div>
    <div class="m-search">${ico('search', 13)}Search</div>
    <div class="m-table" data-hl="table">
      <div class="m-tr"><b>Pancit Canton</b><span>${peso(18)}</span><span>42</span></div>
      <div class="m-tr"><b>Tide Powder 66g</b><span>${peso(15)}</span><span class="m-low">3 left</span></div>
      <div class="m-tr"><b>Coke Mismo</b><span>${peso(20)}</span><span>24</span></div>
      <div class="m-tr"><b>Kopiko Brown</b><span>${peso(10)}</span><span class="m-low">5 left</span></div>
    </div>`,
  form: () => `<div class="m-title"><b>Add product</b></div>
    <div class="m-photo" data-hl="photo"><i></i><span>Photo · Category: Noodles</span></div>
    ${field('Product name', 'Pancit Canton Original', 'price')}
    <div class="m-2">${field('Selling price', '₱18.00', 'price')}${field('Your cost', '₱14.50', 'price')}</div>
    <div class="m-2">${field('Stock on hand', '48', 'stock')}${field('Warn me at', '10', 'stock')}</div>
    ${btn('Save product', '', 'pri')}`,
  utang: () => `<div class="m-title" data-hl="tab"><b>Utang</b><small>${T('Total owed', 'Kabuuang utang')} ₱1,320</small></div>
    <div class="m-btns"><div class="m-search grow" data-hl="q">${ico('search', 13)}Search</div>${btn(ico('plus', 12) + 'Add customer', 'add', 'pri')}</div>
    <div class="m-list"><div class="m-li"><b>Aling Rosa</b><small>${peso(240)}</small></div><div class="m-li"><b>Mang Jun</b><small>${peso(80)}</small></div><div class="m-li"><b>Ate Liza</b><small>${peso(1000)}</small></div></div>`,
  customer: () => `<div class="m-title"><b>Aling Rosa</b><small>0917 555 0123</small></div>
    <div class="m-big"><small>Utang now</small><b>${peso('240.00')}</b><span data-hl="limit">limit ₱500</span></div>
    <div class="m-btns">${btn('Record payment', 'pay', 'pri')}${btn(ico('edit', 12) + 'Edit', 'limit')}</div>
    <div class="m-list" data-hl="hist"><div class="m-li"><b>Payment · cash</b><small>−₱100 · Dec 10</small></div><div class="m-li"><b>Sale on utang</b><small>+₱56 · Dec 9</small></div><div class="m-li"><b>Sale on utang</b><small>+₱284 · Dec 2</small></div></div>`,
  restock: () => `<div class="m-title" data-hl="tab"><b>New restock</b></div>
    ${field('Supplier', 'Puregold Novaliches', 'sup')}
    ${btn('Add all 4 low-stock items', 'low')}
    <div class="m-table" data-hl="sup"><div class="m-tr"><b>Tide Powder</b><span>×24</span><span>₱11.50</span></div><div class="m-tr"><b>Kopiko Brown</b><span>×30</span><span>₱7.20</span></div></div>
    ${field('Paid from', T('Cash drawer', 'Kaha'), 'save')}
    ${btn('Save restock · ₱492.00', 'save', 'pri')}`,
  expenses: () => `<div class="m-title"><b>Expenses</b><small>December</small></div>
    ${btn(ico('plus', 12) + 'Add expense', 'add', 'pri')}
    <div class="m-list"><div class="m-li"><b>Kuryente</b><small>${peso('1,250')}</small></div><div class="m-li"><b>Rent</b><small>${peso('3,000')}</small></div><div class="m-li"><b>Load</b><small>${peso(100)}</small></div></div>
    <div class="m-big" data-hl="net"><small>${T('Left after expenses', 'Natira pagkatapos ng gastos')}</small><b>${peso('6,480')}</b></div>`,
  dashboard: () => `<div class="m-title"><b>Dashboard</b><small>Today</small></div>
    <div class="m-stats" data-hl="stats"><div><small>Sales</small><b>${peso('2,140')}</b></div><div><small>Profit</small><b>${peso(486)}</b></div><div><small>Sales</small><b>38</b></div></div>
    ${btn('End of day', 'eod')}
    <div class="m-sec" data-hl="recent"><div class="m-sh"><b>Recent sales</b><span>See all</span></div>${row('10:42 · 3 items', peso(56))}${row('10:31 · GCash', peso(120))}</div>
    <div class="m-sec" data-hl="restock"><div class="m-sh"><b>Needs restocking</b><span>Restock</span></div>${row('Tide Powder', '3 left', 'warn')}</div>`,
  sale: () => `<div class="m-title"><b>Sale</b><small>Dec 12, 10:42</small></div>
    <div class="m-sec" data-hl="lines">${row('Pancit Canton ×2', peso('36.00'))}${row('Coke Mismo ×1 <i class="m-ret">1 returned</i>', peso('20.00'))}<div class="m-total"><span>Total</span><b>${peso('56.00')}</b></div>${row('Refunded', '−₱20.00', 'warn')}</div>
    ${btn(ico('back', 12) + 'Refund or return', 'refund')}`,
  drawer: () => `<div class="m-title"><b>Sell</b><span class="m-pill on" data-hl="pill">${ico('wallet', 11)}Drawer ₱1,640</span></div>
    ${field('Starting cash', '₱500.00', 'start')}
    <div class="m-sec" data-hl="expected">${row('Cash sales', '+₱1,240')}${row('Utang paid in cash', '+₱100')}${row('Cash taken out', '−₱200')}<div class="m-total"><span>${T('Should be in drawer', 'Dapat nasa kaha')}</span><b>${peso('1,640')}</b></div></div>
    ${field('Cash counted', '₱1,640.00', 'close')}
    <div class="m-sukli" data-hl="close"><span>Exact</span><b>${ico('check', 14)}</b></div>`,
  settings: () => `<div class="m-title" data-hl="tab"><b>Settings</b></div>
    <div class="m-sec" data-hl="details"><div class="m-sh"><b>Store details</b></div>${field('Store name', 'Tindahan ni Aling Nena')}${field('Mobile number', '0917 555 0123')}</div>
    <div class="m-sec" data-hl="qr"><div class="m-sh"><b>GCash and BPI</b></div><div class="m-2"><div class="m-qr sm">${ico('qr', 22)}</div><div class="m-qr sm">${ico('qr', 22)}</div></div></div>
    <div class="m-sec" data-hl="receipts"><div class="m-sh"><b>Receipts and products</b></div>${field('Receipt footer', 'Salamat po! Balik po kayo.')}</div>`,
  team: () => `<div class="m-title"><b>People</b></div>
    ${field('Invite by email', 'ana@email.com', 'email')}
    <div class="m-seg" data-hl="role"><span class="on">Cashier</span><span>Manager</span></div>
    ${btn(ico('mail', 12) + 'Send invite', 'email', 'pri')}
    <div class="m-list" data-hl="members"><div class="m-li"><b>Aling Nena</b><small>Owner</small></div><div class="m-li"><b>Ana Cruz</b><small>Cashier</small></div></div>`,
  plan: () => `<div class="m-title"><b>Your plan</b></div>
    <div class="m-big" data-hl="plan"><small>Free trial</small><b>${T('5 days left', '5 araw na lang')}</b><span>Upgrade to a paid plan</span></div>
    <div class="m-sec" data-hl="pay"><div class="m-sh"><b>Pay with GCash</b></div>${row('Monthly', peso(199))}${row('Send to', '0917 ••• ••••')}</div>
    ${field('Reference number from your GCash receipt', '5012 334 908', 'ref')}
    <div class="m-warn" data-hl="status">Payment being checked</div>`,
  register: () => `<ol class="m-steps"><li data-hl="plan">Plan</li><li data-hl="email">Account</li><li data-hl="code">Verify email</li><li data-hl="store">Store details</li><li data-hl="done">Done</li></ol>
    <div class="m-2" data-hl="plan"><div class="m-plan on"><b>Free trial</b><small>Free</small></div><div class="m-plan"><b>Monthly</b><small>₱199</small></div></div>
    ${field('Email', 'nena@email.com', 'email')}
    <div class="m-code" data-hl="code"><span>4</span><span>8</span><span>1</span><span>0</span><span>2</span><span>6</span></div>
    ${field('Store name', 'Tindahan ni Aling Nena', 'store')}
    <div class="m-sukli" data-hl="done"><span>${T('Add to Home screen', 'Idagdag sa Home screen')}</span><b>${ico('plus', 14)}</b></div>`,
  // Agent screens (the agent's page after signing in, and the sign-up they help with).
  aglink: () => `<div class="m-title"><b>Kahera agent</b><small>Maria Santos</small></div>
    <div class="m-big" data-hl="code"><small>${T('Your agent code', 'Ang agent code mo')}</small><b>AG-7KQ2</b></div>
    <div class="m-sec" data-hl="link"><div class="m-sh"><b>${T('Your sign-up link', 'Ang sign-up link mo')}</b></div><div class="m-2"><div class="m-qr sm">${ico('qr', 22)}</div><div class="m-field"><small>Link</small><div>kahera.co/?ref=AG-7KQ2</div></div></div></div>`,
  agearn: () => `<div class="m-title"><b>${T('What you earn per store', 'Kita mo kada tindahan')}</b></div>
    <div class="m-sec" data-hl="first"><div class="m-sh"><b>${T('First payment', 'Unang bayad')}</b></div>${row('Monthly', peso(100))}${row('Yearly', peso(996))}</div>
    <div class="m-sec" data-hl="rate20"><div class="m-sh"><b>${T('Through year 2 · 20%', 'Hanggang ika-2 taon · 20%')}</b></div>${row('Monthly', peso('49.80') + T('/mo', '/buwan'))}${row('Yearly', peso(498))}</div>
    <div class="m-sec" data-hl="rate10"><div class="m-sh"><b>${T('Year 3 on · 10%', 'Mula ika-3 taon · 10%')}</b></div>${row('Monthly', peso('24.90') + T('/mo', '/buwan'))}${row('Yearly', peso(249))}</div>
    <div class="m-warn" data-hl="trial">${T('Free trial: ₱0 until they pay', 'Free trial: ₱0 hangga\'t hindi nagbabayad')}</div>`,
  agsignup: () => `<ol class="m-steps"><li data-hl="account">Account</li><li data-hl="account">Verify email</li><li data-hl="code">Store details</li><li data-hl="done">Done</li></ol>
    ${field('Email', 'rosa@email.com', 'account')}
    ${field('Store name', 'Tindahan ni Aling Rosa', 'code')}
    ${field('Agent or referral code', 'AG-7KQ2', 'code')}
    <div class="m-sukli" data-hl="done"><span>${T('Your store is ready', 'Handa na ang tindahan mo')}</span><b>${ico('check', 14)}</b></div>`,
  agcard: () => `<div class="m-title"><b>${T('Your stores', 'Mga tindahan mo')}</b><small>maria@email.com</small></div>
    <div class="m-sec" data-hl="card"><div class="m-sh"><b>Kahera agent · AG-7KQ2</b></div>${row(T('Your stores', 'Mga tindahan mo'), '4 (3 paying)')}${row(T('Earned in all', 'Kabuuang kita'), peso('1,196'))}<div class="m-total"><span>${T('Ready to withdraw', 'Puwedeng i-withdraw')}</span><b>${peso('1,096')}</b></div></div>
    ${btn(T('Withdraw ₱1,096 to GCash', 'I-withdraw ang ₱1,096 sa GCash'), 'withdraw', 'pri')}
    <div class="m-warn" data-hl="sent">${T('Sent by Dec 15, 11:50 PM', 'Ipapadala bago Dec 15, 11:50 PM')}</div>`,
  agstores: () => `<div class="m-title"><b>${T('Your stores', 'Mga tindahan mo')}</b><small>4</small></div>
    <div class="m-list"><div class="m-li"><b>Ate Liza</b><small data-hl="trial">Free trial · 14 days left</small></div><div class="m-li"><b>Kuya Jun</b><small data-hl="plan">Yearly · until Dec 2027</small><small data-hl="earned">${peso(996)}</small></div><div class="m-li"><b>Lola Cora</b><small data-hl="plan">Monthly · until Jan 26</small><small data-hl="earned">${peso(100)}</small></div></div>
    <div class="m-sec" data-hl="payouts"><div class="m-sh"><b>Payouts</b></div>${row(peso('1,096') + ' · Dec 14', 'ref 9005…567')}</div>`,
  sync: () => `<div class="m-title"><b>Sell</b><span class="m-pill warn" data-hl="offline">${ico('off', 11)}Offline</span></div>
    <div class="m-tiles">${tile('Pancit Canton', 18, '#F3C75B')}${tile('Coke Mismo', 20, '#E06B5A')}</div>
    <div class="m-sec" data-hl="offline">${row('Saved on this phone', '3 sales')}</div>
    <div class="m-sec" data-hl="synced"><div class="m-sh"><b>${T('Back online', 'May internet na ulit')}</b><span class="m-pill on">${ico('check', 11)}Synced</span></div></div>`,
};
// The phone mirrors the real app on a phone: eyebrow pill and status pills on one row,
// a floating tab bar whose active tab follows the lesson, and Help under More.
const NAV = [['sell', 'Sell', 'Benta', 'sell'], ['products', 'Products', 'Paninda', 'box'], ['utang', 'Utang', 'Utang', 'users'], ['reports', 'Dashboard', 'Dashboard', 'chart']];
const MORE_TABS = { restock: ['Restock', 'Restock', 'box'], expenses: ['Expenses', 'Gastos', 'wallet'], settings: ['Settings', 'Settings', 'gear'] };
const ART_TAB = { nav: 'sell', sell: 'sell', pay: 'sell', qr: 'sell', utpick: 'sell', drawer: 'sell', sync: 'sell', products: 'products', form: 'products', utang: 'utang', customer: 'utang', dashboard: 'reports', sale: 'reports', restock: 'restock', expenses: 'expenses', settings: 'settings', team: 'settings', plan: 'settings' };
const EYEBROW = { products: ['Inventory', 'Imbentaryo'], utang: ['Customers', 'Mamimili'], reports: ['Performance', 'Takbo ng negosyo'], restock: ['Restocking', 'Pagre-restock'], expenses: ['Money out', 'Labas na pera'], settings: ['Account', 'Account'] };
const AGENT_ART = new Set(['aglink', 'agearn', 'agsignup', 'agcard', 'agstores']);
function phone(art, hl) {
  const nav = art === 'nav';
  const hlA = (k) => (nav ? `data-hl="${k}"` : '');
  if (art === 'register' || AGENT_ART.has(art)) {
    // Registration happens on the public pages: Kahera's public header, no tab bar.
    return `<div class="phone" data-on="${hl}" aria-hidden="true"><div class="ph-notch"></div>
    <div class="ph-top ph-pub"><span class="ph-pub-l">${ico('menu', 16)}<i class="ph-logo"></i></span><span class="ph-pub-r">${ico('user', 16)}</span></div>
    <div class="ph-body">${ART[art]()}</div>
    <div class="m-hand"><i></i>${HAND}</div>
  </div>`;
  }
  const tab = ART_TAB[art] || 'sell';
  const eb = tab === 'sell' ? new Date().toLocaleDateString(L === 'tl' ? 'fil-PH' : 'en-PH', { weekday: 'long', month: 'long', day: 'numeric' }) : T(...EYEBROW[tab]);
  const more = MORE_TABS[tab];
  const item = (k, label, icon, on) => `<span ${hlA(k)} class="${on ? 'on' : ''}">${ico(icon, 15)}${label}</span>`;
  return `<div class="phone" data-on="${hl}" aria-hidden="true"><div class="ph-notch"></div>
    <div class="ph-top"><span class="ph-eyebrow"><i></i>${esc(eb)}</span><span class="ph-pills"><span class="m-pill on" ${hlA('drawer')}>${ico('wallet', 10)}₱1,640</span><span class="m-pill" ${hlA('sync')}>${ico('cloud', 10)}</span><span class="m-pill ok"><i class="dot"></i>${T('Active', 'Aktibo')}</span><span class="m-lang" ${hlA('lang')}><b class="${L === 'tl' ? 'on' : ''}">TL</b><b class="${L === 'en' ? 'on' : ''}">EN</b></span></span></div>
    <div class="ph-body">${(ART[art] || ART.nav)()}</div>
    <div class="ph-nav">${NAV.map(([k, en, tl, i]) => item(k, T(en, tl), i, k === tab)).join('')}${
      more ? item('more', T(more[0], more[1]), more[2], true) : `<span ${nav ? 'data-hl="more"' : ''} class="${nav ? 'mh' : ''}">${ico('more', 15)}${T('More', 'Mas marami')}</span>`
    }</div>
    <div class="m-hand"><i></i>${HAND}</div>
  </div>`;
}
function lightUp(root, hl) {
  root.querySelectorAll('[data-hl]').forEach((el) => el.classList.toggle('lit', el.dataset.hl === hl));
  root.classList.toggle('has-lit', !!root.querySelector('.lit'));
  pointAt(root);
}
// Slide the hand to the first lit part. Positions are in the phone's own
// (unscaled) pixels, since the phone is shrunk with transform on small screens.
function pointAt(root) {
  const hand = root.querySelector('.m-hand'), el = root.querySelector('.lit');
  if (!hand) return;
  if (!el) return hand.classList.remove('on');
  const pr = root.getBoundingClientRect(), k = pr.width / root.offsetWidth || 1, r = el.getBoundingClientRect();
  const x = (r.left - pr.left) / k + Math.min(r.width / k / 2, 80), y = (r.top - pr.top) / k + Math.min(r.height / k / 2, 40);
  hand.classList.contains('on') || hand.getBoundingClientRect(); // start the glide from the bottom
  hand.style.transform = `translate(${Math.round(x - 15)}px,${Math.round(y - 6)}px)`;
  hand.classList.add('on');
}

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
    <p class="lede">${T('Four short lessons for Kahera agents: how you earn, signing up a store, tracking your stores, and getting paid to your GCash.', 'Apat na maiikling aralin para sa Kahera agent: paano ka kikita, pag-sign up ng tindahan, pagbabantay sa mga tindahan mo, at pagtanggap ng bayad sa GCash.')}</p>
    <div class="hero-a">
      <button class="btn primary lg" data-go="agent-earn">${ico('play', 18)}${T('Start: how agents earn', 'Simulan: paano kumikita ang agent')}</button>
      <a class="btn ghost lg" style="color:var(--ink)" href="/#signin">${ico('user', 18)}${T('Open my agent page', 'Buksan ang agent page ko')}</a>` : `<p class="eyebrow">${T('Kahera Guide', 'Gabay sa Kahera')}</p>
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
      <div class="cta-a"><a class="cta-btn" href="/">${T('Try the demo store', 'Subukan ang demo store')}${ico('chev', 18)}</a>${AGENT_PAGE ? `<a class="cta-link" href="/#signin">${T('Open my agent page', 'Buksan ang agent page ko')}</a>` : `<a class="cta-link" href="/">${T('Register your store', 'I-register ang tindahan')}</a>`}</div>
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
