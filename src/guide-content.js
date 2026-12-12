// Kahera guide content, shared by the in-app Help tab + tour (src/guide.js)
// and the public guide page (guide.html, src/guide-page.js).
//
// Each step can carry:
//   tab   the store tab to open before the step (in-app tour)
//   sel   CSS selectors to spotlight in the app; the first visible one wins.
//         "nav:<tab>" means that tab's button in the sidebar or bottom bar.
//         No match: the step shows as a plain card in the middle.
//   art   the mock screen drawn on the guide page, hl = the part to light up
//   who   roles that see the step (default: everyone who sees the guide)
//   cloud true = only for stores with an account (not the demo store)
// Text: [title, body] in en and tl.

export const TOPICS = [
  { id: 'start', icon: 'store', en: ['Build your store', 'Set up your store and add your paninda.'], tl: ['Itayo ang tindahan', 'I-set up ang tindahan at idagdag ang paninda.'] },
  { id: 'sell', icon: 'sell', en: ['Selling', 'Cash, sukli, GCash and Maya at the counter.'], tl: ['Pagbebenta', 'Cash, sukli, GCash at Maya sa tindahan.'] },
  { id: 'utang', icon: 'users', en: ['Utang & customers', 'Sell on credit and keep track of who owes what.'], tl: ['Utang at suki', 'Magpautang at alamin kung sino ang may utang.'] },
  { id: 'money', icon: 'wallet', en: ['Money tracking', 'Cash drawer, restock, expenses, refunds and your Dashboard.'], tl: ['Pera ng tindahan', 'Kaha, restock, gastos, refund at Dashboard.'] },
  { id: 'settings', icon: 'gear', en: ['Staff & settings', 'Cashiers, store details, your plan and working offline.'], tl: ['Tauhan at settings', 'Kahera, detalye ng tindahan, plan at offline.'] },
];

const OWN = ['owner'];
const MGR = ['owner', 'manager'];

