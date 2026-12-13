// Drawn phone screens for the guide: the public guide page and the in-app
// Help tab both show the same mock screens, with the step's part lit up.
import './guide-shared.css';

const lang = () => ((localStorage.getItem('suki:lang') || 'tl') === 'tl' ? 'tl' : 'en');
const T = (en, tl) => (lang() === 'tl' ? tl : en);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Pointing hand; its fingertip is at (15, 6) inside the 36px box.
export const HAND = `<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-.5V8.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1-6 6h-1.2a6 6 0 0 1-4.6-2.2L3.6 15.2a1.6 1.6 0 0 1 2.4-2.1L9 15z" fill="#fff" stroke="#0F1A17" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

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
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17.3v.2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .6-8 6 6 0 0 0-11.4 1.5A3.3 3.3 0 0 0 7 18z"/>',
  off: '<path d="M7 18h10M3 3l18 18M17.6 10a6 6 0 0 0-8.9-4.3M6.2 11.5A3.3 3.3 0 0 0 7 18"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  mail: '<path d="M3 6h18v12H3z"/><path d="m3 7 9 6 9-6"/>',
};
export const ico = (n, s = 18) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
export const TOPIC_ICO = { start: 'store', sell: 'sell', utang: 'users', money: 'wallet', settings: 'gear', agent: 'users' };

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
export function phone(art, hl) {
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
  const eb = tab === 'sell' ? new Date().toLocaleDateString(lang() === 'tl' ? 'fil-PH' : 'en-PH', { weekday: 'long', month: 'long', day: 'numeric' }) : T(...EYEBROW[tab]);
  const more = MORE_TABS[tab];
  const item = (k, label, icon, on) => `<span ${hlA(k)} class="${on ? 'on' : ''}">${ico(icon, 15)}${label}</span>`;
  return `<div class="phone" data-on="${hl}" aria-hidden="true"><div class="ph-notch"></div>
    <div class="ph-top"><span class="ph-eyebrow"><i></i>${esc(eb)}</span><span class="ph-pills"><span class="m-pill on" ${hlA('drawer')}>${ico('wallet', 10)}₱1,640</span><span class="m-pill" ${hlA('sync')}>${ico('cloud', 10)}</span><span class="m-pill ok"><i class="dot"></i>${T('Active', 'Aktibo')}</span><span class="m-lang" ${hlA('lang')}><b class="${lang() === 'tl' ? 'on' : ''}">TL</b><b class="${lang() === 'en' ? 'on' : ''}">EN</b></span></span></div>
    <div class="ph-body">${(ART[art] || ART.nav)()}</div>
    <div class="ph-nav">${NAV.map(([k, en, tl, i]) => item(k, T(en, tl), i, k === tab)).join('')}${
      more ? item('more', T(more[0], more[1]), more[2], true) : `<span ${nav ? 'data-hl="more"' : ''} class="${nav ? 'mh' : ''}">${ico('more', 15)}${T('More', 'Mas marami')}</span>`
    }</div>
    <div class="m-hand"><i></i>${HAND}</div>
  </div>`;
}
export function lightUp(root, hl) {
  root.querySelectorAll('[data-hl]').forEach((el) => el.classList.toggle('lit', el.dataset.hl === hl));
  root.classList.toggle('has-lit', !!root.querySelector('.lit'));
  pointAt(root);
}
// Slide the hand to the first lit part. Positions are in the phone's own
// (unscaled) pixels, since the phone is shrunk with transform on small screens.
export function pointAt(root) {
  const hand = root.querySelector('.m-hand'), el = root.querySelector('.lit');
  if (!hand) return;
  if (!el) return hand.classList.remove('on');
  const pr = root.getBoundingClientRect(), k = pr.width / root.offsetWidth || 1, r = el.getBoundingClientRect();
  const x = (r.left - pr.left) / k + Math.min(r.width / k / 2, 80), y = (r.top - pr.top) / k + Math.min(r.height / k / 2, 40);
  hand.classList.contains('on') || hand.getBoundingClientRect(); // start the glide from the bottom
  hand.style.transform = `translate(${Math.round(x - 15)}px,${Math.round(y - 6)}px)`;
  hand.classList.add('on');
}