export const GUIDES = [
  // ------------------------------------------------------------------ Build your store
  {
    id: 'tour',
    topic: 'start',
    mins: 1,
    en: ['Quick tour of Kahera', 'Where everything is, in one minute.'],
    tl: ['Mabilis na tour ng Kahera', 'Nasaan ang lahat, sa loob ng isang minuto.'],
    steps: [
      { sel: ['nav:sell'], art: 'nav', hl: 'sell', en: ['Sell', 'This is where you ring up sales. Tap products, take the cash, and Kahera shows the sukli.'], tl: ['Sell', 'Dito ka nagbebenta. I-tap ang paninda, tanggapin ang bayad, at ipapakita ng Kahera ang sukli.'] },
      { sel: ['nav:products'], art: 'nav', hl: 'products', en: ['Products', 'Everything on your shelves: prices, stock, and which items are running low.'], tl: ['Products', 'Lahat ng nasa estante mo: presyo, stock, at kung ano ang paubos na.'] },
      { sel: ['nav:utang'], art: 'nav', hl: 'utang', en: ['Utang', 'Your customers who buy on credit, how much they owe, and what they have paid back.'], tl: ['Utang', 'Ang mga suking umuutang, magkano ang utang nila, at magkano na ang naibayad.'] },
      { sel: ['nav:reports'], art: 'nav', hl: 'reports', who: MGR, en: ['Dashboard', 'How your store is doing today, this month and this year, plus your end-of-day summary.'], tl: ['Dashboard', 'Kumusta ang tindahan ngayong araw, buwan at taon, pati ang buod sa pagsara.'] },
      { sel: ['nav:restock', 'nav:expenses'], art: 'nav', hl: 'more', who: MGR, en: ['Restock and Expenses', 'Record what you buy to refill your shelves, and costs like rent and kuryente. On a phone they are under More.'], tl: ['Restock at Expenses', 'Itala ang binili mo para punuin ang estante, at gastos gaya ng upa at kuryente. Sa phone, nasa More ang mga ito.'] },
      { sel: ['.kdrpill'], cloud: true, art: 'nav', hl: 'drawer', en: ['Cash drawer', 'Open the drawer with your starting cash. Kahera keeps count of what should be inside.'], tl: ['Kaha', 'Buksan ang kaha gamit ang panimulang pera. Bibilangin ng Kahera kung magkano dapat ang laman.'] },
      { sel: ['#ksync'], cloud: true, art: 'nav', hl: 'sync', en: ['Saved and synced', 'This shows if your sales are saved to your account. No internet? Keep selling; it syncs later.'], tl: ['Naka-save at naka-sync', 'Makikita rito kung naka-save na sa account ang mga benta. Walang internet? Tuloy lang ang benta; magsi-sync ito mamaya.'] },
      { sel: ['.langbtn'], art: 'nav', hl: 'lang', en: ['Tagalog or English', 'Tap here to switch the language any time.'], tl: ['Tagalog o English', 'Pindutin ito para magpalit ng wika kahit kailan.'] },
      { sel: ['nav:help', '[data-act="tabMore"]'], art: 'nav', hl: 'more', en: ['Help is always here', 'Open Help for step-by-step guides. On a phone it is under More. Tap "Show me" on any guide and Kahera points at the buttons for you.'], tl: ['Laging nandito ang Help', 'Buksan ang Help para sa mga gabay. Sa phone, nasa More ito. Pindutin ang "Ipakita" sa kahit anong gabay at ituturo ng Kahera ang mga pipindutin.'] },
    ],
  },
  {
    id: 'register',
    topic: 'start',
    mins: 3,
    noTour: true,
    en: ['Register your store', 'Create your account and your store. About 2 minutes.'],
    tl: ['I-register ang tindahan', 'Gumawa ng account at ng tindahan. Mga 2 minuto.'],
    steps: [
      { art: 'register', hl: 'plan', en: ['Choose a plan', 'Open Kahera and tap Register your store. Start with the free trial; you can upgrade later from Settings.'], tl: ['Pumili ng plan', 'Buksan ang Kahera at pindutin ang Register your store. Magsimula sa libreng trial; puwedeng mag-upgrade mamaya sa Settings.'] },
      { art: 'register', hl: 'email', en: ['Create your account', 'Type your name, email and a password with letters and numbers. You use these to sign in on any phone or computer.'], tl: ['Gumawa ng account', 'Ilagay ang pangalan, email at password na may letra at numero. Ito ang gagamitin mo sa pag-sign in sa kahit anong phone o computer.'] },
      { art: 'register', hl: 'code', en: ['Check your email', 'We send a 6-digit code to your email. Type it in. No code? Look in your spam folder.'], tl: ['Tingnan ang email', 'Magpapadala kami ng 6-digit code sa email mo. Ilagay ito. Walang dumating? Tingnan ang spam folder.'] },
      { art: 'register', hl: 'store', en: ['Add your store details', 'Store name, owner, mobile number and address. These can show on your receipts.'], tl: ['Ilagay ang detalye ng tindahan', 'Pangalan ng tindahan, may-ari, mobile number at address. Puwede itong lumabas sa resibo.'] },
      { art: 'register', hl: 'done', en: ['Install it like an app', 'On Android Chrome, tap ⋮ then Add to Home screen. On iPhone Safari, tap Share then Add to Home Screen. It works even without internet.'], tl: ['I-install na parang app', 'Sa Android Chrome, pindutin ang ⋮ tapos Add to Home screen. Sa iPhone Safari, pindutin ang Share tapos Add to Home Screen. Gumagana kahit walang internet.'] },
    ],
  },
  {
    id: 'products',
    topic: 'start',
    mins: 3,
    who: MGR,
    en: ['Add your paninda', 'Put your products in, with prices and stock.'],
    tl: ['Idagdag ang paninda', 'Ilagay ang mga produkto, kasama ang presyo at stock.'],
    steps: [
      { tab: 'products', sel: ['nav:products'], art: 'products', hl: 'tab', en: ['Open Products', 'All your items live here.'], tl: ['Buksan ang Products', 'Nandito ang lahat ng paninda mo.'] },
      { tab: 'products', sel: ['[data-act="sample"]'], art: 'products', hl: 'sample', en: ['Fast start: common items', 'Tap Add common items to load a list of usual sari-sari products. Then change the prices to yours and delete what you don\'t sell.'], tl: ['Mabilis na simula', 'Pindutin ang Add common items para maglagay ng karaniwang paninda sa sari-sari. Tapos palitan ang presyo at burahin ang hindi mo binebenta.'] },
      { tab: 'products', sel: ['[data-act="addProduct"]'], art: 'products', hl: 'add', en: ['Add one product', 'Tap Add product for anything not on the list.'], tl: ['Magdagdag ng isa', 'Pindutin ang Add product para sa paninda na wala sa listahan.'] },
      { art: 'form', hl: 'price', en: ['Name, price and cost', 'Type the name and selling price. Add Your cost (puhunan) too, so the Dashboard can show your real tubo.'], tl: ['Pangalan, presyo at puhunan', 'Ilagay ang pangalan at selling price. Ilagay din ang Your cost (puhunan) para makita sa Dashboard ang totoong tubo.'] },
      { art: 'form', hl: 'stock', en: ['Stock and warning', 'Stock on hand is how many you have now. Warn me at is when Kahera tells you to restock.'], tl: ['Stock at babala', 'Ang Stock on hand ay kung ilan ang meron ka ngayon. Ang Warn me at ay kung kailan ka sasabihan ng Kahera na mag-restock.'] },
      { art: 'form', hl: 'photo', en: ['Photo and category', 'Add a photo or icon and a category, so items are easy to find at the counter.'], tl: ['Litrato at kategorya', 'Maglagay ng litrato o icon at kategorya para madaling hanapin sa tindahan.'] },
      { tab: 'products', sel: ['#invtable', '.empty'], art: 'products', hl: 'table', en: ['Edit any time', 'Tap the pencil to change a price. Items running low get a warning so you know what to buy.'], tl: ['Palitan kahit kailan', 'Pindutin ang lapis para palitan ang presyo. May babala ang paubos na para alam mo ang bibilhin.'] },
    ],
  },
  {
    id: 'store-settings',
    topic: 'start',
    mins: 2,
    who: OWN,
    en: ['Set up your store details and receipts', 'Name, address, receipt text and your defaults.'],
    tl: ['Ayusin ang detalye at resibo', 'Pangalan, address, nakasulat sa resibo at mga default.'],
    steps: [
      { tab: 'settings', sel: ['nav:settings'], art: 'settings', hl: 'tab', en: ['Open Settings', 'Your store details, plan and people are here.'], tl: ['Buksan ang Settings', 'Nandito ang detalye ng tindahan, plan at mga tao.'] },
      { tab: 'settings', sel: ['#e-name', '#avwrap'], art: 'settings', hl: 'details', en: ['Store details', 'Change the store name, photo, owner, mobile number and address, then tap Save details.'], tl: ['Detalye ng tindahan', 'Palitan ang pangalan, litrato, may-ari, mobile number at address, tapos pindutin ang Save details.'] },
      { tab: 'settings', sel: ['.panel:has(#e-rhead)', '#e-rhead'], cloud: true, art: 'settings', hl: 'receipts', en: ['Receipts and products', 'Write a receipt header and footer, pick the paper size, and choose what shows (address, mobile, TIN, cashier). Set the default unit and low-stock warning for new products.'], tl: ['Resibo at paninda', 'Isulat ang header at footer ng resibo, piliin ang laki ng papel, at kung ano ang lalabas (address, mobile, TIN, kahera). Itakda ang default na unit at babala sa paubos para sa bagong paninda.'] },
      { tab: 'settings', sel: ['.panel:has([data-act="showQr"])', '.panel:has(.kqr)'], art: 'settings', hl: 'qr', en: ['GCash and Maya QR', 'Upload your store\'s GCash and Maya QR codes so customers can scan and pay you at the counter.'], tl: ['GCash at Maya QR', 'I-upload ang GCash at Maya QR ng tindahan para ma-scan at makabayad sa iyo ang mamimili.'] },
    ],
  },

  // ------------------------------------------------------------------ Selling
  {
    id: 'first-sale',
    topic: 'sell',
    mins: 2,
    en: ['Make a sale and give sukli', 'Ring up items and take cash.'],
    tl: ['Magbenta at magbigay ng sukli', 'I-punch ang paninda at tumanggap ng cash.'],
    steps: [
      { tab: 'sell', sel: ['nav:sell'], art: 'sell', hl: 'tab', en: ['Open Sell', 'Start every sale here.'], tl: ['Buksan ang Sell', 'Dito magsimula sa bawat benta.'] },
      { tab: 'sell', sel: ['.searchbar:has(#q)', '#q'], art: 'sell', hl: 'q', en: ['Find the item', 'Search by name, or tap a category below to narrow the list.'], tl: ['Hanapin ang paninda', 'Hanapin ayon sa pangalan, o pindutin ang kategorya sa ibaba.'] },
      { tab: 'sell', sel: ['#grid', '.empty'], art: 'sell', hl: 'grid', en: ['Tap to add', 'Each tap adds one to the sale. Tap again for more.'], tl: ['I-tap para idagdag', 'Bawat tap ay dagdag ng isa sa benta. I-tap ulit para dumami.'] },
      { tab: 'sell', sel: ['#cart', '#cartbar'], art: 'sell', hl: 'cart', en: ['Check the sale', 'Use + and − to change how many, or Remove. On a phone, tap the bar at the bottom to see the sale.'], tl: ['Tingnan ang benta', 'Gamitin ang + at − para baguhin ang dami, o Remove. Sa phone, pindutin ang bar sa ibaba para makita ang benta.'] },
      { tab: 'sell', sel: ['#cash', '#cart', '#cartbar'], art: 'pay', hl: 'cash', en: ['Type the cash received', 'Type what the customer gave, or tap Exact, ₱100, ₱500 and so on.'], tl: ['Ilagay ang ibinayad', 'I-type ang ibinigay ng mamimili, o pindutin ang Exact, ₱100, ₱500 at iba pa.'] },
      { tab: 'sell', sel: ['.charge', '#cart', '#cartbar'], art: 'pay', hl: 'charge', en: ['See the sukli, then Charge', 'Kahera shows the sukli in big numbers. Tap Charge to finish. Stock goes down by itself.'], tl: ['Tingnan ang sukli, tapos Charge', 'Malaki ang pagkakasulat ng sukli. Pindutin ang Charge para matapos. Kusang bababa ang stock.'] },
    ],
  },
  {
    id: 'gcash',
    topic: 'sell',
    mins: 2,
    en: ['Take GCash or Maya', 'Show your QR and keep the reference number.'],
    tl: ['Tumanggap ng GCash o Maya', 'Ipakita ang QR at itala ang reference number.'],
    steps: [
      { tab: 'sell', sel: ['.kpay', '#cart', '#cartbar'], art: 'qr', hl: 'method', en: ['Pick GCash or Maya', 'After adding items, pick GCash or Maya above the total.'], tl: ['Piliin ang GCash o Maya', 'Pagkatapos maglagay ng paninda, piliin ang GCash o Maya sa itaas ng total.'] },
      { art: 'qr', hl: 'qr', en: ['Show QR', 'Tap Show QR and let the customer scan it. Add your QR first in Settings → GCash and Maya.'], tl: ['Ipakita ang QR', 'Pindutin ang Show QR at ipa-scan sa mamimili. Idagdag muna ang QR mo sa Settings → GCash and Maya.'] },
      { art: 'qr', hl: 'ref', en: ['Type the reference number', 'Check the payment arrived on your phone, then type the reference number. It is saved on the receipt.'], tl: ['Ilagay ang reference number', 'Siguraduhing pumasok ang bayad sa phone mo, tapos ilagay ang reference number. Naka-save ito sa resibo.'] },
      { art: 'qr', hl: 'charge', en: ['Charge', 'Tap Charge to finish. GCash and Maya sales are not counted in the cash drawer.'], tl: ['Charge', 'Pindutin ang Charge para matapos. Hindi kasama sa kaha ang benta sa GCash at Maya.'] },
    ],
  },

  // ------------------------------------------------------------------ Utang
  {
    id: 'utang-sell',
    topic: 'utang',
    mins: 2,
    en: ['Sell on utang', 'Let a suki pay later.'],
    tl: ['Magpautang', 'Hayaang magbayad mamaya ang suki.'],
    steps: [
      { tab: 'sell', sel: ['.kpay', '#cart', '#cartbar'], art: 'utpick', hl: 'method', en: ['Pick Utang', 'Add the items, then pick Utang above the total.'], tl: ['Piliin ang Utang', 'Ilagay ang paninda, tapos piliin ang Utang sa itaas ng total.'] },
      { art: 'utpick', hl: 'cust', en: ['Pick the customer', 'Search their name. New suki? Type the name and add them right there.'], tl: ['Piliin ang suki', 'Hanapin ang pangalan. Bagong suki? I-type ang pangalan at idagdag doon mismo.'] },
      { art: 'utpick', hl: 'limit', en: ['Watch the limit', 'If you set an utang limit, Kahera stops a sale that goes over it.'], tl: ['Bantayan ang limit', 'Kung may utang limit, hindi papayagan ng Kahera ang bentang lalampas dito.'] },
      { art: 'utpick', hl: 'charge', en: ['Charge', 'Tap Charge. Kahera adds it to their utang and shows the new total.'], tl: ['Charge', 'Pindutin ang Charge. Idadagdag ito ng Kahera sa utang nila at ipapakita ang bagong total.'] },
    ],
  },
  {
    id: 'utang-pay',
    topic: 'utang',
    mins: 2,
    en: ['Record an utang payment', 'When a suki pays back, in full or bit by bit.'],
    tl: ['Itala ang bayad sa utang', 'Kapag nagbayad ang suki, buo man o paunti-unti.'],
    steps: [
      { tab: 'utang', sel: ['nav:utang'], art: 'utang', hl: 'tab', en: ['Open Utang', 'Everyone who owes the store is listed here.'], tl: ['Buksan ang Utang', 'Nandito ang lahat ng may utang sa tindahan.'] },
      { tab: 'utang', sel: ['#cu-q'], art: 'utang', hl: 'q', en: ['Find the customer', 'Search their name and tap it.'], tl: ['Hanapin ang suki', 'Hanapin ang pangalan at pindutin.'] },
      { art: 'customer', hl: 'pay', en: ['Record payment', 'Tap Record payment, type the amount, and pick cash, GCash or Maya. Part payments are fine.'], tl: ['Record payment', 'Pindutin ang Record payment, ilagay ang halaga, at piliin kung cash, GCash o Maya. Puwede ang hulugan.'] },
      { art: 'customer', hl: 'hist', en: ['See their history', 'Every utang and payment is listed with the date, so there is no argument about what was paid.'], tl: ['Tingnan ang kasaysayan', 'Nakalista ang bawat utang at bayad kasama ang petsa, kaya walang pagtatalo.'] },
    ],
  },
  {
    id: 'utang-customers',
    topic: 'utang',
    mins: 1,
    who: MGR,
    en: ['Add customers and set limits', 'Keep a list of your suki.'],
    tl: ['Magdagdag ng suki at limit', 'Ilista ang mga suki mo.'],
    steps: [
      { tab: 'utang', sel: ['[data-act="custAdd"]'], art: 'utang', hl: 'add', en: ['Add customer', 'Tap Add customer and type their name and mobile number.'], tl: ['Add customer', 'Pindutin ang Add customer at ilagay ang pangalan at mobile number.'] },
      { art: 'customer', hl: 'limit', en: ['Set an utang limit', 'Optional. Set the most they can owe. Leave it empty for no limit. Change it any time with Edit.'], tl: ['Maglagay ng utang limit', 'Hindi kailangan. Itakda ang pinakamalaking puwedeng utang. Iwanang blangko kung walang limit. Palitan kahit kailan sa Edit.'] },
    ],
  },

  // ------------------------------------------------------------------ Money
  {
    id: 'drawer',
    topic: 'money',
    mins: 2,
    cloud: true,
    en: ['Open and close the cash drawer', 'Know if the kaha is short or over.'],
    tl: ['Buksan at isara ang kaha', 'Alamin kung kulang o sobra ang kaha.'],
    steps: [
      { sel: ['.kdrpill'], art: 'drawer', hl: 'pill', en: ['Open drawer', 'Before you start selling, tap Open drawer.'], tl: ['Open drawer', 'Bago magbenta, pindutin ang Open drawer.'] },
      { art: 'drawer', hl: 'start', en: ['Count your starting cash', 'Count the money in the drawer and type it in.'], tl: ['Bilangin ang panimulang pera', 'Bilangin ang pera sa kaha at ilagay.'] },
      { sel: ['.kdrpill'], art: 'drawer', hl: 'expected', en: ['Kahera keeps count', 'Cash sales, utang paid in cash, refunds and money taken out are added up. Tap the pill to see what should be in the drawer.'], tl: ['Binibilang ng Kahera', 'Kasama ang cash na benta, utang na binayaran ng cash, refund at perang inilabas. Pindutin para makita kung magkano dapat ang laman.'] },
      { art: 'drawer', hl: 'close', en: ['Close at the end of the day', 'Count all the cash and tap Close drawer. Kahera tells you if it is exact, short or over.'], tl: ['Isara sa dulo ng araw', 'Bilangin ang lahat ng pera at pindutin ang Close drawer. Sasabihin ng Kahera kung eksakto, kulang o sobra.'] },
    ],
  },
  {
    id: 'restock',
    topic: 'money',
    mins: 2,
    who: MGR,
    en: ['Restock your shelves', 'Record what you bought so stock stays right.'],
    tl: ['Mag-restock', 'Itala ang binili para tama ang stock.'],
    steps: [
      { tab: 'restock', sel: ['nav:restock', '[data-act="tabMore"]'], art: 'restock', hl: 'tab', en: ['Open Restock', 'On a phone it is under More.'], tl: ['Buksan ang Restock', 'Sa phone, nasa More ito.'] },
      { tab: 'restock', sel: ['[data-act="rsLow"]', '#rs-pick'], art: 'restock', hl: 'low', en: ['Add low-stock items', 'One tap adds everything that is running low. Or pick items one by one.'], tl: ['Idagdag ang paubos', 'Isang pindot lang para idagdag lahat ng paubos. O isa-isahin ang pagpili.'] },
      { tab: 'restock', sel: ['#rs-sup'], art: 'restock', hl: 'sup', en: ['Supplier and cost', 'Pick where you bought it and type how many and what you paid. Kahera updates your cost too.'], tl: ['Supplier at halaga', 'Piliin kung saan binili at ilagay kung ilan at magkano. Ia-update din ng Kahera ang puhunan.'] },
      { tab: 'restock', sel: ['#rs-from', '[data-act="saveRestock"]'], art: 'restock', hl: 'save', en: ['Paid from and save', 'Say if you paid from the drawer or your own pocket, then save. Stock goes up right away.'], tl: ['Pinagkunan at i-save', 'Sabihin kung galing sa kaha o sa sariling bulsa ang pambayad, tapos i-save. Tataas agad ang stock.'] },
    ],
  },
  {
    id: 'expenses',
    topic: 'money',
    mins: 1,
    who: MGR,
    en: ['Record expenses', 'Rent, kuryente, tubig, load.'],
    tl: ['Itala ang gastos', 'Upa, kuryente, tubig, load.'],
    steps: [
      { tab: 'expenses', sel: ['[data-act="expAdd"]'], art: 'expenses', hl: 'add', en: ['Add expense', 'Tap Add expense, pick a category and type the amount.'], tl: ['Add expense', 'Pindutin ang Add expense, pumili ng kategorya at ilagay ang halaga.'] },
      { art: 'expenses', hl: 'net', en: ['See what is left', 'Kahera subtracts expenses from your profit so you see what you really earned.'], tl: ['Tingnan ang natira', 'Ibabawas ng Kahera ang gastos sa kita para makita mo ang totoong kinita.'] },
    ],
  },
  {
    id: 'refund',
    topic: 'money',
    mins: 1,
    who: MGR,
    en: ['Refund or return a sale', 'When an item comes back.'],
    tl: ['Mag-refund o tumanggap ng ibinalik', 'Kapag may ibinalik na paninda.'],
    steps: [
      { tab: 'reports', sel: ['[data-act="histOpen"]', 'nav:reports'], art: 'dashboard', hl: 'recent', en: ['Find the sale', 'On the Dashboard, tap See all next to Recent sales, then tap the sale.'], tl: ['Hanapin ang benta', 'Sa Dashboard, pindutin ang See all sa Recent sales, tapos pindutin ang benta.'] },
      { art: 'sale', hl: 'refund', en: ['Refund or return', 'Tap Refund or return, pick the items and how many, and give a reason.'], tl: ['Refund or return', 'Pindutin ang Refund or return, piliin ang paninda at ilan, at ilagay ang dahilan.'] },
      { art: 'sale', hl: 'lines', en: ['Stock and money fixed', 'Returned items go back into stock, and the refund comes out of that day\'s sales.'], tl: ['Ayos ang stock at pera', 'Babalik sa stock ang ibinalik, at ibabawas ang refund sa benta ng araw na iyon.'] },
    ],
  },
  {
    id: 'dashboard',
    topic: 'money',
    mins: 2,
    who: MGR,
    en: ['Read your Dashboard', 'Sales, tubo and your end-of-day summary.'],
    tl: ['Basahin ang Dashboard', 'Benta, tubo at buod sa pagsara.'],
    steps: [
      { tab: 'reports', sel: ['nav:reports'], art: 'dashboard', hl: 'stats', en: ['Today at a glance', 'Sales, profit and number of sales for today, this month or this year.'], tl: ['Ngayong araw', 'Benta, tubo at dami ng benta ngayong araw, buwan o taon.'] },
      { tab: 'reports', sel: ['[data-act="eodOpen"]'], art: 'dashboard', hl: 'eod', en: ['End of day', 'Tap End of day for a summary you can copy or send to the owner.'], tl: ['End of day', 'Pindutin ang End of day para sa buod na puwedeng kopyahin o ipadala sa may-ari.'] },
      { art: 'dashboard', hl: 'restock', en: ['Needs restocking', 'Items at or below their warning level. Tap Restock to refill them.'], tl: ['Kailangang i-restock', 'Mga paninda na umabot sa babala. Pindutin ang Restock para punuin.'] },
    ],
  },

  // ------------------------------------------------------------------ Staff & settings
  {
    id: 'staff',
    topic: 'settings',
    mins: 2,
    who: OWN,
    cloud: true,
    en: ['Invite a cashier', 'Let your staff sell on their own phone.'],
    tl: ['Mag-imbita ng kahera', 'Hayaang magbenta ang tauhan sa sarili nilang phone.'],
    steps: [
      { tab: 'settings', sel: ['#inv-email', '#team-body'], art: 'team', hl: 'email', en: ['Invite by email', 'In Settings → People, type your staff\'s email.'], tl: ['Imbitahin sa email', 'Sa Settings → People, ilagay ang email ng tauhan.'] },
      { tab: 'settings', sel: ['#inv-role', '#team-body'], art: 'team', hl: 'role', en: ['Pick a role', 'Cashier: sells, sees products and utang, no costs or reports. Manager: also restock, expenses, Dashboard and refunds. Only you, the owner, handle people and the plan.'], tl: ['Pumili ng role', 'Cashier: nagbebenta, nakikita ang paninda at utang, pero hindi ang puhunan at reports. Manager: pati restock, gastos, Dashboard at refund. Ikaw lang na may-ari ang bahala sa tao at plan.'] },
      { art: 'team', hl: 'members', en: ['They accept', 'They sign up with that email and accept the invite. You can remove them any time; their past sales stay.'], tl: ['Tatanggapin nila', 'Magsa-sign up sila gamit ang email na iyon at tatanggapin ang imbitasyon. Puwede mo silang alisin kahit kailan; maiiwan ang dati nilang benta.'] },
    ],
  },
  {
    id: 'plan',
    topic: 'settings',
    mins: 2,
    who: OWN,
    cloud: true,
    en: ['Pay for your plan with GCash', 'Keep your store running after the trial.'],
    tl: ['Magbayad ng plan sa GCash', 'Para tuloy-tuloy ang tindahan pagkatapos ng trial.'],
    steps: [
      { tab: 'settings', sel: ['[data-act="renew"]'], art: 'plan', hl: 'plan', en: ['Your plan', 'In Settings → Your plan, tap Upgrade or Renew and pick monthly or yearly.'], tl: ['Ang plan mo', 'Sa Settings → Your plan, pindutin ang Upgrade o Renew at pumili ng monthly o yearly.'] },
      { art: 'plan', hl: 'pay', en: ['Send with GCash', 'Send the amount to the GCash number shown.'], tl: ['Ipadala sa GCash', 'Ipadala ang halaga sa GCash number na nakalagay.'] },
      { art: 'plan', hl: 'ref', en: ['Type the reference number', 'Copy the reference number from your GCash receipt and tap Send for checking.'], tl: ['Ilagay ang reference number', 'Kopyahin ang reference number mula sa GCash receipt at pindutin ang Send for checking.'] },
      { art: 'plan', hl: 'status', en: ['We check it', 'It shows Payment being checked until we confirm it. Then your plan is extended. Keep selling meanwhile.'], tl: ['Susuriin namin', 'Makikita ang Sinusuri ang bayad hanggang makumpirma namin. Tapos mapapahaba ang plan mo. Tuloy lang ang benta habang naghihintay.'] },
    ],
  },
  {
    id: 'offline',
    topic: 'settings',
    mins: 1,
    en: ['Selling without internet', 'Brownout or no load? Keep selling.'],
    tl: ['Magbenta kahit walang internet', 'Brownout o walang load? Tuloy ang benta.'],
    steps: [
      { sel: ['#ksync', '.langbtn'], art: 'sync', hl: 'offline', en: ['Offline is fine', 'When the internet drops, Kahera shows Offline. Keep selling as usual; everything is saved on the phone.'], tl: ['Ayos lang ang offline', 'Kapag nawala ang internet, lalabas ang Offline. Magbenta lang gaya ng dati; naka-save lahat sa phone.'] },
      { sel: ['#ksync', '.langbtn'], art: 'sync', hl: 'synced', en: ['It syncs by itself', 'When you are back online, sales are sent to your account. Wait for the check mark before you sign out or clear the browser.'], tl: ['Kusang magsi-sync', 'Pagbalik ng internet, ipapadala ang mga benta sa account mo. Hintayin ang check bago mag-sign out o mag-clear ng browser.'] },
    ],
  },
];

export const FAQ = [
  { en: ['Is my data safe if the phone breaks?', 'For a registered store, yes. Sales are saved to your account once synced, so you can sign in on another phone and continue.'], tl: ['Ligtas ba ang data kung masira ang phone?', 'Kung naka-register ang tindahan, oo. Naka-save sa account mo ang benta kapag naka-sync, kaya puwede kang mag-sign in sa ibang phone at magpatuloy.'] },
  { en: ['Can two phones sell at the same time?', 'Yes. Invite a cashier and each person sells on their own phone. Stock and sales add up in one store.'], tl: ['Puwede bang sabay magbenta ang dalawang phone?', 'Oo. Mag-imbita ng kahera at magbebenta ang bawat isa sa sariling phone. Iisang tindahan ang stock at benta.'] },
  { en: ['I made a mistake in a sale. What do I do?', 'Open the sale from Dashboard → Recent sales → See all and use Refund or return. Stock and totals are fixed for you.'], tl: ['Nagkamali ako sa benta. Ano ang gagawin?', 'Buksan ang benta sa Dashboard → Recent sales → See all at gamitin ang Refund or return. Aayusin ang stock at total.'] },
  { en: ['Why can\'t my cashier see costs or the Dashboard?', 'To protect your tubo. Cashiers only sell. Make them a Manager in Settings → People if they need more.'], tl: ['Bakit hindi makita ng kahera ang puhunan o Dashboard?', 'Para protektado ang tubo mo. Pagbebenta lang ang kahera. Gawin silang Manager sa Settings → People kung kailangan.'] },
  { en: ['Do I need to buy a printer?', 'No. Kahera works without a printer. Every sale is saved, and you can open any of them from Dashboard → Recent sales.'], tl: ['Kailangan ko bang bumili ng printer?', 'Hindi. Gumagana ang Kahera kahit walang printer. Naka-save ang bawat benta at mabubuksan sa Dashboard → Recent sales.'] },
  { en: ['How do I try Kahera before registering?', 'Open Kahera and tap the demo store. It is saved only on that phone, so register when you are ready to use it for real.'], tl: ['Paano subukan bago mag-register?', 'Buksan ang Kahera at pindutin ang demo store. Sa phone lang na iyon naka-save, kaya mag-register kapag gagamitin na talaga.'] },
];

export const pick = (lang, x) => (x && (x[lang] || x.en)) || ['', ''];

// Guides and steps this person can use. ctx: { role, cloud }
export function guidesFor(ctx) {
  const ok = (g) => (!g.who || g.who.includes(ctx.role)) && (!g.cloud || ctx.cloud);
  return GUIDES.filter(ok).map((g) => ({ ...g, steps: g.steps.filter(ok) }));
}
