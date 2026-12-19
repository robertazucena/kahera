import * as cloud from "./cloud.js";
import { createSync, cents as kC, newId } from "./sync.js";
import { helpView as kHelpView, maybeWelcome as kWelcome } from "./guide.js";
((function () {
  try {
    var m = localStorage.getItem("suki:theme");
    m && (document.documentElement.dataset.theme = m);
    var Za = (localStorage.getItem("suki:lang") || "tl") === "tl",
      H = Za
        ? ["Binubuksan ang tindahan\u2026", "Inaayos ang estante\u2026", "Binibilang ang sukli\u2026"]
        : ["Opening the store\u2026", "Stocking the shelves\u2026", "Counting the sukli\u2026"];
    (document.querySelectorAll("#pre .pre-msg span").forEach(function (Aa, Wa) {
      Aa.textContent = H[Wa];
    }),
      document.getElementById("pre").setAttribute("aria-label", Za ? "Binubuksan ang Kahera" : "Loading Kahera"));
  } catch {}
})(),
  (function () {
    "use strict";
    const m = (a) => document.querySelector(a),
      H = {
        trial: { id: "trial", name: "Free trial", price: 0, days: 14, per: "", note: "14 days to try everything" },
        monthly: { id: "monthly", name: "Monthly", price: 249, days: 30, per: "/month", note: "Billed every 30 days" },
        yearly: { id: "yearly", name: "Yearly", price: 2490, days: 365, per: "/year", note: "Two months free" },
      },
      Aa = {
        gcash: { name: "GCash", sub: "Pay with your GCash number" },
        bpi: { name: "BPI", sub: "Pay with BPI or any bank app" },
        card: { name: "Card", sub: "Visa or Mastercard" },
      },
      Wa = ["pc", "pack", "sachet", "bottle", "can", "cup", "bar", "kg", "box"],
      M = (a) =>
        "\u20B1" +
        (Math.round((+a || 0) * 100) / 100).toLocaleString(O(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      V = (a) => "\u20B1" + Math.round(+a || 0).toLocaleString(O()),
      h = (a) =>
        String(a == null ? "" : a).replace(
          /[&<>"']/g,
          (A) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[A],
        ),
      oa = () => newId(),
      xa = (a) => String(a).padStart(2, "0"),
      j = (a = Date.now()) => {
        const A = new Date(a);
        return A.getFullYear() + "-" + xa(A.getMonth() + 1) + "-" + xa(A.getDate());
      },
      $ = (a) => new Date(a).toLocaleDateString(O(), { month: "short", day: "numeric", year: "numeric" }),
      Xa = (a) => new Date(a).toLocaleTimeString(O(), { hour: "numeric", minute: "2-digit" }),
      $a = (a) => new Date(a).toLocaleDateString(O(), { month: "short", day: "numeric" }) + ", " + Xa(a),
      Z = (a) => {
        const A = parseFloat(String(a).replace(/[^0-9.\-]/g, ""));
        return isFinite(A) ? A : 0;
      },
      EA = () => {
        const a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        let A;
        do {
          A = "KH-";
          for (let t = 0; t < 4; t++) A += a[Math.floor(Math.random() * a.length)];
        } while (s.platform && s.platform.stores.some((t) => t.code === A));
        return A;
      },
      yA = () => String(Math.floor(1e3 + Math.random() * 9e3)),
      f = (a) => {
        const A = document.getElementById(a);
        return A ? A.value.trim() : "";
      },
      La = {
        sell: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
        box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
        truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
        chart: '<path d="M4 20V11M10 20V5M16 20v-7M2 20h20"/>',
        gear: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
        out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        minus: '<path d="M5 12h14"/>',
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
        share: '<path d="M12 4v12M7 9l5-5 5 5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
        x: '<path d="M6 6l12 12M18 6 6 18"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
        store:
          '<path d="M3 9l1.5-5h15L21 9M3 9h18v1.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 13v7h14v-7M10 20v-4h4v4"/>',
        edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
        trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
        check: '<path d="m5 12 5 5 9-10"/>',
        alert: '<path d="M12 4 2 20h20zM12 10v4M12 17v.5"/>',
        shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
        bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
        back: '<path d="M15 6l-6 6 6 6"/>',
        sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
        moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
        bag: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
        receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
        user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
        menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
        more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
        help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17.3v.2"/>',
      },
      c = (a, A = 20) =>
        `<svg class="ico" width="${A}" height="${A}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${La[a] || ""}</svg>`,
      at =
        '<svg class="logo" width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="slg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7389F4"/><stop offset="1" stop-color="#3A4BCB"/></linearGradient><linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#slg)"/><rect width="32" height="32" rx="9" fill="url(#shine)"/><path d="M12.1 8.4v15.2M21.7 8.8l-7.3 7 7.5 7.3" fill="none" stroke="#fff" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.1 11.6h6.4M8.1 15.1h6.4" stroke="#FFC76B" stroke-width="2.2" stroke-linecap="round"/></svg>',
      Ka = (a = 30) => at.replace(/width="30" height="30"/, `width="${a}" height="${a}"`),
      ma = () => `<div class="brand">${Ka()}<span>Kahera</span></div>`,
      ka = () => {
        const a = document.documentElement.dataset.theme;
        return a ? a === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
      },
      la = () =>
        `<button class="langbtn" data-act="lang" data-notl aria-label="${s.lang === "tl" ? "Switch to English" : "Lumipat sa Tagalog"}"><span class="${s.lang === "tl" ? "on" : ""}">TL</span><span class="${s.lang === "en" ? "on" : ""}">EN</span></button>`,
      BA = () =>
        `<button class="iconbtn" data-act="theme" aria-label="Switch to ${ka() ? "light" : "dark"} mode" title="Switch to ${ka() ? "light" : "dark"} mode">${c(ka() ? "sun" : "moon", 19)}</button>`,
      ra = () => BA();
    try {
      const a = localStorage.getItem("suki:theme");
      a && (document.documentElement.dataset.theme = a);
    } catch {}
    Object.assign(La, {
      arw: '<path d="M5 12h14M13 6l6 6-6 6"/>',
      spark:
        '<path d="M12 3c.6 4.6 3.4 7.4 9 9-5.6 1.6-8.4 4.4-9 9-.6-4.6-3.4-7.4-9-9 5.6-1.6 8.4-4.4 9-9z" fill="currentColor" stroke="none"/>',
      chev: '<path d="m9 6 6 6-6 6"/>',
      refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.6M20 4v4.6h-4.6"/>',
      chevd: '<path d="m6 9 6 6 6-6"/>',
      users:
        '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5.5 5.5 0 0 1 3.5 6"/>',
      camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
      image:
        '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
      hook: '<path d="M6 4v8a3 3 0 0 0 3 3h10M15 11l4 4-4 4"/>',
      cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1zM4 7l11-3v3M16 13h1"/>',
      bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20h4"/>',
      gearc:
        '<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
      c_noodles: '<path d="M3 11h18a9 9 0 0 1-18 0zM8 3l2 8M12 2l1 9M16 3l-1 8"/>',
      c_drinks: '<path d="M10 2h4v4l2 3v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3zM8 13h8"/>',
      c_coffee: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3"/>',
      c_milk: '<path d="M8 2h8v3l2 4v13H6V9l2-4zM6 9h12M10 14h4"/>',
      c_staples:
        '<path d="M8 3h8l-1.5 3.5C18 8.5 20 12 20 15a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6c0-3 2-6.5 5.5-8.5zM9.5 6.5h5"/>',
      c_canned:
        '<ellipse cx="12" cy="5" rx="6" ry="2"/><path d="M6 5v14c0 1.1 2.7 2 6 2s6-.9 6-2V5M6 10c0 1.1 2.7 2 6 2s6-.9 6-2"/>',
      c_snacks:
        '<circle cx="12" cy="12" r="9"/><path d="M9 8.5h.01M15 9.5h.01M9.5 15h.01M15 15h.01M12 12h.01" stroke-width="2.6"/>',
      c_toiletries: '<path d="M8.5 10h7l1 3v8h-9v-8zM12 10V5h4M10 5h2M10.5 15h3"/>',
      c_household: '<path d="M7 9h7v12H7zM7 9l1.5-5h4L14 9M14 5.5h3l2 1.5M10.5 13v4"/>',
      c_eggs: '<path d="M12 3c3.5 0 6.5 5 6.5 9.5a6.5 6.5 0 0 1-13 0C5.5 8 8.5 3 12 3z"/>',
      c_bread: '<path d="M5 11a4 4 0 0 1 1-8h12a4 4 0 0 1 1 8v10H5zM9 11v6M15 11v6"/>',
      c_candy: '<circle cx="12" cy="12" r="4"/><path d="M8.5 10 3 7v10l5.5-3M15.5 10 21 7v10l-5.5-3"/>',
      c_frozen: '<path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/>',
      c_load: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
      c_cond:
        '<path d="M10 2h4v3l1.5 2v14h-7V7L10 5zM8.5 11h7"/><path d="M12 14.5c-1 1.3-1.5 2-1.5 2.7a1.5 1.5 0 0 0 3 0c0-.7-.5-1.4-1.5-2.7z"/>',
      c_misc:
        '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="3.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="3.5"/><path d="M17 13.5v7M13.5 17h7"/>',
    });
    const CA = {
        pansit: "c_noodles",
        inumin: "c_drinks",
        kape: "c_coffee",
        gatas: "c_milk",
        sitsirya: "c_snacks",
        kendi: "c_candy",
        tinapay: "c_bread",
        "de-lata": "c_canned",
        delata: "c_canned",
        pangunahin: "c_staples",
        bigas: "c_staples",
        sawsawan: "c_cond",
        malamig: "c_frozen",
        yelo: "c_frozen",
        panligo: "c_toiletries",
        panlinis: "c_household",
        ibapa: "c_misc",
        itlog: "c_eggs",
        candy: "c_candy",
        candies: "c_candy",
        sweets: "c_candy",
        chocolate: "c_candy",
        condiments: "c_cond",
        condiment: "c_cond",
        sauce: "c_cond",
        sauces: "c_cond",
        ice: "c_frozen",
        others: "c_misc",
        other: "c_misc",
        misc: "c_misc",
        noodles: "c_noodles",
        drinks: "c_drinks",
        softdrinks: "c_drinks",
        coffee: "c_coffee",
        milk: "c_milk",
        staples: "c_staples",
        rice: "c_staples",
        canned: "c_canned",
        snacks: "c_snacks",
        biscuits: "c_snacks",
        toiletries: "c_toiletries",
        household: "c_household",
        cleaning: "c_household",
        eggs: "c_eggs",
        bread: "c_bread",
        bakery: "c_bread",
        candy: "c_candy",
        frozen: "c_frozen",
        load: "c_load",
      },
      Ca = (a) => {
        const A = (a || "").toLowerCase().replace(/\s+/g, "");
        return { i: CA[A] || (Object.entries(CA).find(([e]) => A.includes(e)) || [])[1] || "bag" };
      },
      fA = (a) => `<span class="thumb" aria-hidden="true">${c(Ca(a).i, 19)}</span>`,
      fa = (a) => {
        if (!a) return fA("");
        const A = (a.id && s.imgs[a.id]) || (!a.imgOff && a.name ? MA(a) : "");
        return A ? `<span class="thumb ph" aria-hidden="true"><img src="${A}" alt=""></span>` : fA(a.cat);
      };
    function bA(a, A = 200) {
      return new Promise((t, e) => {
        if (!a || !/^image\//.test(a.type)) return e(new Error("type"));
        const o = URL.createObjectURL(a),
          i = new Image();
        ((i.onload = () => {
          try {
            const n = document.createElement("canvas");
            n.width = n.height = A;
            const l = Math.min(i.naturalWidth, i.naturalHeight),
              d = n.getContext("2d");
            ((d.fillStyle = "#fff"),
              d.fillRect(0, 0, A, A),
              d.drawImage(i, (i.naturalWidth - l) / 2, (i.naturalHeight - l) / 2, l, l, 0, 0, A, A),
              t(n.toDataURL("image/jpeg", 0.74)));
          } catch (n) {
            e(n);
          } finally {
            URL.revokeObjectURL(o);
          }
        }),
          (i.onerror = () => {
            (URL.revokeObjectURL(o), e(new Error("decode")));
          }),
          (i.src = o));
      });
    }
    const wa = () => c("arw", 18).replace('class="ico"', 'class="ico arw"'),
      ca = {
        AN: "data:image/jpeg;base64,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",
        MJ: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wgARCACwALADASIAAhEBAxEB/8QAGwAAAgMBAQEAAAAAAAAAAAAABAUCAwYBAAf/xAAZAQADAQEBAAAAAAAAAAAAAAAAAQIDBAX/2gAMAwEAAhADEAAAAa428zB6yqR0Bjymyz1hsbM4GcmkIj0VNd08Zig6tZeWr6le6YV9tsFRwiCLOXxboRtsiqtIFInYw0dvF3Gr1aNIuysRvPUNY0TLGuc0yL0+NN0w2PbZ1nTwjgp+lEMkisGNL2C8yNWoq4qNK2LR1nouLP6mv4UFnqPm9OrZku3hdnn79jnNFeEvR4iwQxez577kS7ivaLHpAaEMMOjx0L3PJ8uaEGYARQILEGbzqlwt6uLR6FA+25uc5FBYxk2vlU3Is7Mjpl83Ypp11955ZjNdOj0akeLX1aM3TDIHaBTNJ0ery1w60ef0e/JTGcBObfWNZNZsMdl0uS6GXN1rq24ekrDriorobocENh0GD3G1yJc9pEF56FhfT18FNV0UPLJWUofPfpGNy3gzRNuTvaSDXWm3VDYDwZjomQh6U+X3ASLlZD3bmbCsqenhA8d0GU+yZGq/yPmlkheP1CICNSqVmo45zVOkkNZW7XSDxEqbL+ofN/pvRw1elHXn9CzgT97gd9zwsoi+ifL8OtspbXY9Wbdoyt82I0xkharWU1WEatmtjsvjP2Tr873LIk8jKIc6gzFL6MF8xSht8TytXrHeTe8XoeicpNWIi4i2QZ0XJL883R9HHxqqu6eTcan4/wCF91j8i3CPmUe9ojyXAhzs40bQvo4+7TGYcseuhlqVT3Pj21nJY2Ua48srt6OXsJ8F26mbP//EACoQAAICAgEEAgIBBAMAAAAAAAECAAMEERIFEBMhICIxMzAUFTJBIzRC/9oACAEBAAEFApqEdjGbZrXcTgsVo+zHQwiA6lmiNlTTk7P8NnoWW8yk5ypZXwAdljDcKTxTx7ltBEdSJhXe+2pqHuZm2xZ+Yg1ElaMYEEbgostSG6GPfsNYDFYA49gtTuRNTUyX8VW9ncSVDcSNfXWLOqASzLutiV2NKseeIccnFjfVpiXGq4Camvh1e3dm9BZXFfjLMkmKjWGrCLSnBVR/TieLUI1H/GVVuA6m9zBs8mP8b38l+5XOYWFmsldcx6tRQRF3DuOBD2uEvT3Okfq+GW3DH7AyuosVr1KV1K13AvoTUZTGTUYES2W+406R+ub79Q/6h7Y9ezXWNVhIoSL6nIGDUDCM6iG+vbXVmOJd6ZxOkfr+GUnPHYairMdNBgdFbDPHeDXbcsSzZ5RrdS5rbXGNbBU6Rfa5Kep0v0/wAmfT476klSfUps1qqBmTVqqwA02/TezWiIBaunVLFFRSXL9GXi3S15E9wIBOtJqxB6q0Jyhquc2YRaCq2uJXBUOL1fZ6C5XBrgodC4d5eNCwbPTa+GKYe4nUaPNQp/5KPwDCu4w1EQdkH0Mema1OI16mV+ANvx4IYZrvr1anC+gwRV9FYzIpUgwfrZ9Su1C3D24jepkNMYcst4RCIBOM1NTqdLLkVNqVP68mpkZuph6JbiCLl4fUnL1MbMnl2Ln9WGdJw2EaszwzwwVfC8cqf9JZLbvWOsuVxDbkrPO83e0x67ZkjiyXenvm+UA0vcj42r47yPZX2mhF1CtZnjSAJCwEu0848T/6wk55P8PWadGFfpleStMNWyJ/b7tDp2QXOBcBlcsY41ju+trOhU8m/htVXrqsXnS019MjFIdcvJqi9UyJZfkXxMf7CsAXsBHbiOn5z4uUjB0+eRmY+POpdXW6ipittVk/IsGjX4nnjrEsKrKl2dCP+ch92THyrqpjdcdZR1LFum9wzL6pj48t65eZb1LKtBO+y/s3xbFs2rJsW0tOLyut4F4re/FXfkbf84sM3MPOuxji9Wqth+K/5H8Vua3pvDDYM+sLrLrwI9hdhLP84sPYQfJP2RxFdkIyp/VRsmFi0An+m9vBD2Hb/8QAIxEAAgIBBAICAwAAAAAAAAAAAAECEQMQEiAhMUEEEyJRcf/aAAgBAwEBPwHSMShFDiSiNcIoWv8ABRZNNEuERC7NqRYmSVol1xxwvtipDem4UrM3nhR6GiOjh2RVGZElT1x9pFG2xIRssoyknb1wvuiJt0SooSMzrjB9DkN6Wbj5D744MnokrPzXQt/s2y9jdInLc74w8kWWJ/pDZmfQ+MPJQsleT7UXuMvjh//EACERAAIBBAMAAwEAAAAAAAAAAAABEQIDECASITETMEFR/9oACAECAQE/AcN4ZImJ/RBA2kUwxasfRynDKXBS51rrjwcsSw6SILekk9iY+8cxuS2xZrEzlA3jk0SW9LgxPDc4ZaWrRAjzEFpda3aP0pcMhDQ4SEpEoWYIKvBr9Kah1HpaWYzV4IdH8PjYlxLfun//xAAvEAABAwIEBAUDBQEAAAAAAAABAAIhEBEDIDFREiIwQSMyYXGBBBORM0JSYqFy/9oACAEBAAY/AssLYUgZoVn9K69KWC5it1pTWhWtOB3x0eAfNIpAUqT+FotAoV1NLtgq/fOXK5rMBco/K53K2Gz80lSrK7VIoNjnDB2yXKs1TSVGS9W75nuO9LlXK9K6LyqSAtVrQ1d75cQ+mScndd1plNHe+XEyyozSVYZH++V49MvKFF1zyMkGFcyooaOGZze2qahSVouVXrMmnqjtQpztszHbhMUrla4rnd9sbKPqXj5XnDwppCnFLR6L9XEv7rlxL/8ASkC3vUH+U5rjVsq1eUqVOSCtVKilt0Gjtn9jbJopUVtodleMmE3+3QL7cp0OThZqiX+ZQrLVDh1XC/UZPvYgsf2joPG4ycTtVfBXMLqAVBsrvKvkA6OIw9jQUlahStRW1MJv9uk3Hb7OQKuFxYchfq9rptsQSnNLxwjuieIQUfFXMr0fjHtyjpOa/wApEpwabsvZFpViuPA+Qm88DsQjcMRBdYHZceKeJxpwBSvuftPmCDmyDPQ8XEaDsjhfThwvqTso7oHuKXCmCoLVrxK7ldEq3YU8PEcPlWx2h43EFRiBp2dCilgfuP2avDYxn+qzsU29IqFdWpAWhXl6PhujY6K2L4bv86etPRX6wrGSanP/AP/EACcQAQACAQQCAgICAwEAAAAAAAEAESEQMUFRYXEggZGhsdHB4fDx/9oACAEBAAE/IU0dMqVDM8Iic4DgtiJihLK/iXv9RfFy0G89jM20gBje5VytAlRIkqMyYSgX/OdoO4Ot0EGAR0M4hX3BeEpU2Vt+J/aJvsZtXFQNQVElQS5ux/ypmwdkBkx3uPlnEPtlP+BMp+7BRBawjTGBiGOYlkgfEZzK0wMJA0DVM2R9e5d8jcxwRVEVyVDY8xcr/EzifMI4AItlGN0GtZuQOCAYslydTCS5XRUqVLHYNvvQLMHLiULKJmiWpLKTEBcohslFdwBiC2QC8ojrkj90Ft2Cn4rRcZdeUyYAYVLA8RTqMxcxlILi0VMZz+FiJHJ+4Q2f3HzmG0lDScx2fWm5cLYgu444hF40E6UHMP1Km7Kd35Snf5Tbj7RXEcZq5nlmWYKWgzDni9CwYbyVibtKhSA6QW+5zxATSqVY4mwsh9qS8omdLhW02QrPDvMseLqF1qeb1F3S6lhXJxKAI/km7IaqCthTmXYkxQOwTzELtX7Jdl35mT+5d4jeGS4kYwJZK03YeolWOYB3RjonJDODRQ4s5dUHAc/MsEBKFTo3eKSyr0Q1J0gjGDDnlJIOGOzjLH0GJYx4gWzJSF8e+wxbqaqJVFBzKv1b+8AY8yCyxOBEyp4aDvO5aBlOgIwIZ6w3k5lY4krB316ijc9x1UYLa/MQ3CVvzBl6gbsnJCwCQMdxAcPEVplTygOzBXwAQJkh2Yr2VYp+OZ7E+5A6XMw29TZ2PMWUu9xsHzJUqPaMlkbF1kfiGz/31BqFkKQkhIO8QMTYweUDuYnIcaHfK4rCIJWywXrIq1vwkbq3omwZky1biLfCk/mIipaUfDy+n6hz50FK3Cvm7TghdycNPEvIl+X1lguBKA7kblOKGA7aniArWtCvhRrdr1KWEdv7hr5Ynw+4hmAV4VDuIA4gtLzLSUt2VZyL9Rjq/FjmP/Jl3+NhoLaYReROIr2tTmFuxdPiF1U+0d20QbwrAcrMc0xDPvE5WFSXaeeYypUqPxE0WFuo6iyD2Sw30LIskU3A7bUr4mKth9zKJ+FB9whcbDDFlL1BThIKOwhAKtVu5G2p0eyVK0dSAekG38Q9BjjfSGjYpZT5PUMCZjMFpudx4V7piPtURBC7o20e3FvDk8xn0hI0fWEfIwFJaIKC0I8mhRYHoPuMtR5LRoGuP6oytbl4m46liEDM24mS2hm/wSjeCHFPLMLBoveJDd96PGgjJ3vmUry9mVFertoZFmCE4hVXDBG82RsLqXmcIyjZ84rTj4VywKJbM6fUQN0ni1GdorlpJSj+Cnab4T//2gAMAwEAAgADAAAAEF2I81tRAmac0nkWd7dU62HQnXQ+3gOFvbiJctFenhv0ppaGNiF109AvgxKJP6UZ9iWqar3RZzkQ/wAnmOS0VyiCW5pYcMy7eXG0Y42cH0eyIFJ7nq1TvApuBlcb/8QAHREBAQEBAAIDAQAAAAAAAAAAAQARIRAxQVFhIP/aAAgBAwEBPxCy39wD1Dw4QpYWedGGcglyFYg7e19R08b44L7sX0vkQi2I8o6SffghssK9nSWM+4BDI+/J2fsGYLvFJG31auXYbgR4R+KfpZ5bHkt2R1FGoWgx4LSuiVu2dC7tJ16kCPr+Bx23CX2S/Fq/M/G0mWhP425bsPIKB94j3KOtnwJfGgZfAxgzNhIx6yPEI2HwXoujkXEcZa/LmPhv/8QAHREBAQEAAwADAQAAAAAAAAAAAQARECExIEFRYf/aAAgBAgEBPxDjAlX2XwGO/B6n9l2EyD2U6n43TjOEvyWD3L8Sb7dZ1tg3lsvDwGR3BaeW/U+p5es61dUyCQgws3d7S03kYtg92/BM92Xgm/djozkqaQ7gzJ/boZb+yF6tLLOE2yUYAdSPElPBDrZ9sk/DL6F6EJ2W/k8n3MurOORN/cDpfUs+mDPZVdWDEgyzn2l3K9zWGd4cF//EACQQAQACAgIBBQEBAQEAAAAAAAEAESExQVFhEHGBkaGx0cHh/9oACAEBAAE/ECYlI0KMJLJoBMMq78sonC5NsoUHI7X5Y6oHe4yPgCDaJXTGRYLbjsAKgWp0maMapuU4Ng1H3gAI2M11KRQMRFpIePoZPTtqVZaAtuVhBoP1NbBGWLejAQkJOLhNfz4moG1y5mW13mLTM9S56U01qJdMWLNweoRatdkKqFWn+QtPFAJr0VmLiMZbId6BufkBCjBmpasvtlKlVEYXGsB+wrQeSHCD4ogcgvcj0L/LK6mWhjV9WWxPadkxpp8yyZdHIgUuU7p/z0NRWWGo3juoNFEKPa1LJqJz33EC/LtIVc2+Jek4e5QGBxZ/Y1uThlhzwQSvyNh1wEP3g8SqfgvmE1azBBvxGQxmsy3JB6lgc1Pjv4gkZEvEOiUCV6msKbnBZM7a/IINl/yYdtvBFowP1iUktXGFPh/8ltA9xdOHtKoj/My9B7Q0Cc4jmysqDLKjB/1EzwlJ3DAVQyTCEXjTEGCVF9CVaC5WoLFdGAJaxmYF8EMKjXKKUvgILzPaCDw8wuD7Go8HuFKnSvRb9y+H14QTGOqMNFUsbIAhayhVP9iplhJn3/2IeI0j6RZAZA44ioncebZbDfRBSFBhkDwvqBlhduUbQjwYjkmOArF/pKNMMaBW9s/GCI6nhh17dkHkS58kwxARVgfOIsJnFhEAlTmt1edToYrxM83MfBXZjRRGNSYtd4YZZ9Oo7FT2uF4HmP8A7KUU69sTwHhuFa5LEgIOAeJXY0sy/Yv5MUaiwRHobVB5CyU6XPiWgbaIZyKfcGql5f8AIpqdJmFiJ3mZHoVd6lAul03KjQV8wnbVMQ+bWBEkvCNqso/ZGxlME0+SGlMVSG8WjAHdP2I+kKfQkpIljDGViekXAI+dvBBJykvGoHp4SGgHIrMzb3ZMUVwajgrW+IAJg45lEGcLqHqEyjgIYKlVUUYKq8oXtrwIXcxO1VUYQ4G/iY6ilzm5VDDOnLBiAEZsPZ/9iQ5ufHM+sOd/EsFs5AW5ZFXAUeXRDBEfD6l+E7Bh99MBfF3cZUtnHcbUErFgb0RdeYCqB7P1EcddCk9yEA7Lk/kJAHqlGEysB+eSYOPimj+QHMDiGVzNAprvD6H1n4iA72n+QHT3azMPSkq4UIF5Nsu1l4u2XwJPKCfZZ/s0XEHmMzNS/mzyHtK0nilyS5WHhZcr07YhUBeqmzMgfdQrKOT2KhzAsbQ2VOIAlgp9oGqvIKaGXc0MPmDEwcS4N+wYtHR2ypjwAtgCsLcKYdZUg68uImS3I1cUapboSyImqmxEe2GbtkPt0qOhuosuyZoAXBGoyzM0wxtWwkGsj03LFnbKG8te0B0GxhVbggbuZl5SV1MKquGOc9lw4V1RTBUMU2BmXw4PMoQ1G2W8ZiN90teUJmnb6vR8x1Ytu4+aNcS4FpAzqEwjf95FVBgRKBxEYBiWlLpPBBlq2fA+YhVbvRjux5xL4R4RzMiB57im63p1KMsnvEc3Mq8wfZqVUaPoRxsmHZAdQOCBAlSi4giOSKrFS3KyP0kXQaslYFG77EAo9p1DHBjIgmgv3jtl2n/sGFs8yhIPaXVesvr3XMWFsHBEMubbgNv8gISdwMQysSpzKid3Co12fp9QBGAALQrLK5KkJGhcJsI8kpb4KIGruCKZF2k8BCFsMtyXuEBbRLaC6qEVMFt4qBUAq3YTFjuOYBysiyvqj5YMsbQ2lIZeJeIynE44RAKZfHcSIwZSCg1xxLoWD7OGH2ADpI5FmWovdPXiAhhQBMFZdv3EYJkaSv2WZ22zbrnx3G2KtC57YgAKqGvE6nR8TEQEL5LTf7mxguxR6QsY9YoYlX6RhuC2ozpXc/hmM2mrE8gDz/Ipl0EheMzy8vqVwomXxAjbSady0UeylfUSk0yAk/JmomGu0dM6ZDrxNHKDUwTa8WwqOag7e4HUQW6jfjU0TC4z40/kGHGXa/dx+wHz2Esfn0YBILCnnX6uG3AVPscfkEE2agw/UltV3CnuiTvBgy6GUuLxs3iGI9j1EpF4cLl6nhBYhYuSaeXlg85YeYwpwYhydqGiMKmKmPW4AUP/ABDj4mZhxaseHj59FUq4IvERKbr/ALMgLKi54X2TCEarpg0SmxlFWEeqiaFRzHmAOjtjyWnR0TyYIbHdr+wMTA9AURZqaeIkDlAwxMQOOpVoC1MI6qVrNnU0iOVK42NnEKiAPeDo1vqXfFwdTBiYd1mXC8GJoms28wVIxqKf/9k=",
        RS: "data:image/jpeg;base64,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",
        LB: "data:image/jpeg;base64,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",
      },
      _a = {
        "Lucky Me Pancit Canton Original":
          "data:image/jpeg;base64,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",
        "Lucky Me Beef Mami":
          "data:image/jpeg;base64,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",
        "Nissin Cup Noodles Seafood":
          "data:image/jpeg;base64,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",
        "Coke Mismo 295ml":
          "data:image/jpeg;base64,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",
        "Royal Tru-Orange 1L":
          "data:image/jpeg;base64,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",
        "Kopiko Brown 3-in-1":
          "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wgARCADIAMgDASIAAhEBAxEB/8QAGwABAQACAwEAAAAAAAAAAAAAAAEDBwIEBQb/xAAYAQEBAQEBAAAAAAAAAAAAAAAAAQIDBP/aAAwDAQACEAMQAAAB2GOWwAAAAAAAAAAACCoKgqCoKgqCoKgqCoKgqAgqCoLLqia2s1JkXa7TyNwtRYDcjUNNutM5l3CTXOoKgqAFAAan2xqjHTLwy4c76j08cvQelzPKev5MsycMhtwd/MAABBAADVO1tU56Z8GfFnf1PS+baz9r4XjcpfrfjuUlnPHzzrbo7eYAACAAAuqdq6qzvNw59LPTs9nyPQOfbw9E73R6qW88eSXb0O3mAAAggAC6q2pquby9Hu9HPTh2/X68vRnbyS+NPpPmrLkx812/Dp5gAAIAAC6r2nq2bvS7nRz03VZfV5AHxP23wuN/JcZfP6dvw6ecAACBQALq3aWrZrj0e3503976usms7NayH3fwPPhnVzYcsu4JZviAAAQVBUF1dtDWM11uj25NYGRNY2fEcWenX58Mpt5G+NQVBUBEVBUE6vb4V5mD1MdnmT0oec9Cnn8+9yOt2+WWXnyiKgqCoCCoKgqACKIoihYKgqCoKgAAAAAAAAAAAAA//8QALBAAAQMCBQMDAwUAAAAAAAAAAgABAwQREhMwMTQFEDMUFSAhIkEjQERQcP/aAAgBAQABBQL/AASRm9UIfokAtLZrWazMOf8ATJJhxiw5/wDFOzVutMzepFmRsysysysysysysysyBmzNaXkjsaGhmNR0pS1bUUr10tBJEFR08qYeweTWl5I7Go54vbaWFqOIMo+oyVgk3VWMu4eTWl5LbZZSm0RkwxE4hG8p5UiyyRCQug8mtJyW2CZ4JYqo4gx2p7lTKoqjinfqUxDNOU5IPJrScn8H2qOHPb3Gpv6vuHk1pOT+C7Zl6aSTMjnkzpO4eTWk5L7Eh6TVPC9BVCvSVKagqiXtFXl9g8msfJfZ922+FNPD1FSA8UoeTWPkls+7bfCE6LpzGTmYeTWPkls6oeuAMPvdEve6Je90SrOux5RPZme6Dyax8g9r/d8Xa6ZrIPJrHyDVvr8w8msRi1SRNlXHOuNrja4512yiccQuGddvTG4+s1iAUQMsDLAywMsDLAywMsDJgZCA67snFYFlrLWWstZawJhTN+ysrKysrf3v/8QAIBEAAgIDAAEFAAAAAAAAAAAAAAECERASMDETICFAUP/aAAgBAwEBPwH7qVmpqamprwhi0WhNPjDGpqRVcYZ8lcY4tHwWuMfZHjHGiPTQlXjisWWX+b//xAAfEQACAQQCAwAAAAAAAAAAAAAAARECEBIwICExQFD/2gAIAQIBAT8B96SSSSdFVoZDGmtNVsjIbnS+E6Xbs7I0vhVrzZmxufP2v//EADcQAAECAgYIAwgBBQAAAAAAAAEAAgMREiEwMTKRBBATQWFxcrFCUZIUICIzUqHBwiNgcIGisv/aAAgBAQAGPwL+wjOMV0/Uoh3zH5TvKh+qgcTXmo/A1Zpo3bOf+qhneXGf2Wk8LvUoI3Flaad9I9giG3U7eJV4j3VyuVyuVyuVyuVybVvt4nUe+uBRkdtWOHNezw3Mcfq3L2T4RE+yD6cOIylRmx05FOL40CbfCHV6287eJ1Hvr0fR3vobZhbTHhWlOjxNmZbJpbX/AJC0PSWRKQc0tJNVYC2EGA2EwxKTq5zrUVwg6PQq/k8etvO3idR76qLKzzU2tnXKpPcG1MvQY0TcV8t3lhWA5KTgQeOpvO3idR76qYAJCc1sqzNRYzwKWkEgD7laO+dKJKkGm4ArZ1GgJOG66UkQaNZndxmg594q1N528TqPf3NFl9Lv+lC+mUPKQUad9M9/cbzt4nUe/ubItnIzafLzUMFppsFGl5hbSjJxxcT5+43nbxOo99bYjWD4hOU61Xo78l8iJ6VVo78k5xYKhOU6zrbzt4nUe9h7FHggFo+Bw4J0M3tMk3nbxOo97A6RtdrHcKmjci917jMpvO3idR76xD0mc21UgJzWN3pKxu9JWN3pKLNGDi4+IiUtbedvE6j3sm87eJ1HvZN527ax8x0/Un3TmPynXSofqoN19eajXX1Zpt0qH6qHdOZ/Cj3cM1CulRrTbp0j2CNGUqdvhGSwjJYRksIyWEZLCMlhGSwjJYRksIyWFuX9Wf/EACoQAAEDAgQGAwADAQAAAAAAAAEAETEhURBBYbEwcZGh4fAggfFAUMFg/9oACAEBAAE/If8Aq3F04unF04unFwnF04unF04unF04vxhIR7wFJrF6AcgaQZMGPHPyQySqNdMo5NT5a4VEA5wa17oizDyeiggABj+tAp9I4gBgQuWKLXMBObIGiAtAESjJ4okKFvOTaCtCL0Oi03RabotN0Wm6LTdFpuijKOWqMniiQvf3YRoMQtyEGAk2KXl0ExmrI7cATUmx0PpQDbLBRKKba2x7DujJ4okL192AdUJPodSfPQoMIjCzyDoiAKq+OKkZZoNEaR5mNSfuVmEWfmPYd0ZPFEhevuwgHECwCAfqjAnKg5fkgImXiCKssqmRdA1BLQ6bYX0EUDHDsO6MniiQvf3YIjHJyf8AEHBhiPMMg63UpDuTdlJLgFKN9mUJVJK4OIFJ6AAPLuhVTB9GnJNcMQ5k/wC4dp3Rk8USF7+7CVcOQd53hTtrZDOkt+b4dh3Rk8USF6+5FTrhN5V/mhyKIMUo5H2FPoo05mh/h2HdGTxRIXr7sEqozjYYLai7Zft1ejdm6LF8z0jY9p3Rk8USF7e7GY+XxMEigl5PoqcVn9Fdh3Rk8USF7e7EYPiBzuop5aIvjmE1K7TujJ4okL29yNJIHgiY0Brr8NttiBg2oHkoRNKrtO6MniiQvf3I2UE7n8miaLte6MniiQj9/MjDJgIunTp06dPqnR9HujJ4uYT0UfNIuvBIXx8rz8kJKk+xKMlUPchB8eKefkqM7DyUeWk7cfSdJLQ5GdjKLI8pdkGELJNErM8Uqs2y8FI+FI+FL8EvxS/BIeFIeFLxcvAiHGcwT8oArKY/gt8gN/ef/9oADAMBAAIAAwAAABD77777777777748888888888888000IAMccgU000AACy3f/wCpoAAACCComteFFqCCCwwwJ2V+PaYwwwzzzNS+eVkbzzzzzz7mU8pa7zzz888jcxy2F0888MMMu/OKCesMMMOOOwdjL3GmOOOPPPPvvP8A7zzzzwQQQQQQQQQQQQf/xAAgEQACAgIDAAMBAAAAAAAAAAAAARFBITAQMXEgQFBR/9oACAEDAQE/EPvD0ez2ez3ovwirkyC02JMU1PYlTyyDE6bETgaWBJMmxIutNxCbZjYmdOdNxc9X/aK0WE4G9zwpWAus6HF8BP5n/8QAHREBAAICAwEBAAAAAAAAAAAAAQARMEEQITFAUf/aAAgBAgEBPxD7VrK/Th4roHDpxo15Fp0S5eHWeQWKnkU+uKxDqdtSx6Yjz6PzCxIAVxK7jeBjKlSpWG5cuXF+/wD/xAAqEAADAAEBCAEFAAMBAAAAAAAAAREhMRBBUWFxkaHwsSAwgcHxQGDR4f/aAAgBAQABPxD/AEulKUpSlKUpSlKUpSlKUpS/Y5Ducp3OU7nKdz+wcp3OU7nKdzlO5ync5Tv9ilKUpTykK51Vj4BLklXQdxKO9yk8p2XZCi1KrhTd66uplSrPNEF2X8Cj0qTy0ND7J+BtqNow7U+erqRaWC5aYp8s9zFALaVPC/uC6DbV7nhj23zqXgVFN9DJGJdK33ZJZU1wUxLkeUylKUpfr8pDLXltgP8AnhO/gKXxj+GP4bYb+GP4bYZGC+S4Dyn9dKUpSjd5bBGAsxjFdRkpYERXXPcdkC10albUaWlmWRgAvpLOnLGtMFqShKcWFNZYrW6bZvWpHR6O9ClH9XcG7zKUpSlKUpSlG7y2SMNkNWzyMaxb6pHp+0mEpEeLUDrUccI7oxJjrLJExln8ELILhQEd0LCf4JodVp0st91W5oUo/q7g3eZSlKUpSlKUo3eWwRgd8VMFwTZJt8B6GpqVFWozpvI9AbUL3Dy8tLCxvEmXGsSpJvV8kM7b0lcLhNZu1EnKVzT/APOTML+Tvk9HHs97wDd5lKUpS/X5S2SMBlPLMSfHJXg08NN0RGxQ000NI1FEYf1MiSKm0kSZVrWuFsiE2TBIuGnlcYia3i9PTMz01RZJwNYxsUmIMnXj1016jXMyACjrKebW97/iFG93cPKf10pSlKN3lsEJwZImNW1iuaaz8z4Do6cil/4OpBP5iUKUo/q7g3eZSlKUpSlKUo3eWyQ0GaLkJ7KKkYkmKZgnujXMx3AGhbatTFGrdJwMyfprUVEKbhNrOaWalKP7u4N3mUpSlKUpSlKeUtghoM1sV51IiIPSpxWZ13j50RVv90z039ErQqn+6RmcxEHDclK9Wi+VZyKN7u4eUylKUpfr8pbNDwvUT4r5ESSkkkkS6EWyIeh25PdByoWdY41Blqb1WjbE34H93cPKf3fKWzw8LYdV8mcuC+PoZnoYDU1eHFhtuxYRzVeIyvyz1vAeU/rpSlKU8pbBEhLZPRitu4oFFCyoixU+R7V+j2r9HtX6H8mY5tZaTy+DE66DHbyTeR/FSje7uDd5lKUpSlKUpSjd5bFFxofS22sPBSlKUe9LDjQzJqN7O4N3mUpSlKUpSlKeUhWqiHnTazzFDLrpHFdyOK7k8V3I4ruTxXcng7kcV3Eay6vIeUylKUpfrTnWRKbqDWF8Uuu4TuYzNWapy08DqlzrJTEsc+6mW2ZzWmLol13GO3dzWVm6JNNxaJlyKZ1nn8h6sDzVmi8sPyMtqWDUeb5NNwpI5t7x9VmvIgkLEq3Bd8t8jFNld1hMk3Dd6z+7oG21W8t63grx73I90fB6I+B+ofB6R+heofB6I+D2R8F+fW5C81Pbd9hSlKUo87BXcV3D5B8p0i5RchHccFsSwUpSlKUpSlKXZEQRwI4EcCOBHAngRbKUpSlKUpSlKUpSlKUpSlKUpSlKX/K//9k=",
        "Great Taste White 3-in-1":
          "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wgARCADIAMgDASIAAhEBAxEB/8QAGwABAAIDAQEAAAAAAAAAAAAAAAEFAgMEBgf/xAAZAQEAAwEBAAAAAAAAAAAAAAAAAQIDBAX/2gAMAwEAAhADEAAAAfoYyuAAAAAAAAAAAAQJQJQJQJQJQJQJQJQJQJQJQJQCBKBKBOvPnrPHtqNnNtbbvM5HqcvKpj1Tzudov1HutFs4O7SkoWiUCUAEgAOfo46TwbtO3m01Zeb7q2tsK/ZDrx5emJxdQi54+zrxDWoAECAACvsKvO2nLHThegi431v5W2uohQcXqeMs2MxFh08/R2YheAAIAAAqLekyvlq26cL45uis6OK0SqMrBWZQLbbjl3c4SAAgQAAUN5Q46btOzXjdn18V5zz4ca27WjdSJnHZEXI7+cAACAAAaqW2qufWdmjqpPoR6XKBoq7Li5ta3fzdfHvaDu5wAAICQAOKv7OLm14unxfoKz6vdRkeh2eaXi08xY/Pa2+jd1dZ0nvHbgAAAQJQJQKrjtePm1qunNjfE10nbOuE7Y1ZmdtS3O2fah2YygSgSgEISgSgRo6MJV+ix1zFfjYQcEd8xNfNhlSa+yy2meULRKBKBKAQJQJQJQAISISISEwJQJQJQJQAAAAAAAAAAAAAP//EAC0QAAEDAgQFAwQDAQAAAAAAAAIAAQMEERITMDMQFCAhQQUxMiIjQEI0Q1Bg/9oACAEBAAEFAv8AqzLAHO92rI3TVcLppo3V2f8AEn7wYCuwOydnYLtja12ImDNkYmqZk1ZJbnHvFVDKerPtMvHDCyywWUKylk9ssr0kbjLq1HwFOnr5Bp+d+7zw8mVbEBjX0xO1REXGDWqUKdDRyZ8EMgUklNgpaf6vVKMRIqKJz4wfHVqdwVMeCPPEVmjhTWTRAIjQ04ScIdvVn3mRsxLAJPkA4HCJwy0TOLwTYhacZOEe3qyd5vDpl/SftLudA/HV9z8LEyzRw5guJExPx86r+wp0zYiL09FRzCnikZYDTNK3ENzVl7RCiVN3qOia2TJEOWod3VqNkUSpP5HROzvFbIplT7urVbTKeoigUZoa3s1bGmqolnxKoqMSf1OHmFTfLVq/bx6jfnPTmdqPoLuLRG8zdmpfbVq3+tGASL2V1fo8qm2tWWDMd6Ymd4CYXEl3Yv0e1/P6+b9qd/s6xIuiywrAsCybqNsI6zsnFYFlrLWWstZawJhTN+FZWVlZW/3f/8QAHhEAAQMFAQEAAAAAAAAAAAAAAQACMRESEyAwEED/2gAIAQMBAT8B+0K0LGFjWMqwoim4nWqeands7Gd29W+BzSqDk2EY9YjHBsILG1YgqWwnRwBFFUaPjnUq4ouJ+/8A/8QAJREAAQIFAwQDAAAAAAAAAAAAAQACAxARMTITIDASFCFAI1Fh/9oACAECAQE/AfdNkIjlrFdx+LXC1moODvI3vtIyoqBQhRu+JjOqrJmO+LaQVlWQtviorScF0lEU4Yl03ITiip8pt+B+Sc2gqhHeu5ch8lS5Q8uBzXVRa5WnBy46BdDfpBjW29//xAAvEAABAwEFBgUEAwAAAAAAAAABAAIRIQMQEjFhIjAyQFFxBCBBgZETI2ChM0Ji/9oACAEBAAY/Avysu6KDZmmqFHV0XH+l/I35VCOUeOoTsqpuzkog5p50orMIkE59UR9R1Am7WeiJhphQWa5rDhI5PILhXqhU0UYkTSohEnpvhe50Avx4UGBs/bxk9EPEOYQCYhFrpBaJNFAtQqWjfm875t9qXDZ2sPuvEPew4y3CArAy+XmrfReIPQQvE2jmgw6ia42Vm4YuKai874dri7omF39hPVMNSH0F0iEQGgB2aD2sgjXkTdBAKBIFEJkCz4YKdNMdKKccOOkUTiLXNNaXkj1Ol43zu/kHdM7I+Ub435qEBOSnkjfHVbD/AJXDPZVs3fC4XfCktMa3jfO7Xt8rpyX1LMyLhvjeO3lLRmU4O4nenIe933HRKD2HUFbTPhZOXF+lxhAWZ91gJJ/16XO3zRc6dIQn1JjykaL6WE48oQCdvhoEB1QL2B0dVlluPffTihTiFFFE6mabTJRqnJqlGuSCHMZoD8s//8QAKBAAAgIBAwQCAgIDAAAAAAAAAREAITEQQVEwYXGBIKFAkVBgwdHh/9oACAEBAAE/If7XuMrigmAMqLQPZlOAeSmHgGYvB/EEhMohOZUrOIWMl4w9vFsdoeAUb1BKhZv9wJ2US8ovkOy9opWSauAigCWE4Kpaw7HFIQnfWJF3My0E3BCXJvUJNkNmDzcUEgLbCbjQl2Ib4cA+x7dY6OTMphCIDkASoQUSGW4OAFYoFmGkEcxAwSYGgCCIaRZ41bvWPDzoOEXmCtkwHFrC0piyQIaeoAMAEClmibDCce62JfS1yu/WKjjQMKAJBo7xQBbbw/eZUWQIBzGN4GLbcbzBPQAnDKj2EWtB79Yn2FMYKSOCHCUEcDxAUtQRV7TMMF8jArE8YAW2OZWyMQCRz/yFEIkmtU35NjUV4+scAQV6D9uY0lXxQ+IIHbrEscmGDmLyEDrhN+IVUdG9op8kX5+AsB1jRuBModQ4hySlbs4CcF9zmHPtEH/MgzycNRYe/WJvQKB7L+PiKYZOQdtAfWyXfqYQotnJfETLSBC8hogfgOsSAcxhCgt4BMxocjAicg8lCMi9QvcPJQG/3wJFEC0hmVk+gbO3WL2idHnJ9E5vjw+IEMUSQEX30CDaNBOBd361E937jO0wcDh4qRqOwYbu0Wu8TmPVCyD50BNz1j9rADDgCBkViAlqLzGD+2BgSpD7Isa7QAI5zGchzCwDYcJglXPY3B1ToaEGEGIzwnhENKXdm4y8e07aiDrM0T8oBKYj8FfIC/nP/9oADAMBAAIAAwAAABD777777777777488888888888880018SgEIw0000AAABJpF4wkAAAIIJb2AzcssIILDDDSFvIJDHDDDPPPygLrjvPPPPPPPJVzzkvPPPPzzygnN747zzzwwwzTpOZqMQwww447A3MhdeY444888++8/wDvPPPPBBBBBBBBBBBBB//EAB4RAQACAQUBAQAAAAAAAAAAAAEAESEQIDAxQVFA/9oACAEDAQE/EP2i0Ixs6Y/LH6ROIqd5wjAmZbLzsOEHZ3b+8IwzK0cu/wBwnpT2GJHHDYvVUFOb6mK4RW1FPI+LKAIxfAalw+8KetKmPEqAdMB9gFP7/wD/xAAiEQEAAgEDBAMBAAAAAAAAAAABABFBECExIDBRYUCBofD/2gAIAQIBAT8Q+a0STJfyV8hDy/UMowXMIsvrVOHEtEMkR40iEOtRiKxTMtBQ61sItEXL4js29aLhoHWtwngRwWPBEVMN2uw9pNxezUEptXPh/sTeT32HahGXeAzcMgR3RDZ7DmhMsYjyma03fTsEuXFeQi+EYs/P/8QAKhAAAwABAwIFBQADAQAAAAAAAAERITFBUWGhcYGRscEQIDDR8EBg4fH/2gAIAQEAAT8Q/wBLpSlKUpSlKUpSlKUpSlKUv4Es1DZssQllsG3FE95yhRkKYKzNnyIm8Kw5J2NSj4he528VkfD/ACUpSlKUa2lAb0yyz5yJcy58B3glzSddb+UPUlRspEy92ONPJoJdCl6UnLMenTa/JdyTVFCmGe/REPjOWok56sWyNwtxVL5YgnLUam+vQVq0s5xdRcCk/Wpk0oUpSlL+CN4EZluCxzWc+J3MFEsfk1DbdUWMnyvMTexraTSzfcTW4m1ar16knYZFamEuOELkEnSarLa++lKUpSk/7KRkH0oqDeZGittLohrQ9CdcBLfb1JxhFNRq7LY0V0EQTK3yhGs9MQ3xlGS/yFt4hSi9hFKUpSlKUpSlMvRb2+mSEtMVo4osbYE9EPVBFhL+wMzvZvF4MXYdJqrZfAvKsMl6zHGw2cnl5PXLOVgpRJzPiUpSlKUpSlKUrwDu2aB5JCMejMxnQbGERrsq1SUWpqhr0cZ10W6DYnhjLuw826a5Wu5aljpYJajeDTbCVeqbKUSvk33KUpSl/BNcE7GBam27EnoyINrLMNNTzSfkKcrC6eD5SV1+SmnigoLdvhWTq0QQspTJiIyhtwlukNO7SbHSWGVvlG1rGK2M5gUtEpg2TuxSkD4vvpSlKX6VPUvTA0FjoHkd2v0Q0Rwkr8222QU0nwkkilKXB0OVdilKUpSlKUpS5Oua+40DUrHq4tEG3MivNbTHihzIbTcqpTo6JTcLXVsbRSlF6g0hYU4KUpSlKUpSlOro+xlXJAqPqCrxHynhnCvRr9F9yh6rry1M6p5f6hYhD/jYVsiSbKS82Up1KX3KUpSlL9/RBv19OAiuG9CYtPs3duTxHGfamc/l5MpL8Nvt+bye9T+hkNYR+qn/AL9tmASsub8F+2FI7MQpmOV/gpSlKU6bfZNmJmJoBmLmLYUjGJMamtmNQoOsKfkz2CT+TUf4jYU1Y+Y9xaTUxV6JL1LfbrmR2at2XF0KW4KruUpSlKUpSlKU8Vdgv2JwsyamQ6VJ6PuRs0kJ83j1dfmUpSl2TDhtNJmHkzjLXN6LW8DXlVNyilPEqLt/0pSlKUpSlKUoxpIk96taqLtFJJtNf0TeodDNr6Co9hMElE/odQtlTyJ+31Ej0afmUpBsyo4Va4pSxyH7FKUpSl+9V0tVKRO+5i1xTViNfJSaHM1qsXHQvGbYiOK39CIRSrjfL92UkZNMzanSDMook9SVXoOZyiw9cv4IOlsVnaX9DKTTVLV4/YzFS3JpHDU1HWHiNfy6BXGJX0vUjFu9UfkQ3ZpFkS4TM7RevekiKIivUNrWSvJo++lKUpR5+grsV2H0D6Twi6RdBHY4X0SwUpSlKUpSlKX6REEcEcEcEcEcE8EX0pSlKUpSlKUpSlKUpSlKUpSlKUpf8r//2Q==",
        "Bear Brand Swak 33g":
          "data:image/jpeg;base64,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",
        Eggs: "data:image/jpeg;base64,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",
        "Rice (per kilo)":
          "data:image/jpeg;base64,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",
        "Argentina Corned Beef 150g":
          "data:image/jpeg;base64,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",
        "555 Sardines 155g":
          "data:image/jpeg;base64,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",
        "Piattos Cheese 40g":
          "data:image/jpeg;base64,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",
        "SkyFlakes Crackers 25g":
          "data:image/jpeg;base64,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",
        "Safeguard Bar Soap":
          "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wgARCADIAMgDASIAAhEBAxEB/8QAGwABAQADAQEBAAAAAAAAAAAAAAECBQYEAwf/xAAZAQEAAwEBAAAAAAAAAAAAAAAAAQIDBQT/2gAMAwEAAhADEAAAAf0EXzAAAAAAAAAAAAIlUFQVBUFQVBUFQVBUFQVAAAAASROTD6EZjBmMFkwAAABAAAJcTKzOl/N9sPuRmMGYfOpiEmEsmAAIAAfCY++OimmfRTHDz+jP7+f6mbAjNgLLzulN+5/b2r6BS4AEEwA5XquT2x0COlz/AGbXnvVlru7qvrlpsGg9UxtZr/IfTxRvhd9oN7S/XjmdIAAgqC8l1nJ748+Oh4Gz1nprbbfXVfTHXoPTyPxpfotZ4vJrlRtk3ui3menYo5nRqCoAAHJdbyO+OgR0PBfZ4kTuGnVtt7pxuPH4yKi9bvNFvc9OxHM6IAEAA5LrOS3x59HQ8NQVBUFQVBd7od7lp2SXm9AACBAGOm23ktHG49V8t8uanRw510I550FOedDTnnRZnOdJ9PVS3uy+X1x0AAgkBj8PRDwfPYxOsx2chrJs4a1shrrsaa/L35S8f3+2SJnKAAQAAAAAAAAAAAAATAAAAAAAAAAAAH//xAApEAABAwMDBAICAwEAAAAAAAAAAQIDBAUSERQwEBUzNBMgIjEhQGBw/9oACAEBAAEFAv8Ag+ohoaGhiaf0UFP5EyPyPyPyNVTov75lEF6J9U/amhpyr0cJ9kHcssrIY+7RHdohj2vYo1FNFNFNFNFNBzka1bvFr3aIhmZOziu7l+XpDUy06pdnneHHeXHeXHeXHeXHeXk9XNU9bS5dxxXfz9YKeSpkno307IrdNJHNC+CSeimp4obfLNDPTyUz+tp9riu/n60VRt3z09M6jvCKs1RF81XNDLPCxsLrLX1TKh3W0+1xXfz9YKiSmfPWzVLYrjUQxtrZ2zQzyU8jqmR0H0tPtcV38/Wm+H5GOpWmdOsT9ro91K5qOpdZ3R6dbT7XFd/Py2n2uK7+fltPt8V38/Lafb4q+m3LNpOhtZzbTG2mNtMbaY20xtpjbTG2mNtMbWc2k5QU23ThUcLyINE4VFaKwwMDAwMDAwMDAwMBGCNE49DExMTAwMDAwMTExNP8l//EACQRAAEDAwMEAwAAAAAAAAAAAAEAAgMRIDIQEhMUITAxQFBR/9oACAEDAQE/AfnUVFRU8x8HKz9tc8N9oPa71dPho17x2at8taLklRklAqiSfaizF02GjTQ1Rc3uFytTpKig0jyF02OgW5blu0jyF02N8eQuIqKFcDVwNXTtXTtXTtXA1NiDTX6v/8QAJBEAAgEDAwQDAQAAAAAAAAAAAQIAAxEgEBQyEhMhMTBAUFH/2gAIAQIBAT8B+/eXl/hOIz9zsv8AzFEZvUZGX2MqHPR0Q+WnRRtedqlBTpE2gAHgSrwOVDnowuLQI4sZ2Wi07G50q8DlQ56HzOidMC6VeByoc86vA5AlTcTcNNw03DTcNNw03DRqzMLfl//EAC4QAAEDAQYFAwMFAAAAAAAAAAEAAhEDEiEwM0FyICIxMpEEEFETQHAUI4Ghsf/aAAgBAQAGPwL8P3LRaLRaLRXj7IYBH3M41t5gLLest6DmmQfbqu5dy7l3K+9FzjACy3rLerVMyMOm3SJ9+R13xor6TfKyW+Vkt8rJb5WS3yslvlXUW+Vzuu+B093jQtw6e3gsUwrZcxzZjlKD+Vgd0tHqrFQQUHviChUaWBp+SrNQQeB23Dp7eB5NMvYRDoX6n09prQ6C0qlHZZ5V6Nju4Nly9U18Qb6d6p/WcWNtaJjac2aYiTrwO24dPbwWqZglBr3CyNAFYa4EDpImE6rb53CJIVumYK+iSLEzEcLtuHT28H73ahcP5n4VlxHQfPwuSLUazCcYFqLokaIi4NDrut9yaKfQT/vA7bh09uM7bh09uM7bh09uM7bhgt72rLKyyssrLKyyuwrsK7CssrLKyyssrLKLnd7v6/Dn/8QAKxAAAgEBBgYCAgMBAAAAAAAAAAERITAxQVFh8BAgcZGhsYHxweFAUNFw/9oACAEBAAE/If8AgskvLgSSOZHMjmdQ2X8BuEKXKPljru7ild3HR3HR3HR3GgM0XiQIXQhUwHaYCqGY9BVfMpwF5hPyjgatMAqJPIYvi5a281xgJJZfZNUN8jmoxfBN+oWBWlNCy6NozXsajsajsajsajsV3mEYFpbeBNwxYOgpq+IyfR5rrZ1CoeGs8bsTXtVhBVD6kJf+0++n30++n30cdC9XHmHupcSk28NdHZ7XXkiAbSltuEkLreqS1G6eUZhniteotefFHd1KG0VTK14pTTlPk8r7VntdeR0KPcCKZMAspW2urpn6ITz8TUfkVFIpSuX68iGnuqy5lipaKvdo5PK+1Z73XkbE0IcqZRPSE0CFS6kIQCUhIppkXYrFVInQCNIV2+XyvtWe915Kiaoyeeg0v6UNo0y9/wAwJ30AlM1T5i8q5Pc0ZT7ggWssaD/UjT9WJVD9hxvMO7CUeOTzvtWe91tvO+1Z73W28z7VnvdbbzPtWTZIBK4m5rIb0eZGyRvEbBGwRskbJGyRsEbBG8RsEJr/ADIa+p0KYBOyuOxtksl8Z4yyWJsdjuyoTcBl2HGiuEiEso40SPMCJHixbwQQQQQR/ef/2gAMAwEAAgADAAAAEP8A/wD/AP8A/wD/AP8A/wD/APzTTTTTTTTTTTTcssssvPPOcssssssseNMMJNssssstfQBv/wBUbLLLHHL0hT7H/nHHEwxjLQNr/KQwwwIIQENEHMFEIILLKgwwwwwx7rLL/u1hjhjhhLv/APzzNoa++aQd5zz++++OOOOe++++BBBBBBBBBBBBB//EACERAAMAAQMEAwAAAAAAAAAAAAABESEgMWEQMFFxQEGB/9oACAEDAQE/EPnJmUUUSdhZenJa20lWJTCdytCuPKPI11bnTORXI76RvZeN8IoDc9IY1q9Y3ukuoNxwnNl9rimZ1PO/qT98kjxJP87G3+jR0vwj0Q6UnY273Uv6g5mczORnIzkZzMjGulKUpS/O/8QAIREAAgIBBAMBAQAAAAAAAAAAAREAITEQIGFxMFGBQEH/2gAIAQIBAT8Q/cSBEiRIL8BIbaHQbQCSEJRCVHYVYtQI1bhr90podwioC7Mw0LxZuIkB9mAUIb5g+6P0cIFsh5P8PKlIRFY7b+eo9NbJHq/AMGgIonszuYAFs+AYPKBjJOITiE4hOITiE4hHJQ3qLYov3f/EACoQAAMAAAQEBQUBAQAAAAAAAAABESExQVEgYZHRMHGhsfEQgcHh8EBQ/9oACAEBAAE/EP8ATSlKUpSlKUpSlKUpSlKUpf8Ap0pSlKUpSlKUpSlKUpSlKXwWqczY9sJ7GkJXNnOHOHOEbjHc1/g84FtVjN0lrciY2X1nYwXvuxf33Yv77sX992HjF7m2fbMTSJpppiYZJjoqoszzRiUqelFSmEbzW3iyci2PkiX0VIuHBuRpFsnp1FsbshuJtZlQkbUqTqxWIhJNWPfxZIOvHy1EtYOpi0JFwNpKtxHJcryIyINnK24NjrbbG21bbfPhpSlKLxORYVtoktWJuqzB1b9qYJNKudeepUtJqmipjuiy6H6WFL8I+JHxI+JE9CPLoijGTxJux5Cu2qLVvKNokVq689RJxhBqN2TRlKUpeJzKKcyL0RSjA3sVOjmt+agu7vaUf2jMp/i5H8l+D+y/B/Zfg/svwOOtENhdIhQWMVKD3mr5ulKID1GIj9X4fqHvKUp94wmibF1AZdZNxqLZkOvRizKKPPQfpXwJ1I8mnqiK4Fu2zVSSYZMb2h0GqbW26ElTAEHdMpSjcTVKUpR+o95SlJAVxi14O9VjMyMqRsaqTluV3azFb8KLeIwU1nsG3AK4vFO+aNfdjg9SAylFNK/ULH6LSzUj5jHNxZGOY75JnzKUo41SlKXi9S95SlJj0aVpY0xUZIWc93uYSs0DciecE/J3GWaJknkZhbdwtPOp+RZtygyZtvHatgVFKXxPTdd7ylKWasiRNlwWPEmlWY9sthkW05aW7a5OpGmTAI5a1XKSiqtOdMjOpFimyaXMXZQcQFLwjWDjo1Mc2KctEkKit5ptn0WGpTS7Nk6dbaxyFKXjdUpSlH673lKUpSlKUpSlHOqUpS8T9d7ylKUpSlKUpSj+E1R7573lKUpSlKUpSlGg1eGlKUmjEJXSazZ6ZVMcGbNUxe41Z9XuJd/uPne4+d7j5PuPk+4+T7j5XuPne4t3+4Tsuv3CUli6tC9xYUkyapGMurbz8kLaEylLwMyDMSj6RgwrKyisrEC+hKDAFwXGyiNoPeg7YZsNthtsXsXsXsJthNsM2HbE3kbQgheA1Rqxo9Bq9B7A9oabE7E7E7CTYW0LYEq0Ei0EqEp4kJwCOAQn/a//2Q==",
        "Palmolive Shampoo sachet":
          "data:image/jpeg;base64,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",
        "Joy Dishwashing sachet":
          "data:image/jpeg;base64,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",
        "Tide Powder 66g":
          "data:image/jpeg;base64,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",
        Lollipop:
          "data:image/jpeg;base64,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",
        "Mint candies (per pc)":
          "data:image/jpeg;base64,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",
        "Chocolate bar 25g":
          "data:image/jpeg;base64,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",
        "Pandesal (10 pcs)":
          "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wgARCADIAMgDASIAAhEBAxEB/8QAGwABAAIDAQEAAAAAAAAAAAAAAAECAwQFBgf/xAAZAQEAAwEBAAAAAAAAAAAAAAAAAQIDBAX/2gAMAwEAAhADEAAAAfoYyuAAAAAAAAAAABAiQAAAAAAAAAAAIAAAAAAAAAAAABAAABEJadK339bnczHXuZ/N2zv6xxOh0YbbX2NKBMAAAQIAAU851OJydSa35963rUupUyREld7UtMenvy+p6HEFqAAQEgAYfM+sxY6+Xi7j68TIiaTTKTWccxkU9NejZO7jCYAAgQAY8kHn1HN0QlBEpQkIkRkoL9rhei0zsNcwAIAAmB56mbDzdBw7y7Ll4YdpyoOs5uM6zS3SfR+f9BrmGmYABAlAlA4utuaXPvh197BE0xbAxsgwswxbsDY7nH7GuUoaUlAlAIRMoEwqc7ndDn46hWwAAAG/1eV0tssiFqygSgECUBjyUNDS6+GJ5joVidBvQaTdGk3pNG29cxb1Mtq3mBKBKAQhKBKAiRWLjGyDGyDHNxWZAEoEoEoAJAAAAAAAAAAAA//EACkQAAEDBAAGAgEFAAAAAAAAAAEAAgMEERIwEBMUISIxIzNBIDJAUHD/2gAIAQEAAQUC/wAhfURsXWxplRE/+I6qiausiVROXt/C9mCoMZNTCE2eJ297wxksz5SbJoyQF1g7FxvI66GNjwZM+B7XB7dlcfhB728r4F9g8kkg2KBsgE0o4lUJ+PZLHzY3AsQIXv8ARYghhQAKJ8j5up4uVFtfE2QCwkALpC7yLb8GSYI9j+SbuigZFtk+vJyycrcB2XtW42Vlk5ZOUN+XqPra3s3W7s7WPeyXtMpZniaSeQSSTOZV82QxGSSNRPkdHTyXdBM909M9zwo+8myo+9NjDZOkjKFO2/SN5Qp2hrYC1vT9+kjCbT4PUH37Kr7eHne773kv8iBcWfIvPjTfdsq/eul/fsqfWum2FSguGBWJWJVirKysrFYlYlYFRNLQNhasFgsFgsFgsFgsFgsEGobbKysrLFYrFWVlZW/uv//EACARAAEDBAIDAAAAAAAAAAAAAAEAAhIDESAxITBAUFH/2gAIAQMBAT8B9XB3xMpX2jRajTIViOik3i+J52nCxtmypHF7oIm/Pa/tfmNZP3m3WTt5hxCkVMqZUypHz//EACERAAEDBAIDAQAAAAAAAAAAAAEAAhIDESAxITAyQFBR/9oACAECAQE/Aflzb+p9a3ihXcm1AQgb66KzuY4jjkJrpC+dSnLFjJoC3HazotizM7yZrN28m6zLQVAKAUAoBQHv/wD/xAAqEAABAwEGBgIDAQAAAAAAAAABAAIRIRASIjAxMgNBUWFxgRNAIHCRI//aAAgBAQAGPwL9Q1dXstHKjv79TdPhan+I3DhFPK1sN0JrHbeq3qjxnlx0Ck6dFRaiyYVZCnloEZNVrNkVI6FBw0OaPKg6KEQK90Y0Uk/gL0gFRMTzRM8k4dDmlqLXNqqifa5CLTVQq4QFuhVb6WFsdgo5886HNlGI9rFSaq82b08046AdbNAgCD3skrCK9c13hbitxytxW4oSZ+yMw/Zd5s4o+Ui7tbGqmYDIvhCv+cVTMZBPEuyuLwy+9DbwcnEO4jnXdHCig8R5MVa4IXjg4k3Qn3jMPIsb5zTY987069iLuakknDcTWB7sJvSn4nEvoXFR8ryIjwiXcRznEXZ6Jt3CW81I4rwCZixub6tGqMW91p+HrNbmHxmjMd+hP//EACkQAAICAQMDAwMFAAAAAAAAAAERACExMEFREGFxIJHBgbHwQFBwodH/2gAIAQEAAT8h/iEmmcLS34IUSDxT9GSAGSgIWXtHAU4fMBRZmIhC6N4m9xXBZWUIkFhuahRKfFwqmu9a5EVC5A27BLLEjvGkAFblOEZKg7MBk0/BGBzLdkRgBHkdhAtI2BZgAJBTbpYoKcjkvVCAIwbypY9hqbMjKzUuYBhBtB8hC9oUEEnJhWD+76FZKwrESSUmCBBI2K8FGVQbBBB8Q521GqIrTweDDqQTmCg/ZJiS0PeY6AAhkQrvCIIWZaNwi8/TmVJyU8QyKCWCcJIC1CCI878tb62TcQqYDKN1AOxXUoE3NjtAAEHacuOhMDZR3FQV9QoT9owGGHvO7BluzkzqsVZaX/LL/licAxPNwNlHkQjdnmIsBxVVS2CDiI8CI8CX/LL/AJYA5wGHnTBkORrCnwBqAnwTqAwHJ1RR6BILRDQECj70nMzcASPYlOU4xo4hZ0rSIl5Mwi3bmO7ZIl3EKTfAEYw1AfHQEuzVBd1HoNhEoxwoQ1NEvkQC5XPcQABFKjcCBBmDMMscBXsgctiBKkDcGgVyYYjwdUegPyPVBCeeodge65/yEilA1LATDCPMB4CPw3biEsAhFsw/kdRfiWqF3YjUG/jUEw2Xg6hpvEB0j0rI5hHx6InjR/RED8QwB3OpIjIYOg/iBCIGovUZPU5fvP8A/9oADAMBAAIAAwAAABDHHHHHHHHHHHHHLLLLLLLLLLLLIAAAAAAAAAAAADHHHfSDHbDHHHHPPOM8OMe/DPPPDDR5G7bEdzDDDLLE791321PLLL321L3/AD398999NNNBzDDjB3NNNOOSZxxxxx0GOONNkFumG2sVlNNPPPPPvPvPfPPPCCCCCCCCCCCCC//EAB4RAQACAgMBAQEAAAAAAAAAAAEAESAxITBBUUBQ/9oACAEDAQE/EP5YhdpStzwRqguOwdBH1i+E5eSBNQnAcS/zarqX7L+xs1C2CBTmIlZG5Utly2XHmaGZrLxnq7TR2wFGUBKrb+7/xAAgEQADAAMAAgIDAAAAAAAAAAAAAREgITEQUTBBQFCB/9oACAECAQE/EP1bU5BVE/pTvZXNwR0vwPfoEvZpaZTo72NknN0rpPonoU+xxDGaT0IVJk+FZPE8LXDdvN6fhCEGcvPsU2bK/hO2XLNhXkqqSSizpSlKX8L/xAAoEAADAAEEAQMEAwEBAAAAAAAAAREhMUFRYXGBkaEgMLHBQFDh0fD/2gAIAQEAAT8QpSlKUpSlKUpSlKUpSlKUv9nSlKUpSlKUpSlKUpSlKUpf75tXRqq17Gkx3Wf+iWq/RNv3x/De1shtuJDJR1s75aE0+y2fA4ghSNOlddliTcgu0NdSmvENIR9rQeeKp0yRyxib2JLXlN9bTYojXVp8ISKrRNXyWq3X7FKUpSkIwr5fS7GpqLivm5ZJcYWUjsz8jXqJmvaF2MaJR4LC879D8xEaW7TeSXnHqKXUuVbjPXVjWYyeAm8GUv2MOR9K16rgYpQRvLD4zui4EtUrRZVXMudE+wqf6fZSlKUpSlKUpShIexOGsjFeGe2u3kbuhbm1yTXjsdTx1mPQ0un+hLarjlGyr2arAh5YxSbaawWpTcoxZGo0Hh/vsQsOFA3xPUSpSOzw3pqXjQTChKrbkX45GRrVfqWfwUpSlKUpSlKP8rLiNGJ/KHVqXWzT5E897h1Cjx7x+gloSYtOOOXuPJp4hR1JeiRurp0Y6kmkmnbpoPV5BXlHG5bpFBV4UXhu29thB7lUaYS57a3KZE33ffVmD7bZctvTQpSlKX64+GIySLC0eB7CxZNC2i6njfE03N78CRpLUnFsIDHHWLtbVTL1pAJq1G39E3ZSi2CVCjHFvXHIpBanRbuW9iqhiWpSWWLuMczNnNvAgpao87f89CPh/cRCzWA047BZmJ7WJTZk++BUdodyskpJlRNrKXBgNo6Ymv8ATKct8uK2+Ru0HJLA5ZImeqSw+mPQhrF0uOhyNQ3UIK1DdQheJ7WJTZk++DG0SzJLlpvfr7dO0Ys+DTHBSlKUpSlKUbwyK7LHj6qUpSieUO4VfJSlKUpSlKUYu2F8mmOMFKUpSlKUpTAUyfvko9X0UrNKrT/1MNjZOC9KLhPs2r4C2mZkzpN5xLTYccw+dJzAiY4zodQWh7I7YrOEauM6cT3Q0WPASSIpie38xSlKUpSlKUp4q+BFHPKZkkJgZD27qr4mMDhEqFWDfyIYLU1oCd46o8LZFZzeabI4WGoMSKRo2axJalj07svNxkaKAllN1p402KSvDZdJlKUpS/X1E/DZSlsCo9rJcutk3FWmxUktsb5yQcVKEJVN98DdbTHo0s6Y101zqYeKqTSsTi84J0wUEW2Ny6w5m4KpXSN5x+SlID5H6/f3KeT/ACP9KUpSlKUpSniYvd/4X7TJmh1Yvj/ClKUpSlKUpsTMfkuhfaM4Jc6qyzVvkNPHueD3PAeE8Z4TwFOPcTePc0b5EmbTDuw7gvppSlGWRxC2x0j6DbgrgvgrgTcC6HSS2OIRQilKX6oNGNBrwTwTwRwdBHBPAl4Ei2EgkQl/AhCEJ9ulKUpSlKUpSlKUpSlKUpSn/9k=",
        "Soy sauce 200ml":
          "data:image/jpeg;base64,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",
        "Vinegar 385ml":
          "data:image/jpeg;base64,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",
        "Ice (tube)":
          "data:image/jpeg;base64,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",
        "Candle (white)":
          "data:image/jpeg;base64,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",
        "AA Batteries (pair)":
          "data:image/jpeg;base64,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",
      },
      vA = [
        "Pansit",
        "Inumin",
        "Kape",
        "Gatas",
        "Sitsirya",
        "Kendi",
        "Tinapay",
        "De-lata",
        "Pangunahin",
        "Sawsawan",
        "Malamig",
        "Panligo",
        "Panlinis",
        "Iba pa",
      ],
      QA = {
        Noodles: "Pansit",
        Drinks: "Inumin",
        Coffee: "Kape",
        Milk: "Gatas",
        Snacks: "Sitsirya",
        Candy: "Kendi",
        Bread: "Tinapay",
        Canned: "De-lata",
        Staples: "Pangunahin",
        Condiments: "Sawsawan",
        Frozen: "Malamig",
        Toiletries: "Panligo",
        Household: "Panlinis",
        Others: "Iba pa",
      },
      da = {
        Eggs: "Itlog",
        "Rice (per kilo)": "Bigas (kada kilo)",
        "Mint candies (per pc)": "Mint na kendi (kada piraso)",
        "Chocolate bar 25g": "Tsokolate 25g",
        "Pandesal (10 pcs)": "Pandesal (10 piraso)",
        "Soy sauce 200ml": "Toyo 200ml",
        "Vinegar 385ml": "Suka 385ml",
        "Ice (tube)": "Yelo (tubo)",
        "Candle (white)": "Kandila (puti)",
        "AA Batteries (pair)": "Baterya AA (pares)",
        "Joy Dishwashing sachet": "Joy panghugas ng pinggan (sachet)",
        "Palmolive Shampoo sachet": "Palmolive shampoo (sachet)",
        "Safeguard Bar Soap": "Safeguard sabon",
        "Tide Powder 66g": "Tide sabong pulbos 66g",
      },
      At = Object.fromEntries(Object.entries(da).map(([a, A]) => [A, a]));
    function tt(a) {
      let A = !1;
      return (
        (a.products || []).forEach((t) => {
          (da[t.name] && ((t.name = da[t.name]), (A = !0)), QA[t.cat] && ((t.cat = QA[t.cat]), (A = !0)));
        }),
        (a.sales || []).forEach((t) =>
          t.items.forEach((e) => {
            da[e.name] && ((e.name = da[e.name]), (A = !0));
          }),
        ),
        (a.restocks || []).forEach((t) =>
          t.items.forEach((e) => {
            da[e.name] && ((e.name = da[e.name]), (A = !0));
          }),
        ),
        A
      );
    }
    const et = (a) =>
      a
        .map((A, t) => [A, t])
        .sort((A, t) => (t[0].upd || 0) - (A[0].upd || 0) || A[1] - t[1])
        .map((A) => A[0]);
    function SA(a) {
      const A = Date.now();
      return a.created && A - a.created < 864e5 && (!a.upd || a.upd - a.created < 6e4)
        ? '<span class="rtag new">New</span>'
        : a.upd && A - a.upd < 864e5
          ? '<span class="rtag upd">Updated</span>'
          : "";
    }
    function aA(a) {
      (a || []).forEach((A) => {
        const t = _a[A.name] ? A.name : At[A.name];
        !s.imgs[A.id] && !A.imgOff && !A.noSample && t && _a[t] && (s.imgs[A.id] = _a[t]);
      });
    }
    const AA = {},
      tA = {},
      Da = [
        ["#F7A21B", "#E0601F"],
        ["#3E9B4F", "#256B35"],
        ["#2F79D0", "#1D4E99"],
        ["#C8262C", "#8E1A1E"],
        ["#7B4A2B", "#4E2C18"],
        ["#8C5BD6", "#6538A8"],
        ["#D24FA3", "#A2307C"],
        ["#F5C934", "#D99A1A"],
        ["#1FA3A3", "#13706F"],
        ["#E8655F", "#B5413C"],
        ["#4A60E0", "#3A44C4"],
      ],
      st = [
        [/orange|dalandan/i, ["#F7871F", "#C85F0C"]],
        [/cola|coke|root ?beer|sarsi/i, ["#C8262C", "#8E1A1E"], "#3A1F14"],
        [/soy|toyo/i, ["#B3262B", "#7A1A1D"], "#2A1408"],
        [/vinegar|suka/i, ["#2F7A4A", "#1F5A35"], "#F3EBD3"],
        [/patis|fish sauce/i, ["#C9781A", "#8A4D0E"], "#B5741B"],
        [/water|tubig|mineral/i, ["#4FB3E8", "#2A86C4"], "#DDF1FB"],
        [/oil|mantika/i, ["#E9B735", "#B98A16"], "#F4CC4A"],
        [/milk|gatas|evap|condensada|creamer/i, ["#2F79D0", "#1D4E99"]],
        [/choco|cocoa/i, ["#7B4A2B", "#4E2C18"]],
        [/coffee|kape|3-in-1|3 in 1/i, ["#7B4A2B", "#4E2C18"]],
        [/lemon|calamansi|lime|menthol|mint/i, ["#3FB24F", "#258A35"]],
        [/strawberry|pink|rose/i, ["#E85A8C", "#B83463"]],
        [/ube|grape|lavender/i, ["#8C5BD6", "#6538A8"]],
        [/mango|pineapple|pinya|banana|saging|cheese/i, ["#F5C934", "#D99A1A"]],
        [/buko|coconut/i, ["#9DB57A", "#6E8A4E"]],
        [/chicken|manok/i, ["#F2B035", "#C9781A"]],
        [/beef|baka/i, ["#B5532C", "#7E3218"]],
        [/pork|baboy|ham/i, ["#E8655F", "#B5413C"]],
        [/fish|sardin|tuna|isda|mackerel/i, ["#D0312D", "#931F1C"]],
        [/blue|ocean|cool/i, ["#2F79D0", "#1D4E99"]],
      ],
      nt =
        /^(itlog|bigas|toyo|suka|yelo|kandila|baterya|sabon|tsokolate|kendi|tinapay|gatas|kape|sardinas|asin|mantika|pancit|canton|mami|noodles?|sardines?|corned|beef|chicken|tuna|cola|orange|milk|coffee|kape|chips|crackers?|biscuits?|cookies|soap|shampoo|conditioner|powder|detergent|toyo|suka|vinegar|soy|sauce|ketchup|rice|bigas|sugar|asukal|salt|asin|bread|tinapay|pandesal|candy|candies|mints?|lollipop|chocolate|gum|ice|candle|kandila|batteries|matches|water|juice|oil|patis|eggs?|soda|cream|lotion|toothpaste|tissue|napkin|wafer|cupcake|peanuts?|mani|cornick|pulutan|yakult|yogurt|gin|beer|hotdog|longganisa|tocino)$/i;
    function IA(a) {
      let A = 2166136261;
      for (const t of String(a)) ((A ^= t.charCodeAt(0)), (A = Math.imul(A, 16777619)));
      return A >>> 0;
    }
    function q(a, A, t) {
      const e = parseInt(a.slice(1), 16),
        o = parseInt(A.slice(1), 16),
        i = (n) => Math.round(((e >> n) & 255) * (1 - t) + ((o >> n) & 255) * t);
      return "#" + [i(16), i(8), i(0)].map((n) => n.toString(16).padStart(2, "0")).join("");
    }
    function it(a, A) {
      const t = (a || "").toLowerCase();
      let e = (A || "").toLowerCase();
      return (
        (e = e
          .replace("inumin", "drink")
          .replace("sawsawan", "condiment")
          .replace("de-lata", "canned")
          .replace("kendi", "candy")
          .replace("pangunahin", "staple")
          .replace("tinapay", "bread")
          .replace("malamig", "frozen")
          .replace("pansit", "noodle")
          .replace("sitsirya", "snack")
          .replace("kape", "coffee")
          .replace("gatas", "milk")
          .replace("panlinis", "household")
          .replace("panligo", "toiletr")),
        /\bcup\b/.test(t)
          ? "cup"
          : /sachet|3-in-1|3 in 1|\bstick\b/.test(t)
            ? "sachet"
            : /\bcan\b|sardin|corned|tuna|meat ?loaf|luncheon|vienna|\btin\b/.test(t) || e.includes("canned")
              ? "can"
              : /\d+(\.\d+)?\s?(ml|l)\b|liter|litre|bottle|bote/.test(t) ||
                  e.includes("drink") ||
                  e.includes("condiment") ||
                  e.includes("sauce")
                ? "bottle"
                : /per pc|per piece|candies|\bjar\b|garapon/.test(t) || e.includes("candy")
                  ? "jar"
                  : /rice|bigas|sugar|asukal|flour|harina|salt|asin|pandesal|bread|tinapay|\bice\b/.test(t) ||
                      e.includes("staple") ||
                      e.includes("bread") ||
                      e.includes("frozen")
                    ? "bag"
                    : e.includes("noodle") ||
                        e.includes("snack") ||
                        /chips|noodle|pancit|mami|canton|curls|crackers|biscuit/.test(t)
                      ? "pack"
                      : e.includes("coffee") || e.includes("milk") || e.includes("household") || e.includes("toiletr")
                        ? "sachet"
                        : "box"
      );
    }
    function ot(a, A) {
      const t = (a || "").match(/(\d+(?:\.\d+)?)\s?(ml|l|g|kg|pcs|pc)\b/i),
        e = (a || "")
          .replace(/\(.*?\)/g, " ")
          .replace(/(\d+(?:\.\d+)?)\s?(ml|l|g|kg|pcs|pc)\b/gi, " ")
          .split(/[\s\-\/,]+/)
          .filter((i) => i.length > 1 && !/^\d+$/.test(i));
      return {
        title: (e.find((i) => nt.test(i)) || e.slice().sort((i, n) => n.length - i.length)[0] || A || "Item")
          .toUpperCase()
          .slice(0, 11),
        sub: t ? t[1] + " " + t[2].toLowerCase() : (A || "").toLowerCase(),
      };
    }
    function lt(a) {
      if (tA[a]) return tA[a];
      const A = [];
      return (
        (La[a] || La.bag).replace(/<(path|circle|rect|ellipse)([^>]*)\/?>/g, (t, e, o) => {
          const i = {};
          o.replace(/([\w-]+)="([^"]*)"/g, (l, d, p) => {
            i[d] = p;
          });
          let n = "";
          if (e === "path") n = i.d;
          else if (e === "circle") {
            const l = +i.cx,
              d = +i.cy,
              p = +i.r;
            n = `M${l - p} ${d}a${p} ${p} 0 1 0 ${2 * p} 0a${p} ${p} 0 1 0 ${-2 * p} 0`;
          } else if (e === "ellipse") {
            const l = +i.cx,
              d = +i.cy,
              p = +i.rx,
              g = +i.ry;
            n = `M${l - p} ${d}a${p} ${g} 0 1 0 ${2 * p} 0a${p} ${g} 0 1 0 ${-2 * p} 0`;
          } else if (e === "rect") {
            const l = +i.x,
              d = +i.y,
              p = +i.width,
              g = +i.height,
              r = +(i.rx || 0);
            n = r
              ? `M${l + r} ${d}h${p - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${g - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(p - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(g - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`
              : `M${l} ${d}h${p}v${g}h${-p}z`;
          }
          if (n)
            try {
              A.push(new Path2D(n));
            } catch {}
        }),
        (tA[a] = A)
      );
    }
    function MA(a) {
      const A = a.name || "",
        t = a.cat || "",
        e = a.gv || 0,
        o = A + "|" + t + "|" + e;
      if (AA[o]) return AA[o];
      const i = document.createElement("canvas");
      i.width = i.height = 240;
      const n = i.getContext("2d");
      if (!n) return "";
      n.scale(240 / 600, 240 / 600);
      const l = IA(A + t),
        d = st.find((u) => u[0].test(A)),
        p = e || !d ? Da[(l + e * 3) % Da.length] : d[1],
        [g, r] = p,
        K = (!e && d && d[2]) || q(g, "#1A0E08", 0.55),
        w = it(A, t),
        { title: T, sub: Q } = ot(A, t),
        B = Ca(t || T).i,
        k = (u) => `700 ${u}px Geist, "Helvetica Neue", Arial, sans-serif`,
        y = (u, S, v, I, R) => {
          (n.beginPath(), n.roundRect ? n.roundRect(u, S, v, I, R) : n.rect(u, S, v, I));
        },
        L = (u, S, v, I) => {
          const R = n.createLinearGradient(0, u, 0, S);
          return (R.addColorStop(0, v), R.addColorStop(1, I), R);
        },
        C = (u, S, v) => {
          const I = n.createLinearGradient(u, 0, S, 0);
          return (
            I.addColorStop(0, q(v, "#000000", 0.35)),
            I.addColorStop(0.28, q(v, "#ffffff", 0.28)),
            I.addColorStop(0.42, v),
            I.addColorStop(1, q(v, "#000000", 0.42)),
            I
          );
        },
        G = (u, S, v) => {
          (n.save(), n.translate(u, S), n.scale(1, 0.16));
          const I = n.createRadialGradient(0, 0, 0, 0, 0, v);
          (I.addColorStop(0, "rgba(30,25,45,.32)"),
            I.addColorStop(1, "rgba(30,25,45,0)"),
            (n.fillStyle = I),
            n.fillRect(-v, -v, v * 2, v * 2),
            n.restore());
        },
        b = (u, S, v, I) => {
          (n.save(), n.clip());
          const R = n.createLinearGradient(u, 0, S, 0);
          (R.addColorStop(0, "rgba(255,255,255,0)"),
            R.addColorStop(0.45, "rgba(255,255,255,.38)"),
            R.addColorStop(1, "rgba(255,255,255,0)"),
            (n.fillStyle = R),
            n.fillRect(u, v, S - u, I - v),
            n.restore());
        },
        U = (u, S, v, I, R, Va, wA) => {
          let na = I;
          for (n.font = k(na); n.measureText(u).width > Va && na > 14;) ((na -= 2), (n.font = k(na)));
          ((n.textAlign = "center"),
            (n.textBaseline = "middle"),
            wA && ((n.lineWidth = 5), (n.strokeStyle = wA), (n.lineJoin = "round"), n.strokeText(u, S, v)),
            (n.fillStyle = R),
            n.fillText(u, S, v));
        },
        W = (u, S, v, I) => {
          ((n.strokeStyle = "rgba(255,255,255,.35)"), (n.lineWidth = 2));
          for (let R = u; R < S; R += 14) (n.beginPath(), n.moveTo(R, v), n.lineTo(R, v + I), n.stroke());
        },
        X = (u, S, v, I, R = 1.7) => {
          (n.save(),
            n.translate(u - v / 2, S - v / 2),
            n.scale(v / 24, v / 24),
            (n.strokeStyle = I),
            (n.lineWidth = R),
            (n.lineCap = "round"),
            (n.lineJoin = "round"),
            lt(B).forEach((Va) => n.stroke(Va)),
            n.restore());
        };
      ((n.fillStyle = L(0, 600, q(g, "#ffffff", 0.9), q(g, "#ffffff", 0.78))), n.fillRect(0, 0, 600, 600));
      const E = ((((l >> 3) % 9) - 4) * 1.2 * Math.PI) / 180;
      if (w === "pack" || w === "sachet") {
        const u = w === "pack" ? 410 : 270,
          S = w === "pack" ? 310 : 370,
          v = 300 - u / 2,
          I = w === "pack" ? 150 : 120;
        (G(300, I + S + 20, u * 0.55),
          n.save(),
          n.translate(300, 300),
          n.rotate(w === "sachet" ? E : 0),
          n.translate(-300, -300),
          y(v, I, u, S, w === "pack" ? 34 : 12),
          (n.fillStyle = L(I, I + S, g, r)),
          n.fill(),
          (n.fillStyle = r),
          [I, I + S - 24].forEach((R) => {
            (y(v, R, u, 24, 8), n.fill(), W(v + 8, v + u - 8, R + 4, 16));
          }),
          n.beginPath(),
          n.arc(300, I + S * 0.62, w === "pack" ? 80 : 74, 0, Math.PI * 2),
          (n.fillStyle = "rgba(255,255,255,.2)"),
          n.fill(),
          X(300, I + S * 0.62, w === "pack" ? 100 : 92, "#ffffff", 1.6),
          U(T, 300, I + (w === "pack" ? 76 : 82), 50, "#ffffff", u - 50, r),
          Q && U(Q, 300, I + (w === "pack" ? 118 : 124), 22, "rgba(255,255,255,.9)", u - 60),
          y(v, I, u, S, w === "pack" ? 34 : 12),
          b(v, v + u * 0.45, I, I + S),
          n.restore());
      } else if (w === "bottle") {
        (G(300, 522, 160),
          n.beginPath(),
          n.moveTo(264, 118),
          n.lineTo(336, 118),
          n.lineTo(342, 155),
          n.lineTo(440, 225),
          n.lineTo(440, 502),
          n.quadraticCurveTo(440, 522, 420, 522),
          n.lineTo(180, 522),
          n.quadraticCurveTo(160, 522, 160, 502),
          n.lineTo(160, 225),
          n.lineTo(258, 155),
          n.closePath(),
          (n.fillStyle = C(160, 440, K)),
          n.fill(),
          n.save(),
          n.clip(),
          (n.fillStyle = C(160, 440, "#E8EEF2")),
          n.fillRect(0, 118, 600, 40),
          n.restore(),
          y(160, 300, 140 * 2, 120, 4),
          (n.fillStyle = C(160, 440, g)),
          n.fill(),
          U(T, 300, 346, 40, "#ffffff", 140 * 2 - 30),
          Q && U(Q, 300, 388, 20, "rgba(255,255,255,.88)", 140 * 2 - 30),
          y(258, 70, 42 * 2, 52, 8),
          (n.fillStyle = r),
          n.fill(),
          (n.strokeStyle = "rgba(0,0,0,.18)"),
          (n.lineWidth = 2));
        for (let na = 0; na < 6; na++)
          (n.beginPath(), n.moveTo(264 + na * 14, 76), n.lineTo(264 + na * 14, 116), n.stroke());
        (n.beginPath(), n.rect(176, 225, 30, 267), b(170, 216, 225, 522));
      } else if (w === "can")
        (G(300, 470, 170),
          y(150, 150, 150 * 2, 320, 18),
          (n.fillStyle = C(150, 450, "#C9CED6")),
          n.fill(),
          y(150, 190, 150 * 2, 250, 4),
          (n.fillStyle = C(150, 450, g)),
          n.fill(),
          n.beginPath(),
          n.ellipse(300, 150, 150, 22, 0, 0, Math.PI * 2),
          (n.fillStyle = "#E3E6EB"),
          n.fill(),
          n.beginPath(),
          n.ellipse(300, 150, 136, 14, 0, 0, Math.PI * 2),
          (n.fillStyle = "#C2C7CF"),
          n.fill(),
          U(T, 300, 262, 42, "#ffffff", 150 * 2 - 40),
          Q && U(Q, 300, 304, 20, "rgba(255,255,255,.88)", 150 * 2 - 40),
          X(300, 370, 64, "rgba(255,255,255,.9)", 1.5),
          y(150, 150, 150 * 2, 320, 18),
          b(160, 220, 150, 470));
      else if (w === "cup")
        (G(300, 488, 150),
          n.beginPath(),
          n.moveTo(165, 150),
          n.lineTo(435, 150),
          n.lineTo(400, 490),
          n.lineTo(200, 490),
          n.closePath(),
          (n.fillStyle = C(165, 435, "#FAFAFA")),
          n.fill(),
          n.beginPath(),
          n.moveTo(176, 250),
          n.lineTo(424, 250),
          n.lineTo(414, 340),
          n.lineTo(186, 340),
          n.closePath(),
          (n.fillStyle = C(176, 424, g)),
          n.fill(),
          U(T, 300, 296, 40, "#ffffff", 220),
          Q && U(Q, 300, 205, 24, g, 240),
          X(300, 410, 60, r, 1.5),
          n.beginPath(),
          n.ellipse(300, 150, 140, 22, 0, 0, Math.PI * 2),
          (n.fillStyle = "#D7DBE2"),
          n.fill(),
          n.beginPath(),
          n.ellipse(300, 150, 132, 16, 0, 0, Math.PI * 2),
          (n.fillStyle = "#EEF0F4"),
          n.fill());
      else if (w === "jar") {
        (G(300, 498, 170),
          y(150, 170, 300, 325, 50),
          (n.fillStyle = q(g, "#ffffff", 0.85)),
          n.fill(),
          n.save(),
          y(150, 170, 300, 325, 50),
          n.clip());
        let u = l;
        for (let S = 0; S < 120; S++) {
          u = (u * 1664525 + 1013904223) >>> 0;
          const v = 150 + (u % 300);
          u = (u * 1664525 + 1013904223) >>> 0;
          const I = 225 + (u % 275),
            R = [g, "#ffffff", r, q(g, "#ffffff", 0.5)][S % 4];
          (n.beginPath(),
            n.ellipse(v, I, 19, 15, 0, 0, Math.PI * 2),
            (n.fillStyle = R),
            n.fill(),
            (n.strokeStyle = "rgba(0,0,0,.08)"),
            n.stroke());
        }
        ((n.fillStyle = "rgba(255,255,255,.22)"),
          n.fillRect(150, 170, 300, 325),
          n.restore(),
          y(180, 130, 240, 50, 14),
          (n.fillStyle = r),
          n.fill(),
          y(205, 296, 190, 78, 12),
          (n.fillStyle = "#ffffff"),
          n.fill(),
          U(T, 300, 325, 34, r, 170),
          Q && U(Q, 300, 356, 16, q(r, "#ffffff", 0.3), 170),
          y(150, 170, 300, 325, 50),
          b(160, 230, 170, 495));
      } else if (w === "bag") {
        (G(300, 495, 190),
          n.beginPath(),
          n.moveTo(150, 170),
          n.lineTo(450, 170),
          n.lineTo(470, 490),
          n.lineTo(130, 490),
          n.closePath(),
          (n.fillStyle = L(170, 490, q(g, "#ffffff", 0.92), q(g, "#ffffff", 0.78))),
          n.fill(),
          n.save(),
          n.clip());
        let u = l;
        for (let S = 0; S < 500; S++) {
          u = (u * 1664525 + 1013904223) >>> 0;
          const v = 130 + (u % 340);
          u = (u * 1664525 + 1013904223) >>> 0;
          const I = 190 + (u % 300);
          ((n.fillStyle = `rgba(255,255,255,${0.5 + (S % 3) * 0.15})`), n.fillRect(v, I, 7, 3));
        }
        (n.restore(),
          n.beginPath(),
          n.moveTo(150, 170),
          n.lineTo(450, 170),
          n.lineTo(360, 120),
          n.lineTo(240, 120),
          n.closePath(),
          (n.fillStyle = q(g, "#ffffff", 0.9)),
          n.fill(),
          (n.fillStyle = g),
          n.fillRect(262, 100, 76, 22),
          y(185, 290, 230, 100, 14),
          (n.fillStyle = g),
          n.fill(),
          U(T, 300, 328, 38, "#ffffff", 200),
          Q && U(Q, 300, 366, 18, "rgba(255,255,255,.88)", 200),
          X(300, 445, 44, r, 1.6),
          n.beginPath(),
          n.moveTo(150, 170),
          n.lineTo(450, 170),
          n.lineTo(470, 490),
          n.lineTo(130, 490),
          n.closePath(),
          b(150, 230, 170, 490));
      } else
        (G(300, 478, 200),
          y(120, 170, 360, 300, 22),
          (n.fillStyle = L(170, 470, g, r)),
          n.fill(),
          y(160, 300, 280, 140, 14),
          (n.fillStyle = "rgba(255,255,255,.92)"),
          n.fill(),
          X(300, 370, 86, r, 1.5),
          U(T, 300, 222, 46, "#ffffff", 320, r),
          Q && U(Q, 300, 266, 20, "rgba(255,255,255,.88)", 320),
          y(120, 170, 360, 300, 22),
          b(130, 240, 170, 470));
      let x = "";
      try {
        x = i.toDataURL("image/jpeg", 0.84);
      } catch {}
      return (AA[o] = x);
    }
    function Pa(a, A, t, e, o, i) {
      let n = "";
      for (let l = 0; l < 4; l++) {
        const d = 14 + l * 18;
        n += `<path d="M${d} 27h18v11a9 9 0 0 1-18 0z" fill="${l % 2 ? "#fff" : `url(#${i}a)`}"/>`;
      }
      return `<svg class="blossom" viewBox="0 0 100 100" style="left:${a};top:${A};width:${t}px;height:${t}px" aria-hidden="true"><defs>
    <linearGradient id="${i}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${e}"/><stop offset="1" stop-color="${o}"/></linearGradient>
    <linearGradient id="${i}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${o}"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
    <ellipse cx="50" cy="90" rx="36" ry="4" fill="${e}" opacity=".14"/>
    <rect x="20" y="40" width="60" height="47" rx="4" fill="#fff"/>
    <rect x="27" y="51" width="28" height="19" rx="2.5" fill="url(#${i}b)"/>
    <path d="M34 51v19M41 51v19M48 51v19" stroke="${e}" stroke-width="1.2" opacity=".45"/>
    <rect x="24" y="69" width="35" height="4" rx="2" fill="${e}"/>
    <rect x="61" y="51" width="13" height="36" rx="2.5" fill="url(#${i}a)" opacity=".85"/>
    <circle cx="71" cy="70" r="1.3" fill="#fff"/>
    <rect x="12" y="19" width="76" height="8" rx="4" fill="${e}"/>
    ${n}
    <path d="M14 27h72v11${[0, 1, 2, 3].map(() => "a9 9 0 0 1-18 0").join("")}z" fill="none" stroke="${e}" stroke-width="1" opacity=".35"/>
  </svg>`;
    }
    const P = {
      mx: 0,
      my: 0,
      tx: 0,
      ty: 0,
      raf: 0,
      bound: !1,
      reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
      fine: matchMedia("(pointer:fine)").matches,
    };
    function ba() {
      P.raf || (P.raf = requestAnimationFrame(rt));
    }
    function rt() {
      if (((P.raf = 0), s.view !== "landing" || P.reduced)) return;
      ((P.mx += (P.tx - P.mx) * 0.08), (P.my += (P.ty - P.my) * 0.08));
      const a = window.scrollY,
        A = innerHeight,
        t = document.querySelector(".hero4");
      if (t && a < t.offsetHeight + 300) {
        const e = Math.min(1, a / 420),
          o = t.querySelector(".hero4-in");
        o &&
          ((o.style.translate = `0 ${(a * 0.32).toFixed(1)}px`),
          (o.style.opacity = Math.max(0, 1 - a / 380).toFixed(3)),
          (o.style.scale = (1 - e * 0.04).toFixed(4)));
        const i = t.querySelector(".hglow");
        (i && (i.style.translate = `${(P.mx * -18).toFixed(1)}px ${(a * 0.45 + P.my * -14).toFixed(1)}px`),
          t.querySelectorAll(".floaters>*").forEach((p, g) => {
            const r = p.classList.contains("blossom")
              ? 1
              : p.classList.contains("avt")
                ? 0.65 + (g % 3) * 0.08
                : 0.38 + (g % 2) * 0.1;
            p.style.translate = `${(P.mx * 26 * r).toFixed(1)}px ${(-a * 0.55 * r + P.my * 22 * r).toFixed(1)}px`;
          }));
        const n = t.querySelector(".sc-desk");
        n &&
          (n.style.transform = `perspective(1600px) rotateX(${(18 * (1 - e) + P.my * -2).toFixed(2)}deg) rotateY(${(P.mx * 3).toFixed(2)}deg) scale(${(0.94 + 0.06 * e).toFixed(4)})`);
        const ph = t.querySelector(".sc-phone");
        ph && (ph.style.translate = `${(P.mx * 10).toFixed(1)}px ${(-a * 0.12 + P.my * 8).toFixed(1)}px`);
        const l = t.querySelector(".sc-chip.l"),
          d = t.querySelector(".sc-chip.r");
        (l && (l.style.translate = `${(-30 * e + P.mx * 16).toFixed(1)}px ${(-a * 0.2 + P.my * 12).toFixed(1)}px`),
          d && (d.style.translate = `${(30 * e + P.mx * 16).toFixed(1)}px ${(-a * 0.26 + P.my * 12).toFixed(1)}px`));
      }
      (document.querySelectorAll("[data-par]").forEach((e) => {
        const o = e.getBoundingClientRect();
        if (o.bottom < -200 || o.top > A + 200) return;
        const i = o.top + o.height / 2 - A / 2;
        e.style.translate = `0 ${(-i * parseFloat(e.dataset.par)).toFixed(1)}px`;
      }),
        (Math.abs(P.tx - P.mx) > 0.001 || Math.abs(P.ty - P.my) > 0.001) && ba());
    }
    function ct(a) {
      const A = a.currentTarget,
        t = A.getBoundingClientRect(),
        e = (a.clientX - t.left) / t.width,
        o = (a.clientY - t.top) / t.height;
      ((A.style.transform = `perspective(1000px) rotateX(${((0.5 - o) * 7).toFixed(2)}deg) rotateY(${((e - 0.5) * 9).toFixed(2)}deg) translateZ(0)`),
        A.style.setProperty("--gx", (e * 100).toFixed(1) + "%"),
        A.style.setProperty("--gy", (o * 100).toFixed(1) + "%"),
        A.classList.add("tilting"));
    }
    function dt(a) {
      const A = a.currentTarget;
      ((A.style.transform = ""), A.classList.remove("tilting"));
    }
    function pt(a) {
      const A = a.textContent.match(/^(\D*)(\d+)(.*)$/);
      if (!A || +A[2] == 0 || a.dataset.counted) return;
      a.dataset.counted = "1";
      const t = +A[2],
        e = performance.now(),
        o = 1100,
        i = (n) => {
          const l = Math.min(1, (n - e) / o),
            d = 1 - Math.pow(1 - l, 3);
          ((a.textContent = A[1] + Math.round(t * d) + A[3]), l < 1 && requestAnimationFrame(i));
        };
      requestAnimationFrame(i);
    }
    function Ta() {
      if (
        (P.bound ||
          ((P.bound = !0),
          addEventListener("scroll", ba, { passive: !0 }),
          addEventListener("resize", ba, { passive: !0 }),
          addEventListener(
            "pointermove",
            (a) => {
              !P.fine ||
                s.view !== "landing" ||
                ((P.tx = (a.clientX / innerWidth) * 2 - 1), (P.ty = (a.clientY / innerHeight) * 2 - 1), ba());
            },
            { passive: !0 },
          )),
        !(s.view !== "landing" || P.reduced))
      ) {
        if (
          (P.fine &&
            document.querySelectorAll("[data-tilt]").forEach((a) => {
              a.dataset.tb ||
                ((a.dataset.tb = "1"), a.addEventListener("pointermove", ct), a.addEventListener("pointerleave", dt));
            }),
          "IntersectionObserver" in window)
        ) {
          const a = new IntersectionObserver(
            (A) =>
              A.forEach((t) => {
                t.isIntersecting && (t.target.querySelectorAll("b").forEach(pt), a.unobserve(t.target));
              }),
            { threshold: 0.4 },
          );
          document.querySelectorAll(".wstats").forEach((A) => a.observe(A));
        }
        ba();
      }
    }
    function gt(a) {
      const A = document.getElementById("pre");
      if (!A) return;
      const t = matchMedia("(prefers-reduced-motion: reduce)").matches ? 250 : 2300;
      setTimeout(
        () => {
          (A.classList.add("done"),
            document.body.classList.add("pre-out"),
            setTimeout(() => {
              (A.remove(), document.body.classList.remove("pre-out"));
            }, 900));
        },
        Math.max(0, t - (performance.now() - a)),
      );
    }
    function ht() {
      const a = document.querySelectorAll("[data-reveal]:not(.in)");
      if (!a.length) return;
      if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        a.forEach((t) => t.classList.add("in"));
        return;
      }
      const A = new IntersectionObserver(
        (t) =>
          t.forEach((e) => {
            e.isIntersecting && (e.target.classList.add("in"), A.unobserve(e.target));
          }),
        { threshold: 0.18 },
      );
      a.forEach((t) => A.observe(t));
    }
    const UA = (a) =>
        String(a || "")
          .split(/\s+/)
          .filter((A) => A && !/^(ni|ng|sa|the|of)$/i.test(A))
          .slice(0, 2)
          .map((A) => A[0].toUpperCase())
          .join("") || "S",
      Y = {
        mode: "local",
        col: null,
        timers: {},
        writing: {},
        pending: {},
        async init() {
          try {
            if (!window.claude || typeof window.claude.use != "function") return;
            const a = (o) => new Promise((i) => setTimeout(() => i(null), o)),
              A = await Promise.race([window.claude.use("db"), a(6e3)]);
            if (!A) return;
            const t = await Promise.race([window.claude.use("user"), a(4e3)]),
              e = t ? await t.id() : null;
            if (!e) return;
            ((this.col = A.collection("data/users/" + e)), (this.mode = "db"));
          } catch {
            this.mode = "local";
          }
        },
        lget(a) {
          try {
            const A = localStorage.getItem("suki:" + a);
            return A ? JSON.parse(A) : null;
          } catch {
            return null;
          }
        },
        async get(a) {
          if (this.mode === "db")
            try {
              const A = await this.col.doc(a).get();
              if (A.exists) return JSON.parse(JSON.stringify(A.data()));
            } catch {}
          return this.lget(a);
        },
        save(a, A) {
          ((this.pending[a] = A),
            clearTimeout(this.timers[a]),
            (this.timers[a] = setTimeout(() => this.flush(a), 350)));
        },
        async flush(a) {
          if (this.writing[a]) {
            this.timers[a] = setTimeout(() => this.flush(a), 250);
            return;
          }
          if (!(a in this.pending)) return;
          const A = JSON.stringify(this.pending[a]);
          delete this.pending[a];
          try {
            localStorage.setItem("suki:" + a, A);
          } catch {}
          if (this.mode === "db") {
            this.writing[a] = !0;
            try {
              await this.col.doc(a).set(JSON.parse(A));
            } catch (t) {
              t && t.code === "quota_exceeded"
                ? N("Storage is full. Older history may not be saved.")
                : t && t.code === "invalid_argument" && ((this.mode = "local"), N("Saving on this device only."));
            } finally {
              this.writing[a] = !1;
            }
          }
        },
      },
      J = () => Y.save("platform", s.platform),
      // Cloud stores live in the sync database (src/sync.js), not in this blob.
      ta = (a) => (_(a) && _(a).cloud ? void 0 : Y.save("s_" + a, s.data[a])),
      O = () => (s.lang === "tl" ? "fil-PH" : "en-PH"),
      s = {
        lang: (() => {
          try {
            return localStorage.getItem("suki:lang") || "tl";
          } catch {
            return "tl";
          }
        })(),
        avs: {},
        imgs: {},
        pf: null,
        platform: null,
        data: {},
        session: null,
        auth: null,
        me: null,
        invites: [],
        isAdmin: !1,
        team: null,
        adStores: null,
        adPending: null,
        afterAuth: null,
        authNote: "",
        rp: null,
        view: "landing",
        tab: "sell",
        reg: null,
        cart: [],
        cash: "",
        payM: "cash",
        payRef: "",
        qr: {},
        utCid: "",
        utQ: "",
        cuQ: "",
        cpM: "cash",
        rf: { sid: "", q: {}, restock: !0, method: "cash", reason: "" },
        q: "",
        cat: "All",
        cartOpen: !1,
        invQ: "",
        invF: "all",
        rs: { items: [], supplier: "" },
        adQ: "",
        adF: "all",
      },
      z = () => s.session && s.platform.stores.find((a) => a.id === s.session.storeId),
      F = () => s.session && s.data[s.session.storeId],
      _ = (a) => s.platform.stores.find((A) => A.id === a) || (s.adStores || []).find((A) => A.id === a);
    function ea(a) {
      return a.status === "suspended"
        ? "suspended"
        : a.expires < Date.now()
          ? "expired"
          : a.expires - Date.now() < 5 * 864e5
            ? "expiring"
            : a.plan === "trial"
              ? "trial"
              : "active";
    }
    function eA(a) {
      const A = ea(a),
        t = {
          active: ["ok", "Active"],
          trial: ["warn", "Free trial"],
          expiring: ["warn", "Renew soon"],
          expired: ["bad", "Expired"],
          suspended: ["bad", "Paused"],
        },
        [e, o] = t[A];
      return `<span class="pill ${e}"><span class="dot"></span>${o}</span>`;
    }
    async function xA(a) {
      const kst = _(a);
      if (kst && kst.cloud && kSync) {
        (await kSync.open(a), (s.data[a] = kSync.build(j)), (kSig = kSigOf(s.data[a])), aA(s.data[a].products));
        await Promise.all(
          s.data[a].products
            .filter((t) => t.hasImg && !s.imgs[t.id])
            .map(async (t) => {
              try {
                const e = await Y.get("img_" + t.id);
                e && e.d && (s.imgs[t.id] = e.d);
              } catch {}
            }),
        );
        return s.data[a];
      }
      if (!s.data[a]) {
        const A = await Y.get("s_" + a);
        ((s.data[a] = Object.assign({ products: [], sales: [], restocks: [], daily: {} }, A || {})),
          await Promise.all(
            s.data[a].products
              .filter((t) => t.hasImg && !s.imgs[t.id])
              .map(async (t) => {
                try {
                  const e = await Y.get("img_" + t.id);
                  e && e.d && (s.imgs[t.id] = e.d);
                } catch {}
              }),
          ),
          tt(s.data[a]) && ta(a),
          aA(s.data[a].products));
      }
      return s.data[a];
    }
    function sA(a) {
      s.session = a;
      try {
        a ? localStorage.setItem("suki:session", JSON.stringify(a)) : localStorage.removeItem("suki:session");
      } catch {}
    }
    function ut(a) {
      try {
        let A = JSON.parse(localStorage.getItem("suki:recent") || "[]");
        ((A = [a, ...A.filter((t) => t !== a)].slice(0, 4)), localStorage.setItem("suki:recent", JSON.stringify(A)));
      } catch {}
    }
    function mt() {
      try {
        return JSON.parse(localStorage.getItem("suki:recent") || "[]").filter((a) =>
          s.platform.stores.some((A) => A.code === a),
        );
      } catch {
        return [];
      }
    }
    let LA;
    function N(a) {
      const A = m("#toast");
      ((A.textContent = a),
        A.classList.add("show"),
        clearTimeout(LA),
        (LA = setTimeout(() => A.classList.remove("show"), 2600)));
    }
    function sa(a) {
      const A = m("#modal");
      ((A.innerHTML = `<div class="scrim" data-act="closeModal"></div><div class="dialog" role="dialog" aria-modal="true"><button class="iconbtn x" data-act="closeModal" aria-label="Close">${c("x", 18)}</button>${a}</div>`),
        A.classList.add("open"));
      const t = A.querySelector("[data-autofocus]") || A.querySelector("input,select");
      t && setTimeout(() => t.focus(), 30);
    }
    function aa() {
      const a = m("#modal");
      (a.classList.remove("open"), (a.innerHTML = ""));
    }
    function D() {
      if (["store", "blocked"].includes(s.view)) {
        const st = z();
        (!st || (st.cloud && !s.auth)) && (s.view = s.auth ? "stores" : "signin");
      }
      (s.view === "store" && !kTabs(z()).some((t) => t[0] === s.tab) && (s.tab = "sell"),
        ["stores", "agentApply"].includes(s.view) && !s.auth && (s.view = "signin"),
        s.view === "register" && !s.reg && (s.view = "landing"),
        s.view === "admin" && !(s.auth && s.isAdmin) && (s.view = "adminLogin"),
        s.view === "signin" && s.auth && !s.afterAuth && (s.view = "stores"));
      const a = {
        landing: kA,
        register: Et,
        signin: yt,
        reset: kResetView,
        stores: kStoresView,
        agentApply: kAgentApplyView,
        store: Ct,
        blocked: Bt,
        adminLogin: kt,
        admin: Dt,
      };
      ((m("#app").innerHTML = (a[s.view] || kA)()), ht(), Ta());
      s.view === "store" && s.session && !s.session.admin && kWelcome({ role: kRole(z()), cloud: !!z().cloud });
      const A = m("#app [data-autofocus]");
      A && window.matchMedia("(min-width:900px)").matches && A.focus();
    }
    function wt(a, A = {}) {
      const t = {
        trial: ["All features included", "No payment needed", "Upgrade any time"],
        monthly: ["Unlimited products", "Sales, restock and reports", "Cancel any time"],
        yearly: ["Everything in Monthly", "Pay once a year", "Priority support"],
      }[a.id];
      return `<button class="plan ${A.sel ? "sel" : ""} ${A.feat ? "feat" : ""}" data-act="${A.act || "startReg"}" data-plan="${a.id}">
    <span class="pname">${a.name}</span>
    <span class="pprice num">${a.price ? V(a.price) : "Free"}<small>${a.per}</small></span>
    <span class="pnote">${a.note}</span>
    <ul>${t.map((e) => `<li>${c("check", 16)}<span>${e}</span></li>`).join("")}</ul>
  </button>`;
    }
    function KA() {
      const a = s.bill === "yearly",
        A = a ? H.yearly : H.monthly,
        t = Math.round(A.price / A.days),
        e = [
          ["sell", "Unlimited sales and products"],
          ["camera", "Product and owner photos"],
          ["bell", "Low-stock warnings"],
          ["chart", "Daily sales and profit reports"],
          ["bag", "Restock records"],
          ["shield", "Secure sign-in for you and your staff"],
        ],
        o = [
          [
            "Do I need special hardware?",
            "No. Kahera runs in the browser of any phone, tablet or computer you already have.",
          ],
          [
            "What happens after the free trial?",
            "Your products and sales stay saved. Pick Monthly or Yearly to keep selling, whenever you are ready.",
          ],
          [
            "Can I switch between Monthly and Yearly?",
            "Yes. Go to Settings, then Renew or change plan, and pick the one that suits your store.",
          ],
        ];
      return `<div class="pr-head" data-reveal>
      <span class="eyebrow">Pricing</span>
      <h2>One simple price <span class="soft">per store.</span></h2>
      <p>Start free for 14 days. No payment needed until you're sure.</p>
      <div class="billtog" role="tablist" aria-label="Billing period">
        <button class="${a ? "" : "on"}" role="tab" aria-selected="${!a}" data-act="bill" data-b="monthly">Monthly</button>
        <button class="${a ? "on" : ""}" role="tab" aria-selected="${a}" data-act="bill" data-b="yearly">Yearly<span class="save">2 months free</span></button>
        <i class="thumbx ${a ? "r" : ""}"></i>
      </div>
    </div>
    <div class="pr-grid" data-reveal>
      <article class="pcard" data-tilt><span class="glare"></span>
        <div class="ph"><span class="pn">Free trial</span></div>
        <div class="pp"><b>\u20B10</b><span>for 14 days</span></div>
        <p class="pd">Try every feature with your real paninda. No card, no GCash, no commitment.</p>
        <button class="btn lg block" data-act="startReg" data-plan="trial">Start free trial</button>
        <ul>${["All features included", "No payment needed", "Upgrade any time"].map((i) => `<li>${c("check", 15)}${i}</li>`).join("")}</ul>
      </article>
      <article class="pcard feat" data-tilt><span class="glare"></span>
        <div class="pglow" aria-hidden="true"></div>
        ${Pa("86%", "-40px", 84, "#EE6E6A", "#FFD9C2", "blp")}
        <div class="ph"><span class="pn">Kahera Store</span><span class="badge">Most stores pick this</span></div>
        <div class="pp"><b class="num" key="${s.bill}">\u20B1${A.price.toLocaleString(O())}</b><span>${a ? "per year" : "per month"}</span></div>
        <p class="pd">${a ? `Works out to about \u20B1${Math.round(A.price / 12)} a month.` : "Billed every 30 days. Cancel any time."} That's around <b>\u20B1${t} a day</b>, less than a sachet of 3-in-1.</p>
        <button class="btn white lg block" data-act="startReg" data-plan="${a ? "yearly" : "monthly"}">Register your store${wa()}</button>
        <ul>${["Everything in the free trial", "Keep all your sales history", "Priority help when you need it"].map((i) => `<li>${c("check", 15)}${i}</li>`).join("")}</ul>
      </article>
    </div>
    <div class="incl" data-reveal>
      <div class="incl-h"><span>Included in every plan</span><span class="paym"><em>GCash</em><em>BPI</em><em>Card</em></span></div>
      <div class="incl-g">${e.map(([i, n]) => `<div><span class="ii">${c(i, 16)}</span>${n}</div>`).join("")}</div>
    </div>
    <div class="faq" data-reveal>${o.map(([i, n], l) => `<details ${l === 0 ? "open" : ""}><summary>${i}<span class="pm" aria-hidden="true"></span></summary><p>${n}</p></details>`).join("")}</div>`;
    }
    function nA() {
      const a = s.why || 0,
        A = [
          {
            t: "Set your rules once",
            d: "Store hours, low-stock warnings and how you take payment. Kahera applies them every time you sell or restock.",
            chip: "Applied to every sale",
            q: "Wala nang listahan sa notebook.",
          },
          {
            t: "Sell at the counter",
            d: "Tap what the customer bought and enter their cash. The sukli shows right away and stock updates on its own.",
            chip: "Sukli shown instantly",
            q: "Mabilis na, tama pa ang sukli.",
          },
          {
            t: "Restock before it runs out",
            d: "Every sale updates your stock. When something runs low, Kahera flags it so your palengke list is ready.",
            chip: "Palengke list ready",
            q: "Hindi na ako nauubusan ng Tide.",
          },
        ],
        t = (n, l, d, p) =>
          `<div class="srow"><span class="si">${c(n, 16)}</span><div><b>${l}</b><small>${d}</small></div>${p}</div>`,
        e = (n) => `<span class="selp">${n}${c("chevd", 12)}</span>`,
        o = [
          `<div class="sc-h"><span class="sci">${c("gearc", 18)}</span><div><b>Your store rules</b><small>Set them once. Kahera handles the rest.</small></div></div>
     ${t("clock", "Store hours", "When you are open", e("6:00 AM - 10:00 PM"))}
     ${t("bell", "Low-stock warning", "Flag items running out", e("5 pieces"))}
     ${t("wallet", "Payment", "How customers usually pay", e("Cash and GCash"))}
     ${t("receipt", "Daily summary", "Sales and profit at closing", '<span class="tgl on"></span>')}`,
          `<div class="sc-h"><span class="sci">${c("sell", 18)}</span><div><b>Current sale</b><small>3 items, ready to charge</small></div></div>
     ${t("c_noodles", "Pancit Canton", "\u20B118.00 each", e("\xD72"))}
     ${t("c_coffee", "Kopiko Brown", "\u20B110.00 each", e("\xD73"))}
     ${t("c_eggs", "Eggs", "\u20B19.00 each", e("\xD74"))}
     <div class="srow tot"><span></span><div><b>Sukli</b><small>Cash \u20B1200.00</small></div><span class="big">\u20B178.00</span></div>`,
          `<div class="sc-h"><span class="sci">${c("bag", 18)}</span><div><b>Needs restocking</b><small>Flagged from today's sales</small></div></div>
     ${t("c_household", "Tide Powder 66g", "Warn at 10", '<span class="warnp">3 left</span>')}
     ${t("c_drinks", "Royal Tru-Orange 1L", "Warn at 4", '<span class="warnp">4 left</span>')}
     ${t("c_canned", "555 Sardines", "Warn at 8", '<span class="okp">24 left</span>')}
     ${t("c_milk", "Bear Brand Swak", "Warn at 10", '<span class="okp">30 left</span>')}`,
        ],
        i = A[a];
      return `<div class="why2">
    <div class="why-l">
      <span class="eyebrow">Why Kahera</span>
      <h2>Set it once.<br><span class="soft">Kahera remembers the rest.</span></h2>
      <div class="wlist" role="tablist">${A.map((n, l) => `<button class="witem ${l === a ? "on" : ""}" role="tab" aria-selected="${l === a}" data-act="whyTab" data-i="${l}"><span class="wn">0${l + 1}</span><span class="wt">${n.t}</span><span class="wd">${n.d}</span><span class="wprog"><i></i></span></button>`).join("")}</div>
    </div>
    <div class="why-r"><div class="stage2" aria-hidden="true" data-tilt><span class="glare"></span>
      ${Pa("82%", "-46px", 96, "#EE6E6A", "#FFD9C2", "bl3")}
      <div class="fl fchip2" key="${a}">${c("check", 13)}${i.chip}</div>
      <div class="setcard" data-k="${a}">${o[a]}</div>
      <div class="fl owner"><img src="${ca.AN}" alt=""><div><b>Aling Nena</b><small>\u201C${i.q}\u201D</small></div></div>
    </div></div>
  </div>
  <div class="wstats">
    <div><b>3 taps</b><span>to ring up a sale</span></div>
    <div><b>\u20B10</b><span>extra hardware to buy</span></div>
    <div><b>Any phone</b><span>or tablet you already have</span></div>
    <div><b>14 days</b><span>free to try everything</span></div>
  </div>`;
    }
    function kA() {
      const a = [
          ["Ubos", "var(--g2)"],
          ["Kaunti", "var(--warn)"],
          ["Sakto", "var(--brand-2)"],
          ["Marami", "var(--brand)"],
          ["Puno", "var(--brand-3)"],
        ],
        A = [52, 40, 58, 71, 46, 63, 88],
        t = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Today"],
        e = (o) =>
          `<span class="segs" style="max-width:110px">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < o ? "on" : ""}" ${i < o && o <= 2 ? 'style="background:var(--warn)"' : ""}></i>`).join("")}</span>`;
      return `<div class="land">
  ${kPubNav()}
  <section class="hero4"><div class="hglow" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="floaters" aria-hidden="true">
      ${Pa("4%", "1%", 72, "#EE6E6A", "#FFD9C2", "bl1")}${Pa("88%", "36%", 76, "#4C6FE6", "#D3DEFF", "bl2")}
      <span class="fchip ok" style="left:80%;top:6%">${c("check", 12)}Sale recorded</span>
      <span class="fchip vi" style="left:2%;top:32%">${c("c_staples", 12)}Paninda added</span>
      <span class="fchip pk" style="left:5%;top:60%">${c("bell", 12)}Low stock alert</span>
      <span class="fchip gr" style="left:83%;top:64%">${c("bag", 12)}Restock saved</span>
    </div>
    <div class="wrap hero4-in">
      <span class="eyebrow">Para sa tindahan</span>
      <h1>Your next sale is<br>already counted.</h1>
      <p class="lede">Kahera keeps track of every sale, every sukli and every restock, so your sari-sari store runs itself while you serve your suki.</p>
      <div class="hero-actions"><button class="btn white lg" data-act="startReg">${c("hook", 17)}Register your store</button><button class="btn outlineb lg" data-act="demo">Try a demo</button></div>
      <ul class="hero-trust"><li>${c("check", 14)}14 days free</li><li>${c("check", 14)}Works without internet</li><li>${c("check", 14)}Any phone or tablet</li></ul>
    </div>
    <div class="showcase" aria-hidden="true">
      <div class="sc-desk"><div class="sc-bar"><i></i><i></i><i></i><span class="sc-url">${c("shield", 11)}kahera.co</span></div>
        <img class="th-l" src="/shots/desk-${s.lang}-light.webp" width="1280" height="800" alt="" fetchpriority="high">
        <img class="th-d" src="/shots/desk-${s.lang}-dark.webp" width="1280" height="800" alt="" loading="lazy">
      </div>
      <div class="sc-phone"><div class="sc-notch"></div>
        <img class="th-l" src="/shots/phone-${s.lang}-light.webp" width="390" height="844" alt="">
        <img class="th-d" src="/shots/phone-${s.lang}-dark.webp" width="390" height="844" alt="" loading="lazy">
      </div>
      <div class="sc-chip l"><span class="ic ok">${c("check", 14)}</span><div><small>Sukli</small><b>\u20B178.00</b></div></div>
      <div class="sc-chip r"><span class="ic warn">${c("c_household", 14)}</span><div><small>Tide 66g</small><b>3 left</b></div></div>
    </div>
  </section>
  <section class="why" id="why"><div class="wrap">${nA()}</div></section>
  <section class="sec how" id="how"><div class="wrap">
    <div class="how-head" data-reveal>
      <div><span class="eyebrow">How it works</span><h2>Ready before your first <span class="soft">customer of the day.</span></h2></div>
      <div class="how-side"><p>Three steps from sign-up to your first sale. No training, no hardware to buy. Any phone or tablet will do.</p>
        <button class="arrowlink" data-act="startReg">Start free for 14 days${wa()}</button>
        <a class="arrowlink kguide-link" href="/guide.html">See the step-by-step guide${wa()}</a></div>
    </div>
    <ol class="tl" data-reveal>
      <li class="tstep"><span class="node">01</span><div class="tcard">
        <div class="tstage s1" aria-hidden="true"><div class="mini m-reg" data-par=".08">
          <div class="mh">${Ka(22)}<b>Tindahan ni Aling Nena</b></div>
          <small>Your store code</small><div class="code">KH-7KQ2</div>
          <div class="pinrow"><span>PIN</span><i></i><i></i><i></i><i></i></div>
          <div class="ready">${c("check", 13)}Store ready</div>
        </div></div>
        <div class="tbody"><span class="tpill">${c("clock", 12)}About 2 minutes</span><h3>Register your store</h3><p>Pick a plan, create your account and add your store details.</p></div>
      </div></li>
      <li class="tstep"><span class="node">02</span><div class="tcard">
        <div class="tstage s2" aria-hidden="true"><div class="mini m-grid" data-par=".13">
          <div class="mt"><span class="thumb">${c("c_noodles", 15)}</span><b>Pancit Canton</b><em>\u20B118</em></div>
          <div class="mt"><span class="thumb">${c("c_drinks", 15)}</span><b>Coke Mismo</b><em>\u20B120</em></div>
          <div class="mt"><span class="thumb">${c("c_coffee", 15)}</span><b>Kopiko Brown</b><em>\u20B110</em></div>
          <div class="mt add">${c("plus", 16)}<b>Add item</b></div>
        </div></div>
        <div class="tbody"><span class="tpill">${c("clock", 12)}About 10 minutes</span><h3>Add your paninda</h3><p>Start from a list of common sari-sari items, snap a photo, then set your own prices and stock.</p></div>
      </div></li>
      <li class="tstep"><span class="node">03</span><div class="tcard">
        <div class="tstage s3" aria-hidden="true"><div class="mini m-sale" data-par=".18">
          <div class="rr"><span>Pancit Canton \xD72</span><span>\u20B136.00</span></div>
          <div class="rr"><span>Kopiko Brown \xD73</span><span>\u20B130.00</span></div>
          <div class="rr"><span>Eggs \xD74</span><span>\u20B136.00</span></div>
          <div class="sk"><span>Sukli</span><b>\u20B178.00</b></div>
          <div class="chg">Charge<span>\u20B1122.00</span></div>
        </div></div>
        <div class="tbody"><span class="tpill">${c("clock", 12)}Every day</span><h3>Sell and restock</h3><p>Tap to sell, see the sukli right away, and record what you buy at the grocery or palengke.</p></div>
      </div></li>
    </ol>
    <div class="bento" data-reveal>
      <div class="bcard"><p class="eyebrow">Restock</p><h3>Know what to buy before it runs out.</h3><p>Low items are flagged as you sell, so your palengke list writes itself.</p>
        <div class="brow"><span class="thumb">${c("c_household", 19)}</span><span class="nm">Tide Powder 66g<small>Warn at 10</small></span>${e(1)}<span class="pill warn"><span class="dot"></span>3 left</span></div>
        <div class="brow"><span class="thumb">${c("c_drinks", 19)}</span><span class="nm">Royal Tru-Orange 1L<small>Warn at 4</small></span>${e(2)}<span class="pill warn"><span class="dot"></span>6 left</span></div>
        <div class="brow"><span class="thumb">${c("c_noodles", 19)}</span><span class="nm">Pancit Canton<small>Warn at 12</small></span>${e(4)}<span class="pill ok"><span class="dot"></span>48 left</span></div>
      </div>
      <div class="bcard"><p class="eyebrow">Reports</p><h3>See your day, and your week.</h3><p>Sales, estimated profit and best sellers, worked out from every sale you ring up.</p>
        <div class="minibars">${A.map((o, i) => `<div class="${i === 6 ? "t" : ""}"><i style="height:${o}%"></i>${t[i]}</div>`).join("")}</div>
      </div>
    </div>
  </div></section>
  <section class="sec pricing2" id="pricing"><div class="wrap">${KA()}</div></section>
  <footer class="foot"><div class="wrap"><span>\xA9 ${new Date().getFullYear()} Kahera. Made for Filipino small stores. <span class="credit">Portraits are AI-generated faces from the SFHQ dataset.</span></span><span class="mono">121.1029\xB0 E</span><span class="kfoot-r"><a class="link" href="/agent-guide.html">Become an agent</a><a class="link" href="/guide.html">Guide</a>${s.auth && s.isAdmin ? '<button class="link" data-act="go" data-v="adminLogin">Platform admin</button>' : ""}</span></div></footer>
  </div>`;
    }
    function Et() {
      const a = s.reg,
        A = H[a.plan],
        e = a.forAgent ? kAgSteps(a.step - 1) : `<ol class="steps">${["Plan", "Account", "Verify email", "Store details", "Done"].map((i, n) => `<li class="${n === a.step ? "on" : n < a.step ? "done" : ""}">${i}</li>`).join("")}</ol>`;
      let o = "";
      if (a.step === 0)
        o = `<h1>Choose a plan</h1><p class="sub">You can change your plan later from your store settings.</p>
    <div class="plans">${Object.values(H)
      .map((i) => wt(i, { sel: i.id === a.plan, act: "regPlan" }))
      .join("")}</div>
    <div class="actions"><button class="btn ghost" data-act="${s.auth ? "myStores" : "go"}" data-v="landing">Cancel</button><button class="btn primary lg" data-act="regNext">Continue${wa()}</button></div>`;
      else if (a.step === 1)
        o = `<h1>${a.forAgent ? "Become a Kahera agent" : "Create your account"}</h1><p class="sub">${a.forAgent ? "It takes about 3 minutes. First, create the account you'll use to see your stores and withdraw what you earn." : "You'll sign in with this email and password on any phone or computer."}</p>
    <div class="stack" data-enter="regNext">
      <div class="field"><label for="r-name">Your full name</label><input class="input" id="r-name" value="${h(a.fullName)}" autocomplete="name" placeholder="Full name" data-autofocus></div>
      <div class="field"><label for="r-email">Email</label><input class="input" id="r-email" type="email" inputmode="email" autocomplete="email" value="${h(a.email)}" placeholder="name@example.com"></div>
      <div class="row2">
        <div class="field"><label for="r-pass">Create a password</label><input class="input" id="r-pass" type="password" autocomplete="new-password"><span class="hint">At least 8 characters, with letters and numbers.</span></div>
        <div class="field"><label for="r-pass2">Enter it again</label><input class="input" id="r-pass2" type="password" autocomplete="new-password"></div>
      </div>
      <p class="err" id="err"></p>
    </div>
    <div class="actions"><button class="btn ghost" data-act="regBack">${c("back", 18)}Back</button><button class="btn primary lg" data-act="regNext">Continue${wa()}</button></div>
    <p class="notice">Already have an account? <button class="link" data-act="${a.forAgent ? "agentSignIn" : "go"}" data-v="signin">Sign in</button></p>`;
      else if (a.step === 2)
        o = `<h1>Check your email</h1><p class="sub">We sent a 6-digit code to <b>${h(a.email)}</b>. Enter it to confirm your email.</p>
    <div class="stack" data-enter="regVerify">
      <div class="field"><label for="r-code">6-digit code</label><input class="input" id="r-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" style="letter-spacing:.3em;font-weight:700" data-autofocus></div>
      <p class="err" id="err"></p>
      <p class="notice" style="margin-top:0">No code? Check your spam folder, or <button class="link" data-act="regResend">send a new code</button>.</p>
    </div>
    <div class="actions"><button class="btn ghost" data-act="regBack">${c("back", 18)}Change email</button><button class="btn primary lg" data-act="regVerify">Confirm email${wa()}</button></div>`;
      else if (a.step === 3)
        o = `<h1>Tell us about your store</h1><p class="sub">This is what appears on your sales screen and receipts.</p>
    <div class="stack" data-enter="regCreate">
      <div id="avwrap">${dA()}</div>
      <div class="field"><label for="f-name">Store name</label><input class="input" id="f-name" value="${h(a.name)}" placeholder="e.g. Tindahan ni Aling Nena" data-autofocus></div>
      <div class="row2">
        <div class="field"><label for="f-owner">Owner's name</label><input class="input" id="f-owner" value="${h(a.owner)}" placeholder="Full name"></div>
        <div class="field"><label for="f-phone">Mobile number</label><div class="prefix"><span>+63</span><input class="input" id="f-phone" inputmode="numeric" value="${h(a.phone)}" placeholder="917 123 4567"></div></div>
      </div>
      <div class="row2">
        <div class="field"><label for="f-brgy">Barangay</label><input class="input" id="f-brgy" value="${h(a.brgy)}" placeholder="e.g. San Roque"></div>
        <div class="field"><label for="f-city">City or municipality</label><input class="input" id="f-city" value="${h(a.city)}" placeholder="e.g. Marikina"></div>
      </div>
      <div class="field"><label for="f-ref">Agent or referral code <span class="hint">(optional)</span></label><input class="input mono" id="f-ref" value="${h(a.ref ?? cloud.savedReferral().ref)}" placeholder="e.g. AG-7KQ2 or KH-4MZP" autocapitalize="characters" autocomplete="off" maxlength="20"><p class="hint" style="margin:4px 0 0">From the Kahera agent who visited you, or the store code of a friend who uses Kahera.</p></div>
      <p class="err" id="err"></p>
    </div>
    <div class="actions"><button class="btn ghost" data-act="regBack">${c("back", 18)}Back</button><button class="btn primary lg" data-act="regCreate">Create my store${wa()}</button></div>`;
      else {
        const i = _(a.storeId) || { id: a.storeId, name: a.name, code: "" };
        o = `<h1>Your store is ready</h1><p class="sub">${h(i.name)} is registered. Your 14-day free trial has started.</p>
    <div class="codebox"><div class="label">Your store code</div><div class="code">${i.code}</div><div class="label">Sign in any time with your email and password.</div></div>
    ${A.price ? `<p class="notice" style="margin-top:0">Online payment opens soon. You can pay for your plan from Settings before your trial ends.</p>` : ""}
    <div class="actions"><span></span><button class="btn primary lg" data-act="openStore" data-id="${i.id}">Open my store${wa()}</button></div>`;
      }
      return `<div class="authwrap"><div class="aura" aria-hidden="true"></div>${kPubNav("reg")}<div class="authcard ${a.step === 0 ? "wide" : ""}">${e}${o}</div></div>`;
    }
    function DA(a) {
      return `<div class="methods" role="radiogroup" aria-label="Payment method">${Object.entries(Aa)
        .map(
          ([A, t]) =>
            `<button class="method ${A === a ? "sel" : ""}" role="radio" aria-checked="${A === a}" data-act="pickMethod" data-m="${A}">${t.name}<small>${t.sub}</small></button>`,
        )
        .join("")}</div>
  <div class="stack" style="margin-top:16px" id="payfields">${
    a === "card"
      ? `
    <div class="field"><label for="p-card">Card number</label><input class="input" id="p-card" inputmode="numeric" placeholder="4242 4242 4242 4242"></div>
    <div class="row2"><div class="field"><label for="p-exp">Expiry</label><input class="input" id="p-exp" placeholder="MM/YY"></div><div class="field"><label for="p-cvc">CVC</label><input class="input" id="p-cvc" inputmode="numeric" placeholder="123"></div></div>`
      : `
    <div class="field"><label for="p-wallet">${Aa[a].name} number</label><div class="prefix"><span>+63</span><input class="input" id="p-wallet" inputmode="numeric" placeholder="917 123 4567"></div></div>`
  }
  </div>`;
    }
    function PA(a) {
      return a === "card"
        ? f("p-card").replace(/\D/g, "").length >= 12 && f("p-exp").length >= 4 && f("p-cvc").length >= 3
        : f("p-wallet").replace(/\D/g, "").length >= 10;
    }
    function iA(a) {
      const A = H[a.plan],
        t = {
          id: oa(),
          code: EA(),
          name: a.name,
          owner: a.owner,
          phone: a.phone,
          brgy: a.brgy || "",
          city: a.city || "",
          pin: a.pin,
          plan: a.plan,
          status: "active",
          createdAt: Date.now(),
          expires: Date.now() + A.days * 864e5,
          payments: [],
        };
      return (
        A.price &&
          a.paid &&
          t.payments.push({
            amt: A.price,
            method: a.method,
            ref: a.ref || "REF" + Date.now().toString().slice(-8),
            ts: Date.now(),
            plan: a.plan,
          }),
        s.platform.stores.push(t),
        J(),
        (t.avOff = !!a.avOff),
        (t.avGv = a.avGv || 0),
        (s.data[t.id] = { products: [], sales: [], restocks: [], daily: {} }),
        ta(t.id),
        a.av && ((s.avs[t.id] = a.av), (t.hasAv = !0), Y.save("av_" + t.id, { d: a.av }), J()),
        t
      );
    }
    function yt() {
      const adm = s.afterAuth === "admin";
      return `<div class="authwrap"><div class="aura" aria-hidden="true"></div>${kPubNav(adm ? "" : "signin")}
  <div class="authcard"><h1>${adm ? "Platform admin" : "Sign in to Kahera"}</h1><p class="sub">${adm ? "Sign in with your Kahera admin account." : "Enter the email and password you registered with."}</p>
  ${s.authNote ? `<p class="err" role="status" style="margin:0 0 14px">${h(s.authNote)}</p>` : ""}
  ${cloud.configured ? "" : '<p class="err" role="status" style="margin:0 0 14px">This copy of Kahera is not connected to its server, so you can only try the demo.</p>'}
  <div class="stack" data-enter="signin">
    <div class="field"><label for="s-email">Email</label><input class="input" id="s-email" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com" data-autofocus></div>
    <div class="field"><label for="s-pass">Password</label><input class="input" id="s-pass" type="password" autocomplete="current-password"><span class="hint"><button class="link" data-act="forgot">Forgot your password?</button></span></div>
    <p class="err" id="err"></p>
    <button class="btn primary lg block" data-act="signin">Sign in</button>
    ${adm ? "" : '<p class="notice" style="text-align:center">New to Kahera? <button class="link" data-act="startReg">Register your store</button></p>'}
  </div></div></div>`;
    }
    function Bt() {
      const a = z(),
        t = ea(a) === "suspended";
      return `<div class="authwrap"><div class="aura" aria-hidden="true"></div><header class="topbar">${ma()}<nav>${ra()}${s.auth ? '<button class="btn ghost" data-act="myStores">My stores</button>' : ""}<button class="btn ghost" data-act="signout">Sign out</button>${la()}</nav></header>
  <div class="authcard"><div class="donebig" style="text-align:left;padding:0"><div class="ring" style="margin:0 0 16px;background:var(--sili-soft);color:var(--sili)">${c("alert", 28)}</div></div>
  <h1>${t ? "This store is paused" : "Your plan has ended"}</h1>
  <p class="sub">${t ? `${h(a.name)} was paused by Kahera. Contact support to turn it back on. Your products and sales are kept safe.` : `${h(a.name)}'s ${H[a.plan].name.toLowerCase()} plan ended on ${$(a.expires)}. Renew to keep selling. Your products and sales are kept safe.`}</p>
  ${t ? "" : kOwner(a) ? (a.cloud && a.payReq && a.payReq.status === "pending" ? kPayReqNote(a) : '<button class="btn primary lg block" data-act="renew">Renew plan</button>' + (a.cloud ? kPayReqNote(a) : "")) : '<p class="notice">Ask the store owner to renew the plan.</p>'}
  </div></div>`;
    }
    const oA = [
      ["sell", "Sell", "sell"],
      ["products", "Products", "box"],
      ["utang", "Utang", "users"],
      ["restock", "Restock", "bag"],
      ["expenses", "Expenses", "receipt"],
      ["reports", "Dashboard", "chart"],
      ["settings", "Settings", "gear"],
      ["help", "Help", "help"],
    ];
    // Phones: at most 5 buttons; the rest go under "More".
    function kBottomNav(a) {
      const all = kTabs(a),
        main = all.length > 5 ? all.filter((t) => ["sell", "products", "utang", "reports"].includes(t[0])) : all,
        rest = all.filter((t) => !main.includes(t)),
        btn = ([l, d, p]) => `<button class="${s.tab === l ? "on" : ""}" data-act="tab" data-t="${l}">${c(p, 22)}<span>${d}</span></button>`;
      return `<nav class="bottomnav" aria-label="Store" style="grid-template-columns:repeat(${main.length + (rest.length ? 1 : 0)},1fr)">${main.map(btn).join("")}${
        rest.length
          ? `<button class="${rest.some((t) => t[0] === s.tab) ? "on" : ""}" data-act="tabMore" aria-haspopup="dialog">${c((rest.find((t) => t[0] === s.tab) || [0, 0, "more"])[2], 22)}<span>${(rest.find((t) => t[0] === s.tab) || [0, "More"])[1]}</span></button>`
          : ""
      }</nav>`;
    }
    function kMoreModal() {
      const rest = kTabs(z()).filter((t) => !["sell", "products", "utang", "reports"].includes(t[0]));
      sa(`<h3>More</h3><div class="list" style="margin-top:8px">${rest
        .map(([l, d, p]) => `<button class="li" style="width:100%;text-align:left" data-act="tab" data-t="${l}"><div style="display:flex;align-items:center;gap:12px">${c(p, 20)}<b>${d}</b></div>${c("arw", 16)}</button>`)
        .join("")}</div><div class="list more-acct">${kAccountRows()}</div>`);
    }
    const kTabs = (a) =>
      a && a.cloud && a.role === "cashier" ? oA.filter((t) => ["sell", "products", "utang", "settings", "help"].includes(t[0])) : oA;
    function va() {
      return F().products.filter((A) => A.stock <= A.low).length;
    }
    function Ct() {
      const a = z(),
        A = va(),
        t = {
          sell: [
            "Sell",
            "Tap products to add them to the sale.",
            new Date().toLocaleDateString(O(), { weekday: "long", month: "long", day: "numeric" }),
          ],
          products: ["Products", "Everything on your shelves, with prices and stock.", "Inventory"],
          restock: ["Restock", "Record what you bought to refill your shelves.", "Restocking"],
          utang: ["Utang", "Who owes the store, and what they have paid back.", "Customers"],
          expenses: ["Expenses", "Rent, electricity and other costs, and what is left after them.", "Money out"],
          reports: ["Dashboard", "How your store is doing today, this month and this year.", "Performance"],
          settings: ["Settings", a.cloud ? "Store details, plan, people and your account." : "Store details and plan.", "Account"],
          help: ["Help", "Step-by-step guides. Tap Show me and Kahera points at the buttons.", "Guide"],
        },
        [e, o, i] = t[s.tab],
        n = kTabs(a)
          .map(
            ([l, d, p]) =>
              `<button class="${s.tab === l ? "on" : ""}" data-act="tab" data-t="${l}" ${s.tab === l ? 'aria-current="page"' : ""}>${c(p)}<span>${d}</span>${l === "products" && A ? `<span class="badge num">${A}</span>` : ""}</button>`,
          )
          .join("");
      return `<div class="shell">
    <aside class="side">${ma()}
      <button class="storecard sc-btn" data-act="tab" data-t="settings" title="Change store photo"><span class="av-wrap">${Ya(a)}<span class="av-cam">${c("camera", 11)}</span></span><div><b>${h(a.name)}</b><span class="num">${a.code}</span></div></button>
      <nav class="nav" aria-label="Store">${n}</nav>
      <div class="spacer"></div>
      <div class="foot-row"><div class="nav">${s.session.admin ? `<button data-act="backAdmin">${c("shield")}<span>Back to admin</span></button>` : ""}${s.auth ? `<button data-act="myStores">${c("store")}<span>My stores</span></button>` : ""}<button data-act="signout">${c("out")}<span>Sign out</span></button></div>${ra()}</div>
    </aside>
    <main class="main">
      <header class="mhead"><div><p class="eyebrow">${i}</p><h2>${e}</h2><p>${o}</p></div><div class="mh-r">${a.cloud ? kDrawerPill() + kSyncPill() : ""}${eA(a)}${la()}</div></header>
      <div id="tab">${TA()}</div>
    </main>
    ${kBottomNav(a)}
  </div>`;
    }
    function TA() {
      return (kEnsure(F()), { sell: bt, products: Qt, utang: kUtangView, restock: Mt, expenses: kExpensesView, reports: Lt, settings: Kt, help: () => kHelpView({ role: kRole(z()), cloud: !!z().cloud }) }[s.tab]());
    }
    function ft() {
      const a = F();
      return ["All", ...[...new Set(a.products.map((A) => A.cat).filter(Boolean))].sort()];
    }
    function bt() {
      return F().products.length
        ? `<div class="sell ${s.cartOpen ? "cart-open" : ""}" id="sell">
    <section>
      <div class="searchbar">${c("search")}<input id="q" type="search" placeholder="Search products" value="${h(s.q)}" autocomplete="off" aria-label="Search products" data-autofocus><kbd class="hide-m">/</kbd></div>
      <div class="chips" id="chips">${RA()}</div>
      <div class="grid" id="grid">${Qa()}</div>
    </section>
    <section class="cart" id="cart" aria-label="Current sale">${FA()}</section>
    <button class="cartbar" id="cartbar" data-act="cartOpen" ${s.cart.length ? "" : "hidden"}>${NA()}</button>
  </div>`
        : lA();
    }
    function lA() {
      if (!kMgr())
        return `<div class="empty"><div class="eico">${c("box", 28)}</div><h3>No products yet</h3><p>Ask the store owner or a manager to add the products you sell. They will show up here.</p></div>`;
      return `<div class="empty"><div class="eico">${c("box", 28)}</div><h3>Add your paninda to start selling</h3><p>Add the products you sell with their prices and current stock. You can also start with a list of common sari-sari items and edit from there.</p>
  <div class="btns"><button class="btn primary" data-act="addProduct">${c("plus", 18)}Add a product</button><button class="btn" data-act="sample">Use common sari-sari items</button></div></div>`;
    }
    function RA() {
      return ft()
        .map(
          (a) =>
            `<button class="chip ${s.cat === a ? "on" : ""}" data-act="cat" data-c="${h(a)}">${a === "All" ? "" : `<span class="ce" aria-hidden="true">${c(Ca(a).i, 15)}</span>`}${h(a)}</button>`,
        )
        .join("");
    }
    function vt(a) {
      const A = s.cart.find((t) => t.id === a);
      return A ? A.qty : 0;
    }
    function Qa() {
      const a = F(),
        A = s.q.toLowerCase(),
        t = et(a.products).filter(
          (e) =>
            (s.cat === "All" || e.cat === s.cat) &&
            (!A || e.name.toLowerCase().includes(A) || (e.cat || "").toLowerCase().includes(A)),
        );
      return t.length
        ? t
            .map((e) => {
              const o = vt(e.id),
                i = e.stock <= 0,
                n = !i && e.stock <= e.low,
                l = i ? 0 : Math.max(1, Math.min(5, Math.ceil((e.stock / Math.max(1, (e.low || 1) * 4)) * 5)));
              return `<button class="tile ${i ? "out" : n ? "low" : ""} ${o ? "sel" : ""} ${s.bump === e.id ? "bump" : ""} ${s.flash === e.id ? "flash" : ""}" data-act="add" data-id="${e.id}" aria-label="Add ${h(e.name)}, ${M(e.price)}">
      ${o ? `<span class="incart num">${o}</span>` : ""}${SA(e)}
      ${fa(e)}
      <span class="tname">${h(e.name)}</span>
      <span class="tfoot"><span class="tprice">${M(e.price)}</span><span class="tstock num"><span class="segs">${[0, 1, 2, 3, 4].map((d) => `<i class="${d < l ? "on" : ""}"></i>`).join("")}</span>${i ? "Out" : e.stock + " left"}</span></span>
    </button>`;
            })
            .join("")
        : `<p style="color:var(--ink-3);grid-column:1/-1;padding:20px 0">No products match "${h(s.q)}".</p>`;
    }
    const Ra = () => s.cart.reduce((a, A) => a + A.qty * A.price, 0),
      Fa = () => s.cart.reduce((a, A) => a + A.qty, 0);
    function FA() {
      const a = Ra(),
        A = F(),
        t = s.cart.length
          ? s.cart
              .map((e) => {
                const o = A.products.find((i) => i.id === e.id);
                return `<div class="line ${s.bump === e.id && e.qty === 1 ? "fresh" : ""}">
      ${fa(o)}
      <div class="ln">${h(e.name)}</div>
      <div class="lt">${M(e.qty * e.price)}</div>
      <div class="lp num">${M(e.price)} each</div><div></div>
      <div class="lctl"><div class="stepper"><button data-act="dec" data-id="${e.id}" aria-label="Remove one">${c("minus", 15)}</button><span class="num">${e.qty}</span><button data-act="inc" data-id="${e.id}" aria-label="Add one">${c("plus", 15)}</button></div>
      <button class="rmv" data-act="rm" data-id="${e.id}">Remove</button></div>
    </div>`;
              })
              .join("")
          : `<div class="cart-empty"><span class="eico">${c("bag", 24)}</span>Tap a product to add it to the sale.</div>`;
      return `<div class="cart-h"><div class="top"><span class="eyebrow">Benta</span><time class="num">${Xa(Date.now())}</time></div><div class="row"><h3>Current sale${s.cart.length ? `<span class="count num">${Fa()} item${Fa() === 1 ? "" : "s"}</span>` : ""}</h3><div style="display:flex;gap:6px">${s.cart.length ? '<button class="btn ghost sm" data-act="clearCart">Clear</button>' : ""}<button class="iconbtn hide-desk" data-act="cartClose" aria-label="Close" style="${s.cartOpen ? "" : "display:none"}">${c("x", 18)}</button></div></div></div>
    <div class="lines">${t}</div>
    <div class="cart-f" id="cartf">${rA(a)}</div>`;
    }
    function rA(a) {
      a = a == null ? Ra() : a;
      if (a > 0 && kPayM() !== "cash") return kPayFooter(a);
      const A = s.cash === "" ? null : Z(s.cash),
        t = [20, 50, 100, 200, 500, 1e3].filter((o) => o > a).slice(0, 4);
      let e = "";
      return (
        a > 0 &&
          A != null &&
          (e =
            A >= a
              ? `<div class="change"><span>Sukli</span><b>${M(A - a)}</b></div>`
              : `<div class="change short"><span>Kulang pa</span><b>${M(a - A)}</b></div>`),
        `<div class="tot"><span>Total</span><b>${M(a)}</b></div>
    ${a > 0 ? kPaySeg() : ""}
    ${
      a > 0
        ? `<div class="field"><label for="cash">Cash received</label><div class="prefix"><span>\u20B1</span><input class="input num" id="cash" inputmode="decimal" placeholder="${a.toFixed(2)}" value="${h(s.cash)}"></div></div>
    <div class="quick"><button class="${A != null && Math.abs(A - a) < 0.001 ? "on" : ""}" data-act="cashSet" data-v="${a}">Exact</button>${t.map((o) => `<button class="${A === o ? "on" : ""}" data-act="cashSet" data-v="${o}">\u20B1${o}</button>`).join("")}</div>${e}`
        : ""
    }
    <button class="btn primary lg block charge" data-act="checkout" ${a > 0 && (A == null || A >= a) ? "" : "disabled"}><span>${a > 0 ? "Charge" : "Complete sale"}</span>${a > 0 ? `<span class="num">${M(a)}</span>` : ""}</button>`
      );
    }
    function NA() {
      return `<span class="num">Review sale, ${Fa()} item${Fa() === 1 ? "" : "s"}</span><b class="num">${M(Ra())}</b>`;
    }
    function Sa() {
      const a = m("#grid");
      a && (a.innerHTML = Qa());
      const A = m("#cart");
      A && (A.innerHTML = FA());
      const t = m("#cartbar");
      t && ((t.innerHTML = NA()), (t.hidden = !s.cart.length));
      const e = m("#sell");
      (e && e.classList.toggle("cart-open", s.cartOpen && s.cart.length > 0), (s.bump = null));
    }
    function Na(a, A = 1) {
      const t = F().products.find((i) => i.id === a);
      if (!t) return;
      let e = s.cart.find((i) => i.id === a);
      const o = (e ? e.qty : 0) + A;
      if (A > 0 && o > t.stock) {
        N(
          t.stock <= 0
            ? `${t.name} is out of stock. Restock it first.`
            : `Only ${t.stock} ${t.unit || "pc"} of ${t.name} left.`,
        );
        return;
      }
      (e || ((e = { id: a, name: t.name, price: t.price, qty: 0 }), s.cart.push(e)),
        (e.qty = o),
        (s.bump = A > 0 ? a : null),
        e.qty <= 0 && (s.cart = s.cart.filter((i) => i.id !== a)),
        s.cart.length || (s.cartOpen = !1),
        Sa());
    }
    function YA() {
      const a = z(),
        A = F(),
        t = Ra(),
        kPm = kPayM(),
        e = kPm !== "cash" || s.cash === "" ? t : Z(s.cash);
      if (!s.cart.length) return;
      if (e < t) {
        N("Cash received is less than the total.");
        return;
      }
      const kCu = kPm === "utang" ? s.utCid && kCust(s.utCid) : null;
      if (kPm === "utang" && !kCu) return N("Pick the customer for this utang.");
      if (kCu && kCu.limit != null && kCu.bal + t > kCu.limit + 1e-9) return N(`This goes over ${kCu.name}'s utang limit.`);
      const o = s.cart.map((p, kI) => {
          const g = A.products.find((r) => r.id === p.id);
          return (
            g && (g.stock = Math.max(0, g.stock - p.qty)),
            { pid: p.id, name: p.name, qty: p.qty, price: p.price, cost: (g && g.cost) || 0, line: kI + 1 }
          );
        }),
        i = o.reduce((p, g) => p + (g.price - (g.cost || g.price)) * g.qty, 0),
        n = {
          id: oa(),
          ts: Date.now(),
          items: o,
          total: t,
          cash: e,
          change: e - t,
          pay: kPm,
          ...(kCu ? { cid: kCu.id } : {}),
          ...(kPm !== "cash" && kPm !== "utang" && s.payRef ? { ref: s.payRef.trim() } : {}),
        };
      (A.sales.unshift(n), !z().cloud && A.sales.length > 400 && (A.sales.length = 400), kOpSale(n));
      kCu &&
        ((kCu.bal = Math.round((kCu.bal + t) * 100) / 100),
        (kCu.hasAcct = !0),
        kEnsure(A).credit.unshift({ id: newId(), cid: kCu.id, ts: n.ts, kind: "charge", amt: t, sign: 1, sid: n.id }));
      const l = j(),
        d = A.daily[l] || (A.daily[l] = { t: 0, p: 0, n: 0 });
      ((d.t += t),
        (d.p += i),
        (d.n += 1),
        ta(a.id),
        (s.cart = []),
        (s.cash = ""),
        (s.payM = "cash"),
        (s.payRef = ""),
        (s.utCid = ""),
        (s.utQ = ""),
        (s.cartOpen = !1),
        D(),
        kCu
          ? sa(`<div class="donebig"><div class="ring">${c("check", 30)}</div><h3>Added to utang</h3><p class="sub" style="margin:0">${h(kCu.name)}</p>
    <div style="margin-top:18px;color:var(--ink-2);font-weight:600">Utang now</div><div class="amt">${M(kCu.bal)}</div>
    <button class="btn primary lg block" style="margin-top:22px" data-act="closeModal" data-autofocus>Next customer</button></div>`)
          : kPm !== "cash"
          ? sa(`<div class="donebig"><div class="ring">${c("check", 30)}</div><h3>Sale complete</h3><p class="sub" style="margin:0">Total ${M(t)}</p>
    <div style="margin-top:18px;color:var(--ink-2);font-weight:600">Paid with ${kPayName[kPm]}</div><div class="amt">${M(t)}</div>${n.ref ? `<p class="sub num" style="margin:6px 0 0">Ref. ${h(n.ref)}</p>` : ""}
    <button class="btn primary lg block" style="margin-top:22px" data-act="closeModal" data-autofocus>Next customer</button></div>`) :
        sa(`<div class="donebig"><div class="ring">${c("check", 30)}</div><h3>Sale complete</h3><p class="sub" style="margin:0">Total ${M(t)}, cash ${M(e)}</p>
    <div style="margin-top:18px;color:var(--ink-2);font-weight:600">Sukli</div><div class="amt">${M(e - t)}</div>
    <button class="btn primary lg block" style="margin-top:22px" data-act="closeModal" data-autofocus>Next customer</button></div>`));
    }
    function Qt() {
      const a = F();
      if (!a.products.length) return lA();
      const A = a.products.reduce((o, i) => o + i.stock, 0),
        t = a.products.reduce((o, i) => o + i.stock * (i.cost || 0), 0),
        e = va();
      return `<div class="kpis">
    <div class="kpi"><span>Products</span><b>${a.products.length}</b></div>
    <div class="kpi"><span>Items on hand</span><b>${A.toLocaleString(O())}</b></div>
    ${kMgr() ? `<div class="kpi"><span>Stock value at cost</span><b>${V(t)}</b></div>` : ""}
    <div class="kpi"><span>Low or out of stock</span><b style="${e ? "color:var(--sili)" : ""}">${e}</b></div>
  </div>
  <div class="toolbar">
    <div class="searchbar">${c("search")}<input id="invq" type="search" placeholder="Search products" value="${h(s.invQ)}" aria-label="Search products"></div>
    <div class="seg" role="tablist">${[
      ["all", "All"],
      ["low", "Low stock"],
      ["out", "Out of stock"],
    ]
      .map(([o, i]) => `<button class="${s.invF === o ? "on" : ""}" data-act="invF" data-f="${o}">${i}</button>`)
      .join("")}</div>
    ${kMgr() ? `<button class="btn" data-act="sample">${c("c_misc", 17)}Add common items</button>
    <button class="btn primary" data-act="addProduct">${c("plus", 18)}Add product</button>` : ""}
  </div>
  <div class="tablewrap" id="invtable">${GA()}</div>`;
    }
    function GA() {
      const a = F(),
        A = s.invQ.toLowerCase(),
        t = a.products
          .filter(
            (e) =>
              (!A || e.name.toLowerCase().includes(A) || (e.cat || "").toLowerCase().includes(A)) &&
              (s.invF === "all" ||
                (s.invF === "low" && e.stock > 0 && e.stock <= e.low) ||
                (s.invF === "out" && e.stock <= 0)),
          )
          .sort((e, o) => (o.upd || 0) - (e.upd || 0) || e.name.localeCompare(o.name));
      const mg = kMgr();
      return t.length
        ? `<table><thead><tr><th>Product</th><th class="r">Price</th>${mg ? '<th class="r hide-m">Cost</th>' : ""}<th class="r">Stock</th>${mg ? '<th class="r"><span class="hide-m">Actions</span></th>' : ""}</tr></thead><tbody>
  ${t
    .map((e) => {
      const o = e.stock <= 0,
        i = !o && e.stock <= e.low;
      return `<tr class="${s.flash === e.id ? "flash" : ""}">
    <td><div class="pcell">${fa(e)}<div><b style="font-weight:600">${h(e.name)}</b>${SA(e)}<span class="sm">${h(e.cat || "Uncategorized")}</span></div></div></td>
    <td class="r">${M(e.price)}</td>${mg ? `<td class="r hide-m">${e.cost ? M(e.cost) : "\u2014"}</td>` : ""}
    <td class="r"><span class="pill ${o ? "bad" : i ? "warn" : ""}">${e.stock} ${h(e.unit || "pc")}</span></td>
    ${mg ? `<td class="r"><div class="rowacts"><button class="btn sm hide-m" data-act="quickRestock" data-id="${e.id}">Restock</button><button class="iconbtn" data-act="editProduct" data-id="${e.id}" aria-label="Edit ${h(e.name)}">${c("edit", 18)}</button></div></td>` : ""}
  </tr>`;
    })
    .join("")}</tbody></table>`
        : '<p style="padding:24px;color:var(--ink-3)">No products here.</p>';
    }
    function HA(a) {
      const A = F(),
        t = !a;
      a = a || { name: "", cat: "", price: "", cost: "", stock: "", low: 5, unit: "pc" };
      const e = [...new Set(A.products.map((o) => o.cat).filter(Boolean))];
      ((s.pf = { img: (a.id && s.imgs[a.id]) || null, changed: !1, cat: a.cat, off: !!a.imgOff, gv: a.gv || 0 }),
        sa(`<h3>${t ? "Add product" : "Edit product"}</h3><p class="sub">${t ? "Add something you sell." : "Update the details of this product."}</p>
  <div class="stack" data-enter="saveProduct">
    <div class="phrow"><div class="phbox" id="phbox">${qA()}</div>
      <div class="phctl" id="phctl">${zA()}</div></div>
    <div class="field"><label for="p-name">Product name</label><input class="input" id="p-name" value="${h(a.name)}" placeholder="e.g. Lucky Me Pancit Canton" data-autofocus></div>
    <div class="row2">
      <div class="field"><label for="p-cat">Category</label><input class="input" id="p-cat" list="catlist" value="${h(a.cat)}" placeholder="e.g. Candy"><datalist id="catlist">${[...new Set([...vA, ...e])].map((o) => `<option value="${h(o)}">`).join("")}</datalist></div>
      <div class="field"><label for="p-unit">Sold per</label><select class="select" id="p-unit">${Wa.map((o) => `<option value="${o}" ${o === a.unit ? "selected" : ""}>${o}</option>`).join("")}</select></div>
    </div>
    <div class="catpick" id="catpick">${pA(a.cat)}</div>
    <div class="row2">
      <div class="field"><label for="p-price">Selling price</label><div class="prefix"><span>\u20B1</span><input class="input" id="p-price" inputmode="decimal" value="${a.price}"></div></div>
      <div class="field"><label for="p-cost">Your cost <span style="font-weight:400">(optional)</span></label><div class="prefix"><span>\u20B1</span><input class="input" id="p-cost" inputmode="decimal" value="${a.cost || ""}"></div></div>
    </div>
    <div class="row2">
      <div class="field"><label for="p-stock">Stock on hand</label><input class="input" id="p-stock" inputmode="numeric" value="${a.stock}"></div>
      <div class="field"><label for="p-low">Warn me at</label><input class="input" id="p-low" inputmode="numeric" value="${a.low}"><span class="hint">Flag as low stock at this count.</span></div>
    </div>
    <p class="err" id="perr"></p>
    <div class="actions" style="margin-top:4px">${t ? "<span></span>" : `<button class="btn danger" data-act="delProduct" data-id="${a.id}">${c("trash", 18)}Delete</button>`}<button class="btn primary lg" data-act="saveProduct" data-id="${t ? "" : a.id}">${t ? "Add product" : "Save changes"}</button></div>
  </div>`));
    }
    function Ya(a, A = "") {
      if (((A = { sm: "av-sm", lg: "av-lg" }[A] || A), !a)) return `<span class="avatar ${A}">S</span>`;
      const t = s.avs[a.id];
      if (t) return `<span class="avatar ph ${A}"><img src="${t}" alt="${h(a.name)}"></span>`;
      if (!a.avOff && a.name) {
        const e = jA({ name: a.name, gv: a.avGv || 0 });
        if (e) return `<span class="avatar ph gen ${A}"><img src="${e}" alt="${h(a.name)}"></span>`;
      }
      return `<span class="avatar ${A}">${h(UA(a.owner || a.name))}</span>`;
    }
    const cA = {};
    function jA(a) {
      const A = a.name || "",
        t = a.gv || 0,
        e = A + "|" + t;
      if (cA[e]) return cA[e];
      const o = document.createElement("canvas");
      o.width = o.height = 200;
      const i = o.getContext("2d");
      if (!i) return "";
      i.scale(200 / 32, 200 / 32);
      const [n, l] = Da[(IA(A) + t * 3) % Da.length],
        d = i.createLinearGradient(0, 0, 32, 32);
      (d.addColorStop(0, q(n, "#ffffff", 0.12)), d.addColorStop(1, l), (i.fillStyle = d), i.fillRect(0, 0, 32, 32));
      const p = i.createRadialGradient(9, 6, 0, 9, 6, 22);
      (p.addColorStop(0, "rgba(255,255,255,.35)"),
        p.addColorStop(1, "rgba(255,255,255,0)"),
        (i.fillStyle = p),
        i.fillRect(0, 0, 32, 32));
      const g = q(n, "#ffffff", 0.6);
      ((i.fillStyle = "rgba(0,0,0,.12)"),
        i.beginPath(),
        i.ellipse(16, 26.6, 9.5, 1.2, 0, 0, Math.PI * 2),
        i.fill(),
        (i.fillStyle = "#ffffff"),
        i.beginPath(),
        i.roundRect ? i.roundRect(6.4, 8, 19.2, 2.4, 1.2) : i.rect(6.4, 8, 19.2, 2.4),
        i.fill());
      for (let K = 0; K < 4; K++) {
        const w = 6.6 + K * 4.7;
        ((i.fillStyle = K % 2 ? "#ffffff" : g),
          i.beginPath(),
          i.moveTo(w, 10.9),
          i.lineTo(w + 4.7, 10.9),
          i.lineTo(w + 4.7, 13.6),
          i.arc(w + 2.35, 13.6, 2.35, 0, Math.PI),
          i.closePath(),
          i.fill());
      }
      ((i.fillStyle = "#ffffff"),
        i.fillRect(8.2, 16.2, 15.6, 9.6),
        (i.fillStyle = g),
        i.fillRect(10, 17.6, 7.2, 4.6),
        (i.strokeStyle = q(n, "#ffffff", 0.25)),
        (i.lineWidth = 0.45));
      for (let K = 1; K < 4; K++)
        (i.beginPath(), i.moveTo(10 + K * 1.8, 17.6), i.lineTo(10 + K * 1.8, 22.2), i.stroke());
      ((i.fillStyle = q(l, "#ffffff", 0.15)),
        i.fillRect(9.4, 22.2, 8.8, 0.9),
        (i.fillStyle = q(n, "#ffffff", 0.35)),
        i.fillRect(19, 17.6, 3.4, 8.2),
        (i.fillStyle = "#ffffff"),
        i.beginPath(),
        i.arc(21.6, 21.8, 0.35, 0, Math.PI * 2),
        i.fill());
      let r = "";
      try {
        r = o.toDataURL("image/jpeg", 0.88);
      } catch {}
      return (cA[e] = r);
    }
    async function JA(a) {
      const A = _(a);
      if (A && A.hasAv && !s.avs[a])
        try {
          const t = await Y.get("av_" + a);
          t && t.d && (s.avs[a] = t.d);
        } catch {}
    }
    function St() {
      if (s.view === "register") {
        const A = s.reg;
        return {
          photo: A.av,
          off: A.avOff,
          gv: A.avGv || 0,
          name: f("f-name") || A.name || "",
          owner: f("f-owner") || A.owner || "",
        };
      }
      const a = z() || {};
      return { photo: s.avs[a.id], off: a.avOff, gv: a.avGv || 0, name: a.name || "", owner: a.owner || "" };
    }
    function dA() {
      const a = St(),
        A = !a.photo && !a.off && a.name,
        t = a.photo
          ? `<img src="${a.photo}" alt="">`
          : A
            ? `<img src="${jA({ name: a.name, gv: a.gv })}" alt=""><span class="autob">${c("spark", 10)}Auto</span>`
            : `<span class="phdef ini">${h(UA(a.owner || a.name || "S"))}</span>`,
        e = a.photo
          ? ["Store photo", "Your own photo is shown on your store card."]
          : A
            ? [
                "Auto-generated store picture",
                "Made from your store name. Take a photo of your store or yourself any time.",
              ]
            : [
                "Initials",
                a.name
                  ? "Showing your initials instead of a picture."
                  : "Type your store name and a picture is drawn for you.",
              ],
        o = a.photo
          ? '<button class="btn ghost sm" data-act="avRemove">Remove photo</button>'
          : A
            ? `<button class="btn ghost sm" data-act="avShuffle">${c("spark", 14)}New look</button><button class="btn ghost sm" data-act="avInitials">Use initials</button>`
            : a.name
              ? `<button class="btn ghost sm" data-act="avAuto">${c("spark", 14)}Use auto picture</button>`
              : "";
      return `<div class="phrow"><div class="phbox round" id="avbox">${t}</div><div class="phctl"><b>${e[0]}</b><small>${e[1]}</small><div class="phbtns"><label class="btn primary sm">${c("camera", 16)}Take photo<input type="file" accept="image/*" capture="environment" id="av-cam" hidden></label><label class="btn sm">${c("image", 16)}Choose<input type="file" accept="image/*" id="av-lib" hidden></label>${o}</div></div></div>`;
    }
    function Ea() {
      const a = m("#avwrap");
      a && (a.innerHTML = dA());
    }
    function pA(a) {
      const A = F();
      return [...new Set([...vA, ...A.products.map((e) => e.cat).filter(Boolean)])]
        .map(
          (e) =>
            `<button type="button" class="cp ${(a || "").toLowerCase() === e.toLowerCase() ? "on" : ""}" data-act="catPick" data-c="${h(e)}">${c(Ca(e).i, 14)}${h(e)}</button>`,
        )
        .join("");
    }
    function qA() {
      const a = s.pf || {};
      if (a.img) return `<img src="${a.img}" alt="Product photo">`;
      const A = f("p-name");
      return !a.off && A
        ? `<img src="${MA({ name: A, cat: a.cat || f("p-cat"), gv: a.gv })}" alt="Auto-generated product picture"><span class="autob">${c("spark", 10)}Auto</span>`
        : `<span class="phdef">${c(Ca(a.cat || f("p-cat")).i, 34)}</span>`;
    }
    function zA() {
      const a = s.pf || {},
        A = f("p-name"),
        t = a.img
          ? ["Product photo", "Your own photo is shown on the Sell screen."]
          : a.off
            ? ["Category icon", "Using the simple category icon instead of a picture."]
            : [
                "Auto-generated picture",
                A
                  ? "Made from the name and category. Take a real photo any time."
                  : "Type the product name and a picture is drawn for you.",
              ],
        e = a.img
          ? '<button class="btn ghost sm" data-act="phRemove">Remove photo</button>'
          : a.off
            ? `<button class="btn ghost sm" data-act="phAuto">${c("spark", 14)}Use auto picture</button>`
            : `<button class="btn ghost sm" data-act="phShuffle" ${A ? "" : "disabled"}>${c("spark", 14)}New look</button><button class="btn ghost sm" data-act="phIcon">Use icon</button>`;
      return `<b>${t[0]}</b><small>${t[1]}</small><div class="phbtns"><label class="btn primary sm">${c("camera", 16)}Take photo<input type="file" accept="image/*" capture="environment" id="ph-cam" hidden></label><label class="btn sm">${c("image", 16)}Choose<input type="file" accept="image/*" id="ph-lib" hidden></label>${e}</div>`;
    }
    function ia() {
      const a = m("#phbox");
      a && (a.innerHTML = qA());
      const A = m("#phctl");
      A && (A.innerHTML = zA());
    }
    function It(a) {
      const A = F(),
        t = f("p-name"),
        e = Z(f("p-price"));
      if (!t) {
        m("#perr").textContent = "Enter a product name.";
        return;
      }
      if (!(e > 0)) {
        m("#perr").textContent = "Enter a selling price.";
        return;
      }
      const o = {
        name: t,
        cat: f("p-cat"),
        unit: f("p-unit") || "pc",
        price: e,
        cost: Z(f("p-cost")),
        stock: Math.max(0, Math.round(Z(f("p-stock")))),
        low: Math.max(0, Math.round(Z(f("p-low")))),
      };
      let i, kPrev;
      (a
        ? ((i = A.products.find((n) => n.id === a)),
          (kPrev = { ...i }),
          Object.assign(i, o),
          (i.upd = Date.now()),
          N("Product saved. It is now at the top."))
        : ((i = Object.assign({ id: oa() }, o)),
          (i.created = i.upd = Date.now()),
          A.products.push(i),
          N(`${t} added at the top.`)),
        (s.flash = i.id),
        setTimeout(() => {
          s.flash = null;
        }, 2200),
        s.pf && ((i.gv = s.pf.gv || 0), (i.imgOff = !!s.pf.off && !s.pf.img)),
        s.pf &&
          s.pf.changed &&
          (s.pf.img
            ? ((s.imgs[i.id] = s.pf.img), (i.hasImg = !0), Y.save("img_" + i.id, { d: s.pf.img }))
            : (delete s.imgs[i.id], (i.hasImg = !1), (i.noSample = !0), Y.save("img_" + i.id, { d: "" }))),
        (s.pf = null),
        kOpProduct(i, kPrev),
        ta(s.session.storeId),
        aa(),
        ua(),
        requestAnimationFrame(() => {
          const n = document.querySelector(".flash");
          n && n.scrollIntoView({ block: "center", behavior: "smooth" });
        }));
    }
    function Mt() {
      const a = F();
      if (!a.products.length) return lA();
      const A = s.rs.items.reduce((e, o) => e + Z(o.qty) * Z(o.cost), 0),
        t = a.products
          .slice()
          .sort((e, o) => e.name.localeCompare(o.name))
          .filter((e) => !s.rs.items.some((o) => o.pid === e.id));
      return `<div class="cols">
  <section class="panel">
    <h3>New restock</h3>
    <div class="stack">
      <div class="field"><label for="rs-sup">Supplier <span style="font-weight:400">(optional)</span></label><input class="input" id="rs-sup" list="sup-list" autocomplete="off" value="${h(s.rs.supplier)}" placeholder="e.g. Puregold, palengke, grocery"><datalist id="sup-list">${kEnsure(a).suppliers.map((x) => `<option value="${h(x.name)}"></option>`).join("")}</datalist><span class="hint" id="rs-suphint">${s.rs.supplier.trim() && !kSupByName(s.rs.supplier) ? "New supplier. It will be added to your suppliers." : ""}</span></div>
      ${kOn() && kDrawer().open ? `<div class="field"><label for="rs-from">Paid from</label><select class="select" id="rs-from">${Object.entries(kFrom).map(([k, v]) => `<option value="${k}" ${(s.rs.from || "cash_drawer") === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>` : ""}
      <div class="field"><label for="rs-pick">Add a product</label>
        <div style="display:flex;gap:8px"><select class="select" id="rs-pick"><option value="">Choose a product\u2026</option>${t.map((e) => `<option value="${e.id}">${h(e.name)} (${e.stock} left)</option>`).join("")}</select></div>
        ${va() ? `<div><button class="link" data-act="rsLow">Add all ${va()} low-stock items</button></div>` : ""}
      </div>
      ${
        s.rs.items.length
          ? `<div><div class="rshead"><span>Product</span><span>Qty</span><span>Cost each</span><span></span></div>
      ${s.rs.items
        .map(
          (e, o) => `<div class="rsrow"><span style="font-weight:600;line-height:1.3">${h(e.name)}</span>
        <input class="input num" inputmode="numeric" data-rs="${o}" data-f="qty" value="${h(e.qty)}" aria-label="Quantity">
        <div class="prefix"><span style="left:10px">\u20B1</span><input class="input num" style="padding-left:26px" inputmode="decimal" data-rs="${o}" data-f="cost" value="${h(e.cost)}" aria-label="Cost each"></div>
        <button class="iconbtn" style="width:34px;height:34px" data-act="rsRm" data-i="${o}" aria-label="Remove">${c("x", 16)}</button></div>`,
        )
        .join("")}
      <div class="tot" style="margin-top:14px"><span>Total spent</span><b style="font-size:26px" id="rstotal">${M(A)}</b></div></div>`
          : '<p style="color:var(--ink-3)">Pick the products you bought. Quantities are added to your stock when you save.</p>'
      }
      <button class="btn primary lg block" data-act="saveRestock" ${s.rs.items.length ? "" : "disabled"}>Save restock</button>
    </div>
  </section>
  <div><section class="panel"><h3>Recent restocks</h3>
    ${
      a.restocks.length
        ? `<div class="list">${a.restocks
            .slice(0, 12)
            .map(
              (e) =>
                `<button class="li" data-act="viewRestock" data-id="${e.id}"><div><b>${h(e.supplier || "Restock")}</b><div class="sm num">${$a(e.ts)} \xB7 ${e.items.length} product${e.items.length === 1 ? "" : "s"}</div></div><b class="num">${M(e.total)}</b></button>`,
            )
            .join("")}</div>`
        : '<p style="color:var(--ink-3)">No restocks yet. Saved restocks appear here.</p>'
    }
  </section>${kSupPanel()}</div></div>`;
    }
    function Ga(a) {
      const A = F().products.find((t) => t.id === a);
      !A ||
        s.rs.items.some((t) => t.pid === a) ||
        s.rs.items.push({ pid: a, name: A.name, qty: "", cost: A.cost ? String(A.cost) : "" });
    }
    function Ut() {
      const a = z(),
        A = F();
      s.rs.supplier = f("rs-sup");
      m("#rs-from") && (s.rs.from = m("#rs-from").value);
      const t = s.rs.items
        .map((o) => ({ pid: o.pid, name: o.name, qty: Math.round(Z(o.qty)), cost: Z(o.cost) }))
        .filter((o) => o.qty > 0);
      if (!t.length) {
        N("Enter how many arrived for at least one product.");
        return;
      }
      t.forEach((o) => {
        const i = A.products.find((n) => n.id === o.pid);
        i && ((i.stock += o.qty), o.cost > 0 && (i.cost = o.cost));
      });
      const e = t.reduce((o, i) => o + i.qty * i.cost, 0);
      const kSu = s.rs.supplier.trim() ? kSupByName(s.rs.supplier) || kAddSupplier(s.rs.supplier.trim()) : null;
      // Link by id only once the supplier is on the server; until then the name links it.
      const kR = { id: oa(), ts: Date.now(), supplier: kSu ? kSu.name : "", ...(kSu ? { sid: kSu.id } : {}), ...(kSu && !kSu.pending ? { sidSynced: !0 } : {}), items: t, total: e, ...(s.rs.from ? { from: s.rs.from } : {}) };
      (kOpRestock(kR),
        A.restocks.unshift(kR),
        A.restocks.length > 150 && (A.restocks.length = 150),
        ta(a.id),
        (s.rs = { items: [], supplier: "", from: s.rs.from }),
        ua(),
        N(`Restock saved. ${t.reduce((o, i) => o + i.qty, 0)} items added to stock.`));
    }
    const Ia = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ],
      Ha = (a) =>
        a >= 1e6
          ? "\u20B1" + (a / 1e6).toFixed(1) + "M"
          : a >= 1e3
            ? "\u20B1" + (a / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "k"
            : "\u20B1" + Math.round(a);
    function ya() {
      if (!s.cal) {
        const a = new Date();
        s.cal = { view: "month", y: a.getFullYear(), m: a.getMonth(), d: j() };
      }
      return s.cal;
    }
    const xt = (a, A, t) => a + "-" + xa(A + 1) + "-" + xa(t);
    function pa(a, A) {
      let t = 0,
        e = 0,
        o = 0,
        i = 0;
      return (
        A.forEach((n) => {
          const l = a[n];
          l && l.t && ((t += l.t), (e += l.p), (o += l.n), i++);
        }),
        { t, p: e, n: o, days: i }
      );
    }
    function ga(a, A) {
      const t = new Date(a, A + 1, 0).getDate();
      return [...Array(t)].map((e, o) => xt(a, A, o + 1));
    }
    function ha(a, A) {
      if (!A) return "";
      const t = Math.round(((a - A) / A) * 100);
      return `<span class="delta ${t >= 0 ? "up" : "down"}">${t >= 0 ? "\u25B2" : "\u25BC"} ${Math.abs(t)}%</span>`;
    }
    function OA() {
      const a = F(),
        A = ya(),
        t = j(),
        e = `<div class="seg calseg">${["day", "month", "year"].map((l) => `<button class="${A.view === l ? "on" : ""}" data-act="calView" data-v="${l}">${l[0].toUpperCase() + l.slice(1)}</button>`).join("")}</div>`;
      let o = "",
        i = "",
        n = "";
      if (A.view === "month") {
        const l = ga(A.y, A.m),
          d = pa(a.daily, l),
          p = A.m ? [A.y, A.m - 1] : [A.y - 1, 11],
          g = new Date(),
          r = A.y === g.getFullYear() && A.m === g.getMonth(),
          K = pa(
            a.daily,
            ga(p[0], p[1]).filter((C, G) => !r || G < g.getDate()),
          ),
          w = l.map((C) => (a.daily[C] || {}).t || 0),
          T = Math.max(...w, 1),
          Q = w.filter(Boolean),
          B = Q.length ? Math.min(...Q) : 0,
          k = w.indexOf(Math.max(...w));
        ((o = `${Ia[A.m]} ${A.y}`),
          (n = `<div class="cstat"><span>Month total</span><b>${M(d.t)}</b>${ha(d.t, K.t)}<small>${r ? "vs same days last month" : "vs last month"}</small></div>
      <div class="cstat"><span>Customers</span><b>${d.n.toLocaleString(O())}</b></div>
      <div class="cstat"><span>Est. profit</span><b>${V(d.p)}</b></div>
      <div class="cstat"><span>Best day</span><b>${w[k] ? `${Ia[A.m].slice(0, 3)} ${k + 1}` : "\u2014"}</b>${w[k] ? `<small>${V(w[k])}</small>` : ""}</div>`));
        const y = new Date(A.y, A.m, 1).getDay();
        let L = "";
        for (let C = 0; C < y; C++) L += '<span class="cd blank"></span>';
        (l.forEach((C, G) => {
          const b = w[G],
            U = C > t,
            W = b ? (T > B ? 0.14 + (0.86 * (b - B)) / (T - B) : 0.6) : 0;
          L += `<button class="cd ${W >= 0.62 ? "hot" : ""} ${C === t ? "today" : ""} ${C === A.d ? "sel" : ""} ${U ? "fut" : ""} ${b ? "has" : ""}" style="--lvl:${W.toFixed(2)}" data-act="calDay" data-k="${C}" ${U ? "disabled" : ""} aria-label="${Ia[A.m]} ${G + 1}: ${b ? M(b) : "no sales"}"><span class="dn">${G + 1}</span>${b ? `<span class="dv">${Ha(b)}</span>` : ""}</button>`;
        }),
          (i = `<div class="cgrid">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((C) => `<span class="cw">${C}</span>`).join("")}${L}</div>
      <div class="clegend"><span>Less</span>${[0.12, 0.35, 0.6, 0.85, 1].map((C) => `<i style="--lvl:${C}"></i>`).join("")}<span>More</span></div>`));
      } else if (A.view === "year") {
        const l = [...Array(12)].map((B, k) => pa(a.daily, ga(A.y, k))),
          d = l.reduce((B, k) => B + k.t, 0),
          p = new Date(),
          g = A.y === p.getFullYear(),
          r = [...Array(12)].reduce(
            (B, k, y) =>
              B +
              (g && y > p.getMonth()
                ? 0
                : pa(
                    a.daily,
                    ga(A.y - 1, y).filter((L, C) => !(g && y === p.getMonth()) || C < p.getDate()),
                  ).t),
            0,
          ),
          K = Math.max(...l.map((B) => B.t), 1),
          w = l.reduce((B, k, y) => (k.t > l[B].t ? y : B), 0),
          T = new Date().getFullYear(),
          Q = new Date().getMonth();
        ((o = `${A.y}`),
          (n = `<div class="cstat"><span>Year total</span><b>${M(d)}</b>${ha(d, r)}<small>${r ? (g ? "vs same period last year" : "vs last year") : ""}</small></div>
      <div class="cstat"><span>Customers</span><b>${l.reduce((B, k) => B + k.n, 0).toLocaleString(O())}</b></div>
      <div class="cstat"><span>Est. profit</span><b>${V(l.reduce((B, k) => B + k.p, 0))}</b></div>
      <div class="cstat"><span>Best month</span><b>${l[w].t ? Ia[w] : "\u2014"}</b>${l[w].t ? `<small>${V(l[w].t)}</small>` : ""}</div>`),
          (i = `<div class="ygrid">${l
            .map((B, k) => {
              const y = A.y > T || (A.y === T && k > Q);
              return `<button class="ym ${A.y === T && k === Q ? "cur" : ""} ${y ? "fut" : ""}" data-act="calMonth" data-m="${k}" ${y ? "disabled" : ""}>
      <span class="yn">${Ia[k].slice(0, 3)}</span><span class="ybar"><i style="height:${Math.round((B.t / K) * 100)}%"></i></span><b>${B.t ? Ha(B.t) : "\u2014"}</b><small>${B.days ? B.days + " selling days" : "No sales"}</small></button>`;
            })
            .join("")}</div>`));
      } else {
        const [l, d, p] = A.d.split("-").map(Number),
          g = new Date(l, d - 1, p),
          r = a.daily[A.d] || { t: 0, p: 0, n: 0 },
          K = j(g.getTime() - 864e5),
          w = (a.daily[K] || {}).t || 0,
          T = a.sales.filter((L) => j(L.ts) === A.d).sort((L, C) => L.ts - C.ts);
        ((o = g.toLocaleDateString(O(), { weekday: "long", month: "long", day: "numeric", year: "numeric" })),
          (n = `<div class="cstat"><span>Sales</span><b>${M(r.t)}</b>${ha(r.t, w)}<small>${w ? "vs the day before" : ""}</small></div>
      <div class="cstat"><span>Customers</span><b>${r.n}</b></div>
      <div class="cstat"><span>Est. profit</span><b>${M(r.p)}</b></div>
      <div class="cstat"><span>Average sale</span><b>${r.n ? M(r.t / r.n) : "\u2014"}</b></div>`));
        const Q = [...Array(17)].map((L, C) => C + 6),
          B = Q.map((L) => T.filter((C) => new Date(C.ts).getHours() === L).reduce((C, G) => C + G.total, 0)),
          k = Math.max(...B, 1),
          y = B.indexOf(Math.max(...B));
        i = `<div class="dayv">
      <div class="hours"><div class="hh"><span>Sales by hour</span>${T.length && B[y] ? `<span class="peak">Busiest at ${Q[y] > 12 ? Q[y] - 12 : Q[y]} ${Q[y] >= 12 ? "PM" : "AM"}</span>` : ""}</div>
        <div class="hbars">${B.map((L, C) => `<div title="${Q[C]}:00 ${M(L)}"><i style="height:${L ? Math.max(4, (L / k) * 100) : 0}%" class="${C === y && L ? "pk" : ""}"></i><span>${C % 3 === 0 ? (Q[C] > 12 ? Q[C] - 12 : Q[C]) + (Q[C] >= 12 ? "p" : "a") : ""}</span></div>`).join("")}</div></div>
      <div class="dlist"><div class="hh"><span>Receipts</span><span>${T.length}</span></div>
        ${
          T.length
            ? `<div class="list">${T.slice()
                .reverse()
                .map(
                  (L) =>
                    `<button class="li" data-act="viewSale" data-id="${L.id}"><div><b>${L.items
                      .map((C) => h(C.name))
                      .slice(0, 2)
                      .join(
                        ", ",
                      )}${L.items.length > 2 ? ` +${L.items.length - 2}` : ""}</b><div class="sm num">${Xa(L.ts)}</div></div><b class="num">${M(L.total)}</b></button>`,
                )
                .join("")}</div>`
            : `<p class="cempty">${r.n ? (z().cloud ? "Receipts for this day are not on this phone yet." : "Receipts for this day are no longer kept. This demo store keeps the daily totals for every day and the full receipts for its most recent 400 sales.") : "No sales recorded on this day."}</p>`
        }
      </div></div>`;
      }
      return `<div class="cal-top"><div class="cal-nav"><button class="iconbtn" data-act="calPrev" aria-label="Previous">${c("back", 18)}</button><h3 class="ctitle">${o}</h3><button class="iconbtn flip" data-act="calNext" aria-label="Next">${c("back", 18)}</button><button class="btn ghost sm" data-act="calToday">Today</button></div>${e}</div>
    <div class="cstats">${n}</div><div class="cal-body" data-v="${A.view}">${i}</div>`;
    }
    function VA(a) {
      const A = ya();
      if (A.view === "year") A.y += a;
      else if (A.view === "month") ((A.m += a), A.m < 0 && ((A.m = 11), A.y--), A.m > 11 && ((A.m = 0), A.y++));
      else {
        const [t, e, o] = A.d.split("-").map(Number),
          i = new Date(t, e - 1, o + a);
        if (j(i.getTime()) > j()) return;
        ((A.d = j(i.getTime())), (A.y = i.getFullYear()), (A.m = i.getMonth()));
      }
      Ma();
    }
    function Ma() {
      const a = m("#cal");
      a && (a.innerHTML = OA());
    }
    function ja(a, A = 120, t = 36, e = "") {
      const o = Math.max(...a, 1),
        i = Math.min(...a, 0),
        n = o - i || 1,
        l = A / (a.length - 1 || 1),
        d = a.map((r, K) => [K * l, t - 3 - ((r - i) / n) * (t - 8)]),
        p = d.map((r, K) => (K ? "L" : "M") + r[0].toFixed(1) + " " + r[1].toFixed(1)).join(""),
        g = d[d.length - 1];
      return `<svg class="spark ${e}" viewBox="0 0 ${A} ${t}" preserveAspectRatio="none" aria-hidden="true"><path d="${p}L${A} ${t}L0 ${t}Z" class="sf"/><path d="${p}" class="sl"/><circle cx="${g[0].toFixed(1)}" cy="${g[1].toFixed(1)}" r="2.6" class="sd"/></svg>`;
    }
    function ZA(a, A = -1e9, t = 1e9) {
      if (a.length < 2) return "";
      const e = (i) => Math.min(t, Math.max(A, i));
      let o = `M${a[0][0]} ${a[0][1]}`;
      for (let i = 0; i < a.length - 1; i++) {
        const n = a[i - 1] || a[i],
          l = a[i],
          d = a[i + 1],
          p = a[i + 2] || d,
          g = l[0] + (d[0] - n[0]) / 6,
          r = e(l[1] + (d[1] - n[1]) / 6),
          K = d[0] - (p[0] - l[0]) / 6,
          w = e(d[1] - (p[1] - l[1]) / 6);
        o += `C${g.toFixed(1)} ${r.toFixed(1)} ${K.toFixed(1)} ${w.toFixed(1)} ${d[0].toFixed(1)} ${d[1].toFixed(1)}`;
      }
      return o;
    }
    function WA() {
      const a = F(),
        A = s.rng || 14,
        t = [...Array(A)].map((b, U) => {
          const W = Date.now() - (A - 1 - U) * 864e5,
            X = j(W),
            E = a.daily[X] || {};
          return { ts: W, t: E.t || 0, p: E.p || 0 };
        }),
        e = 720,
        o = 250,
        i = 6,
        n = 6,
        l = 24,
        d = 30,
        p = Math.max(...t.map((b) => b.t), 1) * 1.12,
        g = (b) => i + (b * (e - i - n)) / (A - 1),
        r = (b) => l + (o - l - d) * (1 - b / p),
        K = t.map((b, U) => [g(U), r(b.t)]),
        w = t.map((b, U) => [g(U), r(b.p)]),
        T = ZA(K, l, o - d),
        Q = ZA(w, l, o - d),
        B = t.reduce((b, U) => b + U.t, 0),
        k = B / A,
        y = [...Array(A)].reduce((b, U, W) => b + ((a.daily[j(Date.now() - (2 * A - 1 - W) * 864e5)] || {}).t || 0), 0),
        L = [0.25, 0.5, 0.75, 1]
          .map(
            (b) =>
              `<line x1="0" x2="${e}" y1="${r((p / 1.12) * b).toFixed(1)}" y2="${r((p / 1.12) * b).toFixed(1)}" class="gl"/><text x="4" y="${(r((p / 1.12) * b) - 5).toFixed(1)}" class="gt">${Ha((p / 1.12) * b)}</text>`,
          )
          .join(""),
        C = t
          .map((b, U) =>
            A <= 7 || U % Math.ceil(A / 7) === 0 || U === A - 1
              ? `<text x="${g(U).toFixed(1)}" y="${o - 8}" text-anchor="middle" class="${U === A - 1 ? "tl" : ""}">${U === A - 1 ? "Today" : new Date(b.ts).toLocaleDateString(O(), A <= 7 ? { weekday: "short" } : { month: "short", day: "numeric" })}</text>`
              : "",
          )
          .join(""),
        G = t
          .map(
            (b, U) =>
              `<g class="hit"><rect x="${(g(U) - e / A / 2).toFixed(1)}" y="0" width="${(e / A).toFixed(1)}" height="${o}" fill="transparent"/><line x1="${g(U).toFixed(1)}" x2="${g(U).toFixed(1)}" y1="${l}" y2="${o - d}" class="hl"/><circle cx="${g(U).toFixed(1)}" cy="${r(b.t).toFixed(1)}" r="4.5" class="hd"/><g class="tip" transform="translate(${Math.min(Math.max(g(U), 70), e - 70).toFixed(1)} ${Math.max(r(b.t) - 44, 4).toFixed(1)})"><rect x="-66" y="0" width="132" height="34" rx="9"/><text x="0" y="14" text-anchor="middle" class="t1">${new Date(b.ts).toLocaleDateString(O(), { weekday: "short", month: "short", day: "numeric" })}</text><text x="0" y="27" text-anchor="middle" class="t2">${M(b.t)}</text></g></g>`,
          )
          .join("");
      return `<div class="tr-h"><div><h3 class="ph3">Sales trend</h3><div class="tr-big"><b>${M(B)}</b>${ha(B, y)}<small>vs previous ${A} days</small></div></div>
      <div class="tr-r"><span class="lgnd"><i class="a"></i>Sales</span><span class="lgnd"><i class="b"></i>Est. profit</span><div class="seg">${[7, 14, 30].map((b) => `<button class="${A === b ? "on" : ""}" data-act="rng" data-n="${b}">${b}D</button>`).join("")}</div></div></div>
    <svg class="trend" viewBox="0 0 ${e} ${o}" role="img" aria-label="Sales for the last ${A} days"><defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".28"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs>
      ${L}<line x1="0" x2="${e}" y1="${r(k).toFixed(1)}" y2="${r(k).toFixed(1)}" class="avg"/><text x="${e * 0.5}" y="${(r(k) - 6).toFixed(1)}" text-anchor="middle" class="avgt">Average ${Ha(k)}</text>
      <path d="${T}L${g(A - 1)} ${o - d}L${g(0)} ${o - d}Z" fill="url(#tg)"/><path d="${Q}" class="pl"/><path d="${T}" class="ln"/>
      <circle cx="${g(A - 1).toFixed(1)}" cy="${r(t[A - 1].t).toFixed(1)}" r="5" class="now"/><circle cx="${g(A - 1).toFixed(1)}" cy="${r(t[A - 1].t).toFixed(1)}" r="11" class="pulse"/>
      ${C}${G}</svg>`;
    }
    function Lt() {
      if (s.hist && s.hist.open) return kHistView();
      if (s.rep && s.rep.open) return kRepView();
      const a = F(),
        A = z(),
        t = j(),
        e = new Date(),
        o = a.daily[t] || { t: 0, p: 0, n: 0 },
        i = j(Date.now() - 864e5),
        n = Date.now() - 864e5,
        l = a.sales.filter((E) => j(E.ts) === i && E.ts <= n),
        d = l.reduce((E, x) => E + x.total, 0),
        p = l.length,
        g = l.reduce((E, x) => E + x.items.reduce((u, S) => u + (S.price - (S.cost || S.price)) * S.qty, 0), 0),
        r = (E) => [...Array(14)].map((x, u) => (a.daily[j(Date.now() - (13 - u) * 864e5)] || {})[E] || 0),
        K = ga(e.getFullYear(), e.getMonth()),
        w = pa(a.daily, K),
        T = e.getMonth() ? [e.getFullYear(), e.getMonth() - 1] : [e.getFullYear() - 1, 11],
        Q = pa(
          a.daily,
          ga(T[0], T[1]).filter((E, x) => x < e.getDate()),
        ),
        B = [...Array(6)].map((E, x) => {
          const u = new Date(e.getFullYear(), e.getMonth() - 6 + x, 1);
          return pa(a.daily, ga(u.getFullYear(), u.getMonth())).t;
        }),
        k = e.getHours(),
        y = k < 11 ? "Magandang umaga" : k < 13 ? "Magandang tanghali" : k < 18 ? "Magandang hapon" : "Magandang gabi",
        L = (A.owner || "").split(/\s+/)[0] || "po",
        C = {};
      a.sales
        .filter((E) => E.ts > Date.now() - 30 * 864e5)
        .forEach((E) =>
          E.items.forEach((x) => {
            const u = C[x.name] || (C[x.name] = { q: 0, a: 0, pid: x.pid });
            ((u.q += x.qty), (u.a += x.qty * x.price));
          }),
        );
      const G = Object.entries(C)
          .sort((E, x) => x[1].a - E[1].a)
          .slice(0, 5),
        b = G.length ? G[0][1].a : 1,
        U = a.products
          .filter((E) => E.stock <= E.low)
          .sort((E, x) => E.stock - x.stock)
          .slice(0, 5),
        W = (E) => {
          const x = Math.round((Date.now() - E) / 6e4);
          return x < 1 ? "Just now" : x < 60 ? `${x} min ago` : x < 1440 ? `${Math.round(x / 60)} hr ago` : $(E);
        },
        X = (E, x, u, S, v, I, R) =>
          `<div class="kpi2 ${E}"><div class="k-h"><span class="k-i">${c(x, 16)}</span><span>${u}</span></div><b class="num">${S}</b><div class="k-f"><span>${v}${I ? `<small>${I}</small>` : ""}</span>${R}</div></div>`;
      return `<div class="dash-hero">
      <div class="dh-l">${Ya(A, "lg")}<div><span class="dh-g">${y}, ${h(L)}</span><p>${o.n ? `You've made <b>${M(o.t)}</b> from <b>${o.n} customer${o.n === 1 ? "" : "s"}</b> so far today.` : "No sales yet today. Your first suki is on the way."}</p></div></div>
      <div class="dh-r"><button class="btn sm" data-act="eodOpen">${c("receipt", 15)}End of day</button><button class="btn sm" data-act="tab" data-t="restock">${c("bag", 15)}Restock</button><button class="btn primary sm" data-act="tab" data-t="sell">${c("sell", 15)}New sale</button></div>
    </div>
    <div class="kpis2">
      ${X("hl", "sell", "Sales today", M(o.t), ha(o.t, d), d ? "vs this time yesterday" : "", ja(r("t"), 120, 36, "w"))}
      ${X("", "users", "Customers today", o.n, ha(o.n, p), p ? "vs this time yesterday" : "", ja(r("n")))}
      ${X("", "chart", "Est. profit today", M(o.p), o.t ? `<span class="delta flat">${Math.round((o.p / o.t) * 100)}% margin</span>` : "", "", ja(r("p")))}
      ${X("", "clock", "This month", V(w.t), ha(w.t, Q.t), Q.t ? "vs same days last month" : "", ja(B))}
    </div>
    ${kPaySplit(a.sales.filter((E) => j(E.ts) === t))}
    <div class="dgrid">
      <section class="panel trendp" id="trend">${WA()}</section>
      <section class="panel"><div class="hhead sp"><h3>Best sellers, 30 days</h3><button class="btn ghost sm" data-act="repOpen">Reports</button></div>${
        G.length
          ? `<ol class="rank">${G.map(([E, x], u) => {
              const S = a.products.find((v) => v.id === x.pid) || { name: E };
              return `<li><span class="rn">${u + 1}</span>${fa(S)}<div class="rb"><div class="rt"><b>${h(E)}</b><span class="num">${V(x.a)}</span></div><div class="rbar"><i style="width:${Math.round((x.a / b) * 100)}%"></i></div><small>${x.q} sold</small></div></li>`;
            }).join("")}</ol>`
          : '<p class="cempty">Sales you make will show up here.</p>'
      }</section>
    </div>
    <section class="panel calp" id="cal">${OA()}</section>
    <div class="dgrid b">
      <section class="panel"><div class="hhead sp"><h3>Recent sales</h3>${a.sales.length ? `<button class="btn ghost sm" data-act="histOpen">See all</button>` : ""}</div>${
        a.sales.length
          ? `<div class="feed">${a.sales
              .slice(0, 7)
              .map(
                (E) =>
                  `<button class="fi" data-act="viewSale" data-id="${E.id}"><span class="fdot"></span><div class="fb"><b>${E.items
                    .map((x) => h(x.name))
                    .slice(0, 2)
                    .join(
                      ", ",
                    )}${E.items.length > 2 ? ` +${E.items.length - 2} more` : ""}</b><small>${W(E.ts)} \xB7 ${E.items.reduce((x, u) => x + u.qty, 0)} items${E.pay && E.pay !== "cash" ? ` \xB7 ${kPayName[E.pay] || E.pay}` : ""}${E.refunded ? ` \xB7 <span class="kret">${E.refunded >= E.total - 0.004 ? "Refunded" : "Part refunded"}</span>` : ""}</small></div><span class="famt num">${M(E.total)}</span></button>`,
              )
              .join("")}</div>`
          : '<p class="cempty">No sales yet. Head to Sell to make your first one.</p>'
      }</section>
      <section class="panel"><h3>Needs restocking</h3>${
        U.length
          ? `<div class="lowl">${U.map((E) => {
              const x = E.stock <= 0 ? 0 : Math.max(1, Math.min(5, Math.ceil((E.stock / Math.max(1, E.low * 4)) * 5)));
              return `<div class="lw">${fa(E)}<div class="lb"><b>${h(E.name)}</b><span class="segs">${[0, 1, 2, 3, 4].map((u) => `<i class="${u < x ? "on" : ""}"></i>`).join("")}</span></div><span class="pill ${E.stock <= 0 ? "bad" : "warn"} num"><span class="dot"></span>${E.stock <= 0 ? "Out" : E.stock + " left"}</span></div>`;
            }).join(
              "",
            )}</div><button class="btn block" style="margin-top:14px" data-act="restockLow">${c("bag", 16)}Restock these</button>`
          : `<div class="allgood"><span>${c("check", 20)}</span><b>All stocked up</b><small>Nothing is running low right now.</small></div>`
      }</section>
    </div>`;
    }
    // Sales history: every sale on this device, by day, searchable.
    const kHistRanges = [
      ["today", "Today"],
      ["yest", "Yesterday"],
      ["7", "7 days"],
      ["30", "30 days"],
      ["all", "All"],
    ];
    const kHistPays = [
      ["all", "All"],
      ["cash", "Cash"],
      ["gcash", "GCash"],
      ["bpi", "BPI"],
      ["utang", "Utang"],
      ["refunded", "Refunded"],
    ];
    function kHist() {
      return s.hist || (s.hist = { range: "today", day: j(), pay: "all", q: "", n: 50 });
    }
    function kHistSales() {
      const a = F(),
        H0 = kHist(),
        d0 = new Date(),
        mid = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()).getTime(),
        q = H0.q.trim().toLowerCase(),
        qn = q.replace(/[₱,\s]/g, "");
      let from = 0,
        to = Infinity;
      if (H0.range === "today") from = mid;
      else if (H0.range === "yest") ((from = new Date(mid - 864e5 / 2).setHours(0, 0, 0, 0)), (to = mid));
      else if (H0.range === "7" || H0.range === "30") from = new Date(mid - (+H0.range - 1) * 864e5 + 432e5).setHours(0, 0, 0, 0);
      return a.sales.filter((x) => {
        if (H0.range === "day" ? j(x.ts) !== H0.day : x.ts < from || x.ts >= to) return !1;
        if (H0.pay === "refunded" ? !x.refunded : H0.pay !== "all" && (x.pay || "cash") !== H0.pay) return !1;
        if (!q) return !0;
        const cu = x.cid && kCust(x.cid);
        return (
          x.items.some((i) => (i.name || "").toLowerCase().includes(q)) ||
          (cu && cu.name.toLowerCase().includes(q)) ||
          (x.ref || "").toLowerCase().includes(q) ||
          (/^\d+(\.\d+)?$/.test(qn) && (String(x.total).startsWith(qn) || x.total.toFixed(2).startsWith(qn)))
        );
      });
    }
    function kHistRow(x) {
      const cu = x.cid && kCust(x.cid),
        n = x.items.reduce((t, i) => t + i.qty, 0);
      return `<button class="li" data-act="viewSale" data-id="${x.id}"><div class="hrow"><b>${x.items
        .map((i) => h(i.name))
        .slice(0, 2)
        .join(", ")}${x.items.length > 2 ? ` +${x.items.length - 2}` : ""}</b><div class="sm num"><span>${Xa(x.ts)}</span> \xB7 <span>${n === 1 ? "1 item" : n + " items"}</span> \xB7 <span>${kPayName[x.pay] || "Cash"}</span>${cu ? ` \xB7 ${h(cu.name)}` : ""}${x.refunded ? ` <span class="kret">${x.refunded >= x.total - 0.004 ? "Refunded" : "Part refunded"}</span>` : ""}</div></div><b class="num">${M(x.total)}</b></button>`;
    }
    function kHistList() {
      const H0 = kHist(),
        L = kHistSales(),
        tot = L.reduce((t, x) => t + x.total, 0),
        ref = L.reduce((t, x) => t + (x.refunded || 0), 0),
        shown = L.slice(0, H0.n),
        days = [];
      shown.forEach((x) => {
        const k = j(x.ts);
        (days.length && days[days.length - 1].k === k ? days[days.length - 1] : (days.push({ k, ts: x.ts, l: [] }), days[days.length - 1])).l.push(x);
      });
      const dayTot = {};
      L.forEach((x) => {
        const k = j(x.ts);
        dayTot[k] = dayTot[k] || { t: 0, n: 0 };
        ((dayTot[k].t += x.total), (dayTot[k].n += 1));
      });
      const a = F(),
        oldest = a.sales.length ? a.sales[a.sales.length - 1].ts : 0,
        capped = !z().cloud && a.sales.length >= 400;
      return `<div class="kpis hkpis">
      <div class="kpi"><span>Sales</span><b>${L.length}</b></div>
      <div class="kpi"><span>Total</span><b class="num">${M(tot)}</b></div>
      <div class="kpi"><span>Refunded</span><b class="num">${ref ? "−" + M(ref) : M(0)}</b></div>
    </div>${
      L.length
        ? days
            .map(
              (D0) =>
                `<div class="hday"><span>${D0.k === j() ? "Today" : D0.k === j(Date.now() - 864e5) ? "Yesterday" : new Date(D0.ts).toLocaleDateString(O(), { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span><span class="num">${dayTot[D0.k].n} \xB7 ${M(dayTot[D0.k].t)}</span></div><div class="list">${D0.l.map(kHistRow).join("")}</div>`,
            )
            .join("") +
          (L.length > H0.n ? `<button class="btn block" style="margin-top:14px" data-act="histMore">Show more</button>` : "")
        : `<p class="cempty" style="margin-top:14px">${H0.q.trim() || H0.pay !== "all" ? "No sales match your search." : "No sales on these days."}</p>`
    }${capped && oldest ? `<p class="hint" style="margin-top:14px">This demo store keeps receipts for its most recent 400 sales.</p>` : ""}`;
    }
    function kHistView() {
      const H0 = kHist();
      return `<div class="hhead"><button class="btn ghost sm" data-act="histBack">${c("back", 16)}Dashboard</button><h3 class="ph3">Sales history</h3></div>
    <section class="panel">
      <div class="hfil">
        <div class="seg hseg">${kHistRanges.map(([k, l]) => `<button class="${H0.range === k ? "on" : ""}" data-act="histRange" data-r="${k}">${l}</button>`).join("")}</div>
        <label class="hpick ${H0.range === "day" ? "on" : ""}">${c("cal", 16)}<input type="date" id="hs-day" value="${H0.day}" max="${j()}" aria-label="Pick a day"></label>
      </div>
      <div class="hfil">
        <div class="searchbar">${c("search")}<input id="hs-q" type="search" placeholder="Search items, customers or amounts" value="${h(H0.q)}" autocomplete="off" aria-label="Search sales"></div>
        <div class="seg hseg">${kHistPays.map(([k, l]) => `<button class="${H0.pay === k ? "on" : ""}" data-act="histPay" data-p="${k}">${l}</button>`).join("")}</div>
      </div>
      <div id="hslist">${kHistList()}</div>
    </section>`;
    }
    function kHistPaint() {
      const el = m("#hslist");
      el ? (el.innerHTML = kHistList()) : D();
    }
    // Start/end (ms) of a named range of days, local time.
    function kRangeOf(range, day) {
      const d0 = new Date(),
        mid = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()).getTime(),
        dayStart = (k) => {
          const [y, mo, dd] = k.split("-").map(Number);
          return new Date(y, mo - 1, dd).getTime();
        };
      if (range === "today") return [mid, Infinity];
      if (range === "yest") return [new Date(mid - 864e5 / 2).setHours(0, 0, 0, 0), mid];
      if (range === "7" || range === "30") return [new Date(mid - (+range - 1) * 864e5 + 432e5).setHours(0, 0, 0, 0), Infinity];
      if (range === "month") return [new Date(d0.getFullYear(), d0.getMonth(), 1).getTime(), Infinity];
      if (range === "day") return [dayStart(day), new Date(dayStart(day) + 1.5 * 864e5).setHours(0, 0, 0, 0)];
      return [0, Infinity];
    }
    const kTr = (x) => (s.lang === "tl" ? uA(x) || x : x);
    const kRepRanges = [
      ["today", "Today"],
      ["yest", "Yesterday"],
      ["7", "7 days"],
      ["30", "30 days"],
      ["month", "This month"],
    ];
    function kRep() {
      return s.rep || (s.rep = { range: "7", day: j(), sort: "sales", all: !1, slowAll: !1 });
    }
    // Per-product numbers for sales in [from, to), net of returned items.
    function kProductStats(sales, from, to) {
      const by = {};
      sales.forEach((x) => {
        if (x.ts < from || x.ts >= to) return;
        x.items.forEach((i) => {
          const q = i.qty - (i.rq || 0);
          if (!(q > 0)) return;
          const k = i.pid || "n:" + i.name,
            r = by[k] || (by[k] = { pid: i.pid, name: i.name, q: 0, a: 0, c: 0, noCost: !1 });
          ((r.q += q), (r.a += q * i.price), i.cost ? (r.c += q * i.cost) : ((r.c += q * i.price), (r.noCost = !0)));
        });
      });
      return Object.values(by).map((r) => ({ ...r, p: r.a - r.c, m: r.a ? (r.a - r.c) / r.a : 0 }));
    }
    function kRepView() {
      const R = kRep(),
        a = kEnsure(F()),
        [from, to] = kRangeOf(R.range, R.day),
        to2 = Math.min(to, Date.now() + 1),
        days = Math.max(1, Math.round((Math.min(to, new Date().setHours(24, 0, 0, 0)) - from) / 864e5)),
        keys = [...Array(days)].map((x, i) => j(from + i * 864e5 + 432e5)),
        tot = keys.reduce((t, k) => ((t.t += (a.daily[k] || {}).t || 0), (t.p += (a.daily[k] || {}).p || 0), (t.n += (a.daily[k] || {}).n || 0), t), { t: 0, p: 0, n: 0 }),
        exp = a.expenses.filter((x) => !x.voided && x.ts >= from && x.ts < to2).reduce((t, x) => t + x.amt, 0),
        left = tot.p - exp,
        stats = kProductStats(a.sales, from, to2),
        key = { sales: "a", profit: "p", sold: "q" }[R.sort] || "a",
        list = stats.sort((x, y) => y[key] - x[key] || x.name.localeCompare(y.name)),
        top = Math.max(...list.map((x) => Math.abs(x[key])), 1),
        shown = R.all ? list : list.slice(0, 10),
        noCost = list.filter((x) => x.noCost).length,
        sold = new Set(list.map((x) => x.pid)),
        lastSold = {};
      a.sales.forEach((x) => x.items.forEach((i) => i.pid && !(lastSold[i.pid] > x.ts) && (lastSold[i.pid] = x.ts)));
      const slow = a.products
          .filter((p) => p.stock > 0 && !sold.has(p.id))
          .map((p) => ({ p, v: p.stock * (p.cost || p.price || 0), last: lastSold[p.id] || 0 }))
          .sort((x, y) => y.v - x.v),
        slowShown = R.slowAll ? slow : slow.slice(0, 8),
        slowVal = slow.reduce((t, x) => t + x.v, 0),
        perDay = (r) => r.q / days,
        money = (v) => (v < 0 ? "−" + M(-v) : M(v));
      return `<div class="hhead"><button class="btn ghost sm" data-act="repBack">${c("back", 16)}Dashboard</button><h3 class="ph3">Reports</h3><span class="spacer"></span><button class="btn primary sm" data-act="eodOpen">${c("receipt", 15)}End-of-day summary</button></div>
    <div class="hfil">
      <div class="seg hseg">${kRepRanges.map(([k, l]) => `<button class="${R.range === k ? "on" : ""}" data-act="repRange" data-r="${k}">${l}</button>`).join("")}</div>
      <label class="hpick ${R.range === "day" ? "on" : ""}">${c("cal", 16)}<input type="date" id="rp-day" value="${R.day}" max="${j()}" aria-label="Pick a day"></label>
    </div>
    <div class="kpis hkpis rkpis">
      <div class="kpi"><span>Sales</span><b class="num">${M(tot.t)}</b><small><span>${tot.n}</span> <span>${tot.n === 1 ? "customer" : "customers"}</span></small></div>
      <div class="kpi"><span>Est. profit</span><b class="num">${money(tot.p)}</b><small>${tot.t ? `<span>${Math.round((tot.p / tot.t) * 100)}%</span> <span>margin</span>` : ""}</small></div>
      <div class="kpi"><span>Expenses</span><b class="num">${M(exp)}</b></div>
      <div class="kpi"><span>Left after expenses</span><b class="num" style="${left < 0 ? "color:var(--sili)" : ""}">${money(left)}</b></div>
    </div>
    <div class="dgrid rgrid">
      <section class="panel"><div class="hhead sp"><h3>Products</h3><div class="seg hseg">${[
        ["sales", "Sales"],
        ["profit", "Profit"],
        ["sold", "Sold"],
      ]
        .map(([k, l]) => `<button class="${R.sort === k ? "on" : ""}" data-act="repSort" data-s="${k}">${l}</button>`)
        .join("")}</div></div>
      ${
        list.length
          ? `<div class="rlist">${shown
              .map((r) => {
                const pr = a.products.find((p) => p.id === r.pid),
                  st = pr ? pr.stock : null,
                  lasts = st != null && perDay(r) > 0 ? Math.floor(st / perDay(r)) : null;
                return `<div class="rrow"><div class="rb"><div class="rt"><b>${h(r.name)}</b><span class="num">${R.sort === "profit" ? money(r.p) : R.sort === "sold" ? kQty(r.q) : M(r.a)}</span></div><div class="rbar"><i style="width:${Math.max(2, Math.round((Math.max(0, r[key]) / top) * 100))}%"></i></div><small class="num"><span>${kQty(r.q)} sold</span> \xB7 <span>${M(r.a)} sales</span> \xB7 ${r.noCost ? `<span class="kret kwarn">No cost set</span>` : `<span>${money(r.p)} profit</span> (${Math.round(r.m * 100)}%)`}${lasts != null && R.range !== "today" && R.range !== "yest" && R.range !== "day" ? ` \xB7 <span class="${lasts <= 3 ? "klow" : ""}">${lasts === 0 ? "Out of stock" : lasts === 1 ? "Stock for 1 day" : `Stock for ${lasts > 99 ? "99+" : lasts} days`}</span>` : ""}</small></div></div>`;
              })
              .join("")}</div>${list.length > 10 ? `<button class="btn block" style="margin-top:12px" data-act="repAll">${R.all ? "Show top 10" : `Show all ${list.length}`}</button>` : ""}${noCost ? `<p class="hint" style="margin-top:12px">${noCost === 1 ? "1 product has" : noCost + " products have"} no cost set, so profit for them counts as ₱0. Add your cost in Products.</p>` : ""}`
          : '<p class="cempty">No sales on these days.</p>'
      }</section>
      <section class="panel"><h3>Not selling</h3><p class="hint" style="margin:-4px 0 10px">${slow.length ? `<span>In stock but not sold on these days.</span> <b class="num">${M(slowVal)}</b> <span>tied up in stock.</span>` : ""}</p>${
        slow.length
          ? `<div class="list">${slowShown
              .map(
                (x) =>
                  `<div class="li"><div style="display:flex;align-items:center;gap:12px;min-width:0">${fa(x.p)}<div class="hrow"><b>${h(x.p.name)}</b><div class="sm num"><span>${x.p.stock} left</span> \xB7 ${x.last ? `<span>Last sold ${$(x.last)}</span>` : "<span>Never sold</span>"}</div></div></div><b class="num">${M(x.v)}</b></div>`,
              )
              .join("")}</div>${slow.length > 8 ? `<button class="btn block" style="margin-top:12px" data-act="repSlowAll">${R.slowAll ? "Show fewer" : `Show all ${slow.length}`}</button>` : ""}`
          : `<div class="allgood"><span>${c("check", 20)}</span><b>Everything is selling</b><small>Every product in stock sold at least once on these days.</small></div>`
      }</section>
    </div>${(() => {
      const sp = kSupSpend(from, to2),
        spT = sp.reduce((t, x) => t + x.a, 0),
        spTop = Math.max(...sp.map((x) => x.a), 1);
      return sp.length
        ? `<section class="panel" style="margin-top:16px"><div class="hhead sp"><h3>Spending by supplier</h3><b class="num">${M(spT)}</b></div><div class="rlist">${sp
            .map(
              (x) =>
                `<div class="rrow"><div class="rb"><div class="rt"><b>${x.name ? h(x.name) : "<span>No supplier</span>"}</b><span class="num">${M(x.a)}</span></div><div class="rbar"><i style="width:${Math.max(2, Math.round((x.a / spTop) * 100))}%"></i></div><small><span>${x.n === 1 ? "1 restock" : x.n + " restocks"}</span></small></div></div>`,
            )
            .join("")}</div></section>`
        : "";
    })()}`;
    }
    const kQty = (q) => String(Math.round(q * 1000) / 1000);
    // End-of-day summary for one day, as lines that can be shown or shared.
    function kEodData(day) {
      const a = kEnsure(F()),
        [from, to] = kRangeOf("day", day),
        sales = a.sales.filter((x) => x.ts >= from && x.ts < to),
        gross = sales.reduce((t, x) => t + x.total, 0),
        dy = a.daily[day] || { t: 0, p: 0, n: 0 },
        byPay = {},
        refunds = (a.refunds || []).filter((x) => x.ts >= from && x.ts < to),
        refunded = refunds.length ? refunds.reduce((t, x) => t + x.amt, 0) : Math.max(0, Math.round((gross - dy.t) * 100) / 100),
        paid = a.credit.filter((x) => x.kind === "payment" && x.ts >= from && x.ts < to),
        exp = a.expenses.filter((x) => !x.voided && x.ts >= from && x.ts < to),
        expT = exp.reduce((t, x) => t + x.amt, 0),
        top = kProductStats(sales, from, to)
          .sort((x, y) => y.a - x.a)
          .slice(0, 5),
        dr = a.drawer || {},
        drw = dr.last && dr.last.closed >= from && dr.last.closed < to ? { ...dr.last, done: !0 } : dr.open && day === j() ? dr.open : null;
      sales.forEach((x) => (byPay[x.pay || "cash"] = (byPay[x.pay || "cash"] || 0) + x.total));
      return { day, from, n: sales.length || dy.n, gross: sales.length ? gross : dy.t + refunded, refunded, net: dy.t, profit: dy.p, byPay, paidT: paid.reduce((t, x) => t + x.amt, 0), paidN: paid.length, expT, expN: exp.length, top, drw };
    }
    function kEodModal(day) {
      const E = kEodData(day || kEodDay()),
        money = (v) => (v < 0 ? "−" + M(-v) : M(v)),
        row = (l, v, st = "") => `<div class="rline"${st ? ` style="${st}"` : ""}><span>${l}</span><span class="num">${v}</span></div>`,
        when = new Date(E.from).toLocaleDateString(O(), { weekday: "long", month: "long", day: "numeric", year: "numeric" });
      sa(`<h3>End-of-day summary</h3><p class="sub">${h(z().name)} \xB7 ${when}</p>
  <div class="summary">
    ${row(`<span>Sales</span> (${E.n})`, M(E.gross))}
    ${E.refunded ? row("Refunds", "−" + M(E.refunded), "color:var(--sili)") : ""}
    <div class="rline rtotal"><span>Net sales</span><span>${M(E.net)}</span></div>
    ${row("Est. profit", money(E.profit))}
    ${row("Expenses", E.expT ? "−" + M(E.expT) : M(0))}
    ${row("<b>Left after expenses</b>", `<b>${money(E.profit - E.expT)}</b>`)}
  </div>
  ${
    Object.keys(E.byPay).length || E.paidN
      ? `<h4 class="eodh">Money in</h4><div class="summary">${["cash", "gcash", "bpi", "maya", "utang"]
          .filter((k) => E.byPay[k])
          .map((k) => row(k === "utang" ? "Sold on utang" : kPayName[k], M(E.byPay[k])))
          .join("")}${E.paidN ? row("Utang paid back", M(E.paidT)) : ""}</div>`
      : ""
  }
  ${
    E.drw
      ? `<h4 class="eodh">Cash drawer</h4><div class="summary">${row("Starting cash", M(E.drw.float))}${row(E.drw.done ? "Expected" : "Expected now", M(E.drw.expected))}${
          E.drw.done ? row("Counted", M(E.drw.counted)) + `<div class="rline"><span>Difference</span><span class="num kdrdiff ${Math.abs(E.drw.diff) < 0.005 ? "" : "off"}">${kDiffText(E.drw.diff)}</span></div>` : `<p class="hint" style="margin:6px 0 0">The drawer is still open.</p>`
        }</div>`
      : ""
  }
  ${E.top.length ? `<h4 class="eodh">Best sellers</h4><div class="summary">${E.top.map((r) => row(`${h(r.name)} <span style="color:var(--ink-3)">\xD7${kQty(r.q)}</span>`, M(r.a))).join("")}</div>` : ""}
  <div class="row2" style="margin-top:18px"><button class="btn" data-act="eodCopy" data-d="${E.day}">${c("check", 16)}Copy</button><button class="btn primary" data-act="eodShare" data-d="${E.day}">${c("arw", 16)}Share</button></div>`);
    }
    const kEodDay = () => {
      const R = s.rep;
      return R && R.open && (R.range === "day" || R.range === "yest") ? (R.range === "day" ? R.day : j(Date.now() - 864e5)) : j();
    };
    function kEodText(day) {
      const E = kEodData(day),
        t = kTr,
        money = (v) => (v < 0 ? "-" + M(-v) : M(v)),
        L = [
          `${z().name}: ${t("End-of-day summary")}`,
          new Date(E.from).toLocaleDateString(O(), { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
          "",
          `${t("Sales")} (${E.n}): ${M(E.gross)}`,
          ...(E.refunded ? [`${t("Refunds")}: -${M(E.refunded)}`] : []),
          `${t("Net sales")}: ${M(E.net)}`,
          `${t("Est. profit")}: ${money(E.profit)}`,
          `${t("Expenses")}: ${E.expT ? "-" + M(E.expT) : M(0)}`,
          `${t("Left after expenses")}: ${money(E.profit - E.expT)}`,
        ];
      const pays = ["cash", "gcash", "bpi", "maya", "utang"].filter((k) => E.byPay[k]);
      (pays.length || E.paidN) &&
        L.push("", t("Money in"), ...pays.map((k) => `${t(k === "utang" ? "Sold on utang" : kPayName[k])}: ${M(E.byPay[k])}`), ...(E.paidN ? [`${t("Utang paid back")}: ${M(E.paidT)}`] : []));
      E.drw &&
        L.push(
          "",
          t("Cash drawer"),
          `${t("Starting cash")}: ${M(E.drw.float)}`,
          `${t(E.drw.done ? "Expected" : "Expected now")}: ${M(E.drw.expected)}`,
          ...(E.drw.done ? [`${t("Counted")}: ${M(E.drw.counted)}`, `${t("Difference")}: ${t(kDiffText(E.drw.diff))}`] : []),
        );
      E.top.length && L.push("", t("Best sellers"), ...E.top.map((r, i) => `${i + 1}. ${r.name} x${kQty(r.q)}: ${M(r.a)}`));
      return L.join("\n");
    }
    async function kEodShare(day, copyOnly) {
      const text = kEodText(day);
      try {
        if (!copyOnly && navigator.share) return void (await navigator.share({ text }));
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
      try {
        await navigator.clipboard.writeText(text);
        N("Summary copied. Paste it in a message.");
      } catch {
        N("Couldn't copy. Try again.");
      }
    }
    // --- suppliers
    const kSupKey = (n) => String(n || "").trim().toLowerCase();
    const kSup = (id) => (kEnsure(F()).suppliers || []).find((x) => x.id === id);
    const kSupByName = (n) => (kEnsure(F()).suppliers || []).find((x) => kSupKey(x.name) === kSupKey(n));
    function kAddSupplier(name, phone = "", notes = "") {
      const d = kEnsure(F()),
        su = { id: newId(), name: name.trim().slice(0, 120), phone, notes, created: Date.now(), ...(kOn() ? { pending: !0 } : {}) };
      (d.suppliers.push(su), d.suppliers.sort((a, b) => a.name.localeCompare(b.name)));
      kOn() && kSync.enqueue("supplier.upsert", { id: su.id, name: su.name, phone: phone || null, notes: notes || null });
      return su;
    }
    // Restocks from a supplier: linked ones, plus older ones typed with the same name.
    function kSupRestocks(su) {
      const k = kSupKey(su.name);
      return F().restocks.filter((r) => r.sid === su.id || (!r.sid && kSupKey(r.supplier) === k));
    }
    function kSupStats(su) {
      const L = kSupRestocks(su),
        now = new Date(),
        mStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
        items = {};
      L.forEach((r) => r.items.forEach((i) => ((items[i.pid || i.name] = items[i.pid || i.name] || { name: i.name, q: 0, a: 0 }), (items[i.pid || i.name].q += i.qty), (items[i.pid || i.name].a += i.qty * (i.cost || 0)))));
      return {
        L,
        month: L.filter((r) => r.ts >= mStart).reduce((t, r) => t + r.total, 0),
        all: L.reduce((t, r) => t + r.total, 0),
        last: L.reduce((t, r) => Math.max(t, r.ts), 0),
        top: Object.values(items).sort((a, b) => b.q - a.q).slice(0, 5),
      };
    }
    function kSupPanel() {
      const d = kEnsure(F());
      return `<section class="panel" style="margin-top:16px"><div class="hhead sp"><h3>Suppliers</h3><button class="btn ghost sm" data-act="supAdd">${c("plus", 15)}Add supplier</button></div>${
        d.suppliers.length
          ? `<div class="list" id="suplist">${d.suppliers
              .map((su) => ({ su, st: kSupStats(su) }))
              .sort((a, b) => b.st.last - a.st.last || a.su.name.localeCompare(b.su.name))
              .map(
                ({ su, st }) =>
                  `<button class="li" data-act="supOpen" data-id="${su.id}"><div class="hrow"><b>${h(su.name)}</b><div class="sm num">${st.last ? `<span>Last bought ${kWhen(st.last)}</span>` : "<span>No restocks yet</span>"}${su.phone ? ` \xB7 ${h(su.phone)}` : ""}</div></div><div style="text-align:right"><b class="num">${M(st.month)}</b><div class="sm">this month</div></div></button>`,
              )
              .join("")}</div>`
          : '<p class="cempty">Save where you buy your stock, with their number, to see how much you spend at each. Suppliers you type in a restock are added here too.</p>'
      }</section>`;
    }
    function kSupModal(id) {
      const su = kSup(id);
      if (!su) return aa();
      const st = kSupStats(su),
        tel = su.phone ? su.phone.replace(/[^\d+]/g, "") : "";
      sa(`<h3>${h(su.name)}</h3>${su.notes ? `<p class="sub">${h(su.notes)}</p>` : ""}
  ${tel ? `<div class="row2" style="margin:10px 0 4px"><a class="btn" href="tel:${h(tel)}">${c("bell", 16)}Call</a><a class="btn" href="sms:${h(tel)}">${c("edit", 16)}Text</a></div>` : ""}
  <div class="summary" style="margin-top:12px">
    <div class="rline"><span>This month</span><span class="num">${M(st.month)}</span></div>
    <div class="rline"><span>All time</span><span class="num">${M(st.all)}</span></div>
    <div class="rline"><span>Restocks</span><span class="num">${st.L.length}</span></div>
    ${st.last ? `<div class="rline"><span>Last bought</span><span class="num">${$(st.last)}</span></div>` : ""}
  </div>
  ${st.top.length ? `<h4 class="eodh">What you buy here</h4><div class="summary">${st.top.map((i) => `<div class="rline"><span>${h(i.name)}</span><span class="num">${kQty(i.q)}</span></div>`).join("")}</div>` : ""}
  ${
    st.L.length
      ? `<h4 class="eodh">Restocks</h4><div class="list">${st.L.slice(0, 8)
          .map((r) => `<button class="li" data-act="viewRestock" data-id="${r.id}"><div><b class="num">${$a(r.ts)}</b><div class="sm"><span>${r.items.length === 1 ? "1 product" : r.items.length + " products"}</span></div></div><b class="num">${M(r.total)}</b></button>`)
          .join("")}</div>`
      : ""
  }
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px"><button class="btn primary" data-act="supRestock" data-id="${su.id}">${c("bag", 16)}Restock from here</button><button class="btn" data-act="supEdit" data-id="${su.id}">${c("edit", 16)}Edit</button><button class="btn ghost" data-act="supDel" data-id="${su.id}">${c("trash", 16)}Remove</button></div>`);
    }
    function kSupEditModal(id) {
      const su = id ? kSup(id) : null;
      sa(`<h3>${su ? "Edit supplier" : "Add supplier"}</h3>
  <div class="stack" data-enter="supSave">
    <div class="field"><label for="su-name">Name</label><input class="input" id="su-name" maxlength="120" value="${h(su ? su.name : "")}" placeholder="e.g. Puregold, palengke, Mang Ben (delivery)" data-autofocus></div>
    <div class="field"><label for="su-phone">Mobile number <span class="hint">(optional)</span></label><input class="input" id="su-phone" inputmode="tel" value="${h(su ? su.phone : "")}" placeholder="0917 123 4567"></div>
    <div class="field"><label for="su-notes">Notes <span class="hint">(optional)</span></label><input class="input" id="su-notes" maxlength="300" value="${h(su ? su.notes : "")}" placeholder="e.g. Delivers Tuesdays, pay in 7 days"></div>
    <p class="err" id="suerr"></p>
    <div><button class="btn primary" data-act="supSave" data-id="${su ? su.id : ""}">${su ? "Save" : "Add supplier"}</button></div>
  </div>`);
    }
    function kSupSave(id) {
      const name = f("su-name"),
        phone = kPhone(f("su-phone")),
        notes = f("su-notes"),
        same = kSupByName(name);
      if (!name) return void (m("#suerr").textContent = "Enter the supplier's name.");
      if (phone === null) return void (m("#suerr").textContent = "Check the mobile number.");
      if (same && same.id !== id) return void (m("#suerr").textContent = "You already have a supplier with that name.");
      let su = id ? kSup(id) : null;
      if (!su) su = kAddSupplier(name, phone, notes);
      else {
        // Restocks typed with the old name stay with this supplier (the server links them too).
        const old = kSupKey(su.name);
        F().restocks.forEach((r) => !r.sid && kSupKey(r.supplier) === old && (r.sid = su.id));
        (Object.assign(su, { name: name.slice(0, 120), phone, notes }),
          kEnsure(F()).suppliers.sort((a, b) => a.name.localeCompare(b.name)),
          kOn() && kSync.enqueue("supplier.upsert", { id: su.id, name: su.name, phone: phone || null, notes: notes || null }));
      }
      (ta(z().id), D(), kSupModal(su.id), N(id ? "Supplier saved." : `Supplier added: ${su.name}`));
    }
    function kSupDel(b) {
      const d = kEnsure(F()),
        su = kSup(b.dataset.id);
      if (!su) return;
      if (b.dataset.confirm !== "1") return ((b.dataset.confirm = "1"), (b.innerHTML = c("trash", 16) + "<span>Tap again to remove</span>"), b.classList.add("danger"));
      ((d.suppliers = d.suppliers.filter((x) => x.id !== su.id)),
        kOn() && kSync.enqueue("supplier.upsert", { id: su.id, archived: !0 }),
        ta(z().id),
        aa(),
        D(),
        N(`Supplier removed: ${su.name}. Their restocks are kept.`));
    }
    // Spending by supplier for Reports.
    function kSupSpend(from, to) {
      const by = {};
      F().restocks.forEach((r) => {
        if (r.ts < from || r.ts >= to) return;
        const su = (r.sid && kSup(r.sid)) || kSupByName(r.supplier),
          k = su ? su.id : kSupKey(r.supplier) || "-",
          x = by[k] || (by[k] = { name: su ? su.name : r.supplier || "", n: 0, a: 0 });
        ((x.n += 1), (x.a += r.total));
      });
      return Object.values(by).sort((a, b) => b.a - a.a);
    }
    function kAccountRows() {
      const row = (act, ico, label, cls = "") =>
        `<button class="li ${cls}" style="width:100%;text-align:left" data-act="${act}"><div style="display:flex;align-items:center;gap:12px">${c(ico, 20)}<b>${label}</b></div></button>`;
      return `${s.session.admin ? row("backAdmin", "shield", "Back to admin") : ""}${s.auth ? row("myStores", "store", "My stores") : ""}${row("signout", "out", "Sign out", "li-out")}`;
    }
    function kAccountBtns() {
      return `${s.session.admin ? `<button class="btn ghost" data-act="backAdmin">${c("shield", 16)}Back to admin</button>` : ""}${s.auth ? `<button class="btn ghost" data-act="myStores">${c("store", 16)}My stores</button>` : ""}<button class="btn ghost" data-act="signout">${c("out", 16)}Sign out</button>`;
    }
    // Settings opens as a short menu; each topic opens on its own page.
    // The panels are the same ones as before, only shown one topic at a time.
    const kSetTopic = { "Store details": "store", "GCash and BPI": "pay", "Receipts and products": "receipts", "Your plan": "plan", "Share Kahera, get a free month": "share", People: "people", "Your account": "account", Password: "account", "Demo store": "demo" };
    function Kt() {
      const a = z(),
        tpl = document.createElement("template");
      tpl.innerHTML = KtBody();
      const by = {};
      tpl.content.querySelectorAll("section.panel").forEach((p) => {
        const k = kSetTopic[(p.querySelector("h3") || {}).textContent];
        k && (by[k] = (by[k] || "") + p.outerHTML);
      });
      s.setSec && !by[s.setSec] && (s.setSec = null);
      if (s.setSec)
        return `<div class="kset-page" data-sec="${s.setSec}"><button class="kset-back" data-act="setSec" data-k="">${c("back", 18)}<span>Settings</span></button><div class="stack" style="gap:18px">${by[s.setSec]}</div></div>`;
      const own = a.role === "owner",
        row = (k, icon, title, sub) =>
          by[k] ? `<button class="kset-row" data-act="setSec" data-k="${k}"><span class="kset-i">${c(icon, 20)}</span><span class="kset-t"><b>${title}</b><small>${sub}</small></span>${c("chev", 18)}</button>` : "",
        group = (title, rows) => (rows.trim() ? `<section class="kset-group"><p class="kset-gh">${title}</p><div class="kset-list">${rows}</div></section>` : "");
      return `<div class="kset">
    ${group(
      "Your store",
      row("store", "store", "Store details", h([a.name, a.city].filter(Boolean).join(" \xB7 "))) +
        row("pay", "wallet", "GCash and BPI", "QR codes customers scan at the counter") +
        row("receipts", "receipt", "Receipts and products", "Receipt text, paper size and low-stock alerts"),
    )}
    ${group(
      "Plan and people",
      row("plan", "cal", "Your plan", `${H[a.plan] ? H[a.plan].name : h(a.plan)} \xB7 <span>until</span> ${$(a.expires)}`) +
        row("people", "users", "People", own ? "Add cashiers and managers" : "Who works in this store") +
        row("share", "spark", "Share Kahera, get a free month", "Invite other stores and earn free days"),
    )}
    ${group("You", row("account", "user", "Your account", h((s.auth && s.auth.email) || "") || "Your name and password") + row("demo", "help", "Demo store", "Saved on this phone only"))}
    <section class="kset-group m-only"><div class="m-acts">${kAccountBtns()}</div></section>
  </div>`;
    }
    function KtBody() {
      const a = z(),
        A = ea(a);
      if (a.cloud) return kSettings(a);
      return `<div class="cols">
    <section class="panel"><h3>Store details</h3><div class="stack"><div id="avwrap">${dA()}</div>
      <div class="field"><label for="e-name">Store name</label><input class="input" id="e-name" value="${h(a.name)}"></div>
      <div class="row2"><div class="field"><label for="e-owner">Owner's name</label><input class="input" id="e-owner" value="${h(a.owner)}"></div>
      <div class="field"><label for="e-phone">Mobile number</label><div class="prefix"><span>+63</span><input class="input" id="e-phone" value="${h(a.phone)}"></div></div></div>
      <div class="row2"><div class="field"><label for="e-brgy">Barangay</label><input class="input" id="e-brgy" value="${h(a.brgy)}"></div>
      <div class="field"><label for="e-city">City or municipality</label><input class="input" id="e-city" value="${h(a.city)}"></div></div>
      <div><button class="btn primary" data-act="saveDetails">Save details</button></div>
    </div></section>
    ${kQrPanel(a)}
    <div class="stack" style="gap:18px">
      <section class="panel"><h3>Your plan</h3>
        <div class="summary" style="margin-bottom:14px">
          <div class="rline"><span>Plan</span><b>${H[a.plan].name}</b></div>
          <div class="rline"><span>Status</span>${eA(a)}</div>
          <div class="rline"><span>${A === "expired" ? "Ended" : "Active until"}</span><b>${$(a.expires)}</b></div>
          <div class="rline"><span>Store code</span><b>${a.code}</b></div>
        </div>
        <button class="btn primary block" data-act="renew">${a.plan === "trial" ? "Upgrade to a paid plan" : "Renew or change plan"}</button>
        ${
          a.payments.length
            ? `<div class="list" style="margin-top:12px">${a.payments
                .slice()
                .reverse()
                .slice(0, 4)
                .map(
                  (t) =>
                    `<div class="li"><div><b style="font-weight:600">${H[t.plan].name} plan</b><div class="sm num">${$(t.ts)} via ${Aa[t.method] ? Aa[t.method].name : h(t.method)}</div></div><b class="num">${M(t.amt)}</b></div>`,
                )
                .join("")}</div>`
            : ""
        }
      </section>
      <section class="panel"><h3>Demo store</h3><p class="hint">This store lives only on this device and is for trying Kahera. Register to sign in with your email, invite your staff and set up receipts.</p><div style="margin-top:14px"><button class="btn primary" data-act="startReg">Register your store</button></div></section>
    </div>
  </div>`;
    }
    function Ja(a) {
      const A = a ? _(a) : z(),
        t = s.renewPlan || "monthly",
        e = s.renewMethod || "gcash",
        o = H[t],
        i = Math.max(Date.now(), A.expires);
      if (!a && A.cloud) return kGcashPay(A, t, o, i);
      sa(`<h3>${a ? "Record payment" : "Renew plan"}</h3><p class="sub">${h(A.name)}</p>
  <div class="methods" style="grid-template-columns:1fr 1fr;margin-bottom:16px">${["monthly", "yearly"].map((n) => `<button class="method ${n === t ? "sel" : ""}" data-act="renewPlan" data-p="${n}" data-store="${a || ""}">${H[n].name}<small class="num">${V(H[n].price)}${H[n].per}</small></button>`).join("")}</div>
  <div class="summary"><div class="rline"><span>New end date</span><b>${$(i + o.days * 864e5)}</b></div><div class="rline rtotal"><span>Amount</span><span>${M(o.price)}</span></div></div>
  ${a ? '<div class="field"><label for="a-method">Paid through</label><select class="select" id="a-method"><option value="gcash">GCash</option><option value="bpi">BPI</option><option value="card">Card</option><option value="cash">Cash</option><option value="bank">Bank transfer</option></select></div>' : DA(e)}
  <p class="err" id="err"></p>
  <button class="btn primary lg block" style="margin-top:18px" data-act="renewPay" data-store="${a || ""}" id="paybtn">${a ? "Record payment and extend" : "Pay " + M(o.price)}</button>
  ${a ? "" : '<p class="notice">This prototype simulates payment. No money is charged.</p>'}`);
    }
    // ---------------------------------------------------------------- Plan payment by GCash (manual check until PayMongo)
    // The owner sends the plan price to Kahera's GCash and types the reference
    // number; a Kahera admin checks GCash and approves (plan extended) or rejects.
    const kRefClean = (r) => String(r || "").replace(/[\s-]/g, "").toUpperCase(),
      kRefOk = (r, w = "gcash") => (w === "gcash" ? /^\d{10,20}$/ : /^(?=.*\d)[A-Z0-9]{6,30}$/).test(kRefClean(r)),
      // Wallets the owner can pay Kahera with (a wallet still marked placeholder is hidden).
      kBillWallets = () => ["gcash", "bpi"].filter((w) => !cloud.BILLING_WALLETS[w].placeholder),
      kBillWallet = () => {
        const ws = kBillWallets();
        return ws.includes(s.billWallet) ? s.billWallet : ws[0] || "gcash";
      };
    function kGcashPay(A, t, o, i) {
      const q = A.payReq;
      if (q && q.status === "pending")
        return sa(`<h3>Payment being checked</h3><p class="sub">${h(A.name)}</p>${kPayReqNote(A)}
  <button class="btn primary lg block" style="margin-top:18px" data-act="closeModal">OK</button>`);
      const ws = kBillWallets(),
        w = kBillWallet(),
        g = cloud.BILLING_WALLETS[w],
        n = kPayName[w];
      sa(`<h3>${ws.length > 1 ? "Pay for your plan" : `Pay with ${n}`}</h3><p class="sub">${h(A.name)}</p>
  ${q && q.status === "failed" ? kPayReqNote(A) : ""}
  <div class="methods" style="grid-template-columns:1fr 1fr;margin-bottom:16px">${["monthly", "yearly"].map((x) => `<button class="method ${x === t ? "sel" : ""}" data-act="renewPlan" data-p="${x}" data-store="">${H[x].name}<small class="num">${V(H[x].price)}${H[x].per}</small></button>`).join("")}</div>
  <div class="summary"><div class="rline"><span>New end date</span><b>${$(i + o.days * 864e5)}</b></div><div class="rline rtotal"><span>Amount</span><span>${M(o.price)}</span></div></div>
  ${ws.length > 1 ? `<div class="seg kpay" role="radiogroup" aria-label="Pay with" style="margin-top:16px">${ws.map((x) => `<button type="button" role="radio" aria-checked="${x === w}" class="${x === w ? "on" : ""}" data-act="billWallet" data-v="${x}">${kPayName[x]}</button>`).join("")}</div>` : ""}
  <ol class="stack" style="margin:16px 0 0;padding-left:20px;gap:20px">
    <li><b>${g.qr ? (g.number ? `Scan with ${n}, or send to the number` : `Scan with ${n} or any bank app`) : `Send the amount with ${n}`}</b>
      ${g.qr ? `<button type="button" class="kqrc kqrc-${w} kbillqr" data-act="billQr" aria-label="${n} QR"><span class="kqrc-h"><span class="kqrc-dot"></span>${n}</span><img src="${g.qr}" alt="${n} QR"><span class="kqrc-cap">Tap to enlarge</span></button>` : ""}
      <div class="summary" style="margin:12px 0 0">
      <div class="rline"><span>Send to</span><b>${h(g.name)}</b></div>
      ${g.number ? `<div class="rline"><span>${n} number</span><b class="num">${h(g.number)}</b></div>` : ""}
      <div class="rline"><span>Amount</span><b class="num">${M(o.price)}</b></div></div></li>
    <li><div class="field"><label for="pay-ref">Reference number from your ${n} receipt</label><input class="input mono" id="pay-ref" ${w === "gcash" ? 'inputmode="numeric"' : 'autocapitalize="characters"'} autocomplete="off" maxlength="30" placeholder="${w === "gcash" ? "13 digits" : "Letters and numbers"}" data-autofocus></div></li>
  </ol>
  <p class="err" id="err"></p>
  <button class="btn primary lg block" style="margin-top:18px" data-act="renewPay" data-store="" id="paybtn">Send for checking</button>
  <p class="notice">Kahera checks your payment, usually within a day. Your plan is extended once it's approved. Your store keeps working until your plan ends.</p>`);
    }
    // Kahera's own wallet QR, full size (owner paying for the plan).
    function kBillQr() {
      const w = kBillWallet(),
        g = cloud.BILLING_WALLETS[w],
        n = kPayName[w];
      g.qr &&
        sa(`<h3>${n} QR</h3><p class="sub">Scan to pay Kahera for your plan.</p>
  <div class="kqrc kqrc-${w} kqrc-big" style="margin-top:14px"><div class="kqrc-h"><span class="kqrc-dot"></span>${n}</div><img src="${g.qr}" alt="${n} QR"></div>
  <div class="summary" style="margin:12px 0 0"><div class="rline"><span>Send to</span><b>${h(g.name)}</b></div>${g.number ? `<div class="rline"><span>${n} number</span><b class="num">${h(g.number)}</b></div>` : ""}</div>
  <button class="btn primary lg block" style="margin-top:16px" data-act="billBack" data-autofocus>Back to payment</button>`);
    }
    // Status of the owner's latest GCash payment (pending or rejected).
    function kPayReqNote(A) {
      const q = A.payReq;
      if (!q || !["pending", "failed"].includes(q.status)) return "";
      if (q.status === "pending")
        return `<div class="summary" style="margin-top:12px;background:var(--warn-soft)">
    <div class="rline"><b>Payment being checked</b></div>
    <div class="rline"><span>Plan</span><b>${H[q.plan] ? H[q.plan].name : h(q.plan)}</b></div>
    <div class="rline"><span>Amount</span><b class="num">${M(q.amt)}</b></div>
    <div class="rline"><span>Reference number</span><b class="num">${h(q.ref)}</b></div>
    <div class="rline"><span>Sent</span><b>${$(q.ts)}</b></div>
    <p class="hint" style="margin:6px 0 0">Kahera checks your payment, usually within a day. Your plan is extended once it's approved.</p>
    <div style="margin-top:8px"><button class="btn sm" data-act="payCheck">Check again</button></div></div>`;
      // Rejected: show it until a newer payment replaces it or the plan was extended since.
      if (A.payments.some((p) => p.ts > q.ts)) return "";
      return `<div class="summary" style="margin-top:12px;background:var(--sili-soft)">
    <div class="rline"><b>Your last payment wasn't approved</b></div>
    <div class="rline"><span>Reference number</span><b class="num">${h(q.ref)}</b></div>
    <div class="rline"><span>Reason</span><b>${h(q.note)}</b></div>
    <p class="hint" style="margin:6px 0 0">Check your receipt and send it again. Contact Kahera if you think this is a mistake.</p></div>`;
    }
    // Admin panels: icon, title, one-line description and the buttons on the right.
    function kAdHead(icon, title, sub, count, acts) {
      return `<header class="kad-h"><span class="kad-i">${c(icon, 20)}</span><div class="kad-t"><h3>${title}${count ? `<span class="kad-n num">${count}</span>` : ""}</h3><p>${sub}</p></div><div class="kad-acts"><button class="iconbtn" data-act="adPayRefresh" aria-label="Refresh" title="Refresh">${c("refresh", 18)}</button>${acts || ""}</div></header>`;
    }
    // Admin: GCash and BPI payments waiting to be checked.
    function kAdPending() {
      const L = s.adPending || [];
      const head = `<section class="panel kad">${kAdHead("receipt", "Payments to check", "GCash and BPI payments from store owners.", L.length)}`;
      if (!L.length) return head + `<div class="kad-empty"><span class="kad-ei ok">${c("check", 20)}</span><div><b>All caught up</b><p>New payments appear here for you to approve.</p></div></div></section>`;
      return `${head}
    <p class="kad-tip">Find each reference number and amount in Kahera's GCash or BPI (see Paid with) before approving.</p>
    <div class="tablewrap kad-table"><table><thead><tr><th>Store</th><th class="hide-m">Owner email</th><th>Amount</th><th>Paid with</th><th>Reference number</th><th class="hide-m">Sent</th><th class="r"></th></tr></thead><tbody>
    ${L.map(
      (p) => `<tr><td><b>${h(p.storeName)}</b><span class="sm mono">${h(p.storeCode)}</span></td>
      <td class="hide-m">${h(p.ownerEmail || "—")}</td>
      <td class="num nw"><b>${M(p.amt)}</b><span class="sm">${H[p.plan] ? H[p.plan].name : h(p.plan)}</span></td>
      <td><span class="kwal kwal-${["maya", "bpi"].includes(p.method) ? p.method : "gcash"}">${kPayName[p.method] || h(p.method)}</span></td>
      <td class="mono nw">${h(p.ref)}</td>
      <td class="hide-m num nw">${$(p.ts)}</td>
      <td class="r"><button class="btn sm primary" data-act="adPay" data-id="${p.id}">Check</button></td></tr>`,
    ).join("")}</tbody></table></div></section>`;
    }
    function kAdPayModal(id) {
      const p = (s.adPending || []).find((x) => x.id === id);
      if (!p) return;
      const pl = H[p.plan],
        from = Math.max(Date.now(), p.expires || 0);
      sa(`<h3>Check payment</h3><p class="sub">${h(p.storeName)} <span class="mono">${h(p.storeCode)}</span></p>
  <div class="summary">
    <div class="rline"><span>Owner email</span><span>${h(p.ownerEmail || "—")}</span></div>
    <div class="rline"><span>Plan</span><b>${pl ? pl.name : h(p.plan)}</b></div>
    <div class="rline"><span>Paid with</span><span class="kwal kwal-${["maya", "bpi"].includes(p.method) ? p.method : "gcash"}">${kPayName[p.method] || h(p.method)}</span></div>
    <div class="rline"><span>Reference number</span><b class="mono">${h(p.ref)}</b></div>
    <div class="rline"><span>Sent</span><b>${$(p.ts)}</b></div>
    <div class="rline"><span>Plan ends now</span><b>${p.expires ? $(p.expires) : "—"}</b></div>
    ${pl ? `<div class="rline"><span>New end date if approved</span><b>${$(from + pl.days * 864e5)}</b></div>` : ""}
    <div class="rline rtotal"><span>Amount</span><span>${M(p.amt)}</span></div>
  </div>
  <p class="notice" style="margin-top:14px">Open Kahera's ${kPayName[p.method] || "GCash"} and find this reference number and amount before approving.</p>
  <p class="err" id="err"></p>
  <button class="btn primary lg block" style="margin-top:14px" data-act="adPayOk" data-id="${p.id}" id="payok">Approve and extend plan</button>
  <div class="field" style="margin-top:18px"><label for="rej-note">Or reject it. Reason the owner will see</label><input class="input" id="rej-note" maxlength="200" placeholder="e.g. No payment with this reference number"></div>
  <button class="btn block danger" style="margin-top:10px" data-act="adPayNo" data-id="${p.id}" id="payno">Reject payment</button>`);
    }
    // Date with time, e.g. "Dec 13, 2026, 3:40 PM".
    function kAgWhen(ts) {
      return new Date(ts).toLocaleString("en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
    }
    // An agent's store: plan (Monthly / Yearly / Free trial) and where it stands.
    function kAgPlan(x) {
      const st = { plan: H[x.plan] ? x.plan : "trial", expires: x.expires || 0 },
        k = ea(st);
      return `${Pt(st)}${x.expires && k !== "expired" ? `<span class="sm">${k === "trial" ? "Trial ends" : "Paid until"} ${$(x.expires)}</span>` : x.expires ? `<span class="sm">Ended ${$(x.expires)}</span>` : ""}`;
    }
    function kAgStoreList(L) {
      return L.length
        ? `<div class="list">${L.map(
            (x) =>
              `<div class="li" style="align-items:flex-start"><div><b>${h(x.name)}</b><div class="sm"><span class="mono">${h(x.code)}</span>${x.city ? " \xB7 " + h(x.city) : ""} \xB7 ${x.paidCount ? `${x.paidCount} payment${x.paidCount > 1 ? "s" : ""}` : "not paid yet"}</div><div style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">${kAgPlan(x)}</div></div><div class="r" style="text-align:right"><b class="num">${M(x.earned)}</b>${x.earned > 0 ? `<span class="sm" style="display:block">${x.owed > 0 ? `${M(x.owed)} not paid out yet` : "all paid out"}</span>` : ""}</div></div>`,
          ).join("")}</div>`
        : `<p class="hint">No stores yet.</p>`;
    }
    function kAgSummary(a) {
      const paying = a.stores.filter((x) => x.paidCount > 0).length;
      return `<div class="summary" style="margin-top:16px">
    <div class="rline"><span>Stores</span><b>${a.stores.length} <span class="sm" style="display:inline">(${paying} paying)</span></b></div>
    <div class="rline"><span>Earned in all</span><b class="num">${M(a.earned)}</b></div>
    <div class="rline"><span>Paid out</span><b class="num">${M(a.paidOut || 0)}</b></div>
    <div class="rline rtotal"><span>Owed now</span><span>${M(a.owed)}</span></div>
  </div>`;
    }
    // Admin: withdrawal requests from agents, oldest first, with the send-by time.
    function kAdWithdrawals(L) {
      const W = L.filter((a) => a.withdrawal).sort((x, y) => x.withdrawal.ts - y.withdrawal.ts);
      if (!W.length) return "";
      return `<div class="kag-callout" style="margin-top:16px"><b>Withdrawal requests (${W.length})</b>
    <div class="list" style="margin-top:8px">${W.map((a) => {
      const due = a.withdrawal.ts + 48 * 36e5,
        late = Date.now() > due;
      return `<div class="li"><div><b>${h(a.name)}</b> <span class="sm mono" style="display:inline">${h(a.code)}</span><div class="sm">Asked ${kAgWhen(a.withdrawal.ts)} \xB7 <span style="color:${late ? "var(--sili)" : "inherit"}">${late ? "Late: was due" : "Send by"} ${kAgWhen(due)}</span> \xB7 GCash ${h(a.payout || a.phone || "\u2014")}</div></div><div style="display:flex;gap:10px;align-items:center"><b class="num">${M(a.owed)}</b><button class="btn sm primary" data-act="adAgentPay" data-id="${a.id}">Pay</button></div></div>`;
    }).join("")}</div></div>`;
    }
    // Become an agent: account and email code (shared with store sign-up), then this form.
    const kAgSteps = (on) =>
      `<ol class="steps">${["Account", "Verify email", "Agent details", "Done"].map((i, n) => `<li class="${n === on ? "on" : n < on ? "done" : ""}">${i}</li>`).join("")}</ol>`;
    const kAgLink = (code) => `https://kahera.co/?ref=${code}&src=agent`;
    function kAgentApplyView() {
      const g = s.agentMe,
        a = s.ag || (s.ag = { name: (s.me && s.me.full_name) || "", payout: "", city: "" });
      const body = g
        ? `${kAgSteps(3)}<h1>You're a Kahera agent</h1><p class="sub">Give your code or link to every store you sign up, so it counts as yours.</p>
    <div class="codebox"><div class="label">Your agent code</div><div class="code">${h(g.code)}</div></div>
    <div class="field" style="margin-top:16px"><label for="ref-link">Your sign-up link</label><div class="kref-row kag-link"><input class="input mono" id="ref-link" value="${h(kAgLink(g.code))}" readonly><button class="btn" data-act="refCopy">Copy link</button></div></div>
    <p class="notice">Next: read the 4 short lessons, then practise on the demo store before your first visit.</p>
    <div class="actions kag-acts"><button class="btn ghost" data-act="myStores">Open my agent page</button><a class="btn primary lg" href="/agent-guide.html">Read the agent guide${wa()}</a></div>`
        : `${kAgSteps(2)}<h1>Become a Kahera agent</h1><p class="sub">Your agent code is ready right after this. No joining fee.</p>
    <div class="stack" data-enter="agentApply">
      <div class="field"><label for="aa-name">Your full name</label><input class="input" id="aa-name" value="${h(a.name)}" autocomplete="name" maxlength="120" placeholder="Full name" data-autofocus></div>
      <div class="field"><label for="aa-pay">Your GCash number</label><div class="prefix"><span>+63</span><input class="input" id="aa-pay" inputmode="numeric" value="${h(a.payout)}" placeholder="917 123 4567"></div><p class="hint" style="margin:4px 0 0">We send your earnings here. Check it carefully.</p></div>
      <div class="field"><label for="aa-city">City or municipality</label><input class="input" id="aa-city" value="${h(a.city)}" maxlength="120" placeholder="e.g. Marikina"></div>
      <p class="kag-callout" style="margin:0">You earn \u20b1100 when a store you signed up makes its first monthly payment (\u20b1249), or \u20b1996 if it pays yearly. Nothing is earned during its free trial.</p>
      <p class="err" id="err"></p>
    </div>
    <div class="actions kag-acts"><button class="btn ghost" data-act="myStores">Cancel</button><button class="btn primary lg" data-act="agentApply">Get my agent code${wa()}</button></div>`;
      return `<div class="authwrap"><div class="aura" aria-hidden="true"></div>${kTop('<button class="btn ghost" data-act="signout">Sign out</button>')}<div class="authcard">${body}</div></div>`;
    }
    // Agent's own card on "Your stores": balance and Withdraw.
    function kAgentCard() {
      const g = s.agentMe;
      if (!g) return "";
      const w = g.withdrawal;
      return `<section class="summary" style="margin:0 0 18px">
    <p class="eyebrow" style="margin:0 0 6px">Kahera agent \xB7 <span class="mono">${h(g.code)}</span></p>
    <div class="rline"><span>Your stores</span><b>${g.stores.length} <span class="sm" style="display:inline">(${g.stores.filter((x) => x.paidCount > 0).length} paying)</span></b></div>
    <div class="rline"><span>Earned in all</span><b class="num">${M(g.earned)}</b></div>
    <div class="rline rtotal"><span>Ready to withdraw</span><span>${M(g.owed)}</span></div>
    ${
      w
        ? `<p class="kag-callout" style="margin:12px 0 0">You asked for ${M(w.amt)} on ${kAgWhen(w.ts)}. Kahera sends it to your GCash ${h(g.payout || "")} within 24 to 48 hours, by ${kAgWhen(w.ts + 48 * 36e5)}.</p>`
        : g.owed > 0
          ? `<button class="btn primary block" style="margin-top:12px" data-act="agWithdraw">Withdraw ${M(g.owed)} to GCash</button>`
          : `<p class="hint" style="margin:10px 0 0">You can withdraw once a store you signed up pays for a plan.</p>`
    }
    <p class="err" id="agerr"></p>
    <div class="kag-tiles">
      <button class="kag-tile" data-act="agDetails"><span class="kag-tile-i">${c("store", 18)}</span><span class="kag-tile-t"><b>My stores</b><small>${g.stores.length} store${g.stores.length === 1 ? "" : "s"} \xB7 ${g.payouts.length ? `last payout ${M(g.payouts[0].amt)}` : "no payouts yet"}</small></span>${c("chev", 16)}</button>
      <a class="kag-tile" href="/agent-guide.html" target="_blank" rel="noopener"><span class="kag-tile-i">${c("help", 18)}</span><span class="kag-tile-t"><b>Agent guide</b><small>4 short lessons \xB7 English & Tagalog</small></span>${c("chev", 16)}</a>
    </div>
  </section>`;
    }
    function kAgentModal() {
      const g = s.agentMe;
      if (!g) return;
      const link = kAgLink(g.code);
      sa(`<h3>Your agent earnings</h3><p class="sub">Agent code <b class="mono">${h(g.code)}</b></p>
  <div class="field"><label for="agm-link">Your sign-up link (stores that join with it are yours)</label><input class="input mono" id="agm-link" value="${h(link)}" readonly></div>
  ${kAgSummary(g)}
  <p class="hint" style="margin-top:10px">\u20b1100 when a store first pays Monthly (\u20b1996 if Yearly), then 20% of each payment through the store's 2nd year, then 10% from its 3rd year on.</p>
  <h4 style="margin:18px 0 8px">Stores (${g.stores.length})</h4>${kAgStoreList(g.stores)}
  <h4 style="margin:18px 0 8px">Payouts</h4>${
    g.payouts.length
      ? `<div class="list">${g.payouts.map((p) => `<div class="li"><div><b class="num">${M(p.amt)}</b><div class="sm">${$(p.ts)}${p.ref ? ` \xB7 ref <span class="mono">${h(p.ref)}</span>` : ""}</div></div></div>`).join("")}</div>`
      : `<p class="hint">No payouts yet.</p>`
  }`);
    }
    // Admin: sales agents, their stores and what Kahera owes them.
    function kAdAgents() {
      const L = s.adAgents || [],
        owed = L.reduce((t, a) => t + a.owed, 0);
      const add = `<button class="btn sm primary" data-act="adAgent" data-id="">${c("plus", 16)}<span>Add agent</span></button>`;
      const head = `<section class="panel kad">${kAdHead("users", "Sales agents", "They sign up stores and earn from each plan payment.", L.length, L.length ? add : "")}
    <p class="kad-lbl">What an agent earns per store</p>
    <ol class="kad-rates">
      <li><b class="num">\u20b1100</b><span>First sale</span><small>\u20b1996 if Yearly</small></li>
      <li><b class="num">20%</b><span>Every payment after</span><small>Through the store's 2nd year</small></li>
      <li><b class="num">10%</b><span>Every payment</span><small>From the store's 3rd year on</small></li>
    </ol>
    <p class="kad-note">${c("clock", 16)}<span>Agents ask for their money from their Kahera page. Send it by GCash within 24 to 48 hours.</span></p>`;
      if (!L.length) return head + `<div class="kad-empty"><span class="kad-ei">${c("user", 20)}</span><div><b>No agents yet</b><p>Add one to get their AG- code and sign-up link.</p></div>${add}</div></section>`;
      return `${head}
    ${kAdWithdrawals(L)}
    ${owed > 0 ? `<p class="kad-owed"><span>Owed to agents now</span><b class="num">${M(owed)}</b></p>` : ""}
    <div class="tablewrap kad-table kad-agt"><table><thead><tr><th>Agent</th><th>Stores</th><th class="r">Owed now</th><th class="r hide-m">Earned in all</th><th class="r"></th></tr></thead><tbody>
    ${L.map((a) => {
      const paying = a.stores.filter((x) => x.paidCount > 0).length;
      return `<tr style="${a.active ? "" : "opacity:.55"}"><td><div class="pcell"><span class="avatar av-sm hide-m">${h(UA(a.name))}</span><div><b>${h(a.name)}</b><span class="sm mono">${h(a.code)}${a.active ? "" : " \xB7 <span>inactive</span>"}</span></div></div></td>
      <td class="num">${a.stores.length}<span class="sm">${paying} paying</span></td>
      <td class="r num"><b>${M(a.owed)}</b>${a.withdrawal ? '<span class="sm" style="color:var(--warn)">Asked to withdraw</span>' : ""}</td>
      <td class="r num hide-m">${M(a.earned)}</td>
      <td class="r nw">${a.owed > 0 ? `<button class="btn sm primary" data-act="adAgentPay" data-id="${a.id}">Pay</button> ` : ""}<button class="btn sm" data-act="adAgent" data-id="${a.id}">Open</button></td></tr>`;
    }).join("")}</tbody></table></div></section>`;
    }
    function kAdAgentModal(id) {
      const a = (s.adAgents || []).find((x) => x.id === id) || { id: "", name: "", phone: "", payout: "", note: "", active: !0, stores: [] },
        link = a.code ? `https://kahera.co/?ref=${a.code}&src=agent` : "";
      sa(`<h3>${a.id ? h(a.name) : "Add agent"}</h3>${a.code ? `<p class="sub">Agent code <b class="mono">${h(a.code)}</b></p>` : `<p class="sub">Kahera makes their AG- code when you save.</p>`}
  ${link ? `<div class="field"><label for="ag-link">Their sign-up link (put it in their flyer QR)</label><input class="input mono" id="ag-link" value="${h(link)}" readonly></div>` : ""}
  ${link ? `<div class="field"><label for="ag-guide">Agent guide to send them</label><input class="input mono" id="ag-guide" value="https://kahera.co/agent-guide.html" readonly></div>` : ""}
  <div class="stack" data-enter="adAgentSave">
    <div class="field"><label for="ag-name">Name</label><input class="input" id="ag-name" value="${h(a.name)}" maxlength="120" data-autofocus></div>
    <div class="field"><label for="ag-email">Email <span class="hint">(they sign in with it to see earnings and withdraw)</span></label><input class="input" id="ag-email" type="email" inputmode="email" autocomplete="off" value="${h(a.email || "")}" placeholder="maria@gmail.com"></div>
    <div class="row2"><div class="field"><label for="ag-phone">Mobile number</label><input class="input" id="ag-phone" inputmode="tel" value="${h(a.phone)}" placeholder="0917 123 4567"></div>
    <div class="field"><label for="ag-pay">GCash number for commissions</label><input class="input" id="ag-pay" inputmode="tel" value="${h(a.payout)}" placeholder="0917 123 4567"></div></div>
    <div class="field"><label for="ag-note">Note <span class="hint">(optional)</span></label><input class="input" id="ag-note" value="${h(a.note)}" maxlength="300" placeholder="e.g. Covers Marikina"></div>
    ${a.id ? `<label class="li" style="cursor:pointer"><span>Active (new stores can use the code and commissions are earned)</span><input type="checkbox" id="ag-active" ${a.active ? "checked" : ""}></label>` : ""}
    <p class="err" id="err"></p>
    <button class="btn primary lg block" data-act="adAgentSave" data-id="${a.id}" id="agsave">${a.id ? "Save changes" : "Add agent"}</button>
  </div>
  ${a.id ? `${kAgSummary(a)}<h4 style="margin:18px 0 8px">Stores (${a.stores.length})</h4>${kAgStoreList(a.stores)}${a.lastPayout ? `<p class="hint" style="margin-top:10px">Last paid ${M(a.lastPayout.amt)} on ${$(a.lastPayout.ts)}${a.lastPayout.ref ? ` (ref ${h(a.lastPayout.ref)})` : ""}.</p>` : ""}` : ""}`);
    }
    function kAdAgentPayModal(id) {
      const a = (s.adAgents || []).find((x) => x.id === id);
      if (!a) return;
      sa(`<h3>Pay ${h(a.name)}</h3><p class="sub mono">${h(a.code)}</p>
  ${a.withdrawal ? `<p class="kag-callout" style="margin:0 0 12px">Asked to withdraw ${M(a.withdrawal.amt)} on ${kAgWhen(a.withdrawal.ts)}. Send by <b>${kAgWhen(a.withdrawal.ts + 48 * 36e5)}</b>.</p>` : ""}
  <div class="summary">
    <div class="rline"><span>GCash number</span><b class="num">${h(a.payout || a.phone || "\u2014")}</b></div>
    <div class="rline rtotal"><span>Amount owed</span><span>${M(a.owed)}</span></div>
  </div>
  <p class="notice" style="margin-top:14px">Send ${M(a.owed)} by GCash first, then enter the reference number and mark it as paid.</p>
  <div class="field" style="margin-top:12px"><label for="agp-ref">GCash reference number <span class="hint">(optional)</span></label><input class="input mono" id="agp-ref" inputmode="numeric" maxlength="30" data-autofocus></div>
  <p class="err" id="err"></p>
  <button class="btn primary lg block" style="margin-top:14px" data-act="adAgentPaid" data-id="${a.id}" id="agpaid">Mark ${M(a.owed)} as paid</button>`);
    }
    async function kAdReload() {
      const [st, pend, ag] = await Promise.all([cloud.admin.stores(), cloud.admin.pending(), cloud.admin.agents()]);
      ((s.adStores = st), (s.adPending = pend), (s.adAgents = ag));
    }
    function XA(a, A, t) {
      const e = H[A];
      ((a.expires = Math.max(Date.now(), a.expires) + e.days * 864e5),
        (a.plan = A),
        a.payments.push({
          amt: e.price,
          method: t,
          ref: "REF" + Date.now().toString().slice(-8),
          ts: Date.now(),
          plan: A,
        }),
        J());
    }
    function kt() {
      if (!s.auth) return ((s.afterAuth = "admin"), yt());
      return `<div class="authwrap"><div class="aura" aria-hidden="true"></div><header class="topbar">${ma()}<nav>${ra()}<button class="btn ghost" data-act="go" data-v="landing">Home</button>${la()}</nav></header>
  <div class="authcard"><h1>Platform admin</h1><p class="sub">You're signed in as <b>${h(s.auth.email)}</b>, which is not a Kahera admin account.</p>
  <div class="actions"><button class="btn ghost" data-act="signout">Sign out</button><button class="btn primary" data-act="myStores">My stores</button></div></div></div>`;
    }
    function Dt() {
      const a = kAd(),
        A = a.filter((i) => ["active", "expiring"].includes(ea(i))).length,
        t = a.filter((i) => ea(i) === "trial").length,
        e = a.filter(
          (i) => i.status !== "suspended" && i.expires > Date.now() && i.expires - Date.now() < 7 * 864e5,
        ).length,
        o = a.reduce((i, n) => i + n.payments.reduce((l, d) => l + d.amt, 0), 0);
      return `<header class="adminbar"><div class="brand">${Ka()}<span>Kahera</span><small>Admin</small></div><div class="right">${ra()}${s.auth ? `<button class="btn ghost" data-act="myStores">${c("store", 18)}My stores</button>` : ""}<button class="btn ghost" data-act="signout">${c("out", 18)}Sign out</button>${la()}</div></header>
  <main class="admin-main">
    <header class="mhead"><div><p class="eyebrow">Platform admin</p><h2>Stores</h2><p>Every store registered on Kahera, their plans and payments.</p></div></header>
    <div class="kpis">
      <div class="kpi hl"><span>Payments collected</span><b>${V(o)}</b></div>
      <div class="kpi"><span>Paying stores</span><b>${A}</b></div>
      <div class="kpi"><span>On free trial</span><b>${t}</b></div>
      <div class="kpi"><span>Ending within 7 days</span><b style="${e ? "color:#b07400" : ""}">${e}</b></div>
    </div>
    ${kAdPending()}
    ${kAdAgents()}
    <div class="toolbar">
      <div class="searchbar">${c("search")}<input id="adq" type="search" placeholder="Search store, owner, code or city" value="${h(s.adQ)}" aria-label="Search stores"></div>
      <div class="seg">${[
        ["all", "All"],
        ["paying", "Paying"],
        ["trial", "Trial"],
        ["attention", "Needs attention"],
      ]
        .map(([i, n]) => `<button class="${s.adF === i ? "on" : ""}" data-act="adF" data-f="${i}">${n}</button>`)
        .join("")}</div>
    </div>
    <div class="tablewrap" id="adtable">${Ua()}</div>
  </main>`;
    }
    function Pt(a) {
      const A = ea(a),
        t = Math.ceil((a.expires - Date.now()) / 864e5),
        e = {
          trial: ["warn", [`${Math.max(0, t)} days left`]],
          active: ["ok", ["Active"]],
          expiring: ["warn", [`${Math.max(0, t)} days left`]],
          expired: ["bad", ["Expired"]],
          suspended: ["bad", ["Paused"]],
        },
        [o, i] = e[A];
      return `<b class="pl-name">${H[a.plan].name}</b><span class="sm stt ${o}"><i></i>${i.map((n) => `<span>${n}</span>`).join("<em>\xB7</em>")}</span>`;
    }
    function Tt(a, A, t, e, o) {
      const i = [];
      for (let n = 1; n <= A; n++)
        n === 1 || n === A || Math.abs(n - a) <= 1 ? i.push(n) : i[i.length - 1] !== "\u2026" && i.push("\u2026");
      return `<div class="pager"><span class="pg-info num">Showing ${t + 1}\u2013${t + e} of ${o} stores</span>
    <div class="pg-btns"><button class="pg-b" data-act="adPage" data-p="${a - 1}" ${a <= 1 ? "disabled" : ""} aria-label="Previous page">${c("back", 16)}</button>
    ${i.map((n) => (n === "\u2026" ? '<span class="pg-gap">\u2026</span>' : `<button class="pg-b num ${n === a ? "on" : ""}" data-act="adPage" data-p="${n}" ${n === a ? 'aria-current="page"' : ""}>${n}</button>`)).join("")}
    <button class="pg-b flip" data-act="adPage" data-p="${a + 1}" ${a >= A ? "disabled" : ""} aria-label="Next page">${c("back", 16)}</button></div></div>`;
    }
    function Ua() {
      const a = s.adQ.toLowerCase(),
        A = kAd()
          .filter((n) => {
            const l = ea(n);
            return (
              (s.adF === "all" ||
                (s.adF === "paying" && ["active", "expiring"].includes(l)) ||
                (s.adF === "trial" && l === "trial") ||
                (s.adF === "attention" && ["expiring", "expired", "suspended"].includes(l))) &&
              (!a || [n.name, n.owner, n.code, n.city, n.brgy, n.phone].join(" ").toLowerCase().includes(a))
            );
          })
          .sort((n, l) => l.createdAt - n.createdAt),
        t = 10,
        e = Math.max(1, Math.ceil(A.length / t));
      s.adPage = Math.min(Math.max(1, s.adPage || 1), e);
      const o = (s.adPage - 1) * t,
        i = A.slice(o, o + t);
      return kAd().length
        ? A.length
          ? `<table><thead><tr><th>Store</th><th class="hide-m">Owner</th><th class="hide-m">Location</th><th>Plan</th><th class="hide-m">Ends</th><th class="r hide-m">Sales, 30 days</th><th class="r"></th></tr></thead><tbody>
  ${i
    .map((n) => {
      const l = s.data[n.id];
      let d = 0;
      if (l)
        for (let p = 0; p < 30; p++) {
          const g = j(Date.now() - p * 864e5);
          d += (l.daily[g] || {}).t || 0;
        }
      return `<tr>
    <td><div class="pcell">${Ya(n, "sm")}<div><b>${h(n.name)}</b><span class="sm mono">${n.code}${n.sample ? '<span class="smp">Sample</span>' : ""}</span></div></div></td>
    <td class="hide-m">${h(n.owner)}<span class="sm num">+63 ${h(n.phone)}</span></td>
    <td class="hide-m">${h([n.brgy, n.city].filter(Boolean).join(", ") || "\u2014")}</td>
    <td>${Pt(n)}</td>
    <td class="hide-m num nw">${$(n.expires)}</td>
    <td class="r hide-m">${V(d)}</td>
    <td class="r"><button class="btn sm" data-act="adminManage" data-id="${n.id}">Manage</button></td></tr>`;
    })
    .join("")}</tbody></table>${Tt(s.adPage, e, o, i.length, A.length)}`
          : '<p style="padding:24px;color:var(--ink-3)">No stores match.</p>'
        : `<div class="empty" style="border:0"><h3>No stores yet</h3><p>Stores appear here when owners register.</p></div>`;
    }
    function Rt(a) {
      const A = _(a),
        t = A.status === "suspended",
        e = A.payments.reduce((o, i) => o + i.amt, 0);
      sa(`<div class="mhero">${Ya(A, "lg")}<div><h3>${h(A.name)}</h3><p class="sub" style="margin:0">${eA(A)} <span class="num" style="margin-left:6px">${A.code}</span></p></div></div>
  <div class="summary">
    <div class="rline"><span>Owner</span><b>${h(A.owner)}</b></div>
    <div class="rline"><span>Owner email</span><span>${h(A.ownerEmail || "\u2014")}</span></div>
    <div class="rline"><span>People</span><span class="num">${A.memberCount || 1}</span></div>
    <div class="rline"><span>Mobile</span><span class="num">+63 ${h(A.phone)}</span></div>
    <div class="rline"><span>Location</span><span>${h([A.brgy, A.city].filter(Boolean).join(", ") || "\u2014")}</span></div>
    <div class="rline"><span>Registered</span><span>${$(A.createdAt)}</span></div>
    <div class="rline"><span>Plan ends</span><span>${$(A.expires)}</span></div>
    <div class="rline"><span>Total paid</span><b>${M(e)}</b></div>
    <div class="rline"><span>Came from</span><span>${A.referral && A.referral.code ? `${A.referral.kind === "agent" ? "Agent" : "Store"} ${h(A.referral.name)} <span class="mono">${h(A.referral.code)}</span>` : "\u2014"}${A.referral && A.referral.source ? ` <span class="sm">(${h(A.referral.source)})</span>` : ""}</span></div>
  </div>
  <div class="field" style="margin:-4px 0 14px"><label for="ad-ref">Agent or referral code</label><div style="display:flex;gap:8px"><input class="input mono" id="ad-ref" value="${h((A.referral && A.referral.code) || "")}" placeholder="AG-XXXX or KH-XXXX" autocapitalize="characters" style="flex:1"><button class="btn" data-act="adSetRef" data-id="${A.id}">Save code</button></div><p class="hint" style="margin:4px 0 0">If the owner forgot to enter it. Can't change after a commission or free month was given.</p><p class="err" id="referr"></p></div>
  <div class="stack" style="gap:10px">
    <button class="btn primary block" data-act="adminPay" data-id="${A.id}">Record payment and extend</button>
    <button class="btn block ${t ? "" : "danger"}" data-act="adminSuspend" data-id="${A.id}">${t ? "Turn store back on" : "Pause store"}</button>
  </div>`);
    }
    function Ft() {
      sa(`<h3>Add a store</h3><p class="sub">Register a store on behalf of an owner, for example after they pay you directly.</p>
  <div class="stack" data-enter="adminCreate">
    <div class="field"><label for="n-name">Store name</label><input class="input" id="n-name" data-autofocus></div>
    <div class="row2"><div class="field"><label for="n-owner">Owner's name</label><input class="input" id="n-owner"></div>
    <div class="field"><label for="n-phone">Mobile number</label><div class="prefix"><span>+63</span><input class="input" id="n-phone" inputmode="numeric"></div></div></div>
    <div class="row2"><div class="field"><label for="n-brgy">Barangay</label><input class="input" id="n-brgy"></div>
    <div class="field"><label for="n-city">City or municipality</label><input class="input" id="n-city"></div></div>
    <div class="row2"><div class="field"><label for="n-plan">Plan</label><select class="select" id="n-plan">${Object.values(
      H,
    )
      .map(
        (a) =>
          `<option value="${a.id}" ${a.id === "monthly" ? "selected" : ""}>${a.name}${a.price ? " \u2014 " + V(a.price) : ""}</option>`,
      )
      .join("")}</select></div>
    <div class="field"><label for="n-method">Paid through</label><select class="select" id="n-method"><option value="cash">Cash</option><option value="gcash">GCash</option><option value="bpi">BPI</option><option value="bank">Bank transfer</option></select><span class="hint">Ignored for free trials.</span></div></div>
    <p class="err" id="nerr"></p>
    <button class="btn primary lg block" data-act="adminCreate">Add store</button>
  </div>`);
    }
    function $A() {
      return [
        ["Lucky Me Pancit Canton Original", "Pansit", 18, 14.5, 48, 12, "pack"],
        ["Lucky Me Beef Mami", "Pansit", 15, 12, 36, 12, "pack"],
        ["Nissin Cup Noodles Seafood", "Pansit", 32, 26, 12, 6, "cup"],
        ["Coke Mismo 295ml", "Inumin", 20, 16, 24, 12, "bottle"],
        ["Royal Tru-Orange 1L", "Inumin", 45, 38, 6, 4, "bottle"],
        ["Kopiko Brown 3-in-1", "Kape", 10, 8, 60, 20, "sachet"],
        ["Great Taste White 3-in-1", "Kape", 10, 8, 40, 20, "sachet"],
        ["Bear Brand Swak 33g", "Gatas", 13, 11, 30, 10, "sachet"],
        ["Itlog", "Pangunahin", 9, 7.5, 60, 24, "pc"],
        ["Bigas (kada kilo)", "Pangunahin", 52, 45, 25, 10, "kg"],
        ["Argentina Corned Beef 150g", "De-lata", 42, 36, 18, 6, "can"],
        ["555 Sardines 155g", "De-lata", 26, 22, 24, 8, "can"],
        ["Piattos Cheese 40g", "Sitsirya", 18, 15, 20, 8, "pack"],
        ["SkyFlakes Crackers 25g", "Sitsirya", 8, 6.5, 50, 15, "pack"],
        ["Safeguard sabon", "Panligo", 25, 21, 10, 5, "bar"],
        ["Palmolive shampoo (sachet)", "Panligo", 7, 5.5, 60, 20, "sachet"],
        ["Joy panghugas ng pinggan (sachet)", "Panlinis", 8, 6.5, 40, 12, "sachet"],
        ["Tide sabong pulbos 66g", "Panlinis", 12, 10, 3, 10, "sachet"],
        ["Lollipop", "Kendi", 5, 3.5, 40, 10, "pc"],
        ["Mint na kendi (kada piraso)", "Kendi", 1, 0.6, 200, 50, "pc"],
        ["Tsokolate 25g", "Kendi", 15, 12, 24, 8, "pc"],
        ["Pandesal (10 piraso)", "Tinapay", 30, 24, 10, 3, "pack"],
        ["Toyo 200ml", "Sawsawan", 18, 14, 12, 4, "bottle"],
        ["Suka 385ml", "Sawsawan", 20, 16, 12, 4, "bottle"],
        ["Yelo (tubo)", "Malamig", 5, 2, 30, 10, "pc"],
        ["Kandila (puti)", "Iba pa", 10, 7, 20, 5, "pc"],
        ["Baterya AA (pares)", "Iba pa", 30, 22, 8, 3, "pack"],
      ].map(([A, t, e, o, i, n, l]) => ({ id: oa(), name: A, cat: t, price: e, cost: o, stock: i, low: n, unit: l }));
    }
    async function Nt() {
      const a = iA({
        plan: "trial",
        name: "Tindahan ni Aling Nena",
        owner: "Nena Reyes",
        phone: "9171234567",
        brgy: "San Roque",
        city: "Marikina",
        pin: "1234",
      });
      a.demo = !0;
      const A = s.data[a.id];
      ((A.products = $A()),
        aA(A.products),
        (s.avs[a.id] = ca.AN),
        (a.hasAv = !0),
        Y.save("av_" + a.id, { d: ca.AN }),
        J());
      const t = new Date();
      for (let e = 420; e >= 0; e--) {
        const o = new Date(t.getFullYear(), t.getMonth(), t.getDate() - e),
          i = o.getDay(),
          n = o.getDate();
        let l = 7 + Math.floor(Math.random() * 10);
        ((i === 0 || i === 6) && (l = Math.round(l * 1.3)),
          (n === 15 || n === 30 || n === 31) && (l = Math.round(l * 1.45)),
          (l = Math.round(l * (0.75 + 0.35 * (1 - e / 420)))),
          Math.random() < 0.04 && (l = 0));
        const d = e ? 21 : Math.max(6, Math.min(21, t.getHours()));
        for (let p = 0; p < l; p++) {
          const g = 6 + Math.floor(Math.random() * (d - 6 + 1)),
            r = o.getTime() + g * 36e5 + Math.floor(Math.random() * 36e5);
          if (r > Date.now()) continue;
          const K = [...Array(1 + Math.floor(Math.random() * 3))].map(() => {
              const y = A.products[Math.floor(Math.random() * A.products.length)];
              return { pid: y.id, name: y.name, qty: 1 + Math.floor(Math.random() * 3), price: y.price, cost: y.cost };
            }),
            w = K.reduce((y, L) => y + L.qty * L.price, 0),
            T = K.reduce((y, L) => y + (L.price - L.cost) * L.qty, 0),
            Q = [20, 50, 100, 200, 500].find((y) => y >= w) || Math.ceil(w);
          A.sales.push({ id: oa(), ts: r, items: K, total: w, cash: Q, change: Q - w });
          const B = j(r),
            k = A.daily[B] || (A.daily[B] = { t: 0, p: 0, n: 0 });
          ((k.t += w), (k.p += T), k.n++);
        }
      }
      return (A.sales.sort((e, o) => o.ts - e.ts), A.sales.length > 400 && (A.sales.length = 400), ta(a.id), a);
    }
    async function Ba(a, A) {
      (await xA(a), await JA(a), kLoadQr(_(a)));
      const t = _(a);
      (sA({ role: "store", storeId: a, admin: !!A }),
        ut(t.code),
        (s.cart = []),
        (s.cash = ""),
        (s.q = ""),
        (s.cat = "All"),
        (s.cartOpen = !1),
        (s.rs = { items: [], supplier: "" }),
        (s.tab = "sell"),
        (s.view = ["expired", "suspended"].includes(ea(t)) ? "blocked" : "store"),
        aa(),
        D(),
        window.scrollTo(0, 0));
    }
    function Yt() {
      if (s.platform.seededSamples) return !1;
      const a = [
          ["Tindahan ni Aling Rosa", "Rosa Mendoza"],
          ["Sari-Sari ni Mang Lito", "Lito Ramos"],
          ["JM Mini Mart", "Jose Mari Santos"],
          ["Tindahan ng Bayan", "Corazon Villanueva"],
          ["Bebeng Store", "Bebeng Castillo"],
          ["Kuya Jun Sari-Sari", "Junel Bautista"],
          ["Nanay Fe Store", "Felicidad Navarro"],
          ["Dela Cruz Grocery", "Ramon dela Cruz"],
          ["Tindahan sa Kanto", "Arnel Pascual"],
          ["Lola Iska Store", "Francisca Aquino"],
          ["RJ Sari-Sari", "Rodel Jimenez"],
          ["Ate Joy Mini Store", "Joy Salazar"],
          ["Mabuhay Store", "Danilo Reyes"],
          ["Tatay Ben Store", "Benjamin Cruz"],
          ["Malou Sari-Sari", "Maria Lourdes Tan"],
          ["Kapitbahay Store", "Edwin Manalo"],
          ["Tindahan ni Inday", "Inday Fernandez"],
          ["Gemma Mini Mart", "Gemma Soriano"],
          ["Bahay Kubo Store", "Ricardo Mercado"],
          ["Tita Baby Store", "Baby Garcia"],
          ["Sto. Ni\xF1o Sari-Sari", "Lourdes Domingo"],
          ["Pinoy Tindahan", "Marlon Agustin"],
          ["Kuya Nonoy Store", "Nonoy Valdez"],
          ["Ellen Grocery", "Ellen Ocampo"],
          ["Masagana Store", "Teresita Lim"],
          ["Ka Pedring Store", "Pedro Alcantara"],
          ["Liza Mini Store", "Liza Robles"],
          ["Bagong Pag-asa Store", "Antonio Rivera"],
        ],
        A = [
          ["San Roque", "Marikina"],
          ["Malanday", "Marikina"],
          ["Pinagbuhatan", "Pasig"],
          ["Kapitolyo", "Pasig"],
          ["Bagong Silang", "Caloocan"],
          ["Commonwealth", "Quezon City"],
          ["Batasan Hills", "Quezon City"],
          ["Tondo", "Manila"],
          ["Sampaloc", "Manila"],
          ["Poblacion", "Makati"],
          ["Tambo", "Para\xF1aque"],
          ["Pamplona", "Las Pi\xF1as"],
          ["Putatan", "Muntinlupa"],
          ["Malinta", "Valenzuela"],
          ["Tangos", "Navotas"],
          ["Lahug", "Cebu City"],
          ["Mabolo", "Cebu City"],
          ["Talamban", "Cebu City"],
          ["Matina", "Davao City"],
          ["Buhangin", "Davao City"],
          ["Jaro", "Iloilo City"],
          ["Mandurriao", "Iloilo City"],
          ["Poblacion", "Baguio City"],
          ["San Fernando", "Pampanga"],
          ["Dasmari\xF1as", "Cavite"],
          ["Calamba", "Laguna"],
          ["Antipolo", "Rizal"],
          ["Lipa", "Batangas"],
        ],
        t = Date.now();
      let e = 97;
      const o = () => ((e = (e * 1664525 + 1013904223) >>> 0), e / 4294967296);
      return (
        a.forEach(([i, n], l) => {
          const d = l % 9 === 4 ? "trial" : l % 5 === 0 ? "yearly" : l % 7 === 3 ? "trial" : "monthly",
            p = H[d],
            g = t - Math.round((20 + o() * 340) * 864e5);
          let r = t + Math.round(o() * p.days * 864e5);
          (l % 8 === 2 && (r = t - Math.round((1 + o() * 20) * 864e5)),
            l % 10 === 6 && (r = t + Math.round((1 + o() * 3) * 864e5)));
          const K = {
            id: "smp" + l + oa(),
            code: EA(),
            name: i,
            owner: n,
            phone: "9" + String(17e7 + Math.floor(o() * 29999999)),
            brgy: A[l][0],
            city: A[l][1],
            pin: "0000",
            plan: d,
            status: l % 11 === 9 ? "suspended" : "active",
            createdAt: g,
            expires: r,
            payments: [],
            sample: !0,
            avGv: l % 3,
          };
          if (p.price) {
            const Q = Math.max(1, Math.round((t - g) / (p.days * 864e5)));
            for (let B = 0; B < Math.min(Q, 6); B++)
              K.payments.push({
                amt: p.price,
                method: ["gcash", "bpi", "card", "gcash"][B % 4],
                ref: "REF" + (1e7 + Math.floor(o() * 89999999)),
                ts: g + B * p.days * 864e5,
                plan: d,
              });
          }
          const w = {},
            T = 400 + o() * 1600;
          for (let Q = 0; Q < 35; Q++) {
            if (K.status === "suspended" || (r < t && Q < Math.round((t - r) / 864e5)) || o() < 0.06) continue;
            const B = Math.round(T * (0.6 + o() * 0.8));
            w[j(t - Q * 864e5)] = { t: B, p: Math.round(B * 0.17), n: Math.max(1, Math.round(B / 70)) };
          }
          (s.platform.stores.push(K), (s.data[K.id] = { products: [], sales: [], restocks: [], daily: w }), ta(K.id));
        }),
        (s.platform.seededSamples = !0),
        (s.platform.prunedOne = !0),
        J(),
        !0
      );
    }
    function Gt() {
      const a = s.platform.stores.filter((A) => A.sample);
      return (
        a.forEach((A) => {
          (Y.save("s_" + A.id, { products: [], sales: [], restocks: [], daily: {} }), delete s.data[A.id]);
        }),
        (s.platform.stores = s.platform.stores.filter((A) => !A.sample)),
        J(),
        a.length
      );
    }
    async function qa() {
      if (!s.auth || !s.isAdmin) return ((s.afterAuth = "admin"), (s.view = "adminLogin"), D());
      (sA({ role: "admin" }), (s.view = "admin"), D());
      try {
        (await kAdReload(), s.adStores.forEach((x) => x.hasAv && kLoadLogo(x)));
      } catch (e) {
        N(e.message);
      }
      s.view === "admin" && D();
    }
    function ua() {
      if (s.view !== "store") return D();
      const a = m("#tab");
      a ? (a.innerHTML = TA()) : D();
      const A = document.querySelectorAll(".nav .badge"),
        t = va();
      document.querySelectorAll('[data-t="products"]').forEach((e) => {
        const o = e.querySelector(".badge");
        o
          ? t
            ? (o.textContent = t)
            : o.remove()
          : t && e.closest(".side") && e.insertAdjacentHTML("beforeend", `<span class="badge num">${t}</span>`);
      });
    }
    // ================================================================
    // PHASE 03: offline data layer and sync (src/sync.js).
    // Cloud stores read and write a local IndexedDB copy; every change is
    // queued and pushed when there is signal. Demo stores stay local.
    // ================================================================
    async function kRpc(fn, args) {
      const { data, error } = await cloud.supabase.rpc(fn, args);
      if (error) {
        const k = String(error.message || "").match(/kahera:([a-z_]+):/);
        const e = Object.assign(new Error(error.message), { code: (k && k[1]) || error.code });
        ["not_authenticated", "PGRST301"].includes(e.code) && kSessionEnded();
        throw e;
      }
      return data;
    }
    const kSync = cloud.configured ? createSync({ rpc: kRpc, realtime: cloud.supabase }) : null;
    let kSig = "",
      kSignOutAnyway = !1;
    const kSigOf = (d) =>
      JSON.stringify([d.products, d.sales.slice(0, 50), d.restocks.slice(0, 20), d.customers, d.credit.slice(0, 50), d.expenses.slice(0, 60), d.expCats, d.suppliers]);
    const kOn = () => {
      const st = z();
      return !!(st && st.cloud && kSync && kSync.storeId === st.id);
    };
    function kOpSale(n) {
      kOn() &&
        kSync.enqueue(
          "sale.record",
          {
            client_txn_id: newId(),
            id: n.id,
            occurred_at: new Date(n.ts).toISOString(),
            items: n.items.map((i) => ({ product_id: i.pid, name: i.name, qty: i.qty, unit_price_centavos: kC(i.price) })),
            ...(n.pay === "utang"
              ? { customer_id: n.cid, payments: [{ method: "credit", amount_centavos: kC(n.total) }] }
              : n.pay && n.pay !== "cash"
                ? { payments: [{ method: n.pay, amount_centavos: kC(n.total), ...(n.ref ? { reference: n.ref } : {}) }] }
                : { cash_tendered_centavos: kC(n.cash) }),
          },
          n,
        );
    }
    function kOpProduct(i, prev) {
      if (!kOn()) return;
      kSync.setExtras(i.id, { gv: i.gv || 0, imgOff: !!i.imgOff, hasImg: !!i.hasImg, noSample: !!i.noSample });
      const category_id = kSync.categoryId(i.cat);
      if (!prev)
        return kSync.enqueue(
          "product.create",
          {
            id: i.id,
            name: i.name,
            category_id,
            unit_code: i.unit || "pc",
            price_centavos: kC(i.price),
            cost_centavos: kC(i.cost),
            low_stock_qty: i.low ?? 5,
            opening_qty: Math.max(0, i.stock || 0),
          },
          { ...i, created: i.created || Date.now(), upd: i.upd || Date.now() },
        );
      if (["name", "cat", "unit", "price", "cost", "low"].some((k) => (prev[k] ?? "") !== (i[k] ?? ""))) {
        const unit_id = kSync.unitId(i.unit);
        kSync.enqueue(
          "product.update",
          {
            id: i.id,
            name: i.name,
            category_id,
            ...(unit_id ? { unit_id } : {}),
            price_centavos: kC(i.price),
            cost_centavos: kC(i.cost),
            low_stock_qty: i.low ?? 5,
          },
          { name: i.name, cat: i.cat, unit: i.unit, price: i.price, cost: i.cost || 0, low: i.low, upd: i.upd || Date.now() },
        );
      }
      const d = (i.stock || 0) - (prev.stock || 0);
      d && kSync.enqueue("stock.adjust", { client_txn_id: newId(), product_id: i.id, qty_delta: d, reason: "adjustment" });
    }
    function kOpDelete(t) {
      kOn() && kSync.enqueue("product.update", { id: t.id, archived: !0 });
    }
    function kOpRestock(r) {
      kOn() &&
        kSync.enqueue(
          "purchase.record",
          {
            client_txn_id: newId(),
            supplier_name: r.supplier || null,
            ...(r.sid && r.sidSynced ? { supplier_id: r.sid } : {}),
            ...(r.from ? { paid_from: r.from } : {}),
            occurred_at: new Date(r.ts).toISOString(),
            items: r.items.map((i) => ({ product_id: i.pid, qty: i.qty, unit_cost_centavos: kC(i.cost) })),
          },
          r,
        );
    }
    function kSyncInner() {
      const x = kSync && kSync.status();
      if (!x) return "";
      const n = x.pending;
      return x.rejected.length
        ? `<button class="pill bad" data-act="syncIssues" style="cursor:pointer;border:0"><span class="dot"></span>${x.rejected.length} ${x.rejected.length === 1 ? "change" : "changes"} not saved</button>`
        : !x.online
          ? `<span class="pill warn" title="Sales are kept on this phone and sent when you're back online."><span class="dot"></span>${n ? `Saved on this phone · ${n} to sync` : "Offline"}</span>`
          : n || x.syncing
            ? `<span class="pill warn"><span class="dot"></span>${n ? `Syncing ${n}…` : "Syncing…"}</span>`
            : x.error
              ? `<span class="pill warn" title="Kahera will try again shortly."><span class="dot"></span>Not synced yet</span>`
              : `<span class="pill ok" title="Everything on this phone is saved to your account."><span class="dot"></span>Synced</span>`;
    }
    const kSyncPill = () => `<span id="ksync">${kSyncInner()}</span>`;
    function kPaintSync() {
      const e = m("#ksync");
      e && ((e.innerHTML = kSyncInner()), _A(e));
    }
    const kRejWhy = {
      forbidden: "Your role in this store can't do this.",
      product_not_found: "A product in it was deleted.",
      not_found: "The product was deleted.",
      subscription_expired: "This store's plan has ended.",
      store_suspended: "This store is paused.",
      bad_timestamp: "It is more than 60 days old.",
      session_open: "Another phone already opened the drawer.",
      already_refunded: "The sale was already refunded.",
      over_refund: "That is more than what was sold.",
      credit_balance_too_low: "The customer's utang is smaller than the refund.",
      sale_not_found: "The sale is not on the server.",
      no_open_session: "The drawer was already closed.",
    };
    function kRejWhat(o) {
      const u = o.ui || {};
      return o.type === "sale.record"
        ? `Sale of ${M(u.total || 0)}`
        : o.type === "refund.record"
          ? `Refund of ${M(u.amount || 0)}`
          : o.type === "purchase.record"
          ? "Restock"
          : o.type.startsWith("product.")
            ? `Product: ${(u && u.name) || o.payload.name || ""}`.replace(/: $/, "")
            : o.type === "stock.adjust"
              ? "Stock change"
              : o.type.startsWith("cash")
                ? "Cash drawer"
                : "Other change";
    }
    function kSyncIssues() {
      const x = kSync.status();
      sa(`<h3>Changes not saved</h3><p class="sub">The server didn't accept these. They are no longer counted on this phone.</p>
  <div class="list" style="margin:14px 0">${x.rejected
    .map((o) => `<div class="li"><div><b>${h(kRejWhat(o))}</b><div class="sm">${h(kRejWhy[o.error && o.error.code] || "The server couldn't accept it.")}</div></div></div>`)
    .join("")}</div>
  <button class="btn primary lg block" data-act="syncDismiss" data-autofocus>OK</button>`);
    }
    kSync &&
      kSync.on((ev) => {
        if (ev.type === "rejected") N("A change could not be saved. Tap the red notice to see why.");
        const st = z();
        if (ev.type === "change" && st && st.cloud && kSync.storeId === st.id && s.data[st.id]) {
          const d = kSync.build(j),
            sig = kSigOf(d);
          sig !== kSig && ((kSig = sig), (s.data[st.id] = d), aA(d.products), kRedraw());
        }
        (kPaintSync(), kPaintDrawer());
      });
    // Show synced data without disturbing someone who is typing or has a dialog open.
    let kRedrawLater = !1;
    function kRedraw() {
      if (s.view !== "store" || m("#modal").classList.contains("open")) return void (kRedrawLater = !0);
      if (kQuiet()) return ((kRedrawLater = !1), D());
      const g = m("#grid");
      (s.tab === "sell" && g && ((g.innerHTML = Qa()), _A(g)), (kRedrawLater = !0));
    }
    document.addEventListener("focusout", () =>
      setTimeout(() => kRedrawLater && s.view === "store" && kQuiet() && !m("#modal").classList.contains("open") && ((kRedrawLater = !1), D()), 0),
    );
    // Products saved on this phone before accounts existed (PIN stores) can be
    // copied into a store the user owns. Past sales stay on this phone.
    let kLegacy = [];
    async function kFindLegacy() {
      kLegacy = [];
      for (const st of s.platform.stores.filter((x) => !x.cloud && !x.demo && !x.importedTo && !(x.name === "Tindahan ni Aling Nena" && x.pin === "1234"))) {
        const d = await Y.get("s_" + st.id).catch(() => null);
        d && d.products && d.products.length && kLegacy.push({ id: st.id, name: st.name, n: d.products.length });
      }
    }
    function kLegacyView(owned) {
      return kLegacy.length && owned.length
        ? kLegacy
            .map(
              (l) => `<div class="notice" style="margin:0 0 14px"><b>${h(l.name)}</b> <span>has ${l.n} ${l.n === 1 ? "product" : "products"} saved on this phone from before accounts.</span>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${
    owned.length > 1
      ? `<select class="select" id="imp-${l.id}" aria-label="Copy into">${owned.map((o) => `<option value="${o.id}">${h(o.name)}</option>`).join("")}</select>`
      : ""
  }<button class="btn sm primary" data-act="kImport" data-id="${l.id}">${owned.length > 1 ? "Copy products" : `Copy into ${h(owned[0].name)}`}</button><button class="btn sm ghost" data-act="kImportSkip" data-id="${l.id}">Not now</button></div>
  <p class="sm" style="margin:8px 0 0;color:var(--ink-3)">Past sales stay on this phone only.</p></div>`,
            )
            .join("")
        : "";
    }
    async function kImport(b) {
      const lid = b.dataset.id,
        legacy = s.platform.stores.find((x) => x.id === lid),
        sel = m("#imp-" + lid),
        target = (sel && sel.value) || (s.platform.stores.find((x) => x.cloud && x.role === "owner") || {}).id;
      if (!legacy || !target) return;
      const d = (await Y.get("s_" + lid)) || { products: [] };
      await Ba(target);
      const A = F(),
        have = new Set(A.products.map((p) => p.name.toLowerCase())),
        list = [];
      for (const p of d.products.filter((x) => x.name && !have.has(x.name.toLowerCase()))) {
        const np = {
          id: newId(),
          name: p.name,
          cat: p.cat || "",
          unit: Wa.includes(p.unit) ? p.unit : "pc",
          price: Number(p.price) || 0,
          cost: Number(p.cost) || 0,
          stock: Math.max(0, Math.round(Number(p.stock) || 0)),
          low: Math.max(0, Math.round(Number(p.low ?? 5))),
          created: Date.now(),
          upd: Date.now(),
          gv: p.gv || 0,
          imgOff: !!p.imgOff,
          noSample: !!p.noSample,
        };
        if (p.hasImg) {
          const img = await Y.get("img_" + p.id).catch(() => null);
          img && img.d && ((s.imgs[np.id] = img.d), (np.hasImg = !0), Y.save("img_" + np.id, { d: img.d }));
        }
        list.push(np);
      }
      ((A.products = A.products.concat(list)), list.forEach((p) => kOpProduct(p, null)), aA(list));
      ((legacy.importedTo = target), J(), (kLegacy = kLegacy.filter((x) => x.id !== lid)), (s.tab = "products"), D());
      N(list.length ? `Copied ${list.length} ${list.length === 1 ? "product" : "products"}. They will sync to your account.` : "These products are already in your store.");
    }
    // ---------------------------------------------------------------- GCash / BPI at the counter (Maya kept only to show older sales)
    // The customer pays the store's own wallet (scan the store's QR). Kahera
    // only records how the sale was paid; no money passes through Kahera.
    const kPayName = { cash: "Cash", gcash: "GCash", maya: "Maya", bpi: "BPI", utang: "Utang" },
      kPayM = () => (kPayName[s.payM] ? s.payM : "cash"),
      kQrOf = (mth, st = z()) => (st && s.qr[st.id] && s.qr[st.id][mth] && s.qr[st.id][mth].d) || null,
      kQrEdit = (st) => !!st && (!st.cloud || st.role === "owner" || st.role === "manager");
    function kPaySeg() {
      const cur = kPayM();
      return `<div class="seg kpay" role="radiogroup" aria-label="Payment">${["cash", "gcash", "bpi", "utang"]
        .map((p) => `<button type="button" role="radio" aria-checked="${p === cur}" class="${p === cur ? "on" : ""}" data-act="payM" data-v="${p}">${kPayName[p]}</button>`)
        .join("")}</div>`;
    }
    function kPayFooter(a) {
      if (kPayM() === "utang") return kUtangFooter(a);
      const p = kPayM(),
        n = kPayName[p],
        q = kQrOf(p);
      return `<div class="tot"><span>Total</span><b>${M(a)}</b></div>
    ${kPaySeg()}
    ${q ? `<button class="btn block" data-act="showQr">${c("image", 16)}Show ${n} QR</button>` : kQrEdit(z()) ? `<p class="hint" style="margin:0">Add your ${n} QR in Settings to show it here.</p>` : ""}
    <div class="field"><label for="pay-ref">${n} reference no. <span class="hint">(optional)</span></label><input class="input num" id="pay-ref" inputmode="${p === "bpi" ? "text" : "numeric"}" autocomplete="off" maxlength="40" value="${h(s.payRef)}" placeholder="From the customer's receipt"></div>
    <button class="btn primary lg block charge" data-act="checkout"><span>Paid with ${n}</span><span class="num">${M(a)}</span></button>`;
    }
    function kShowQr() {
      const p = kPayM(),
        q = kQrOf(p);
      q &&
        sa(`<h3>Scan to pay with ${kPayName[p]}</h3><p class="sub num">Total ${M(Ra())}</p>
  <div class="kqrc kqrc-${p} kqrc-big" style="margin:14px auto"><div class="kqrc-h"><span class="kqrc-dot"></span>${kPayName[p]}</div><img src="${q}" alt="${kPayName[p]} QR"></div>
  <button class="btn primary lg block" data-act="closeModal" data-autofocus>Done</button>`);
    }
    function kPaySplit(list) {
      const by = {};
      list.forEach((x) => (by[x.pay || "cash"] = (by[x.pay || "cash"] || 0) + x.total));
      const keys = Object.keys(by);
      return !keys.length || (keys.length === 1 && keys[0] === "cash")
        ? ""
        : `<p class="hint kpaysplit"><span>Today by payment:</span> ${["cash", "gcash", "bpi", "maya", "utang"]
            .filter((k) => by[k])
            .map((k) => `<span>${kPayName[k]}</span> <b class="num">${M(by[k])}</b>`)
            .join(" \xB7 ")}</p>`;
    }
    function kQrPanel(a) {
      const edit = kQrEdit(a);
      return `<section class="panel"><h3>GCash and BPI</h3><p class="hint" style="margin:-4px 0 14px">Add your store's QR codes. At the counter, tap Show QR so the customer can scan and pay you directly.</p>
    <div class="kqrs">${["gcash", "bpi"]
      .map((p) => {
        const q = kQrOf(p, a),
          n = kPayName[p],
          box = `<span class="kqr">${q ? `<img src="${q}" alt="${n} QR">` : '<span class="hint">No QR yet</span>'}</span>`;
        // Tap the QR to see it full size; an empty box opens the file picker instead.
        const tile = q
          ? `<button type="button" class="kqrc-tap" data-act="qrView" data-m="${p}" aria-label="${n} QR">${box}<span class="kqrc-cap">Tap to enlarge</span></button>`
          : edit
            ? `<label class="kqrc-tap">${box}<span class="kqrc-cap">Tap to upload</span><input type="file" accept="image/*" data-qr="${p}" hidden></label>`
            : `<div class="kqrc-tap">${box}</div>`;
        return `<div class="kqrc kqrc-${p}"><div class="kqrc-h"><span class="kqrc-dot"></span>${n}</div>${tile}${
          edit && q
            ? `<div class="phbtns"><label class="btn sm">${c("image", 16)}Replace<input type="file" accept="image/*" data-qr="${p}" hidden></label><button class="btn sm ghost" data-act="qrRemove" data-m="${p}">Remove</button></div>`
            : ""
        }</div>`;
      })
      .join("")}</div></section>`;
    }
    function kQrView(p) {
      const q = kQrOf(p),
        n = kPayName[p];
      q &&
        sa(`<h3>${n} QR</h3><p class="sub">Your store's QR.</p>
  <div class="kqrc kqrc-${p} kqrc-big" style="margin-top:14px"><div class="kqrc-h"><span class="kqrc-dot"></span>${n}</div>
  <img src="${q}" alt="${n} QR"></div>
  <p class="hint" style="text-align:center;margin:12px 0">Customers scan this to pay you with ${n}.</p>
  <button class="btn primary lg block" data-act="closeModal" data-autofocus>Done</button>`);
    }
    // Keeps the whole QR (no square crop), max 900px.
    function kQrResize(file) {
      return new Promise((res, rej) => {
        if (!file || !/^image\//.test(file.type)) return rej(new Error("type"));
        const u = URL.createObjectURL(file),
          i = new Image();
        i.onload = () => {
          try {
            const k = Math.min(1, 900 / Math.max(i.naturalWidth, i.naturalHeight)),
              cv = document.createElement("canvas");
            ((cv.width = Math.round(i.naturalWidth * k)), (cv.height = Math.round(i.naturalHeight * k)));
            const g = cv.getContext("2d");
            ((g.fillStyle = "#fff"), g.fillRect(0, 0, cv.width, cv.height), g.drawImage(i, 0, 0, cv.width, cv.height), res(cv.toDataURL("image/jpeg", 0.9)));
          } catch (e) {
            rej(e);
          } finally {
            URL.revokeObjectURL(u);
          }
        };
        i.onerror = () => (URL.revokeObjectURL(u), rej(new Error("decode")));
        i.src = u;
      });
    }
    // QR images live in Storage (store-photos/<store>/qr-<method>-<time>.jpg)
    // and are cached on the phone so they show offline.
    async function kLoadQr(st) {
      if (!st) return;
      const cache = (await Y.get("qr_" + st.id)) || {};
      s.qr[st.id] = cache;
      if (!st.cloud || !navigator.onLine) return;
      try {
        const names = (await cloud.payQr.list(st.id)).map((o) => o.name);
        let changed = !1;
        for (const p of ["gcash", "bpi"]) {
          const newest = names.filter((x) => x.startsWith(`qr-${p}-`)).sort().pop();
          if (!newest) {
            cache[p] && (delete cache[p], (changed = !0));
            continue;
          }
          if (cache[p] && cache[p].name === newest) continue;
          ((cache[p] = { name: newest, d: await cloud.payQr.download(st.id, newest) }), (changed = !0));
        }
        changed && (Y.save("qr_" + st.id, cache), kRedraw());
      } catch (e) {
        console.warn(e);
      }
    }
    async function kQrUpload(t) {
      const st = z(),
        p = t.dataset.qr,
        file = t.files && t.files[0];
      if (((t.value = ""), !st || !file || !kQrEdit(st))) return;
      let d;
      try {
        d = await kQrResize(file);
      } catch {
        return N("That photo couldn't be used. Try another one.");
      }
      const cache = s.qr[st.id] || (s.qr[st.id] = {});
      if (st.cloud) {
        if (!navigator.onLine) return N("Connect to the internet to upload a QR.");
        try {
          const name = await cloud.payQr.upload(st.id, p, d);
          ((cache[p] = { name, d }), cloud.payQr.removeOld(st.id, p, name).catch(() => {}));
        } catch (e) {
          return N(e.message);
        }
      } else cache[p] = { name: "local", d };
      (Y.save("qr_" + st.id, cache), D(), N(`${kPayName[p]} QR saved.`));
    }
    async function kQrRemove(p) {
      const st = z();
      if (!st || !kQrEdit(st)) return;
      if (st.cloud) {
        if (!navigator.onLine) return N("Connect to the internet to remove a QR.");
        try {
          await cloud.payQr.removeOld(st.id, p, null);
        } catch (e) {
          return N(e.message);
        }
      }
      const cache = s.qr[st.id] || {};
      (delete cache[p], Y.save("qr_" + st.id, cache), D(), N(`${kPayName[p]} QR removed.`));
    }
    // ---------------------------------------------------------------- Utang (customer credit) and expenses
    const kExpCatsLocal = ["Rent", "Electricity", "Water", "Transport", "Supplies", "Wages", "Others"],
      kFrom = { cash_drawer: "Cash drawer", owner_pocket: "Owner's pocket", gcash: "GCash", bpi: "BPI", maya: "Maya" },
      kMgr = (st = z()) => !!st && (!st.cloud || st.role === "owner" || st.role === "manager");
    function kEnsure(d) {
      if (!d) return d;
      (d.customers || (d.customers = []), d.credit || (d.credit = []), d.expenses || (d.expenses = []), d.refunds || (d.refunds = []), d.suppliers || (d.suppliers = []));
      (d.expCats && d.expCats.length) || (d.expCats = kExpCatsLocal.map((n) => ({ id: n, name: n })));
      return d;
    }
    const kCust = (id) => (F().customers || []).find((x) => x.id === id);
    const kPhone = (v) => {
      const d = String(v || "").replace(/[^\d+]/g, "");
      return d ? (/^\+?\d{7,15}$/.test(d) ? d : null) : "";
    };
    const kWhen = (ts) => new Date(ts).toLocaleDateString(O(), { month: "short", day: "numeric" });
    function kAddCustomer(name, phone = "", notes = "") {
      const d = kEnsure(F()),
        cu = { id: newId(), name: name.trim().slice(0, 120), phone, notes, bal: 0, limit: null, frozen: !1, hasAcct: !1, created: Date.now(), upd: Date.now() };
      (d.customers.push(cu), d.customers.sort((a, b) => a.name.localeCompare(b.name)));
      kOn() && kSync.enqueue("customer.upsert", { id: cu.id, name: cu.name, phone: phone || null, notes: notes || null });
      ta(z().id);
      return cu;
    }
    // --- at the till
    function kUtList() {
      const q = (s.utQ || "").trim().toLowerCase(),
        all = kEnsure(F()).customers,
        hit = (q ? all.filter((x) => x.name.toLowerCase().includes(q)) : all.filter((x) => x.bal > 0)).slice(0, 6),
        exact = q && all.some((x) => x.name.toLowerCase() === q);
      return (
        hit
          .map(
            (x) =>
              `<button type="button" class="kcrow" data-act="utPick" data-id="${x.id}"><b>${h(x.name)}</b><span class="num">${x.bal > 0 ? M(x.bal) : ""}</span></button>`,
          )
          .join("") +
        (q && !exact ? `<button type="button" class="kcrow new" data-act="utNew">${c("plus", 16)}<span>Add "${h(s.utQ.trim())}" as a new customer</span></button>` : "")
      );
    }
    function kUtangFooter(a) {
      const cu = s.utCid && kCust(s.utCid),
        over = cu && cu.limit != null && cu.bal + a > cu.limit + 1e-9;
      return `<div class="tot"><span>Total</span><b>${M(a)}</b></div>
    ${kPaySeg()}
    ${
      cu
        ? `<div class="kcsel"><div><b>${h(cu.name)}</b><small>Utang now <span class="num">${M(cu.bal)}</span>${cu.limit != null ? ` \xB7 limit <span class="num">${M(cu.limit)}</span>` : ""}</small></div><button type="button" class="btn sm ghost" data-act="utPick" data-id="">Pick another</button></div>${over ? `<p class="err" style="margin:0">This goes over ${h(cu.name)}'s utang limit.</p>` : ""}`
        : `<div class="field"><label for="ut-q">Customer</label><input class="input" id="ut-q" placeholder="Search or type a new name" autocomplete="off" value="${h(s.utQ || "")}"></div><div class="kclist" id="utlist">${kUtList()}</div>`
    }
    <button class="btn primary lg block charge" data-act="checkout" ${cu && !over ? "" : "disabled"}><span>Add to utang</span><span class="num">${M(a)}</span></button>`;
    }
    const kFootRefresh = () => {
      const f0 = m("#cartf");
      f0 && (f0.innerHTML = rA());
    };
    // --- Utang tab
    function kUtangView() {
      const d = kEnsure(F()),
        owing = d.customers.filter((x) => x.bal > 0),
        total = owing.reduce((t, x) => t + x.bal, 0),
        mStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime(),
        back = d.credit.filter((x) => x.kind === "payment" && x.ts >= mStart).reduce((t, x) => t + x.amt, 0);
      return `<div class="kpis">
    <div class="kpi"><span>Total utang</span><b class="num">${M(total)}</b></div>
    <div class="kpi"><span>Customers with utang</span><b>${owing.length}</b></div>
    <div class="kpi"><span>Paid back this month</span><b class="num">${M(back)}</b></div>
  </div>
  <section class="panel"><div class="kbar"><div class="searchbar">${c("search")}<input id="cu-q" type="search" placeholder="Search customers" value="${h(s.cuQ || "")}" autocomplete="off" aria-label="Search customers"></div><button class="btn primary" data-act="custAdd">${c("plus", 18)}Add customer</button></div>
  <div class="list" id="culist" style="margin-top:14px">${kCustRows()}</div></section>`;
    }
    function kCustRows() {
      const d = kEnsure(F()),
        q = (s.cuQ || "").trim().toLowerCase(),
        last = {};
      d.credit.forEach((x) => x.cid && !last[x.cid] && (last[x.cid] = x.ts));
      const list = d.customers
        .filter((x) => !q || x.name.toLowerCase().includes(q) || (x.phone || "").includes(q))
        .sort((a, b) => b.bal - a.bal || a.name.localeCompare(b.name));
      return list.length
        ? list
            .map(
              (x) =>
                `<button class="li" style="width:100%;text-align:left" data-act="custOpen" data-id="${x.id}"><div><b>${h(x.name)}</b><div class="sm">${[x.phone ? h(x.phone) : "", last[x.id] ? `<span>Last utang activity</span> ${kWhen(last[x.id])}` : ""].filter(Boolean).join(" \xB7 ") || "&nbsp;"}</div></div><span class="pill ${x.bal > 0 ? "warn" : "ok"} num"><span class="dot"></span>${x.bal > 0 ? M(x.bal) : "Paid up"}</span></button>`,
            )
            .join("")
        : `<p class="cempty">${q ? "No customers match your search." : "No customers yet. Add one here, or pick Utang at the till."}</p>`;
    }
    function kCustModal(id) {
      const cu = kCust(id);
      if (!cu) return aa();
      const d = F(),
        hist = d.credit.filter((x) => x.cid === id).slice(0, 40),
        sale = (sid) => d.sales.find((x) => x.id === sid);
      sa(`<h3>${h(cu.name)}</h3><p class="sub">${cu.phone ? h(cu.phone) : "No phone number"}${cu.notes ? ` \xB7 ${h(cu.notes)}` : ""}</p>
  <div class="summary"><div class="rline rtotal"><span>Utang</span><span class="num">${M(cu.bal)}</span></div>${cu.limit != null ? `<div class="rline"><span>Limit</span><span class="num">${M(cu.limit)}</span></div>` : ""}</div>
  <div style="display:flex;gap:8px;margin:14px 0">${cu.bal > 0 ? `<button class="btn primary" data-act="custPay" data-id="${id}">${c("wallet", 16)}Record payment</button>` : ""}<button class="btn" data-act="custEdit" data-id="${id}">${c("edit", 16)}Edit</button></div>
  <p class="eyebrow" style="margin:6px 0">History</p>
  ${
    hist.length
      ? `<div class="list">${hist
          .map((x) => {
            const sl = x.sid && sale(x.sid),
              what =
                x.kind === "charge"
                  ? sl
                    ? sl.items.map((i) => `${h(i.name)} \xD7${i.qty}`).slice(0, 3).join(", ") + (sl.items.length > 3 ? " …" : "")
                    : "Utang"
                  : x.kind === "payment"
                    ? `<span>Paid</span> \xB7 ${kPayName[x.method] || h(x.method || "")}${x.ref ? ` \xB7 ${h(x.ref)}` : ""}`
                    : x.kind === "refund"
                      ? "Returned items"
                      : h(x.kind);
            return `<div class="li"><div><b>${what}</b><div class="sm">${kWhen(x.ts)}</div></div><span class="num" style="font-weight:600;${x.sign < 0 ? "color:var(--brand)" : ""}">${x.sign < 0 ? "−" : "+"}${M(x.amt)}</span></div>`;
          })
          .join("")}</div>`
      : '<p class="cempty">No utang yet.</p>'
  }`);
    }
    function kCustPayModal(id) {
      const cu = kCust(id);
      if (!cu) return aa();
      s.cpM = s.cpM || "cash";
      sa(`<h3>Record payment</h3><p class="sub">${h(cu.name)} \xB7 <span>owes</span> <span class="num">${M(cu.bal)}</span></p>
  <div class="stack" data-enter="custPaySave">
    <div class="field"><label for="cp-amt">Amount paid</label><div class="prefix"><span>₱</span><input class="input num" id="cp-amt" inputmode="decimal" value="${cu.bal.toFixed(2)}" data-autofocus></div></div>
    <div class="seg kpay" role="radiogroup" aria-label="Paid with">${["cash", "gcash", "bpi"].map((p) => `<button type="button" role="radio" aria-checked="${p === s.cpM}" class="${p === s.cpM ? "on" : ""}" data-act="cpM" data-v="${p}" data-id="${id}">${kPayName[p]}</button>`).join("")}</div>
    ${s.cpM !== "cash" ? `<div class="field"><label for="cp-ref">Reference no. <span class="hint">(optional)</span></label><input class="input num" id="cp-ref" inputmode="numeric" maxlength="40" autocomplete="off" value="${h(s.cpRef || "")}"></div>` : ""}
    <p class="err" id="cperr"></p>
    <button class="btn primary lg block" data-act="custPaySave" data-id="${id}">Save payment</button>
  </div>`);
    }
    function kCustPaySave(id) {
      const cu = kCust(id),
        amt = Math.round(Z(f("cp-amt")) * 100) / 100,
        ref = (m("#cp-ref") ? f("cp-ref") : "") || (s.cpM !== "cash" ? (s.cpRef || "").trim() : ""),
        mth = s.cpM || "cash";
      if (!cu) return aa();
      if (!(amt > 0)) return void (m("#cperr").textContent = "Enter the amount paid.");
      if (amt > cu.bal + 1e-9) return void (m("#cperr").textContent = "That's more than the utang balance.");
      const d = F(),
        ts = Date.now();
      ((cu.bal = Math.max(0, Math.round((cu.bal - amt) * 100) / 100)),
        d.credit.unshift({ id: newId(), cid: id, ts, kind: "payment", amt, sign: -1, method: mth, ...(ref ? { ref } : {}) }));
      kOn() &&
        kSync.enqueue(
          "credit_payment.record",
          { client_txn_id: newId(), customer_id: id, amount_centavos: kC(amt), method: mth, ...(ref ? { reference: ref } : {}), occurred_at: new Date(ts).toISOString() },
          { ts },
        );
      ((s.cpM = "cash"), ta(z().id), D(), kCustModal(id));
      N(cu.bal > 0 ? `Payment saved. ${cu.name} still owes ${M(cu.bal)}.` : `Payment saved. ${cu.name} is paid up.`);
    }
    function kCustEditModal(id) {
      const cu = id ? kCust(id) : null,
        st = z(),
        canLimit = kMgr(st) && (!st.cloud || (cu && cu.hasAcct));
      sa(`<h3>${cu ? "Edit customer" : "Add customer"}</h3>
  <div class="stack" data-enter="custSave">
    <div class="field"><label for="cu-name">Name</label><input class="input" id="cu-name" maxlength="120" value="${h(cu ? cu.name : "")}" data-autofocus></div>
    <div class="field"><label for="cu-phone">Mobile number <span class="hint">(optional)</span></label><input class="input" id="cu-phone" inputmode="tel" value="${h(cu ? cu.phone : "")}" placeholder="0917 123 4567"></div>
    <div class="field"><label for="cu-notes">Notes <span class="hint">(optional)</span></label><input class="input" id="cu-notes" maxlength="300" value="${h(cu ? cu.notes : "")}" placeholder="e.g. Pays every 15th"></div>
    ${
      canLimit
        ? `<div class="field"><label for="cu-limit">Utang limit <span class="hint">(optional)</span></label><div class="prefix"><span>₱</span><input class="input num" id="cu-limit" inputmode="decimal" value="${cu && cu.limit != null ? cu.limit : ""}" placeholder="No limit"></div></div>`
        : kMgr(st) && cu
          ? '<p class="hint">You can set an utang limit after their first utang.</p>'
          : ""
    }
    <p class="err" id="cuerr"></p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" data-act="custSave" data-id="${cu ? cu.id : ""}">${cu ? "Save" : "Add customer"}</button>${cu && cu.bal <= 0 && kMgr(st) ? `<button class="btn ghost" data-act="custArchive" data-id="${cu.id}">${c("trash", 16)}Remove customer</button>` : ""}</div>
  </div>`);
    }
    async function kCustSave(id) {
      const name = f("cu-name"),
        phone = kPhone(f("cu-phone")),
        notes = f("cu-notes"),
        limEl = m("#cu-limit"),
        lim = limEl ? (limEl.value.trim() === "" ? null : Z(limEl.value)) : void 0;
      if (!name) return void (m("#cuerr").textContent = "Enter the customer's name.");
      if (phone === null) return void (m("#cuerr").textContent = "Check the mobile number.");
      if (lim !== void 0 && lim !== null && !(lim >= 0)) return void (m("#cuerr").textContent = "Enter a valid limit, or leave it blank.");
      const st = z();
      let cu = id ? kCust(id) : null;
      if (!cu) cu = kAddCustomer(name, phone, notes);
      else {
        (Object.assign(cu, { name, phone, notes, upd: Date.now() }),
          kOn() && kSync.enqueue("customer.upsert", { id: cu.id, name, phone: phone || null, notes: notes || null }));
      }
      if (lim !== void 0 && lim !== cu.limit) {
        if (st.cloud) {
          if (!navigator.onLine) return void (m("#cuerr").textContent = "Connect to the internet to change the utang limit.");
          try {
            const acct = await cloud.credit.setLimit(st.id, cu.id, lim == null ? null : kC(lim));
            kOn() && acct && (await kSync.putRows("credit_accounts", [acct]));
          } catch (e) {
            return void (m("#cuerr").textContent = e.message);
          }
        }
        cu.limit = lim;
      }
      (ta(st.id), D(), kCustModal(cu.id), N(id ? "Customer saved." : `Customer added: ${cu.name}`));
    }
    function kCustArchive(id) {
      const d = F(),
        cu = kCust(id);
      if (!cu || cu.bal > 0) return;
      ((d.customers = d.customers.filter((x) => x.id !== id)),
        kOn() && kSync.enqueue("customer.upsert", { id, archived: !0 }),
        ta(z().id),
        aa(),
        D(),
        N(`Customer removed: ${cu.name}`));
    }
    // --- Expenses tab (owners and managers)
    function kExpensesView() {
      const d = kEnsure(F()),
        now = new Date(),
        mStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
        live = d.expenses.filter((x) => !x.voided),
        month = live.filter((x) => x.ts >= mStart),
        spent = month.reduce((t, x) => t + x.amt, 0),
        mk = j(mStart).slice(0, 7),
        sales = Object.entries(d.daily).filter(([k]) => k.slice(0, 7) === mk),
        profit = sales.reduce((t, [, v]) => t + (v.p || 0), 0),
        byCat = {};
      month.forEach((x) => (byCat[x.cat || "Others"] = (byCat[x.cat || "Others"] || 0) + x.amt));
      return `<div class="kpis">
    <div class="kpi"><span>Expenses this month</span><b class="num">${M(spent)}</b></div>
    <div class="kpi"><span>Est. profit from sales</span><b class="num">${M(profit)}</b></div>
    <div class="kpi"><span>Left after expenses</span><b class="num" style="${profit - spent < 0 ? "color:var(--sili)" : ""}">${profit - spent < 0 ? "\u2212" + M(spent - profit) : M(profit - spent)}</b></div>
  </div>
  <section class="panel"><div class="kbar"><h3 style="margin:0">Expenses</h3><button class="btn primary" data-act="expAdd">${c("plus", 18)}Add expense</button></div>
  ${Object.keys(byCat).length ? `<p class="hint" style="margin:10px 0 0">${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span>${h(k)}</span> <b class="num">${M(v)}</b>`).join(" \xB7 ")}</p>` : ""}
  ${
    live.length
      ? `<div class="list" style="margin-top:14px">${live
          .slice(0, 60)
          .map(
            (x) =>
              `<div class="li"><div><b>${h(x.cat || "Others")}</b><div class="sm">${kWhen(x.ts)} \xB7 ${kFrom[x.from] || h(x.from || "")}${x.note ? ` \xB7 ${h(x.note)}` : ""}</div></div><div style="display:flex;align-items:center;gap:10px"><span class="num" style="font-weight:600">${M(x.amt)}</span>${x.pending || (z().cloud && z().role !== "owner") ? "" : `<button class="iconbtn" data-act="expDel" data-id="${x.id}" aria-label="Remove expense">${c("trash", 16)}</button>`}</div></div>`,
          )
          .join("")}</div>`
      : '<p class="cempty" style="margin-top:14px">No expenses yet. Record rent, electricity, transport and other costs here to see what is left after expenses.</p>'
  }</section>`;
    }
    function kExpModal() {
      const d = kEnsure(F());
      sa(`<h3>Add expense</h3>
  <div class="stack" data-enter="expSave">
    <div class="field"><label for="ex-amt">Amount</label><div class="prefix"><span>₱</span><input class="input num" id="ex-amt" inputmode="decimal" data-autofocus></div></div>
    <div class="row2"><div class="field"><label for="ex-cat">Category</label><select class="select" id="ex-cat">${d.expCats.map((x) => `<option value="${h(x.name)}">${h(x.name)}</option>`).join("")}</select></div>
    <div class="field"><label for="ex-from">Paid from</label><select class="select" id="ex-from">${Object.entries(kFrom).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div></div>
    <div class="field"><label for="ex-note">Note <span class="hint">(optional)</span></label><input class="input" id="ex-note" maxlength="300" placeholder="e.g. Meralco, November"></div>
    <p class="err" id="exerr"></p>
    <button class="btn primary lg block" data-act="expSave">Save expense</button>
  </div>`);
    }
    function kExpSave() {
      const amt = Math.round(Z(f("ex-amt")) * 100) / 100,
        cat = m("#ex-cat").value,
        from = m("#ex-from").value,
        note = f("ex-note");
      if (!(amt > 0)) return void (m("#exerr").textContent = "Enter the amount.");
      const d = kEnsure(F()),
        ts = Date.now(),
        e = { id: newId(), ts, amt, cat, from, note, voided: !1, ...(kOn() ? { pending: !0 } : {}) };
      d.expenses.unshift(e);
      kOn() &&
        kSync.enqueue(
          "expense.record",
          { client_txn_id: newId(), category_id: kSync.expenseCategoryId(cat), amount_centavos: kC(amt), paid_from: from, ...(note ? { note } : {}), occurred_at: new Date(ts).toISOString() },
          e,
        );
      (ta(z().id), aa(), D(), N(`Expense saved: ${M(amt)}.`));
    }
    function kExpDel(b) {
      const d = F(),
        e = d.expenses.find((x) => x.id === b.dataset.id);
      if (!e) return;
      if (b.dataset.confirm !== "1") return ((b.dataset.confirm = "1"), (b.innerHTML = c("trash", 16) + "<span>Tap again</span>"), b.classList.add("danger"));
      ((e.voided = !0), kOn() && kSync.enqueue("expense.void", { expense_id: e.id, reason: "Removed in Kahera" }), ta(z().id), D(), N("Expense removed."));
    }
    // ---------------------------------------------------------------- Cash drawer (cloud stores)
    const kDrKinds = [
      ["sale", "Cash sales"],
      ["credit_payment", "Utang paid in cash"],
      ["pay_in", "Cash added"],
      ["refund", "Refunds"],
      ["expense", "Expenses from the drawer"],
      ["purchase", "Restocks from the drawer"],
      ["pay_out", "Cash taken out"],
    ];
    const kDrawer = () => (kOn() ? kSync.build(j).drawer : null) || { open: null, last: null };
    function kDrawerInner() {
      const st = z();
      if (!st || !st.cloud) return "";
      const d = kDrawer().open;
      return d
        ? `<button class="pill ok kdrpill" data-act="drawer"><span class="dot"></span><span>Drawer</span> <span class="num">${M(d.expected)}</span></button>`
        : `<button class="pill kdrpill" data-act="drawer">${c("wallet", 14)}<span>Open drawer</span></button>`;
    }
    const kDrawerPill = () => `<span id="kdrawer">${kDrawerInner()}</span>`;
    function kPaintDrawer() {
      const e = m("#kdrawer");
      e && ((e.innerHTML = kDrawerInner()), _A(e));
    }
    function kDiffText(n) {
      return Math.abs(n) < 0.005 ? "Exact" : n < 0 ? `Short by ${M(-n)}` : `Over by ${M(n)}`;
    }
    function kDrawerModal() {
      const { open: d, last } = kDrawer();
      if (!d) {
        const start = last ? last.counted : "";
        return sa(`<h3>Open the cash drawer</h3><p class="sub">Count the cash in the drawer before you start selling.</p>
  <div class="stack" data-enter="drOpen">
    <div class="field"><label for="dr-float">Starting cash</label><div class="prefix"><span>₱</span><input class="input num" id="dr-float" inputmode="decimal" value="${start === "" ? "" : start.toFixed(2)}" placeholder="0.00" data-autofocus></div></div>
    ${last ? `<p class="hint">Last closing: ${$a(last.closed)} \xB7 <span>counted</span> <span class="num">${M(last.counted)}</span> \xB7 ${kDiffText(last.diff)}</p>` : ""}
    <p class="err" id="drerr"></p>
    <button class="btn primary lg block" data-act="drOpen">Open drawer</button>
  </div>`);
      }
      const sum = {};
      d.moves.forEach((x) => (sum[x.kind] = (sum[x.kind] || 0) + x.amt));
      const mgr = kMgr();
      sa(`<h3>Cash drawer</h3><p class="sub">Opened ${$a(d.opened)}</p>
  <div class="summary">
    <div class="rline"><span>Starting cash</span><span class="num">${M(d.float)}</span></div>
    ${kDrKinds
      .filter(([k]) => sum[k])
      .map(([k, l]) => `<div class="rline"><span>${l}</span><span class="num">${sum[k] < 0 ? "−" : "+"}${M(Math.abs(sum[k]))}</span></div>`)
      .join("")}
    <div class="rline rtotal"><span>Should be in the drawer</span><span class="num" id="drexp">${M(d.expected)}</span></div>
  </div>
  <p class="hint" style="margin:10px 0 0">GCash, BPI and utang sales are not counted here; only cash.</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
    <button class="btn primary" data-act="drCloseView">Close drawer</button>
    ${mgr ? `<button class="btn" data-act="drMove" data-k="pay_in">${c("plus", 16)}Add cash</button><button class="btn" data-act="drMove" data-k="pay_out">${c("minus", 16)}Take out cash</button>` : ""}
  </div>`);
    }
    function kDrawerCloseModal() {
      const d = kDrawer().open;
      if (!d) return kDrawerModal();
      sa(`<h3>Close the drawer</h3><p class="sub">Count all the cash in the drawer.</p>
  <div class="stack" data-enter="drClose">
    <div class="summary"><div class="rline"><span>Should be in the drawer</span><span class="num">${M(d.expected)}</span></div></div>
    <div class="field"><label for="dr-count">Cash counted</label><div class="prefix"><span>₱</span><input class="input num" id="dr-count" inputmode="decimal" placeholder="0.00" data-autofocus></div></div>
    <p class="kdrdiff" id="drdiff" data-exp="${d.expected}"></p>
    <div class="field"><label for="dr-note">Note <span class="hint">(optional)</span></label><input class="input" id="dr-note" maxlength="300" placeholder="e.g. Gave ₱20 sukli from my pocket"></div>
    <p class="err" id="drerr"></p>
    <div style="display:flex;gap:8px"><button class="btn primary lg" style="flex:1" data-act="drClose">Close drawer</button><button class="btn lg" data-act="drawer">Back</button></div>
  </div>`);
    }
    function kDrawerOpen() {
      const v = f("dr-float"),
        amt = v === "" ? 0 : Math.round(Z(v) * 100) / 100;
      if (!(amt >= 0)) return void (m("#drerr").textContent = "Enter the starting cash.");
      if (kDrawer().open) return kDrawerModal();
      kSync.enqueue("cash_session.open", { client_txn_id: newId(), opening_float_centavos: kC(amt), occurred_at: new Date().toISOString() });
      (aa(), kPaintDrawer(), N(`Drawer opened with ${M(amt)}.`));
    }
    function kDrawerClose() {
      const d = kDrawer().open,
        v = f("dr-count"),
        note = f("dr-note");
      if (!d) return aa();
      if (v === "" || !(Z(v) >= 0)) return void (m("#drerr").textContent = "Enter the cash you counted.");
      const amt = Math.round(Z(v) * 100) / 100,
        diff = Math.round((amt - d.expected) * 100) / 100;
      kSync.enqueue("cash_session.close", {
        ...(d.id ? { session_id: d.id } : { session_txn_id: d.txn }),
        counted_cash_centavos: kC(amt),
        ...(note ? { note } : {}),
        occurred_at: new Date().toISOString(),
      });
      kPaintDrawer();
      sa(`<div class="donebig"><div class="ring">${c("check", 30)}</div><h3>Drawer closed</h3><p class="sub" style="margin:0"><span>Should be</span> <span class="num">${M(d.expected)}</span> \xB7 <span>counted</span> <span class="num">${M(amt)}</span></p>
    <div class="amt" style="${Math.abs(diff) < 0.005 ? "" : "color:var(--sili)"}">${kDiffText(diff)}</div>
    <button class="btn primary lg block" style="margin-top:22px" data-act="closeModal" data-autofocus>Done</button></div>`);
    }
    function kDrawerMoveModal(k) {
      sa(`<h3>${k === "pay_in" ? "Add cash to the drawer" : "Take cash out of the drawer"}</h3>
  <div class="stack" data-enter="drMoveSave">
    <div class="field"><label for="dm-amt">Amount</label><div class="prefix"><span>₱</span><input class="input num" id="dm-amt" inputmode="decimal" data-autofocus></div></div>
    <div class="field"><label for="dm-note">Reason</label><input class="input" id="dm-note" maxlength="300" placeholder="${k === "pay_in" ? "e.g. Added coins for sukli" : "e.g. Deposited to the bank"}"></div>
    <p class="err" id="drerr"></p>
    <div style="display:flex;gap:8px"><button class="btn primary lg" style="flex:1" data-act="drMoveSave" data-k="${k}">Save</button><button class="btn lg" data-act="drawer">Back</button></div>
  </div>`);
    }
    function kDrawerMoveSave(k) {
      const amt = Math.round(Z(f("dm-amt")) * 100) / 100,
        note = f("dm-note");
      if (!(amt > 0)) return void (m("#drerr").textContent = "Enter the amount.");
      if (!note) return void (m("#drerr").textContent = "Write a short reason.");
      kSync.enqueue("cash.movement", { client_txn_id: newId(), kind: k, amount_centavos: kC(amt), note, occurred_at: new Date().toISOString() });
      (kPaintDrawer(), kDrawerModal());
    }
    // ---------------------------------------------------------------- Refunds and returns (owners and managers)
    const kRfReasons = ["Expired or damaged", "Wrong item", "Customer changed their mind", "Other"];
    const kLeft = (i) => Math.round((i.qty - (i.rq || 0)) * 1000) / 1000;
    const kLine = (sl, i) => i.line || sl.items.indexOf(i) + 1;
    function kRfAmount(sl) {
      const sub = sl.items.reduce((t, i) => t + i.qty * i.price, 0),
        left = Math.round((sl.total - (sl.refunded || 0)) * 100) / 100,
        all = sl.items.every((i) => (s.rf.q[kLine(sl, i)] || 0) >= kLeft(i)),
        lines = sl.items.reduce((t, i) => t + (s.rf.q[kLine(sl, i)] || 0) * i.price, 0);
      return all ? left : sub > 0 ? Math.min(left, Math.round(((lines * sl.total) / sub) * 100) / 100) : 0;
    }
    function kRefundOpen(id) {
      const sl = F().sales.find((x) => x.id === id);
      if (!sl) return;
      const q = {};
      sl.items.forEach((i) => (q[kLine(sl, i)] = kLeft(i)));
      s.rf = { sid: id, q, restock: !0, method: sl.pay === "utang" ? "credit" : ["gcash", "bpi", "maya"].includes(sl.pay) ? sl.pay : "cash", reason: kRfReasons[0] };
      kRefundModal();
    }
    function kRefundModal() {
      const sl = F().sales.find((x) => x.id === s.rf.sid);
      if (!sl) return aa();
      const amt = kRfAmount(sl),
        cu = sl.cid && kCust(sl.cid),
        low = s.rf.method === "credit" && (!cu || cu.bal + 1e-9 < amt),
        meths = [["cash", "Cash"], ["gcash", "GCash"], ["bpi", "BPI"], ...(sl.pay === "maya" ? [["maya", "Maya"]] : []), ...(sl.cid ? [["credit", "Take off utang"]] : [])];
      sa(`<h3>Refund or return</h3><p class="sub num">${$a(sl.ts)} \xB7 <span>Total</span> ${M(sl.total)}${sl.refunded ? ` \xB7 <span>already refunded</span> ${M(sl.refunded)}` : ""}</p>
  <div class="stack">
    <div class="list">${sl.items
      .filter((i) => kLeft(i) > 0)
      .map((i) => {
        const ln = kLine(sl, i),
          v = s.rf.q[ln] || 0;
        return `<div class="li"><div><b>${h(i.name)}</b><div class="sm num">${M(i.price)} \xB7 <span>sold</span> ${i.qty}${i.rq ? ` \xB7 <span>returned</span> ${i.rq}` : ""}</div></div>
        <div class="qty"><button class="iconbtn" data-act="rfQ" data-l="${ln}" data-d="-1" aria-label="Less" ${v <= 0 ? "disabled" : ""}>${c("minus", 16)}</button><span class="num" style="min-width:26px;text-align:center;font-weight:600">${v}</span><button class="iconbtn" data-act="rfQ" data-l="${ln}" data-d="1" aria-label="More" ${v >= kLeft(i) ? "disabled" : ""}>${c("plus", 16)}</button></div></div>`;
      })
      .join("")}</div>
    <label class="kcheck"><input type="checkbox" id="rf-restock" ${s.rf.restock ? "checked" : ""}> <span>Put the items back in stock</span></label>
    <div class="field"><label>Give the money back as</label><div class="seg kpay" role="radiogroup">${meths.map(([k, l]) => `<button type="button" role="radio" aria-checked="${s.rf.method === k}" class="${s.rf.method === k ? "on" : ""}" data-act="rfM" data-v="${k}">${l}</button>`).join("")}</div></div>
    <div class="field"><label for="rf-reason">Reason</label><select class="select" id="rf-reason">${kRfReasons.map((r) => `<option value="${r}" ${s.rf.reason === r ? "selected" : ""}>${r}</option>`).join("")}</select></div>
    ${low ? `<p class="err" style="margin:0">${cu ? `${h(cu.name)} only owes ${M(cu.bal)}.` : ""} Give the money back in cash instead.</p>` : ""}
    <div class="tot"><span>Refund</span><b class="num">${M(amt)}</b></div>
    <button class="btn primary lg block" data-act="rfSave" ${amt > 0 && !low ? "" : "disabled"}>Refund ${M(amt)}</button>
  </div>`);
    }
    function kRefundSave() {
      const d = F(),
        sl = d.sales.find((x) => x.id === s.rf.sid);
      if (!sl) return aa();
      s.rf.restock = !!(m("#rf-restock") && m("#rf-restock").checked);
      s.rf.reason = (m("#rf-reason") && m("#rf-reason").value) || s.rf.reason;
      const amt = kRfAmount(sl),
        lines = sl.items.map((i) => ({ i, ln: kLine(sl, i), q: s.rf.q[kLine(sl, i)] || 0 })).filter((x) => x.q > 0);
      if (!(amt > 0) || !lines.length) return;
      const ts = Date.now(),
        cu = sl.cid && kCust(sl.cid);
      if (s.rf.method === "credit" && (!cu || cu.bal + 1e-9 < amt)) return;
      let back = 0;
      lines.forEach(({ i, q }) => {
        i.line || (i.line = kLine(sl, i));
        i.rq = Math.round(((i.rq || 0) + q) * 1000) / 1000;
        if (s.rf.restock) {
          back += q * (i.cost || i.price || 0);
          const pr = d.products.find((x) => x.id === i.pid);
          pr && (pr.stock += q);
        }
      });
      sl.refunded = Math.round(((sl.refunded || 0) + amt) * 100) / 100;
      const dy = d.daily[j()] || (d.daily[j()] = { t: 0, p: 0, n: 0 });
      ((dy.t -= amt), (dy.p -= amt - back));
      kEnsure(d).refunds.unshift({ ts, amt, method: s.rf.method });
      s.rf.method === "credit" &&
        cu &&
        ((cu.bal = Math.max(0, Math.round((cu.bal - amt) * 100) / 100)),
        kEnsure(d).credit.unshift({ id: newId(), cid: cu.id, ts, kind: "refund", amt, sign: -1, sid: sl.id }));
      kOn() &&
        kSync.enqueue(
          "refund.record",
          {
            client_txn_id: newId(),
            sale_id: sl.id,
            reason: s.rf.reason,
            method: s.rf.method,
            restock: s.rf.restock,
            items: lines.map((x) => ({ line_no: x.ln, qty: x.q })),
            occurred_at: new Date(ts).toISOString(),
          },
          { ts, amount: amt },
        );
      const how = { cash: "in cash", gcash: "by GCash", bpi: "by BPI", maya: "by Maya", credit: "off the utang" }[s.rf.method];
      (ta(z().id), aa(), D(), kPaintDrawer(), N(`Refunded ${M(amt)} ${how}.`));
    }
    async function kSyncBeforeSignOut() {
      if (!kSync || kSignOutAnyway) return !0;
      const ids = s.platform.stores.filter((x) => x.cloud).map((x) => x.id);
      if (!(await kSync.pendingFor(ids))) return !0;
      navigator.onLine && (await kSync.flush());
      if (!(await kSync.pendingFor(ids))) return !0;
      ((kSignOutAnyway = !0), setTimeout(() => (kSignOutAnyway = !1), 8e3));
      N("Some changes are not synced yet. Connect to the internet first, or tap Sign out again to discard them.");
      return !1;
    }
    async function kSyncForget() {
      kSignOutAnyway = !1;
      kSync && (await kSync.forget(s.platform.stores.filter((x) => x.cloud).map((x) => x.id)).catch((e) => console.warn(e)));
    }

    // ================================================================
    // PHASE 02: real accounts (Supabase Auth) and store management.
    // Every permission is enforced by the database; these screens only
    // reflect it. The demo store stays a local sandbox with no account.
    // ================================================================
    const KR = { owner: "Owner", manager: "Manager", cashier: "Cashier" };
    let kSigningOut = !1;
    const kRole = (st) => (st && st.cloud ? st.role : "owner"),
      kOwner = (st) => kRole(st) === "owner";
    function kErr(id, msg) {
      const e = m("#" + id);
      e ? (e.textContent = msg || "") : msg && N(msg);
    }
    function kBusy(b, on) {
      if (!b || !b.isConnected) return;
      on
        ? ((b.dataset.html = b.innerHTML), (b.disabled = !0), (b.innerHTML = '<span class="spinner"></span>' + b.innerHTML))
        : ((b.disabled = !1), b.dataset.html != null && (b.innerHTML = b.dataset.html));
    }
    // Runs an async action with a busy button; shows the error under the form.
    async function kTry(b, errId, fn) {
      if (b && b.disabled) return !1;
      kErr(errId, "");
      kBusy(b, !0);
      try {
        return (await fn(), !0);
      } catch (e) {
        return (console.warn(e), kErr(errId, (e && e.message) || "Something went wrong. Please try again."), !1);
      } finally {
        kBusy(b, !1);
      }
    }
    const kQuiet = () => !document.activeElement || !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    function kStripCloud() {
      (s.platform.stores.filter((x) => x.cloud).forEach((x) => delete s.avs[x.id]),
        (s.platform.stores = s.platform.stores.filter((x) => !x.cloud)),
        J());
    }
    function kClearAuth() {
      ((s.auth = null), (s.me = null), (s.invites = []), (s.isAdmin = !1), (s.agentMe = null), (s.team = null), (s.adStores = null), (s.adPending = null), kStripCloud());
    }
    function kMergeStores(list) {
      const prev = {};
      (s.platform.stores.filter((x) => x.cloud).forEach((x) => (prev[x.id] = x)),
        (s.platform.stores = [...s.platform.stores.filter((x) => !x.cloud), ...list]));
      for (const st of list) {
        const p = prev[st.id];
        st.hasAv && p && p.photoPath === st.photoPath && s.avs[st.id] ? 0 : st.hasAv ? kLoadLogo(st) : delete s.avs[st.id];
      }
      J();
    }
    async function kLoadLogo(st) {
      try {
        const url = await cloud.stores.logoUrl(st.photoPath);
        url && ((s.avs[st.id] = url), ["store", "stores", "admin"].includes(s.view) && kQuiet() && D());
      } catch {}
    }
    async function kLoadAccount(user) {
      s.auth = { id: user.id, email: user.email };
      const [prof, mine, inv, adm, agt] = await Promise.all([
        cloud.profile.get(user.id).catch(() => null),
        cloud.stores.mine(),
        cloud.members.myInvitations().catch(() => []),
        cloud.profile.isPlatformAdmin(user.id).catch(() => !1),
        cloud.agent.mine().catch(() => null),
      ]);
      ((s.me = prof || { full_name: (user.user_metadata && user.user_metadata.full_name) || "" }),
        (s.invites = inv || []),
        (s.isAdmin = adm),
        (s.agentMe = agt),
        kMergeStores(mine));
      await kFindLegacy();
    }
    async function kRefreshStores() {
      kMergeStores(await cloud.stores.mine());
    }
    // Where to go once signed in.
    async function kAfterSignIn(user) {
      if ((await kLoadAccount(user), (s.authNote = ""), s.afterAuth === "admin")) {
        if (((s.afterAuth = null), s.isAdmin)) return qa();
        N("This account is not a Kahera admin.");
      }
      if (s.afterAuth === "agent") return ((s.afterAuth = null), za.agentStart());
      // The admin link is hidden from signed-out visitors, so the admin signs in
      // through the normal page and lands on the admin home (it has My stores).
      if (s.isAdmin) return qa();
      const mine = s.platform.stores.filter((x) => x.cloud);
      if (mine.length === 1 && !s.invites.length && !s.agentMe && !(kLegacy.length && mine[0].role === "owner")) return Ba(mine[0].id);
      ((s.view = "stores"), aa(), D(), window.scrollTo(0, 0));
    }
    // The session ended without the user signing out (expired, revoked on
    // another device, password changed elsewhere).
    function kSessionEnded() {
      if (!s.auth || kSigningOut) return;
      const cur = z(),
        onDemo = cur && !cur.cloud && s.view === "store";
      (kClearAuth(), (s.authNote = "Your session has expired. Please sign in again."), onDemo || (sA(null), (s.view = "signin"), aa(), D()));
    }
    async function kBoot() {
      if (!cloud.configured) return kStripCloud();
      (cloud.setSessionEndedHandler(kSessionEnded),
        cloud.auth.onChange((ev, session) => {
          ev === "SIGNED_OUT"
            ? kSessionEnded()
            : ev === "USER_UPDATED" && session && s.auth && (s.auth.email = session.user.email);
        }),
        document.addEventListener("visibilitychange", async () => {
          if (document.hidden || !s.auth || !navigator.onLine) return;
          const r = await cloud.auth.user();
          r.invalid && kSessionEnded();
        }));
      // Stores from an account are cached only while signed in, so cached
      // stores without a usable session mean the session ran out.
      const had = s.platform.stores.some((x) => x.cloud),
        sess = await cloud.auth.session().catch(() => null);
      if (!sess) return (kStripCloud(), had && (s.authNote = "Your session has expired. Please sign in again."));
      const r = await cloud.auth.user();
      if (r.invalid) return (kStripCloud(), (s.authNote = "Your session has expired. Please sign in again."));
      if (!r.user) {
        // Offline: keep working with the stores cached on this device.
        ((s.auth = { id: sess.user.id, email: sess.user.email, offline: !0 }),
          (s.me = { full_name: (sess.user.user_metadata && sess.user.user_metadata.full_name) || "" }),
          (s.invites = []));
        return;
      }
      try {
        await kLoadAccount(r.user);
      } catch (e) {
        (console.warn(e), (s.auth = { id: r.user.id, email: r.user.email }), (s.me = s.me || {}), (s.invites = s.invites || []));
      }
    }
    const kTop = (extra = "") =>
      `<header class="topbar">${ma()}<nav>${ra()}${extra}${la()}</nav></header>`;

    // ---------------------------------------------------------------- views
    function kPubNav(hide = "") {
      const home = s.view === "landing",
        brand = home ? ma() : `<button class="brand brand-btn" data-act="go" data-v="landing" aria-label="Kahera home">${Ka()}<span>Kahera</span></button>`;
      return `<header class="lnav"><div class="wrap"><button class="iconbtn lmenu" data-act="landMenu" aria-label="Menu" aria-haspopup="dialog">${c("menu", 20)}</button>${brand}
    <nav class="lnav-links" aria-label="Sections"><button class="navlink" data-act="scrollTo" data-to="why">Why Kahera</button><button class="navlink" data-act="scrollTo" data-to="how">How it works</button><a class="navlink" href="/guide.html">Guide</a><button class="navlink" data-act="scrollTo" data-to="pricing">Pricing</button></nav>
    <div class="lnav-acts"><span class="lnav-util">${ra()}${la()}</span><span class="lnav-sep" aria-hidden="true"></span>${hide === "signin" ? "" : `<button class="navlink lnav-signin" data-act="go" data-v="signin">Sign in</button><button class="iconbtn lnav-signin-i" data-act="go" data-v="signin" aria-label="Sign in" title="Sign in">${c("user", 20)}</button>`}${hide === "reg" ? "" : `<button class="btn primary" data-act="startReg">Register store${wa()}</button>`}</div>
  </div></header>`;
    }
    function kStoresView() {
      const mine = s.platform.stores.filter((x) => x.cloud),
        owned = mine.filter((x) => x.role === "owner").length,
        inv = s.invites || [];
      return `<div class="authwrap"><div class="aura" aria-hidden="true"></div>${kTop('<button class="btn ghost" data-act="signout">Sign out</button>')}
  <div class="authcard"><h1>${s.agentMe ? (mine.length ? "Your agent page and stores" : `Hi, ${h(s.agentMe.name.split(" ")[0])}`) : "Your stores"}</h1><p class="sub">${s.agentMe && !mine.length ? "Your Kahera agent page. " : ""}Signed in as <b>${h(s.auth.email)}</b></p>
  ${
    inv.length
      ? `<p class="eyebrow" style="margin:0 0 6px">Invitations</p><div class="list" style="margin-bottom:18px">${inv
          .map(
            (i) =>
              `<div class="li"><div><b>${h(i.store_name)}</b><div class="sm">${h(i.invited_by_name || "The owner")} <span>invited you as</span> ${KR[i.role]}</div></div><div style="display:flex;gap:8px"><button class="btn sm ghost" data-act="invDecline" data-id="${i.id}">Decline</button><button class="btn sm primary" data-act="invAccept" data-id="${i.id}">Join</button></div></div>`,
          )
          .join("")}</div>`
      : ""
  }
  ${kAgentCard()}
  ${
    mine.length
      ? `<div class="list">${mine
          .map(
            (x) =>
              `<button class="li" style="width:100%;text-align:left" data-act="openStore" data-id="${x.id}"><div class="pcell">${Ya(x, "sm")}<div><b>${h(x.name)}</b><span class="sm"><span class="mono">${x.code}</span> \xB7 ${KR[x.role]}</span></div></div>${eA(x)}</button>`,
          )
          .join("")}</div>`
      : s.agentMe
        ? ""
        : `<p class="notice" style="margin-top:0">You don't have a store yet. Register one, or ask a store owner to invite this email.</p>`
  }
  ${s.agentMe ? "" : `<p class="notice">Want to earn by signing up stores? <button class="link" data-act="agentStart">Become an agent</button></p>`}
  ${kLegacyView(mine.filter((x) => x.role === "owner"))}
  <div class="actions">${s.isAdmin ? `<button class="btn ghost" data-act="adminHome" style="border:1px solid var(--line-2)">${c("shield", 18)}Platform admin</button>` : "<span></span>"}${owned < 5 && !(s.agentMe && !mine.length) ? `<button class="btn primary" data-act="startReg">${c("plus", 18)}Add a store</button>` : ""}</div>
  </div></div>`;
    }
    function kResetView() {
      const r = s.rp || (s.rp = { step: 0, email: "" });
      const body =
        r.step === 0
          ? `<h1>Reset your password</h1><p class="sub">Enter the email you registered with. We'll send you a 6-digit code.</p>
  <div class="stack" data-enter="rpSend">
    <div class="field"><label for="rp-email">Email</label><input class="input" id="rp-email" type="email" inputmode="email" autocomplete="email" value="${h(r.email)}" data-autofocus></div>
    <p class="err" id="err"></p>
    <button class="btn primary lg block" data-act="rpSend">Send code</button>
  </div>`
          : `<h1>Set a new password</h1><p class="sub">If an account uses <b>${h(r.email)}</b>, we sent it a 6-digit code.</p>
  <div class="stack" data-enter="rpSet">
    <div class="field"><label for="rp-code">6-digit code</label><input class="input" id="rp-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" style="letter-spacing:.3em;font-weight:700" data-autofocus></div>
    <div class="row2"><div class="field"><label for="rp-pass">New password</label><input class="input" id="rp-pass" type="password" autocomplete="new-password"><span class="hint">At least 8 characters, with letters and numbers.</span></div>
    <div class="field"><label for="rp-pass2">Enter it again</label><input class="input" id="rp-pass2" type="password" autocomplete="new-password"></div></div>
    <p class="err" id="err"></p>
    <button class="btn primary lg block" data-act="rpSet">Set new password</button>
    <p class="notice" style="text-align:center">No code? Check your spam folder, or <button class="link" data-act="rpSend">send a new code</button>.</p>
  </div>`;
      return `<div class="authwrap"><div class="aura" aria-hidden="true"></div>${kPubNav()}<div class="authcard">${body}</div></div>`;
    }
    function kTgl(key, label, on, dis) {
      return `<div class="li"><span>${label}</span><button class="tgl ${on ? "on" : ""}" type="button" role="switch" aria-checked="${!!on}" aria-label="${label}" data-act="kTgl" data-k="${key}" ${dis ? "disabled" : ""} style="border:0;cursor:pointer"></button></div>`;
    }
    function kTeamBody(a) {
      const role = a.role,
        own = role === "owner";
      if (role === "cashier")
        return `<p class="hint">You're a cashier in this store. Only the owner can add or remove people.</p><div style="margin-top:12px"><button class="btn ghost" data-act="leaveStore">Leave this store</button></div>`;
      const t = s.team;
      if (!t || t.storeId !== a.id)
        return (setTimeout(() => kLoadTeam(a.id), 0), '<p class="hint"><span class="spinner"></span>Loading people…</p>');
      if (t.error) return `<p class="err">${h(t.error)}</p><button class="btn sm" data-act="teamReload">Try again</button>`;
      const opt = (r, cur) => `<option value="${r}" ${r === cur ? "selected" : ""}>${KR[r]}</option>`;
      return `<div class="list">${t.members
        .map((x) => {
          const me = s.auth && x.user_id === s.auth.id,
            off = x.status !== "active",
            ctl =
              own && x.role !== "owner"
                ? off
                  ? `<button class="btn sm" data-act="memberRestore" data-id="${x.user_id}">Add back</button>`
                  : `<div style="display:flex;gap:8px;align-items:center"><select class="select" style="min-height:36px;width:auto;padding:0 10px;font-size:14px" data-member="${x.user_id}" aria-label="Role">${opt("manager", x.role)}${opt("cashier", x.role)}</select><button class="btn sm ghost" data-act="memberRemove" data-id="${x.user_id}">Remove</button></div>`
                : x.role === "owner"
                  ? `<span class="kmem-badge">${c("store", 14)}${KR.owner}</span>`
                  : `<span class="kmem-role">${KR[x.role]}</span>`;
          const ini = (x.full_name || x.email || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
          return `<div class="li kmem ${x.role === "owner" ? "kmem-owner" : ""}" style="${off ? "opacity:.55" : ""}"><span class="kmem-av" aria-hidden="true">${h(ini)}</span><div style="min-width:0;flex:1"><b>${h(x.full_name || x.email)}${me ? ' <span class="sm">(you)</span>' : ""}</b><div class="sm" style="overflow-wrap:anywhere">${h(x.email)}${off ? " \xB7 <span>Removed</span>" : ""}</div></div>${ctl}</div>`;
        })
        .join("")}</div>
      ${
        own
          ? `${
              t.invites.length
                ? `<p class="eyebrow" style="margin:16px 0 4px">Waiting to join</p><div class="list">${t.invites
                    .map(
                      (i) =>
                        `<div class="li kmem"><span class="kmem-av" aria-hidden="true">${h(i.email.slice(0, 2).toUpperCase())}</span><div style="min-width:0;flex:1"><b style="overflow-wrap:anywhere">${h(i.email)}</b><div class="sm"><span>until</span> ${$(i.expires_at)}</div></div><span class="kmem-role">${KR[i.role]}</span><button class="btn sm ghost" data-act="inviteRevoke" data-id="${i.id}">Cancel</button></div>`,
                    )
                    .join("")}</div>`
                : ""
            }
      <div class="stack" data-enter="invite" style="margin-top:16px">
        <div class="row2"><div class="field"><label for="inv-email">Invite by email</label><input class="input" id="inv-email" type="email" inputmode="email" placeholder="name@example.com"></div>
        <div class="field"><label for="inv-role">Role</label><select class="select" id="inv-role"><option value="cashier">Cashier</option><option value="manager">Manager</option></select></div></div>
        <span class="hint">They join by signing in to Kahera with this email. Invitations last 7 days. Cashiers can sell; managers can also manage products and restocks.</span>
        <p class="err" id="inverr"></p>
        <div><button class="btn primary lg block" data-act="invite">${c("plus", 18)}Send invitation</button></div>
      </div>`
          : `<div style="margin-top:12px"><button class="btn ghost" data-act="leaveStore">Leave this store</button></div>`
      }`;
    }
    // Owner referral card: the store code is the referral code.
    function kRefBody(a) {
      const r = s.refs && s.refs[a.id];
      if (!r) return (setTimeout(() => kLoadRefs(a.id), 0), '<p class="hint"><span class="spinner"></span>Loading…</p>');
      const link = `https://kahera.co/?ref=${encodeURIComponent(a.code)}`;
      return `<p class="hint" style="margin-top:0">When a store signs up with your code and pays for a plan, you both get 30 days free.</p>
      <div class="codebox" style="margin:12px 0"><div class="label">Your referral code</div><div class="code">${h(a.code)}</div></div>
      <div class="field"><label for="ref-link">Or send this link</label><div class="kref-row"><input class="input mono" id="ref-link" value="${h(link)}" readonly><button class="btn primary" data-act="refCopy" aria-label="Copy link">${c("copy", 18)}<span>Copy link</span></button>${navigator.share ? `<button class="btn" data-act="refShare" aria-label="Share">${c("share", 18)}<span>Share</span></button>` : ""}</div></div>
      ${r.error ? `<p class="err">${h(r.error)}</p>` : `<div class="summary" style="margin-top:12px"><div class="rline"><span>Stores that joined with your code</span><b class="num">${r.joined}</b></div><div class="rline"><span>Free months you've earned</span><b class="num">${r.rewarded}</b></div></div>`}`;
    }
    async function kLoadRefs(id) {
      s.refs = s.refs || {};
      try {
        const r = await cloud.stores.referrals(id);
        s.refs[id] = { joined: Number(r.joined) || 0, rewarded: Number(r.rewarded) || 0 };
      } catch (e) {
        s.refs[id] = { error: e.message };
      }
      const p = m("#ref-body"),
        a = z();
      p && a && a.id === id && (p.innerHTML = kRefBody(a));
    }
    async function kLoadTeam(id) {
      const a = z();
      if (!a || a.id !== id) return;
      try {
        const [members, invites] = await Promise.all([
          cloud.members.list(id),
          a.role === "owner" ? cloud.members.invitations(id) : [],
        ]);
        s.team = { storeId: id, members, invites };
      } catch (e) {
        s.team = { storeId: id, members: [], invites: [], error: e.message };
      }
      const p = m("#team-body");
      p && (p.innerHTML = kTeamBody(z()));
    }
    function kSettings(a) {
      const own = a.role === "owner",
        dis = own ? "" : "disabled",
        st = a.settings || {},
        A = ea(a),
        fld = (id, label, val, extra = "") =>
          `<div class="field"><label for="${id}">${label}</label><input class="input" id="${id}" value="${h(val)}" ${dis} ${extra}></div>`;
      return `<div class="cols">
    <div class="stack" style="gap:18px">
    <section class="panel"><h3>Store details</h3><div class="stack" data-enter="saveDetails">${own ? `<div id="avwrap">${dA()}</div>` : ""}
      ${fld("e-name", "Store name", a.name)}
      <div class="row2"><div class="field"><label for="e-owner">Owner's name</label><input class="input" id="e-owner" value="${h(a.owner)}" ${dis}></div>
      <div class="field"><label for="e-phone">Mobile number</label><div class="prefix"><span>+63</span><input class="input" id="e-phone" inputmode="numeric" value="${h(a.phone)}" ${dis}></div></div></div>
      <div class="row2">${fld("e-email", "Store email <span class=\"hint\">(optional)</span>", a.email, 'type="email" inputmode="email"')}${fld("e-business", "Registered business name <span class=\"hint\">(optional)</span>", a.business)}</div>
      ${fld("e-address", "Street address <span class=\"hint\">(optional)</span>", a.address, 'placeholder="e.g. 12 Rizal St."')}
      <div class="row2">${fld("e-brgy", "Barangay", a.brgy)}${fld("e-city", "City or municipality", a.city)}</div>
      <div class="row2">${fld("e-province", "Province", a.province)}${fld("e-postal", "ZIP code", a.postal, 'inputmode="numeric" maxlength="4"')}</div>
      <div class="field"><label for="e-tin">TIN <span class="hint">(optional)</span></label><input class="input" id="e-tin" value="${h(a.tin)}" placeholder="000-000-000-000" inputmode="numeric" ${dis}><span class="hint">Shown on receipts only if you turn it on below.</span></div>
      <p class="hint">Currency: Philippine peso (₱) \xB7 Time zone: Philippines (Asia/Manila)</p>
      ${own ? '<p class="err" id="deterr"></p><div><button class="btn primary" data-act="saveDetails">Save details</button></div>' : '<p class="hint">Only the store owner can change these details.</p>'}
    </div></section>
    ${kQrPanel(a)}
    ${
      own
        ? `<section class="panel"><h3>Receipts and products</h3><div class="stack">
      <div class="field"><label for="e-rhead">Receipt header <span class="hint">(optional)</span></label><input class="input" id="e-rhead" value="${h(st.receipt_header || "")}" placeholder="e.g. Open 6am to 10pm" maxlength="200"></div>
      <div class="field"><label for="e-rfoot">Receipt footer</label><input class="input" id="e-rfoot" value="${h(st.receipt_footer || "")}" maxlength="200"></div>
      <div class="row2"><div class="field"><label for="e-paper">Receipt paper</label><select class="select" id="e-paper">${["58mm", "80mm"].map((p) => `<option value="${p}" ${st.receipt_paper === p ? "selected" : ""}>${p}</option>`).join("")}</select></div>
      <div class="field"><label for="e-unit">Default unit for new products</label><select class="select" id="e-unit">${Wa.map((u) => `<option value="${u}" ${st.default_unit_code === u ? "selected" : ""}>${u}</option>`).join("")}</select></div></div>
      <div class="field"><label for="e-low">Warn me when stock is at or below</label><input class="input" id="e-low" inputmode="decimal" value="${h(st.default_low_stock_qty != null ? Number(st.default_low_stock_qty) : 5)}"></div>
      <div class="list">${kTgl("receipt_show_address", "Show address on receipts", st.receipt_show_address)}${kTgl("receipt_show_contact", "Show mobile number on receipts", st.receipt_show_contact)}${kTgl("receipt_show_tin", "Show TIN on receipts", st.receipt_show_tin)}${kTgl("receipt_show_cashier", "Show cashier's name on receipts", st.receipt_show_cashier)}${kTgl("track_stock_default", "Track stock for new products", st.track_stock_default)}</div>
      <p class="err" id="seterr"></p><div><button class="btn primary" data-act="saveStoreSettings">Save settings</button></div>
    </div></section>`
        : ""
    }
    </div>
    <div class="stack" style="gap:18px">
      <section class="panel"><h3>Your plan</h3>
        <div class="summary" style="margin-bottom:14px">
          <div class="rline"><span>Plan</span><b>${H[a.plan] ? H[a.plan].name : h(a.plan)}</b></div>
          <div class="rline"><span>Status</span>${eA(a)}</div>
          <div class="rline"><span>${A === "expired" ? "Ended" : "Active until"}</span><b>${$(a.expires)}</b></div>
          <div class="rline"><span>Store code</span><b>${a.code}</b></div>
          <div class="rline"><span>Your role</span><b>${KR[a.role]}</b></div>
        </div>
        ${own ? `<button class="btn primary block" data-act="renew">${a.plan === "trial" ? "Upgrade to a paid plan" : "Renew or change plan"}</button>${kPayReqNote(a)}` : ""}
        ${
          own && a.payments.length
            ? `<div class="list" style="margin-top:12px">${a.payments
                .slice()
                .reverse()
                .slice(0, 4)
                .map(
                  (t) =>
                    `<div class="li"><div><b style="font-weight:600">${H[t.plan] ? H[t.plan].name : h(t.plan)} plan</b><div class="sm num">${$(t.ts)}</div></div><b class="num">${M(t.amt)}</b></div>`,
                )
                .join("")}</div>`
            : ""
        }
      </section>
      ${own && a.cloud ? `<section class="panel"><h3>Share Kahera, get a free month</h3><div id="ref-body">${kRefBody(a)}</div></section>` : ""}
      <section class="panel"><h3>People</h3><div id="team-body">${kTeamBody(a)}</div></section>
      <section class="panel"><h3>Your account</h3><div class="stack" data-enter="saveProfile">
        <div class="field"><label for="acc-name">Your name</label><input class="input" id="acc-name" value="${h((s.me && s.me.full_name) || "")}" autocomplete="name"></div>
        <div class="field"><label for="acc-email">Email</label><input class="input" id="acc-email" value="${h(s.auth ? s.auth.email : "")}" disabled></div>
        <p class="err" id="accerr"></p><div><button class="btn" data-act="saveProfile">Save name</button></div>
      </div></section>
      <section class="panel"><h3>Password</h3><div class="stack" data-enter="changePassword">
        <div class="field"><label for="pw-cur">Current password</label><input class="input" id="pw-cur" type="password" autocomplete="current-password"></div>
        <div class="row2"><div class="field"><label for="pw-new">New password</label><input class="input" id="pw-new" type="password" autocomplete="new-password"></div>
        <div class="field"><label for="pw-new2">Enter it again</label><input class="input" id="pw-new2" type="password" autocomplete="new-password"></div></div>
        <p class="err" id="pwerr"></p><div><button class="btn" data-act="changePassword">Change password</button></div>
        <p class="hint">Lost a phone? Sign out everywhere, then sign in again on the devices you still use.</p>
        <div><button class="btn danger" data-act="signoutAll">${c("out", 16)}Sign out of all devices</button></div>
      </div></section>
    </div>
  </div>`;
    }
    function kSyncLogo() {
      const a = z();
      if (!a || !a.cloud || a.role !== "owner") return;
      const style = a.hasAv && s.avs[a.id] ? "photo" : a.avOff ? "initials" : "auto";
      cloud.stores
        .updateSettings(a.id, { logo_style: style, logo_variant: (a.avGv || 0) % 1e3 })
        .then((st) => (a.settings = st))
        .catch((e) => N(e.message));
    }
    async function kUploadLogo(a, dataUrl) {
      try {
        ((a.photoPath = await cloud.stores.uploadLogo(a.id, dataUrl)), (a.hasAv = !0), kSyncLogo());
      } catch (e) {
        (console.warn(e), N("The photo couldn't be uploaded. Check your connection and try again."));
      }
    }
    const kAd = () => s.adStores || [];

    // ---------------------------------------------------------------- actions
    const kActs = {
      forgot: () => {
        ((s.rp = { step: 0, email: f("s-email") }), (s.view = "reset"), D());
      },
      rpSend: (b) => {
        const r = s.rp,
          email = r.step === 0 ? f("rp-email").toLowerCase() : r.email;
        if (!cloud.EMAIL_RE.test(email)) return kErr("err", "Enter a valid email address.");
        return kTry(b, "err", async () => {
          (await cloud.auth.requestReset(email), (r.email = email), r.step === 0 ? ((r.step = 1), D()) : N("We sent a new code."));
        });
      },
      rpSet: (b) => {
        const code = f("rp-code").replace(/\D/g, ""),
          pw = m("#rp-pass").value,
          pw2 = m("#rp-pass2").value;
        if (code.length !== 6) return kErr("err", "Enter the 6-digit code from the email.");
        const bad = cloud.passwordProblem(pw);
        if (bad) return kErr("err", bad);
        if (pw !== pw2) return kErr("err", "The two passwords don't match.");
        return kTry(b, "err", async () => {
          const res = await cloud.auth.verifyReset(s.rp.email, code);
          (await cloud.auth.setPassword(pw), (s.rp = null), N("Password changed."), await kAfterSignIn(res.user));
        });
      },
      regVerify: (b) => {
        const code = f("r-code").replace(/\D/g, "");
        if (code.length !== 6) return kErr("err", "Enter the 6-digit code from the email.");
        return kTry(b, "err", async () => {
          const res = await cloud.auth.verifySignup(s.reg.email, code);
          const forAgent = s.reg.forAgent;
          await kLoadAccount(res.user);
          if (forAgent) return ((s.reg = null), za.agentStart(), N("Email confirmed."));
          if (s.invites.length)
            // Invited staff: show the invitation instead of asking them to create a store.
            return ((s.reg = null), (s.view = "stores"), D(), window.scrollTo(0, 0), N("Email confirmed."));
          ((s.reg.step = 3), D(), window.scrollTo(0, 0));
        });
      },
      regResend: (b) =>
        kTry(b, "err", async () => {
          (await cloud.auth.resendSignup(s.reg.email), N("We sent a new code."));
        }),
      regCreate: (b) => {
        const a = s.reg;
        ((a.name = f("f-name")),
          (a.owner = f("f-owner")),
          (a.phone = f("f-phone").replace(/\D/g, "").replace(/^63/, "").replace(/^0/, "")),
          (a.brgy = f("f-brgy")),
          (a.city = f("f-city")),
          (a.ref = f("f-ref")));
        if (!a.name) return kErr("err", "Enter your store name.");
        if (!a.owner) return kErr("err", "Enter the owner's name.");
        if (a.phone.length !== 10) return kErr("err", "Enter a 10-digit mobile number, like 917 123 4567.");
        if (!a.city) return kErr("err", "Enter your city or municipality.");
        return kTry(b, "err", async () => {
          const st = await cloud.stores.create({
            name: a.name,
            owner_name: a.owner,
            phone: "0" + a.phone,
            barangay: a.brgy,
            city: a.city,
            logo_style: a.avOff ? "initials" : "auto",
            logo_variant: (a.avGv || 0) % 1e3,
            ref_code: a.ref || null,
            source: cloud.savedReferral().src || null,
          });
          cloud.clearReferral();
          if (a.av)
            try {
              const path = await cloud.stores.uploadLogo(st.id, a.av);
              (await cloud.stores.updateSettings(st.id, { logo_style: "photo" }), (s.avs[st.id] = a.av), void path);
            } catch (e) {
              (console.warn(e), N("Your store is ready, but the photo couldn't be uploaded. Add it again in Settings."));
            }
          (await kRefreshStores(), (s.data[st.id] = s.data[st.id] || { products: [], sales: [], restocks: [], daily: {} }), ta(st.id), (a.storeId = st.id), (a.step = 4), D(), window.scrollTo(0, 0));
        });
      },
      myStores: () => {
        (sA(null), (s.view = "stores"), D(), window.scrollTo(0, 0));
      },
      adminHome: () => qa(),
      invAccept: (b) =>
        kTry(b, null, async () => {
          const r = await cloud.members.respond(b.dataset.id, !0);
          ((s.invites = (s.invites || []).filter((i) => i.id !== b.dataset.id)), await kRefreshStores(), N("You joined the store."), await Ba(r.store_id));
        }),
      invDecline: (b) =>
        kTry(b, null, async () => {
          (await cloud.members.respond(b.dataset.id, !1), (s.invites = (s.invites || []).filter((i) => i.id !== b.dataset.id)), D());
        }),
      invite: (b) => {
        const a = z(),
          email = f("inv-email").toLowerCase(),
          role = f("inv-role");
        if (!cloud.EMAIL_RE.test(email)) return kErr("inverr", "Enter a valid email address.");
        return kTry(b, "inverr", async () => {
          (await cloud.members.invite(a.id, email, role), (s.team = null), await kLoadTeam(a.id), N(`Invitation saved for ${email}.`));
        });
      },
      inviteRevoke: (b) =>
        kTry(b, null, async () => {
          const a = z();
          (await cloud.members.revoke(b.dataset.id), await kLoadTeam(a.id));
        }),
      memberRemove: (b) => {
        if (b.dataset.confirm !== "1") return ((b.dataset.confirm = "1"), (b.textContent = s.lang === "tl" ? "Sigurado?" : "Sure?"));
        return kTry(b, null, async () => {
          const a = z();
          (await cloud.members.setStatus(a.id, b.dataset.id, "disabled"), await kLoadTeam(a.id), N("Removed from the store."));
        });
      },
      memberRestore: (b) =>
        kTry(b, null, async () => {
          const a = z();
          (await cloud.members.setStatus(a.id, b.dataset.id, "active"), await kLoadTeam(a.id));
        }),
      teamReload: () => {
        ((s.team = null), kLoadTeam(z().id));
      },
      leaveStore: (b) => {
        if (b.dataset.confirm !== "1")
          return ((b.dataset.confirm = "1"), (b.textContent = s.lang === "tl" ? "Pindutin ulit para umalis" : "Tap again to leave"));
        return kTry(b, null, async () => {
          const a = z();
          (await cloud.members.leave(a.id), await kRefreshStores(), sA(null), (s.view = "stores"), D(), N(`You left ${a.name}.`));
        });
      },
      kTgl: (b) => {
        const on = !b.classList.contains("on");
        (b.classList.toggle("on", on), b.setAttribute("aria-checked", String(on)));
      },
      saveStoreSettings: (b) => {
        const a = z(),
          low = Z(f("e-low")),
          patch = {
            receipt_header: f("e-rhead") || null,
            receipt_footer: f("e-rfoot") || null,
            receipt_paper: f("e-paper"),
            default_unit_code: f("e-unit"),
            default_low_stock_qty: Math.max(0, low),
          };
        document.querySelectorAll('[data-act="kTgl"][data-k]').forEach((t) => (patch[t.dataset.k] = t.classList.contains("on")));
        return kTry(b, "seterr", async () => {
          ((a.settings = await cloud.stores.updateSettings(a.id, patch)), J(), N("Settings saved."));
        });
      },
      saveProfile: (b) => {
        const name = f("acc-name");
        if (!name) return kErr("accerr", "Enter your name.");
        return kTry(b, "accerr", async () => {
          ((s.me = await cloud.profile.update(s.auth.id, { full_name: name })), N("Name saved."));
        });
      },
      changePassword: (b) => {
        const cur = m("#pw-cur").value,
          pw = m("#pw-new").value,
          pw2 = m("#pw-new2").value;
        if (!cur) return kErr("pwerr", "Enter your current password.");
        const bad = cloud.passwordProblem(pw);
        if (bad) return kErr("pwerr", bad);
        if (pw !== pw2) return kErr("pwerr", "The two passwords don't match.");
        return kTry(b, "pwerr", async () => {
          (await cloud.auth.changePassword(s.auth.email, cur, pw),
            ["pw-cur", "pw-new", "pw-new2"].forEach((i) => (m("#" + i).value = "")),
            N("Password changed."));
        });
      },
      signoutAll: (b) => {
        if (b.dataset.confirm !== "1")
          return ((b.dataset.confirm = "1"), (b.textContent = s.lang === "tl" ? "Pindutin ulit para mag-sign out sa lahat" : "Tap again to sign out everywhere"));
        return kTry(b, null, async () => {
          kSigningOut = !0;
          try {
            await cloud.auth.signOut("global");
          } finally {
            kSigningOut = !1;
          }
          (kClearAuth(), sA(null), (s.view = "signin"), D(), N("Signed out of all devices."));
        });
      },
    };
    document.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t.dataset && t.dataset.qr) return kQrUpload(t);
      if (!t.dataset || !t.dataset.member) return;
      const a = z();
      ((t.disabled = !0),
        cloud.members
          .setRole(a.id, t.dataset.member, t.value)
          .then(() => (kLoadTeam(a.id), N("Role updated.")))
          .catch((e) => (N(e.message), kLoadTeam(a.id))));
    });
    const za = {
      go: (a) => {
        a.closest("#modal") && aa();
        const v = a.dataset.v;
        if (v === "adminLogin" && s.isAdmin) return qa();
        ((s.afterAuth = v === "adminLogin" ? "admin" : null), (s.authNote = v === "signin" ? s.authNote : ""));
        ((s.view = v), D(), window.scrollTo(0, 0));
      },
      avShuffle: () => {
        if (s.view === "register") {
          ((s.reg.avGv = (s.reg.avGv || 0) + 1), Ea());
          return;
        }
        const a = z();
        a && ((a.avGv = (a.avGv || 0) + 1), J(), D());
      },
      avInitials: () => {
        if (s.view === "register") {
          ((s.reg.avOff = !0), Ea());
          return;
        }
        const a = z();
        a && ((a.avOff = !0), J(), D());
      },
      avAuto: () => {
        if (s.view === "register") {
          ((s.reg.avOff = !1), Ea());
          return;
        }
        const a = z();
        a && ((a.avOff = !1), J(), D());
      },
      avRemove: () => {
        if (s.view === "register") {
          ((s.reg.av = null), (s.reg.avOff = !1), Ea());
          return;
        }
        const a = z();
        a && (delete s.avs[a.id], (a.hasAv = !1), Y.save("av_" + a.id, { d: "" }), J(), D(), N("Photo removed."));
      },
      catPick: (a) => {
        const A = m("#p-cat");
        A &&
          ((A.value = a.dataset.c),
          s.pf && (s.pf.cat = a.dataset.c),
          (m("#catpick").innerHTML = pA(a.dataset.c)),
          s.pf && !s.pf.img && ia());
      },
      phRemove: () => {
        s.pf && ((s.pf.img = null), (s.pf.changed = !0), (s.pf.off = !1), ia());
      },
      phShuffle: () => {
        s.pf && ((s.pf.gv = (s.pf.gv || 0) + 1), ia());
      },
      phIcon: () => {
        s.pf && ((s.pf.off = !0), ia());
      },
      phAuto: () => {
        s.pf && ((s.pf.off = !1), ia());
      },
      bill: (a) => {
        s.bill = a.dataset.b;
        const A = document.querySelector("#pricing .wrap");
        A && ((A.innerHTML = KA()), A.querySelectorAll("[data-reveal]").forEach((t) => t.classList.add("in")), Ta());
      },
      calView: (a) => {
        const A = ya();
        if (((A.view = a.dataset.v), A.view !== "day")) {
          const [t, e] = A.d.split("-").map(Number);
          ((A.y = t), (A.m = e - 1));
        }
        Ma();
      },
      calDay: (a) => {
        const A = ya();
        ((A.d = a.dataset.k), (A.view = "day"), Ma());
      },
      calMonth: (a) => {
        const A = ya();
        ((A.m = +a.dataset.m), (A.view = "month"), Ma());
      },
      calToday: () => {
        const a = new Date();
        ((s.cal = { view: ya().view, y: a.getFullYear(), m: a.getMonth(), d: j() }), Ma());
      },
      calPrev: () => VA(-1),
      calNext: () => VA(1),
      rng: (a) => {
        s.rng = +a.dataset.n;
        const A = m("#trend");
        A && (A.innerHTML = WA());
      },
      whyTab: (a) => {
        s.why = +a.dataset.i;
        const A = document.querySelector("#why .wrap");
        A && ((A.innerHTML = nA()), Ta());
      },
      landMenu: () => {
        const it = (attrs, label) =>
          `<button class="li" style="width:100%;text-align:left" ${attrs}><b>${label}</b>${c("arw", 16)}</button>`;
        sa(`<h3>Menu</h3><div class="list lmenu-list" style="margin-top:8px">${it('data-act="scrollTo" data-to="why"', "Why Kahera")}${it('data-act="scrollTo" data-to="how"', "How it works")}<a class="li" style="width:100%;color:inherit;text-decoration:none" href="/guide.html"><b>Guide</b>${c("arw", 16)}</a>${it('data-act="scrollTo" data-to="pricing"', "Pricing")}</div>
        <div class="lmenu-foot"><div class="lmenu-util">${ra()}${la()}</div><button class="btn ghost" data-act="go" data-v="signin">Sign in</button><button class="btn primary" data-act="startReg">Register store</button></div>`);
      },
      scrollTo: (a) => {
        a.closest("#modal") && aa();
        const to = a.dataset.to,
          jump = (smooth) => {
            const A = document.getElementById(to);
            A && window.scrollTo({ top: A.getBoundingClientRect().top + window.scrollY - 76, behavior: smooth ? "smooth" : "auto" });
          };
        if (s.view !== "landing" && !document.getElementById(to)) return ((s.view = "landing"), D(), requestAnimationFrame(() => jump(!1)));
        jump(!0);
      },
      lang: () => {
        s.lang = s.lang === "tl" ? "en" : "tl";
        try {
          localStorage.setItem("suki:lang", s.lang);
        } catch {}
        ((document.documentElement.lang = s.lang === "tl" ? "fil" : "en"), aa(), D());
      },
      theme: () => {
        const a = ka() ? "light" : "dark";
        document.documentElement.dataset.theme = a;
        try {
          localStorage.setItem("suki:theme", a);
        } catch {}
        document.querySelectorAll("[data-act=theme]").forEach((A) => {
          A.outerHTML = BA();
        });
      },
      closeModal: aa,
      agentStart: () => {
        aa();
        if (s.auth) ((s.ag = null), (s.view = s.agentMe ? "stores" : "agentApply"));
        else
          ((s.reg = { forAgent: !0, step: 1, plan: "trial", fullName: "", email: "", name: "", owner: "", phone: "", brgy: "", city: "" }),
            sA(null),
            (s.view = "register"));
        (D(), window.scrollTo(0, 0));
      },
      agentSignIn: () => {
        ((s.reg = null), (s.afterAuth = "agent"), (s.authNote = ""), (s.view = "signin"), D(), window.scrollTo(0, 0));
      },
      agentApply: (b) => {
        const a = (s.ag = { name: f("aa-name"), payout: f("aa-pay").replace(/\D/g, "").replace(/^63/, "").replace(/^0/, ""), city: f("aa-city") });
        if (!a.name) return kErr("err", "Enter your full name.");
        if (!/^9\d{9}$/.test(a.payout)) return kErr("err", "Enter a 10-digit GCash number, like 917 123 4567.");
        if (!a.city) return kErr("err", "Enter your city or municipality.");
        return kTry(b && b.dataset && b.dataset.act === "agentApply" ? b : m('.actions [data-act="agentApply"]'), "err", async () => {
          ((s.agentMe = await cloud.agent.apply(a)), (s.ag = null), D(), window.scrollTo(0, 0));
        });
      },
      startReg: (a) => {
        a && a.closest && a.closest("#modal") && aa();
        // A button that already names a plan (home page pricing) skips the Plan step,
        // like Continue on that step does; Back still returns to it.
        ((s.reg = {
          step: a.dataset.plan ? (s.auth ? 3 : 1) : 0,
          plan: a.dataset.plan || "trial",
          fullName: "",
          email: "",
          name: "",
          owner: (s.me && s.me.full_name) || "",
          phone: "",
          brgy: "",
          city: "",
        }),
          sA(null),
          (s.view = "register"),
          D(),
          window.scrollTo(0, 0));
      },
      regPlan: (a) => {
        ((s.reg.plan = a.dataset.plan), D());
      },
      regBack: () => {
        const a = s.reg;
        if (a.forAgent && a.step === 1) return ((s.reg = null), (s.view = "landing"), D(), window.scrollTo(0, 0));
        ((a.step = a.step === 3 ? 0 : a.step - 1), D());
      },
      regNext: (b) => {
        const a = s.reg;
        if (a.step === 0) return ((a.step = s.auth ? 3 : 1), D(), window.scrollTo(0, 0));
        if (a.step === 3) return za.regCreate(m('[data-act="regCreate"]'));
        if (a.step !== 1) return;
        ((a.fullName = f("r-name")), (a.email = f("r-email").toLowerCase()));
        const pw = m("#r-pass").value,
          pw2 = m("#r-pass2").value;
        if (!a.fullName) return kErr("err", "Enter your full name.");
        if (!cloud.EMAIL_RE.test(a.email)) return kErr("err", "Enter a valid email address.");
        const bad = cloud.passwordProblem(pw);
        if (bad) return kErr("err", bad);
        if (pw !== pw2) return kErr("err", "The two passwords don't match.");
        return kTry(b && b.dataset && b.dataset.act === "regNext" ? b : m('.actions [data-act="regNext"]'), "err", async () => {
          const res = await cloud.auth.signUp(a.email, pw, a.fullName);
          // With email confirmation on, an existing address gets a user with no identities and no email.
          if (res.user && Array.isArray(res.user.identities) && !res.user.identities.length)
            throw new Error("An account with that email already exists. Sign in instead.");
          (a.owner = a.owner || a.fullName),
            res.session ? (await kLoadAccount(res.user), a.forAgent ? ((s.reg = null), (s.view = "agentApply")) : (a.step = 3)) : (a.step = 2),
            D(),
            window.scrollTo(0, 0);
        });
      },
      pickMethod: (a) => {
        s.view === "register" ? ((s.reg.method = a.dataset.m), D()) : ((s.renewMethod = a.dataset.m), Ja());
      },
      regPay: async () => {
        const a = s.reg,
          A = H[a.plan];
        if (A.price) {
          if (!PA(a.method)) {
            m("#err").textContent =
              a.method === "card"
                ? "Enter your card number, expiry and CVC."
                : "Enter your 10-digit " + Aa[a.method].name + " number.";
            return;
          }
          const e = m("#paybtn");
          ((e.disabled = !0),
            (e.innerHTML = '<span class="spinner"></span>Processing payment'),
            await new Promise((o) => setTimeout(o, 1400)));
        }
        const t = iA({ ...a, paid: !!A.price });
        ((a.storeId = t.id), (a.step = 3), D());
      },
      openStore: (a) => Ba(a.dataset.id),
      fillCode: (a) => {
        ((m("#s-code").value = a.dataset.c), m("#s-pin").focus());
      },
      signin: (b) => {
        const email = f("s-email").toLowerCase(),
          pw = m("#s-pass").value;
        if (!cloud.EMAIL_RE.test(email)) return kErr("err", "Enter a valid email address.");
        if (!pw) return kErr("err", "Enter your password.");
        const btn = b && b.dataset && b.dataset.act === "signin" ? b : m('button[data-act="signin"]');
        return kTry(btn, "err", async () => {
          try {
            const res = await cloud.auth.signIn(email, pw);
            await kAfterSignIn(res.user);
          } catch (e) {
            if (e.code !== "email_not_confirmed") throw e;
            // Registered but never confirmed: send a fresh code and continue registration.
            ((s.reg = { forAgent: s.afterAuth === "agent", step: 2, plan: "trial", fullName: "", email, name: "", owner: "", phone: "", brgy: "", city: "" }),
              await cloud.auth.resendSignup(email).catch(() => {}),
              (s.view = "register"),
              D(),
              N("Confirm your email first. We sent you a new code."));
          }
        });
      },
      demo: async () => {
        const a = s.platform.stores.find((t) => t.demo || (t.name === "Tindahan ni Aling Nena" && t.pin === "1234"));
        if (a) {
          (await Ba(a.id), N("Demo store opened."));
          return;
        }
        const A = await Nt();
        (await Ba(A.id), N("Demo store created."));
      },
      signout: async () => {
        const cur = z();
        if (s.auth && cur && !cur.cloud && s.view === "store")
          // Leaving the demo store keeps the account signed in.
          return (sA(null), (s.view = "stores"), D(), window.scrollTo(0, 0));
        if (s.auth && !(await kSyncBeforeSignOut())) return;
        if (s.auth) {
          kSigningOut = !0;
          try {
            await cloud.auth.signOut("local");
          } catch (e) {
            console.warn(e);
          } finally {
            kSigningOut = !1;
          }
          (await kSyncForget(), kClearAuth());
        }
        (sA(null), (s.view = "landing"), (s.afterAuth = null), (s.authNote = ""), aa(), D(), window.scrollTo(0, 0));
      },
      backAdmin: () => qa(),
      setSec: (a) => {
        ((s.setSec = a.dataset.k || null), D(), window.scrollTo(0, 0));
      },
      tab: (a) => {
        (a.closest("#modal") && aa(), s.hist && (s.hist.open = !1), s.rep && (s.rep.open = !1), (s.setSec = null), (s.tab = a.dataset.t), (s.cartOpen = !1), D(), window.scrollTo(0, 0));
      },
      tabMore: () => kMoreModal(),
      supAdd: () => kSupEditModal(null),
      supOpen: (a) => kSupModal(a.dataset.id),
      supEdit: (a) => kSupEditModal(a.dataset.id),
      supSave: (a) => kSupSave(a.dataset.id || null),
      supDel: (a) => kSupDel(a),
      supRestock: (a) => {
        const su = kSup(a.dataset.id);
        (aa(), su && (s.rs.supplier = su.name), (s.tab = "restock"), D(), window.scrollTo(0, 0));
      },
      repOpen: () => {
        (s.hist && (s.hist.open = !1), (kRep().open = !0), D(), window.scrollTo(0, 0));
      },
      repBack: () => {
        ((kRep().open = !1), D(), window.scrollTo(0, 0));
      },
      repRange: (a) => {
        ((kRep().range = a.dataset.r), D());
      },
      repSort: (a) => {
        ((kRep().sort = a.dataset.s), D());
      },
      repAll: () => {
        ((kRep().all = !kRep().all), D());
      },
      repSlowAll: () => {
        ((kRep().slowAll = !kRep().slowAll), D());
      },
      eodOpen: () => kEodModal(),
      eodShare: (a) => kEodShare(a.dataset.d),
      eodCopy: (a) => kEodShare(a.dataset.d, !0),
      histOpen: () => {
        (s.rep && (s.rep.open = !1), (kHist().open = !0), D(), window.scrollTo(0, 0));
      },
      histBack: () => {
        ((kHist().open = !1), D(), window.scrollTo(0, 0));
      },
      histRange: (a) => {
        const H0 = kHist();
        ((H0.range = a.dataset.r), (H0.n = 50), D());
      },
      histPay: (a) => {
        const H0 = kHist();
        ((H0.pay = a.dataset.p), (H0.n = 50), D());
      },
      histMore: () => {
        ((kHist().n += 50), kHistPaint());
      },
      cat: (a) => {
        ((s.cat = a.dataset.c), (m("#chips").innerHTML = RA()), (m("#grid").innerHTML = Qa()));
      },
      add: (a) => Na(a.dataset.id, 1),
      inc: (a) => Na(a.dataset.id, 1),
      dec: (a) => Na(a.dataset.id, -1),
      rm: (a) => {
        ((s.cart = s.cart.filter((A) => A.id !== a.dataset.id)),
          s.cart.length || ((s.cartOpen = !1), (s.cash = "")),
          Sa());
      },
      clearCart: () => {
        ((s.cart = []), (s.cash = ""), (s.cartOpen = !1), Sa());
      },
      cartOpen: () => {
        ((s.cartOpen = !0), Sa());
      },
      cartClose: () => {
        ((s.cartOpen = !1), Sa());
      },
      cashSet: (a) => {
        ((s.cash = String(a.dataset.v)), (m("#cartf").innerHTML = rA()));
      },
      checkout: YA,
      syncIssues: () => kSyncIssues(),
      payM: (b) => {
        ((s.payM = b.dataset.v), (s.payRef = ""));
        const f0 = m("#cartf");
        f0 && (f0.innerHTML = rA());
      },
      showQr: () => kShowQr(),
      qrView: (b) => kQrView(b.dataset.m),
      billWallet: (b) => {
        const ref = m("#pay-ref") ? m("#pay-ref").value : "";
        ((s.billWallet = b.dataset.v), Ja());
        m("#pay-ref") && (m("#pay-ref").value = ref);
      },
      billQr: () => kBillQr(),
      billBack: () => Ja(),
      utPick: (b) => ((s.utCid = b.dataset.id || ""), (s.utQ = ""), kFootRefresh()),
      utNew: () => {
        const nm = (s.utQ || "").trim();
        nm && ((s.utCid = kAddCustomer(nm).id), (s.utQ = ""), kFootRefresh());
      },
      custAdd: () => kCustEditModal(null),
      custOpen: (b) => kCustModal(b.dataset.id),
      custPay: (b) => ((s.cpRef = ""), kCustPayModal(b.dataset.id)),
      cpM: (b) => {
        const amt = m("#cp-amt") && m("#cp-amt").value;
        ((s.cpM = b.dataset.v), kCustPayModal(b.dataset.id), amt && (m("#cp-amt").value = amt));
      },
      custPaySave: (b) => kCustPaySave((b && b.dataset.id) || (m('[data-act="custPaySave"][data-id]') || {}).dataset.id),
      custEdit: (b) => kCustEditModal(b.dataset.id),
      custSave: (b) => kCustSave((b && b.dataset.id !== void 0 ? b.dataset.id : (m('button[data-act="custSave"]') || { dataset: {} }).dataset.id) || ""),
      custArchive: (b) => kCustArchive(b.dataset.id),
      expAdd: () => kExpModal(),
      expSave: () => kExpSave(),
      expDel: (b) => kExpDel(b),
      drawer: () => kDrawerModal(),
      rfOpen: (b) => kRefundOpen(b.dataset.id),
      rfQ: (b) => {
        const sl = F().sales.find((x) => x.id === s.rf.sid),
          it = sl && sl.items.find((i) => kLine(sl, i) === +b.dataset.l);
        if (!it) return;
        ((s.rf.restock = m("#rf-restock").checked), (s.rf.reason = m("#rf-reason").value));
        s.rf.q[b.dataset.l] = Math.max(0, Math.min(kLeft(it), (s.rf.q[b.dataset.l] || 0) + +b.dataset.d));
        kRefundModal();
      },
      rfM: (b) => ((s.rf.restock = m("#rf-restock").checked), (s.rf.reason = m("#rf-reason").value), (s.rf.method = b.dataset.v), kRefundModal()),
      rfSave: () => kRefundSave(),
      drOpen: () => kDrawerOpen(),
      drCloseView: () => kDrawerCloseModal(),
      drClose: () => kDrawerClose(),
      drMove: (b) => kDrawerMoveModal(b.dataset.k),
      drMoveSave: (b) => kDrawerMoveSave((b && b.dataset.k) || (m('[data-act="drMoveSave"]') || { dataset: {} }).dataset.k),
      qrRemove: (b) => kQrRemove(b.dataset.m),
      kImport: (b) => kImport(b),
      kImportSkip: (b) => ((kLegacy = kLegacy.filter((x) => x.id !== b.dataset.id)), D()),
      syncDismiss: () => (kSync.dismissRejected(), aa()),
      addProduct: () => HA(null),
      editProduct: (a) => HA(F().products.find((A) => A.id === a.dataset.id)),
      saveProduct: (a) => It(a.dataset.id),
      delProduct: (a) => {
        const A = F(),
          t = A.products.find((e) => e.id === a.dataset.id);
        if (a.dataset.confirm !== "1") {
          ((a.dataset.confirm = "1"), (a.innerHTML = c("trash", 18) + "Tap again to delete"));
          return;
        }
        (t.hasImg && (Y.save("img_" + t.id, { d: "" }), delete s.imgs[t.id]),
          (A.products = A.products.filter((e) => e.id !== t.id)),
          kOpDelete(t),
          (s.cart = s.cart.filter((e) => e.id !== t.id)),
          ta(s.session.storeId),
          aa(),
          ua(),
          N(`${t.name} deleted.`));
      },
      sample: () => {
        const a = F(),
          A = new Set(a.products.map((e) => e.name.toLowerCase())),
          t = $A().filter((e) => !A.has(e.name.toLowerCase()));
        if (!t.length) {
          N("You already have all the common items.");
          return;
        }
        (aA(t),
          (a.products = a.products.concat(t)),
          t.forEach((e) => kOpProduct(e, null)),
          ta(s.session.storeId),
          D(),
          N(`Added ${t.length} common item${t.length === 1 ? "" : "s"}. Edit prices and stock to match your store.`));
      },
      invF: (a) => {
        ((s.invF = a.dataset.f), ua());
      },
      quickRestock: (a) => {
        ((s.tab = "restock"), Ga(a.dataset.id), D());
      },
      rsLow: () => {
        (F()
          .products.filter((a) => a.stock <= a.low)
          .forEach((a) => Ga(a.id)),
          (s.rs.supplier = f("rs-sup")),
          ua());
      },
      restockLow: () => {
        ((s.tab = "restock"),
          F()
            .products.filter((a) => a.stock <= a.low)
            .forEach((a) => Ga(a.id)),
          D());
      },
      rsRm: (a) => {
        ((s.rs.supplier = f("rs-sup")), s.rs.items.splice(+a.dataset.i, 1), ua());
      },
      saveRestock: Ut,
      viewRestock: (a) => {
        const A = F().restocks.find((t) => t.id === a.dataset.id);
        sa(
          `<h3>${h(A.supplier || "Restock")}</h3><p class="sub num">${$a(A.ts)}</p><div class="summary">${A.items.map((t) => `<div class="rline"><span>${h(t.name)} <span style="color:var(--ink-3)">\xD7${t.qty}</span></span><span>${t.cost ? M(t.cost * t.qty) : "\u2014"}</span></div>`).join("")}<div class="rsep"></div><div class="rline rtotal"><span>Total</span><span>${M(A.total)}</span></div></div>`,
        );
      },
      viewSale: (a) => {
        const A = F().sales.find((t) => t.id === a.dataset.id);
        sa(
          `<h3>Sale</h3><p class="sub num">${$a(A.ts)}</p><div class="summary">${A.items.map((t) => `<div class="rline"><span>${h(t.name)} <span style="color:var(--ink-3)">\xD7${t.qty}</span>${t.rq ? ` <span class="kret">${t.rq} returned</span>` : ""}</span><span>${M(t.qty * t.price)}</span></div>`).join("")}<div class="rsep"></div><div class="rline rtotal"><span>Total</span><span>${M(A.total)}</span></div>${A.pay && A.pay !== "cash" ? `<div class="rline"><span>Paid with ${kPayName[A.pay] || A.pay}</span><span>${M(A.total)}</span></div>${A.ref ? `<div class="rline"><span>Reference no.</span><span class="num">${h(A.ref)}</span></div>` : ""}` : `<div class="rline"><span>Cash</span><span>${M(A.cash)}</span></div><div class="rline"><span>Sukli</span><span>${M(A.change)}</span></div>`}${A.cid && kCust(A.cid) ? `<div class="rline"><span>Customer</span><span>${h(kCust(A.cid).name)}</span></div>` : ""}${A.refunded ? `<div class="rsep"></div><div class="rline" style="color:var(--sili)"><span>Refunded</span><span class="num">\u2212${M(A.refunded)}</span></div>` : ""}</div>${kMgr() && A.total - (A.refunded || 0) > 0.004 ? `<button class="btn block" style="margin-top:14px" data-act="rfOpen" data-id="${A.id}">${c("back", 16)}Refund or return</button>` : ""}`,
        );
      },
      saveDetails: (b) => {
        const a = z(),
          A = f("e-name");
        if (a.cloud) {
          const d = {
            name: A,
            owner: f("e-owner"),
            phone: f("e-phone").replace(/\D/g, "").replace(/^63/, "").replace(/^0/, ""),
            email: f("e-email"),
            business: f("e-business"),
            address: f("e-address"),
            brgy: f("e-brgy"),
            city: f("e-city"),
            province: f("e-province"),
            postal: f("e-postal"),
            tin: f("e-tin"),
          };
          if (!d.name) return kErr("deterr", "Enter a store name.");
          if (d.phone && d.phone.length !== 10) return kErr("deterr", "Enter a 10-digit mobile number, like 917 123 4567.");
          if (d.email && !cloud.EMAIL_RE.test(d.email)) return kErr("deterr", "Enter a valid email address.");
          if (d.postal && !/^\d{4}$/.test(d.postal)) return kErr("deterr", "The ZIP code has 4 digits.");
          if (d.tin && !/^\d{3}-\d{3}-\d{3}(-\d{3,5})?$/.test(d.tin)) return kErr("deterr", "Write the TIN like 123-456-789-000.");
          return kTry(b && b.dataset && b.dataset.act === "saveDetails" ? b : m('button[data-act="saveDetails"]'), "deterr", async () => {
            (await cloud.stores.updateProfile(a.id, d), await kRefreshStores(), D(), N("Store details saved."));
          });
        }
        if (!A) return N("Enter a store name.");
        (Object.assign(a, {
          name: A,
          owner: f("e-owner"),
          phone: f("e-phone").replace(/\D/g, "").replace(/^0/, ""),
          brgy: f("e-brgy"),
          city: f("e-city"),
        }),
          J(),
          D(),
          N("Store details saved."));
      },
      savePin: () => {
        const a = f("n-pin"),
          A = f("n-pin2"),
          t = m("#pinerr");
        if (!/^\d{4}$/.test(a)) return (t.textContent = "Your PIN must be 4 digits.");
        if (a !== A) return (t.textContent = "The two PINs don't match.");
        ((z().pin = a),
          J(),
          (m("#n-pin").value = ""),
          (m("#n-pin2").value = ""),
          (t.textContent = ""),
          N("PIN changed."));
      },
      renew: () => {
        ((s.renewPlan = "monthly"), (s.renewMethod = "gcash"), Ja());
      },
      payCheck: async (a) => {
        const id = z() && z().id;
        if (!id) return;
        await kTry(a, null, async () => {
          await kRefreshStores();
          const st = _(id),
            q = st && st.payReq;
          (st && s.view === "blocked" && !["expired", "suspended"].includes(ea(st)) && (s.view = "store"),
            aa(),
            D(),
            N(q && q.status === "pending" ? "Still being checked." : q && q.status === "failed" ? "Your payment wasn't approved. See Settings." : "Payment approved. Your plan is extended."));
        });
      },
      adAgent: (a) => kAdAgentModal(a.dataset.id),
      agDetails: () => kAgentModal(),
      agWithdraw: (a) =>
        kTry(a, "agerr", async () => {
          (await cloud.agent.withdraw(), (s.agentMe = await cloud.agent.mine()), D(), N("Request sent. Kahera will send it to your GCash within 24 to 48 hours."));
        }),
      adAgentPay: (a) => kAdAgentPayModal(a.dataset.id),
      adAgentSave: (a) => {
        const id = (a && a.dataset && a.dataset.id) || (m("#agsave") && m("#agsave").dataset.id) || "",
          name = f("ag-name");
        if (!name) return kErr("err", "Enter the agent's name.");
        const act = m("#ag-active");
        return kTry(m("#agsave"), "err", async () => {
          const r = await cloud.admin.saveAgent({ id, name, phone: f("ag-phone"), email: f("ag-email"), payout: f("ag-pay"), note: f("ag-note"), active: act ? act.checked : null });
          (await kAdReload(), D(), kAdAgentModal(r.id), N(id ? "Agent saved." : `Agent added. Their code is ${r.code}.`));
        });
      },
      adAgentPaid: (a) => {
        const ag = (s.adAgents || []).find((x) => x.id === a.dataset.id);
        if (!ag) return;
        return kTry(m("#agpaid"), "err", async () => {
          (await cloud.admin.payAgent(ag.id, f("agp-ref")), await kAdReload(), aa(), D(), N(`${ag.name} marked as paid.`));
        });
      },
      adSetRef: (a) =>
        kTry(a, "referr", async () => {
          (await cloud.admin.setReferral(a.dataset.id, f("ad-ref")), await kAdReload(), aa(), D(), N("Code saved."));
        }),
      refCopy: async () => {
        const i = m("#ref-link");
        if (!i) return;
        try {
          (await navigator.clipboard.writeText(i.value), N("Link copied."));
        } catch {
          (i.select(), N("Select the link and copy it."));
        }
      },
      refShare: async () => {
        const a = z();
        if (!a || !navigator.share) return;
        try {
          await navigator.share({
            title: "Kahera",
            text: `Gamitin ang Kahera sa tindahan mo. Ilagay ang code ko na ${a.code} sa pag-sign up para pareho tayong may libreng isang buwan.`,
            url: `https://kahera.co/?ref=${encodeURIComponent(a.code)}`,
          });
        } catch {}
      },
      adPay: (a) => kAdPayModal(a.dataset.id),
      adPayRefresh: async (a) => {
        await kTry(a, null, async () => (await kAdReload(), D()));
      },
      adPayOk: async (a) => {
        const p = (s.adPending || []).find((x) => x.id === a.dataset.id);
        if (!p) return;
        await kTry(m("#payok"), "err", async () => {
          (await cloud.admin.review(p.id, !0), await kAdReload(), aa(), D());
          const st = _(p.storeId);
          N(`${p.storeName} extended to ${$(st ? st.expires : Date.now())}.`);
        });
      },
      adPayNo: async (a) => {
        const p = (s.adPending || []).find((x) => x.id === a.dataset.id),
          note = f("rej-note");
        if (!p) return;
        if (!note) return void (m("#err").textContent = "Say why the payment is rejected. The owner will see it.");
        await kTry(m("#payno"), "err", async () => {
          (await cloud.admin.review(p.id, !1, note), await kAdReload(), aa(), D(), N("Payment rejected. The owner will see the reason."));
        });
      },
      renewPlan: (a) => {
        ((s.renewPlan = a.dataset.p), Ja(a.dataset.store || void 0));
      },
      renewPay: async (a) => {
        const A = a.dataset.store;
        if (A) {
          const i = _(A);
          if (i.cloud)
            return kTry(m("#paybtn"), "err", async () => {
              (await cloud.admin.recordPayment(i.id, s.renewPlan || "monthly", f("a-method")),
                (s.adStores = await cloud.admin.stores()),
                aa(),
                D());
              const n = _(A);
              N(`${n.name} extended to ${$(n.expires)}.`);
            });
          (XA(i, s.renewPlan || "monthly", f("a-method")), aa(), D(), N(`${i.name} extended to ${$(i.expires)}.`));
          return;
        }
        if (z() && z().cloud) {
          const st = z(),
            w = kBillWallet(),
            ref = kRefClean(f("pay-ref"));
          if (!kRefOk(ref, w))
            return void (m("#err").textContent =
              w === "bpi" ? "Enter the reference number from your BPI receipt." : "Enter the reference number from your GCash receipt (13 digits).");
          return kTry(m("#paybtn"), "err", async () => {
            (await cloud.billing.submit(st.id, s.renewPlan || "monthly", ref, w), await kRefreshStores(), aa(), D(), N("Payment sent for checking."));
          });
        }
        const t = s.renewMethod || "gcash";
        if (!PA(t)) {
          m("#err").textContent =
            t === "card" ? "Enter your card number, expiry and CVC." : "Enter your 10-digit " + Aa[t].name + " number.";
          return;
        }
        const e = m("#paybtn");
        ((e.disabled = !0),
          (e.innerHTML = '<span class="spinner"></span>Processing payment'),
          await new Promise((i) => setTimeout(i, 1400)));
        const o = z();
        (XA(o, s.renewPlan || "monthly", t),
          aa(),
          (s.view = ["expired", "suspended"].includes(ea(o)) ? "blocked" : "store"),
          s.view === "store" && s.tab !== "settings" && (s.tab = "settings"),
          D(),
          N(`Payment received. Your plan runs until ${$(o.expires)}.`));
      },
      adminLogin: () => {
        const a = f("a-pin"),
          A = m("#err");
        if (s.platform.adminPin) {
          if (a !== s.platform.adminPin) return (A.textContent = "That PIN is incorrect.");
        } else {
          if (!/^\d{4}$/.test(a)) return (A.textContent = "The PIN must be 4 digits.");
          if (a !== f("a-pin2")) return (A.textContent = "The two PINs don't match.");
          ((s.platform.adminPin = a), J());
        }
        qa();
      },
      adPage: (a) => {
        ((s.adPage = +a.dataset.p), (m("#adtable").innerHTML = Ua()));
        const A = m("#adtable");
        A && A.getBoundingClientRect().top < 0 && A.scrollIntoView({ block: "start", behavior: "smooth" });
      },
      removeSamples: () => {
        const a = Gt();
        ((s.adPage = 1), D(), N(`Removed ${a} sample stores.`));
      },
      adF: (a) => {
        ((s.adF = a.dataset.f),
          (s.adPage = 1),
          document.querySelectorAll(".seg button").forEach((A) => A.classList.toggle("on", A.dataset.f === s.adF)),
          (m("#adtable").innerHTML = Ua()));
      },
      adminAdd: Ft,
      adminCreate: () => {
        const a = m("#nerr"),
          A = {
            name: f("n-name"),
            owner: f("n-owner"),
            phone: f("n-phone").replace(/\D/g, "").replace(/^0/, ""),
            brgy: f("n-brgy"),
            city: f("n-city"),
            plan: f("n-plan"),
            method: f("n-method"),
          };
        if (!A.name) return (a.textContent = "Enter the store name.");
        if (!A.owner) return (a.textContent = "Enter the owner's name.");
        if (A.phone.length !== 10) return (a.textContent = "Enter a 10-digit mobile number.");
        ((A.pin = yA()), (A.paid = !0));
        const t = iA(A);
        (D(),
          sa(`<div class="donebig"><div class="ring">${c("check", 30)}</div><h3>${h(t.name)} is on Kahera</h3><p class="sub">Send these to ${h(t.owner)} so they can sign in.</p></div>
    <div class="codebox" style="margin-top:0"><div class="label">Store code</div><div class="code">${t.code}</div><div class="label">PIN <b class="num" style="font-size:22px;letter-spacing:.2em;margin-left:6px">${t.pin}</b></div></div>
    <button class="btn primary lg block" data-act="closeModal">Done</button>`));
      },
      adminManage: (a) => Rt(a.dataset.id),
      adminDelete: (a) => {
        const A = _(a.dataset.id);
        if (A) {
          if (a.dataset.confirm !== "1") {
            ((a.dataset.confirm = "1"),
              (a.innerHTML =
                c("trash", 16) +
                (s.lang === "tl" ? "Pindutin ulit para burahin ang tindahan" : "Tap again to delete this store")));
            return;
          }
          ((s.platform.stores = s.platform.stores.filter((t) => t.id !== A.id)),
            J(),
            Y.save("s_" + A.id, { products: [], sales: [], restocks: [], daily: {} }),
            Y.save("av_" + A.id, { d: "" }),
            delete s.data[A.id],
            aa(),
            D(),
            N(`${A.name} deleted.`));
        }
      },
      adminPay: (a) => {
        ((s.renewPlan = "monthly"), Ja(a.dataset.id));
      },
      adminOpen: (a) => Ba(a.dataset.id, !0),
      adminPin: (a) => {
        const A = _(a.dataset.id);
        ((A.pin = yA()),
          J(),
          sa(
            `<h3>New PIN for ${h(A.name)}</h3><p class="sub">Give this PIN to ${h(A.owner)}. The old PIN no longer works.</p><div class="codebox"><div class="label">PIN</div><div class="code">${A.pin}</div></div><button class="btn primary lg block" data-act="closeModal">Done</button>`,
          ));
      },
      adminSuspend: (a) => {
        const A = _(a.dataset.id);
        if (A.cloud) {
          const off = A.status !== "suspended";
          return kTry(a, null, async () => {
            (await cloud.admin.setStatus(A.id, off ? "suspended" : "active", off ? "Paused by Kahera admin" : null),
              (s.adStores = await cloud.admin.stores()),
              aa(),
              D(),
              N(off ? `${A.name} is paused.` : `${A.name} is back on.`));
          });
        }
        ((A.status = A.status === "suspended" ? "active" : "suspended"),
          J(),
          aa(),
          D(),
          N(A.status === "suspended" ? `${A.name} is paused.` : `${A.name} is back on.`));
      },
    };
    (Object.assign(za, kActs),
      ["avShuffle", "avInitials", "avAuto", "avRemove"].forEach((k) => {
        const fn = za[k];
        za[k] = (...x) => {
          const r = fn(...x);
          return (s.view === "store" && kSyncLogo(), r);
        };
      }));
    (document.addEventListener("click", (a) => {
      const A = a.target.closest("[data-act]");
      if (!A) return;
      const t = za[A.dataset.act];
      t && (a.preventDefault(), t(A, a));
    }),
      document.addEventListener("input", (a) => {
        const A = a.target;
        if (A.id === "q") ((s.q = A.value), (m("#grid").innerHTML = Qa()));
        else if (A.id === "cash") {
          s.cash = A.value;
          const t = m("#cartf"),
            e = A.selectionStart;
          t.innerHTML = rA();
          const o = m("#cash");
          o.focus();
          try {
            o.setSelectionRange(e, e);
          } catch {}
        } else if (A.id === "invq") ((s.invQ = A.value), (m("#invtable").innerHTML = GA()));
        else if (A.id === "adq") ((s.adQ = A.value), (s.adPage = 1), (m("#adtable").innerHTML = Ua()));
        else if (A.dataset.rs != null) {
          s.rs.items[+A.dataset.rs][A.dataset.f] = A.value;
          const t = m("#rstotal");
          t && (t.textContent = M(s.rs.items.reduce((e, o) => e + Z(o.qty) * Z(o.cost), 0)));
        } else if (A.id === "rs-sup") {
          s.rs.supplier = A.value;
          const hn = m("#rs-suphint");
          hn && (hn.textContent = kTr(A.value.trim() && !kSupByName(A.value) ? "New supplier. It will be added to your suppliers." : ""));
        }
        else if (A.id === "pay-ref") s.payRef = A.value;
        else if (A.id === "ut-q") {
          s.utQ = A.value;
          const l0 = m("#utlist");
          l0 && (l0.innerHTML = kUtList());
        } else if (A.id === "dr-count") {
          const el = m("#drdiff"),
            v = A.value.trim();
          el && (el.textContent = v === "" ? "" : kDiffText(Math.round((Z(v) - Number(el.dataset.exp)) * 100) / 100));
          el && el.classList.toggle("off", v !== "" && Math.abs(Z(v) - Number(el.dataset.exp)) >= 0.005);
        } else if (A.id === "hs-q") {
          const H0 = kHist();
          ((H0.q = A.value), (H0.n = 50), kHistPaint());
        } else if (A.id === "cp-ref") s.cpRef = A.value;
        else if (A.id === "cu-q") {
          s.cuQ = A.value;
          const l0 = m("#culist");
          l0 && (l0.innerHTML = kCustRows());
        }
        else if ((A.id === "f-name" || A.id === "f-owner") && s.view === "register" && !s.reg.av)
          (clearTimeout(s.avT), (s.avT = setTimeout(Ea, 220)));
        else if (A.id === "p-name" && s.pf && !s.pf.img) (clearTimeout(s.nmT), (s.nmT = setTimeout(ia, 220)));
        else if (A.id === "p-cat" && s.pf) {
          ((s.pf.cat = A.value), s.pf.img || ia());
          const t = m("#catpick");
          t && (t.innerHTML = pA(A.value));
        }
      }),
      document.addEventListener("animationend", (a) => {
        if (a.animationName === "wfill" && s.view === "landing" && !document.hidden) {
          s.why = ((s.why || 0) + 1) % 3;
          const A = document.querySelector("#why .wrap");
          A && ((A.innerHTML = nA()), Ta());
        }
      }),
      document.addEventListener("change", async (a) => {
        if (a.target.id === "rp-day" && a.target.value) {
          const R = kRep();
          ((R.day = a.target.value), (R.range = "day"), D());
          return;
        }
        if (a.target.id === "hs-day" && a.target.value) {
          const H0 = kHist();
          ((H0.day = a.target.value), (H0.range = "day"), (H0.n = 50), D());
          return;
        }
        if ((a.target.id === "av-cam" || a.target.id === "av-lib") && a.target.files && a.target.files[0]) {
          const A = m("#avbox");
          A && (A.innerHTML = '<span class="phdef"><span class="spinner"></span></span>');
          let t = null;
          try {
            t = await bA(a.target.files[0], 240);
          } catch {
            N("That photo couldn't be used. Try another one.");
          }
          if (((a.target.value = ""), s.view === "register")) {
            (t && (s.reg.av = t), Ea());
            return;
          }
          const e = z();
          (e && t && ((s.avs[e.id] = t), (e.hasAv = !0), Y.save("av_" + e.id, { d: t }), e.cloud && kUploadLogo(e, t), J(), N("Photo saved.")), D());
          return;
        }
        if ((a.target.id === "ph-cam" || a.target.id === "ph-lib") && a.target.files && a.target.files[0]) {
          const A = m("#phbox");
          A && (A.innerHTML = '<span class="phdef"><span class="spinner"></span></span>');
          try {
            const t = await bA(a.target.files[0]);
            s.pf && ((s.pf.img = t), (s.pf.changed = !0), (s.pf.off = !1));
          } catch {
            N("That photo couldn't be used. Try another one.");
          }
          ((a.target.value = ""), ia());
          return;
        }
        a.target.id === "rs-from" && (s.rs.from = a.target.value);
        a.target.id === "rs-pick" && a.target.value && ((s.rs.supplier = f("rs-sup")), Ga(a.target.value), ua());
      }),
      document.addEventListener("keydown", (a) => {
        if (
          (a.key === "Escape" && m("#modal").classList.contains("open") && aa(),
          a.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(a.target.tagName))
        ) {
          const A = m("#q") || m("#invq") || m("#adq");
          A && (a.preventDefault(), A.focus());
        }
        if (a.key === "Enter" && a.target.tagName === "INPUT") {
          if (a.target.id === "q") {
            const t = m("#grid .tile");
            t &&
              !t.classList.contains("out") &&
              (Na(t.dataset.id, 1), (s.q = ""), (a.target.value = ""), (m("#grid").innerHTML = Qa()));
            return;
          }
          if (a.target.id === "cash") {
            const t = m('[data-act="checkout"]');
            t && !t.disabled && YA();
            return;
          }
          const A = a.target.closest("[data-enter]");
          if (A && za[A.dataset.enter]) {
            a.preventDefault();
            const t =
              A.querySelector(`[data-act="${A.dataset.enter}"]`) ||
              document.querySelector(`[data-act="${A.dataset.enter}"]`);
            za[A.dataset.enter](t || A, a);
          }
        }
      }));
    const gA = {
        // Settings menu
        "Your store": "Ang tindahan mo",
        "Plan and people": "Plan at mga tao",
        You: "Ikaw",
        "QR codes customers scan at the counter": "Mga QR na ini-scan ng suki sa tindahan",
        "Receipt text, paper size and low-stock alerts": "Sulat sa resibo, laki ng papel at babala sa stock",
        "Add cashiers and managers": "Magdagdag ng kahera at manager",
        "Who works in this store": "Sino ang nagtatrabaho rito",
        "Invite other stores and earn free days": "Mag-imbita ng ibang tindahan at kumita ng libreng araw",
        "Your name and password": "Pangalan at password mo",
        "Saved on this phone only": "Sa phone lang na ito naka-save",
        until: "hanggang",
        // Help and guides
        Help: "Tulong",
        Guide: "Gabay",
        "See the step-by-step guide": "Tingnan ang gabay na sunud-sunod",
        "Step-by-step guides. Tap Show me and Kahera points at the buttons.": "Mga gabay na sunud-sunod. Pindutin ang Ipakita at ituturo ng Kahera ang mga button.",
        // Plan payment by GCash
        "Pay with GCash": "Magbayad sa GCash",
        "Payment being checked": "Sinusuri ang bayad",
        "Send the amount with GCash": "Ipadala ang halaga sa GCash",
        "Send to": "Ipadala kay",
        "Reference number from your GCash receipt": "Reference number mula sa GCash receipt mo",
        "13 digits": "13 numero",
        "Send for checking": "Ipasuri ang bayad",
        "Kahera checks your payment, usually within a day. Your plan is extended once it's approved. Your store keeps working until your plan ends.":
          "Susuriin ng Kahera ang bayad mo, kadalasan sa loob ng isang araw. Mapapahaba ang plan mo kapag naaprubahan. Tuloy ang tindahan mo hanggang matapos ang plan.",
        "Kahera checks your payment, usually within a day. Your plan is extended once it's approved.":
          "Susuriin ng Kahera ang bayad mo, kadalasan sa loob ng isang araw. Mapapahaba ang plan mo kapag naaprubahan.",
        "Reference number": "Reference number",
        Sent: "Ipinadala",
        OK: "OK",
        "Check again": "Tingnan ulit",
        "Your last payment wasn't approved": "Hindi naaprubahan ang huling bayad mo",
        "Check your GCash receipt and send it again. Contact Kahera if you think this is a mistake.":
          "Tingnan ang GCash receipt mo at ipadala ulit. Kontakin ang Kahera kung sa tingin mo ay mali ito.",
        "Enter the reference number from your GCash receipt (13 digits).": "Ilagay ang reference number mula sa GCash receipt mo (13 numero).",
        "Payment sent for checking.": "Naipadala ang bayad para suriin.",
        "Still being checked.": "Sinusuri pa.",
        "Your payment wasn't approved. See Settings.": "Hindi naaprubahan ang bayad mo. Tingnan sa Settings.",
        "Payment approved. Your plan is extended.": "Naaprubahan ang bayad. Napahaba na ang plan mo.",
        "Agent or referral code": "Code ng agent o referral",
        "(optional)": "(hindi kailangan)",
        "From the Kahera agent who visited you, or the store code of a friend who uses Kahera.":
          "Mula sa Kahera agent na bumisita sa iyo, o ang store code ng kaibigang gumagamit ng Kahera.",
        "That agent or referral code doesn't exist. Check it, or leave the box empty.":
          "Walang ganyang code ng agent o referral. Tingnan ulit, o iwanang blangko.",
        "You can't use the code of your own store.": "Hindi mo puwedeng gamitin ang code ng sarili mong tindahan.",
        "Share Kahera, get a free month": "I-share ang Kahera, makakuha ng libreng isang buwan",
        "Your referral code": "Ang referral code mo",
        "When a store signs up with your code and pays for a plan, you both get 30 days free.":
          "Kapag may tindahang nag-sign up gamit ang code mo at nagbayad ng plan, pareho kayong may 30 araw na libre.",
        "Or send this link": "O ipadala ang link na ito",
        "Copy link": "Kopyahin ang link",
        Share: "I-share",
        "Link copied.": "Nakopya ang link.",
        "Select the link and copy it.": "Piliin ang link at kopyahin.",
        "Stores that joined with your code": "Mga tindahang sumali gamit ang code mo",
        "Free months you've earned": "Mga libreng buwan na nakuha mo",
        "Pick Monthly or Yearly.": "Pumili ng Buwanan o Taunan.",
        "Your last payment is still being checked. Wait for it before sending another.": "Sinusuri pa ang huling bayad mo. Hintayin ito bago magpadala ulit.",
        "That reference number was already used. Check your GCash receipt.": "Nagamit na ang reference number na iyan. Tingnan ang GCash receipt mo.",
        "Payments to check": "Mga bayad na susuriin",
        "No stores yet": "Wala pang tindahan",
        "Pay": "Bayaran",
        "Open": "Buksan",
        "inactive": "hindi aktibo",
        "GCash and BPI payments from store owners.": "Mga bayad sa GCash at BPI mula sa mga may-ari.",
        "All caught up": "Tapos na lahat",
        "New payments appear here for you to approve.": "Lalabas dito ang mga bagong bayad para aprubahan mo.",
        "Sales agents": "Mga sales agent",
        "They sign up stores and earn from each plan payment.": "Nagpapasali sila ng tindahan at kumikita sa bawat bayad sa plan.",
        "Add agent": "Magdagdag ng agent",
        "What an agent earns per store": "Kita ng agent sa bawat tindahan",
        "First sale": "Unang benta",
        "\u20b1996 if Yearly": "\u20b1996 kung Taunan",
        "Every payment after": "Bawat sumunod na bayad",
        "Through the store's 2nd year": "Hanggang ika-2 taon ng tindahan",
        "Every payment": "Bawat bayad",
        "From the store's 3rd year on": "Mula ika-3 taon ng tindahan",
        "Agents ask for their money from their Kahera page. Send it by GCash within 24 to 48 hours.": "Humihingi ng bayad ang mga agent sa Kahera page nila. Ipadala ito sa GCash sa loob ng 24 hanggang 48 oras.",
        "No agents yet": "Wala pang agent",
        "Become an agent": "Maging agent",
        "Become a Kahera agent": "Maging Kahera agent",
        "Agent details": "Detalye ng agent",
        "It takes about 3 minutes. First, create the account you'll use to see your stores and withdraw what you earn.": "Mga 3 minuto lang ito. Gumawa muna ng account. Dito mo makikita ang mga tindahan mo at iwi-withdraw ang kinita mo.",
        "Your agent code is ready right after this. No joining fee.": "Makukuha mo agad ang agent code mo pagkatapos nito. Walang joining fee.",
        "Your GCash number": "GCash number mo",
        "We send your earnings here. Check it carefully.": "Dito namin ipapadala ang kinita mo. Suriin nang mabuti.",
        "You earn \u20b1100 when a store you signed up makes its first monthly payment (\u20b1249), or \u20b1996 if it pays yearly. Nothing is earned during its free trial.": "Kikita ka ng \u20b1100 kapag nagbayad ng unang buwanang plan (\u20b1249) ang tindahang na-sign up mo, o \u20b1996 kung taunan. Wala pang kita habang naka-free trial sila.",
        "Get my agent code": "Kunin ang agent code ko",
        "You're a Kahera agent": "Kahera agent ka na",
        "Give your code or link to every store you sign up, so it counts as yours.": "Ibigay ang code o link mo sa bawat tindahang isa-sign up mo, para mabilang na sa iyo.",
        "Your agent code": "Ang agent code mo",
        "Your sign-up link": "Ang sign-up link mo",
        "Next: read the 4 short lessons, then practise on the demo store before your first visit.": "Susunod: basahin ang 4 na maiikling aralin, tapos mag-practice sa demo store bago ang una mong bisita.",
        "Open my agent page": "Buksan ang agent page ko",
        "Read the agent guide": "Basahin ang gabay ng agent",
        "Want to earn by signing up stores?": "Gusto mo bang kumita sa pag-sign up ng mga tindahan?",
        "Enter a 10-digit GCash number, like 917 123 4567.": "Maglagay ng 10-digit na GCash number, tulad ng 917 123 4567.",
        "This agent account was switched off. Message the Kahera page on Facebook.": "Naka-off ang agent account na ito. I-message ang Kahera page sa Facebook.",
        "You can't use your own agent code for your own store. Leave the box empty.": "Hindi mo puwedeng gamitin ang sarili mong agent code sa sarili mong tindahan. Iwanang blangko.",
        "Add one to get their AG- code and sign-up link.": "Magdagdag para makuha ang AG- code at sign-up link nila.",
        "Owed to agents now": "Utang sa mga agent ngayon",
        "Owed now": "Utang ngayon",
        "Earned in all": "Kabuuang kita",
        "Asked to withdraw": "Humiling ng withdraw",
        Refresh: "I-refresh",
        "Find each reference number and amount in Kahera's GCash before approving.": "Hanapin ang bawat reference number at halaga sa GCash ng Kahera bago aprubahan.",
        Check: "Suriin",
        "Check payment": "Suriin ang bayad",
        "Plan ends now": "Katapusan ng plan ngayon",
        "New end date if approved": "Bagong katapusan kapag inaprubahan",
        "Open Kahera's GCash and find this reference number and amount before approving.":
          "Buksan ang GCash ng Kahera at hanapin ang reference number at halagang ito bago aprubahan.",
        "Approve and extend plan": "Aprubahan at pahabain ang plan",
        "Or reject it. Reason the owner will see": "O tanggihan. Dahilang makikita ng may-ari",
        "e.g. No GCash payment with this reference number": "hal. Walang GCash na bayad sa reference number na ito",
        "Reject payment": "Tanggihan ang bayad",
        "Say why the payment is rejected. The owner will see it.": "Sabihin kung bakit tinanggihan ang bayad. Makikita ito ng may-ari.",
        "Payment rejected. The owner will see the reason.": "Tinanggihan ang bayad. Makikita ng may-ari ang dahilan.",
        "This payment was already checked.": "Nasuri na ang bayad na ito.",
        "Email confirmed.": "Nakumpirma na ang email.",
        "Your stores": "Mga tindahan mo",
        "Signed in as": "Naka-sign in bilang",
        "Invitations": "Mga imbitasyon",
        "invited you as": "ay nag-imbita sa iyo bilang",
        "The owner": "Ang may-ari",
        "Manager": "Manager",
        "Cashier": "Kahera",
        "Decline": "Tanggihan",
        "Join": "Sumali",
        "You don't have a store yet. Register one, or ask a store owner to invite this email.": "Wala ka pang tindahan. Magrehistro ng isa, o hilingin sa may-ari ng tindahan na imbitahan ang email na ito.",
        "Reset your password": "I-reset ang password mo",
        "Enter the email you registered with. We'll send you a 6-digit code.": "Ilagay ang email na ginamit mo sa pagrehistro. Padadalhan ka namin ng 6-digit na code.",
        "Email": "Email",
        "Send code": "Ipadala ang code",
        "Set a new password": "Gumawa ng bagong password",
        "If an account uses": "Kung may account na gumagamit ng",
        ", we sent it a 6-digit code.": ", pinadalhan namin ito ng 6-digit na code.",
        "6-digit code": "6-digit na code",
        "New password": "Bagong password",
        "At least 8 characters, with letters and numbers.": "Hindi bababa sa 8 character, may letra at numero.",
        "Set new password": "I-save ang bagong password",
        "No code? Check your spam folder, or": "Walang code? Tingnan ang spam folder mo, o",
        "send a new code": "magpadala ng bagong code",
        "You're a cashier in this store. Only the owner can add or remove people.": "Kahera ka sa tindahang ito. Ang may-ari lang ang puwedeng magdagdag o mag-alis ng tao.",
        "Leave this store": "Umalis sa tindahang ito",
        "Loading people…": "Kinukuha ang mga tao…",
        "Try again": "Subukan ulit",
        "(you)": "(ikaw)",
        "Removed": "Inalis",
        "Add back": "Ibalik",
        "Role": "Tungkulin",
        "Waiting to join": "Naghihintay sumali",
        "until": "hanggang",
        "Invite by email": "Mag-imbita gamit ang email",
        "They join by signing in to Kahera with this email. Invitations last 7 days. Cashiers can sell; managers can also manage products and restocks.": "Makakasali sila kapag nag-sign in sa Kahera gamit ang email na ito. Pitong araw ang bisa ng imbitasyon. Puwedeng magbenta ang kahera; ang manager ay puwede ring mag-ayos ng paninda at restock.",
        "Send invitation": "Ipadala ang imbitasyon",
        "Store email": "Email ng tindahan",
        "Registered business name": "Rehistradong pangalan ng negosyo",
        "Street address": "Kalye at numero",
        "Province": "Probinsya",
        "ZIP code": "ZIP code",
        "TIN": "TIN",
        "Shown on receipts only if you turn it on below.": "Lalabas lang sa resibo kapag binuksan mo sa ibaba.",
        "Currency: Philippine peso (₱) · Time zone: Philippines (Asia/Manila)": "Pera: Piso (₱) · Oras: Pilipinas (Asia/Manila)",
        "Only the store owner can change these details.": "Ang may-ari lang ng tindahan ang puwedeng magpalit nito.",
        "Receipts and products": "Resibo at paninda",
        "Receipt header": "Itaas ng resibo",
        "Receipt footer": "Ibaba ng resibo",
        "Receipt paper": "Papel ng resibo",
        "Default unit for new products": "Karaniwang unit ng bagong paninda",
        "Warn me when stock is at or below": "Paalalahanan ako kapag ang stock ay umabot o bumaba sa",
        "Show address on receipts": "Ipakita ang address sa resibo",
        "Show mobile number on receipts": "Ipakita ang mobile number sa resibo",
        "Show TIN on receipts": "Ipakita ang TIN sa resibo",
        "Show cashier's name on receipts": "Ipakita ang pangalan ng kahera sa resibo",
        "Track stock for new products": "Bilangin ang stock ng bagong paninda",
        "Save settings": "I-save ang settings",
        "Your role": "Tungkulin mo",
        "People": "Mga tao",
        "Your account": "Account mo",
        "Your name": "Pangalan mo",
        "Save name": "I-save ang pangalan",
        "Password": "Password",
        "Current password": "Kasalukuyang password",
        "Change password": "Palitan ang password",
        "Lost a phone? Sign out everywhere, then sign in again on the devices you still use.": "Nawalan ng phone? Mag-sign out sa lahat, tapos mag-sign in ulit sa mga device na gamit mo pa.",
        "Sign out of all devices": "Mag-sign out sa lahat ng device",
        "Synced": "Naka-sync",
        "Syncing…": "Nagsi-sync…",
        "Offline": "Offline",
        "Not synced yet": "Hindi pa naka-sync",
        "Everything on this phone is saved to your account.": "Naka-save na sa account mo ang lahat ng nasa phone na ito.",
        "Sales are kept on this phone and sent when you're back online.": "Naka-save ang benta sa phone na ito at ipapadala pagbalik ng internet.",
        "Kahera will try again shortly.": "Susubukan ulit ng Kahera maya-maya.",
        "Changes not saved": "Mga pagbabagong hindi na-save",
        "The server didn't accept these. They are no longer counted on this phone.": "Hindi ito tinanggap ng server. Hindi na rin ito binibilang sa phone na ito.",
        "Your role in this store can't do this.": "Hindi ito pwede sa role mo sa tindahang ito.",
        "A product in it was deleted.": "May produkto rito na nabura na.",
        "The product was deleted.": "Nabura na ang produkto.",
        "This store's plan has ended.": "Natapos na ang plano ng tindahang ito.",
        "This store is paused.": "Naka-pause ang tindahang ito.",
        "It is more than 60 days old.": "Lampas na ito ng 60 araw.",
        "The server couldn't accept it.": "Hindi ito natanggap ng server.",
        "Restock": "Restock",
        "Stock change": "Pagbabago sa stock",
        "Other change": "Ibang pagbabago",
        "Expired or damaged": "Expired o sira",
        "Wrong item": "Maling item",
        "Customer changed their mind": "Nagbago ang isip ng customer",
        "Other": "Iba pa",
        "Refund or return": "Refund o ibalik",
        "already refunded": "na-refund na",
        "sold": "nabenta",
        "returned": "ibinalik",
        "Put the items back in stock": "Ibalik ang mga item sa stock",
        "Give the money back as": "Ibalik ang pera bilang",
        "Take off utang": "Ibawas sa utang",
        "Refund": "Refund",
        "Give the money back in cash instead.": "Ibalik na lang ang pera bilang cash.",
        "Refunded": "Na-refund",
        "Part refunded": "Bahagyang na-refund",
        "Sales history": "Kasaysayan ng benta",
        "e.g. Puregold, palengke, Mang Ben (delivery)": "hal. Puregold, palengke, Mang Ben (nagde-deliver)",
        "e.g. Delivers Tuesdays, pay in 7 days": "hal. Nagde-deliver tuwing Martes, bayad sa loob ng 7 araw",
        "Suppliers": "Mga supplier",
        "Add supplier": "Magdagdag ng supplier",
        "Edit supplier": "I-edit ang supplier",
        "No restocks yet": "Wala pang restock",
        "this month": "ngayong buwan",
        "Save where you buy your stock, with their number, to see how much you spend at each. Suppliers you type in a restock are added here too.": "I-save kung saan ka bumibili ng paninda, kasama ang numero nila, para makita kung magkano ang gastos mo sa bawat isa. Kasama rin dito ang mga supplier na tina-type mo sa restock.",
        "Call": "Tawagan",
        "Text": "I-text",
        "All time": "Lahat ng panahon",
        "Restocks": "Mga restock",
        "Last bought": "Huling bili",
        "What you buy here": "Mga binibili mo rito",
        "Restock from here": "Mag-restock dito",
        "Enter the supplier's name.": "Ilagay ang pangalan ng supplier.",
        "You already have a supplier with that name.": "May supplier ka nang ganyan ang pangalan.",
        "Supplier saved.": "Na-save ang supplier.",
        "Tap again to remove": "I-tap ulit para alisin",
        "New supplier. It will be added to your suppliers.": "Bagong supplier. Idadagdag ito sa mga supplier mo.",
        "Spending by supplier": "Gastos sa bawat supplier",
        "No supplier": "Walang supplier",
        "1 restock": "1 restock",
        "1 product": "1 produkto",
        "No products yet": "Wala pang produkto",
        "Ask the store owner or a manager to add the products you sell. They will show up here.": "Hilingin sa may-ari o manager na idagdag ang mga paninda. Lalabas sila rito.",
        "End of day": "Pagsara ng araw",
        "End-of-day summary": "Buod ng araw",
        "Profit": "Kita",
        "Sold": "Nabenta",
        "customer": "customer",
        "customers": "customer",
        "margin": "margin",
        "No cost set": "Walang puhunan",
        "Stock for 1 day": "Stock para sa 1 araw",
        "Show top 10": "Ipakita ang top 10",
        "Not selling": "Hindi nabebenta",
        "In stock but not sold on these days.": "May stock pero hindi nabenta sa mga araw na ito.",
        "tied up in stock.": "nakatali sa stock.",
        "Never sold": "Hindi pa nabenta",
        "Show fewer": "Ipakita ang mas kaunti",
        "Everything is selling": "Lahat ay nabebenta",
        "Every product in stock sold at least once on these days.": "Bawat produktong may stock ay nabenta kahit isang beses sa mga araw na ito.",
        "Net sales": "Netong benta",
        "Money in": "Perang pumasok",
        "Sold on utang": "Inutang",
        "Utang paid back": "Bayad sa utang",
        "Expected": "Inaasahan",
        "Expected now": "Inaasahan ngayon",
        "Counted": "Nabilang",
        "Difference": "Diperensya",
        "The drawer is still open.": "Bukas pa ang kaha.",
        "Best sellers": "Pinakamabenta",
        "Copy": "Kopyahin",
        "Share": "I-share",
        "Summary copied. Paste it in a message.": "Nakopya ang buod. I-paste ito sa mensahe.",
        "Couldn't copy. Try again.": "Hindi nakopya. Subukan ulit.",
        "See all": "Tingnan lahat",
        "Yesterday": "Kahapon",
        "7 days": "7 araw",
        "30 days": "30 araw",
        "All": "Lahat",
        "Pick a day": "Pumili ng araw",
        "Search items, customers or amounts": "Maghanap ng item, customer o halaga",
        "Search sales": "Maghanap ng benta",
        "Show more": "Ipakita pa",
        "No sales match your search.": "Walang bentang tugma sa hinahanap mo.",
        "No sales on these days.": "Walang benta sa mga araw na ito.",
        "This demo store keeps receipts for its most recent 400 sales.": "Ang demo store na ito ay nagtatago ng resibo ng huling 400 benta lang.",
        "Receipts for this day are not on this phone yet.": "Wala pa sa phone na ito ang mga resibo ng araw na ito.",
        "1 item": "1 item",
        "Returned items": "Ibinalik na items",
        "The sale was already refunded.": "Na-refund na ang bentang ito.",
        "That is more than what was sold.": "Mas marami iyan sa nabenta.",
        "The customer's utang is smaller than the refund.": "Mas maliit ang utang ng customer kaysa sa refund.",
        "The sale is not on the server.": "Wala sa server ang benta.",
        "Cash sales": "Cash na benta",
        "Utang paid in cash": "Bayad sa utang (cash)",
        "Cash added": "Idinagdag na pera",
        "Refunds": "Refund",
        "Expenses from the drawer": "Gastos mula sa kaha",
        "Restocks from the drawer": "Restock mula sa kaha",
        "Cash taken out": "Kinuhang pera",
        "Drawer": "Kaha",
        "Open drawer": "Buksan ang kaha",
        "Open the cash drawer": "Buksan ang kaha",
        "Count the cash in the drawer before you start selling.": "Bilangin ang pera sa kaha bago magbenta.",
        "Starting cash": "Panimulang pera",
        "counted": "nabilang",
        "Should be in the drawer": "Dapat nasa kaha",
        "GCash, BPI and utang sales are not counted here; only cash.": "Hindi kasama rito ang GCash, BPI at utang; cash lang.",
        "Close drawer": "Isara ang kaha",
        "Add cash": "Magdagdag ng pera",
        "Take out cash": "Kumuha ng pera",
        "Close the drawer": "Isara ang kaha",
        "Count all the cash in the drawer.": "Bilangin ang lahat ng pera sa kaha.",
        "Cash counted": "Nabilang na pera",
        "e.g. Gave ₱20 sukli from my pocket": "hal. Nagbigay ng ₱20 sukli mula sa bulsa",
        "Enter the starting cash.": "Ilagay ang panimulang pera.",
        "Enter the cash you counted.": "Ilagay ang nabilang na pera.",
        "Drawer closed": "Sarado na ang kaha",
        "Should be": "Dapat",
        "Add cash to the drawer": "Magdagdag ng pera sa kaha",
        "Take cash out of the drawer": "Kumuha ng pera sa kaha",
        "Reason": "Dahilan",
        "e.g. Added coins for sukli": "hal. Nagdagdag ng barya para sa sukli",
        "e.g. Deposited to the bank": "hal. Idineposito sa bangko",
        "Write a short reason.": "Sumulat ng maikling dahilan.",
        "Another phone already opened the drawer.": "May ibang phone na nagbukas na ng kaha.",
        "The drawer was already closed.": "Sarado na ang kaha.",
        "Expenses": "Gastos",
        "Who owes the store, and what they have paid back.": "Sino ang may utang sa tindahan, at magkano na ang nabayaran.",
        "Rent, electricity and other costs, and what is left after them.": "Upa, kuryente at iba pang gastos, at kung magkano ang natitira.",
        "Money out": "Labas na pera",
        "Customer": "Customer",
        "Search or type a new name": "Hanapin o mag-type ng bagong pangalan",
        "Utang now": "Utang ngayon",
        "Pick another": "Pumili ng iba",
        "Add to utang": "Ilista sa utang",
        "Added to utang": "Nailista sa utang",
        "Pick the customer for this utang.": "Pumili ng customer para sa utang na ito.",
        "Total utang": "Kabuuang utang",
        "Customers with utang": "May utang",
        "Paid back this month": "Nabayaran ngayong buwan",
        "Search customers": "Maghanap ng customer",
        "Add customer": "Magdagdag ng customer",
        "Last utang activity": "Huling utang",
        "Paid up": "Bayad na",
        "No customers match your search.": "Walang customer na tugma.",
        "No customers yet. Add one here, or pick Utang at the till.": "Wala pang customer. Magdagdag dito, o piliin ang Utang sa benta.",
        "No phone number": "Walang numero",
        "Limit": "Limit",
        "Edit": "I-edit",
        "History": "Kasaysayan",
        "Paid": "Nagbayad",
        "No utang yet.": "Wala pang utang.",
        "owes": "may utang na",
        "Amount paid": "Halagang ibinayad",
        "Save payment": "I-save ang bayad",
        "Enter the amount paid.": "Ilagay ang ibinayad.",
        "That's more than the utang balance.": "Mas malaki iyan sa utang.",
        "Edit customer": "I-edit ang customer",
        "Name": "Pangalan",
        "Notes": "Tala",
        "Utang limit": "Limit ng utang",
        "No limit": "Walang limit",
        "You can set an utang limit after their first utang.": "Pwede kang maglagay ng limit pagkatapos ng una nilang utang.",
        "You can set a limit after their first utang.": "Pwede kang maglagay ng limit pagkatapos ng una nilang utang.",
        "Save": "I-save",
        "Remove customer": "Alisin ang customer",
        "Enter the customer's name.": "Ilagay ang pangalan ng customer.",
        "Check the mobile number.": "Tingnan ulit ang mobile number.",
        "Enter a valid limit, or leave it blank.": "Maglagay ng tamang limit, o iwanang blangko.",
        "Connect to the internet to change the utang limit.": "Mag-internet muna para mapalitan ang limit ng utang.",
        "Customer saved.": "Na-save ang customer.",
        "Expenses this month": "Gastos ngayong buwan",
        "Est. profit from sales": "Tantyang tubo sa benta",
        "Left after expenses": "Natira pagkatapos ng gastos",
        "Add expense": "Magdagdag ng gastos",
        "Remove expense": "Alisin ang gastos",
        "No expenses yet. Record rent, electricity, transport and other costs here to see what is left after expenses.": "Wala pang gastos. Ilista rito ang upa, kuryente, pamasahe at iba pa para makita kung magkano ang natitira.",
        "Paid from": "Saan kinuha",
        "Note": "Tala",
        "e.g. Meralco, November": "hal. Meralco, Nobyembre",
        "Save expense": "I-save ang gastos",
        "Enter the amount.": "Ilagay ang halaga.",
        "Tap again": "Pindutin ulit",
        "Expense removed.": "Naalis ang gastos.",
        "Cash drawer": "Kaha",
        "Owner's pocket": "Sariling bulsa",
        "Rent": "Upa",
        "Electricity": "Kuryente",
        "Water": "Tubig",
        "Transport": "Pamasahe",
        "Supplies": "Gamit",
        "Wages": "Sahod",
        "e.g. Pays every 15th": "hal. Nagbabayad tuwing a-15",
        "Utang": "Utang",
        "Today by payment:": "Ngayon, ayon sa bayad:",
        "GCash and BPI": "GCash at BPI",
        "Add your store's QR codes. At the counter, tap Show QR so the customer can scan and pay you directly.": "Idagdag ang mga QR code ng tindahan mo. Sa tindahan, pindutin ang Show QR para ma-scan ng customer at diretsong makabayad sa iyo.",
        "No QR yet": "Wala pang QR",
        "Tap to enlarge": "Pindutin para lumaki",
        "Tap to upload": "Pindutin para mag-upload",
        "Pay with": "Magbayad gamit ang",
        "Paid with": "Binayaran gamit ang",
        "Letters and numbers": "Mga letra at numero",
        "Back to payment": "Bumalik sa bayad",
        "Scan to pay Kahera for your plan.": "I-scan para bayaran ang Kahera para sa plano mo.",
        "Your store's QR.": "QR ng tindahan mo.",
        "Check your receipt and send it again. Contact Kahera if you think this is a mistake.":
          "Tingnan ang receipt mo at ipadala ulit. Kontakin ang Kahera kung sa tingin mo ay mali ito.",
        "Enter the reference number from your receipt.": "Ilagay ang reference number mula sa receipt mo.",
        "Enter the reference number from your BPI receipt.": "Ilagay ang reference number mula sa BPI receipt mo.",
        "Reference number from your BPI receipt": "Reference number mula sa BPI receipt mo",
        "That reference number was already used. Check your receipt.": "Nagamit na ang reference number na iyan. Tingnan ang receipt mo.",
        "Find each reference number and amount in Kahera's GCash or BPI (see Paid with) before approving.":
          "Hanapin ang bawat reference number at halaga sa GCash o BPI ng Kahera (tingnan ang Binayaran gamit ang) bago aprubahan.",
        "e.g. No payment with this reference number": "hal. Walang bayad sa reference number na ito",
        "Upload": "Mag-upload",
        "Replace": "Palitan",
        "Reference no.": "Reference no.",
        "From the customer's receipt": "Mula sa resibo ng customer",
        "Connect to the internet to upload a QR.": "Mag-internet muna para ma-upload ang QR.",
        "Connect to the internet to remove a QR.": "Mag-internet muna para maalis ang QR.",
        "Copy products": "Kopyahin ang mga produkto",
        "Not now": "Mamaya na",
        "Copy into": "Kopyahin sa",
        "Past sales stay on this phone only.": "Sa phone na ito lang mananatili ang mga lumang benta.",
        "These products are already in your store.": "Nasa tindahan mo na ang mga produktong ito.",
        "A change could not be saved. Tap the red notice to see why.": "May pagbabagong hindi na-save. Pindutin ang pulang abiso para makita kung bakit.",
        "Some changes are not synced yet. Connect to the internet first, or tap Sign out again to discard them.": "May mga pagbabagong hindi pa naka-sync. Mag-internet muna, o pindutin ulit ang Sign out para itapon ang mga ito.",
        "A new version of Kahera is ready.": "May bagong bersyon ng Kahera.",
        "Update": "I-update",
        "Create your account": "Gumawa ng account",
        "You'll sign in with this email and password on any phone or computer.": "Ito ang email at password na gagamitin mo sa pag-sign in sa kahit anong phone o computer.",
        "Your full name": "Buong pangalan mo",
        "Create a password": "Gumawa ng password",
        "Already have an account?": "May account ka na?",
        "Check your email": "Tingnan ang email mo",
        "We sent a 6-digit code to": "Nagpadala kami ng 6-digit na code sa",
        ". Enter it to confirm your email.": ". Ilagay ito para makumpirma ang email mo.",
        "Change email": "Palitan ang email",
        "Confirm email": "Kumpirmahin ang email",
        "Create my store": "Gawin ang tindahan ko",
        "Verify email": "Kumpirmahin ang email",
        "Sign in any time with your email and password.": "Mag-sign in kahit kailan gamit ang email at password mo.",
        "Online payment opens soon. You can pay for your plan from Settings before your trial ends.": "Malapit nang magbukas ang online na bayad. Puwede kang magbayad sa Settings bago matapos ang trial mo.",
        "Sign in to Kahera": "Mag-sign in sa Kahera",
        "Enter the email and password you registered with.": "Ilagay ang email at password na ginamit mo sa pagrehistro.",
        "Sign in with your Kahera admin account.": "Mag-sign in gamit ang Kahera admin account mo.",
        "This copy of Kahera is not connected to its server, so you can only try the demo.": "Hindi nakakonekta sa server ang Kahera na ito, kaya demo lang ang puwede mong subukan.",
        "Forgot your password?": "Nakalimutan ang password?",
        "Your session has expired. Please sign in again.": "Nag-expire na ang session mo. Mag-sign in ulit.",
        "Ask the store owner to renew the plan.": "Hilingin sa may-ari ng tindahan na i-renew ang plan.",
        "My stores": "Mga tindahan ko",
        "Back to admin": "Balik sa admin",
        "Store details, plan, people and your account.": "Detalye ng tindahan, plan, mga tao at account mo.",
        "Store details and plan.": "Detalye ng tindahan at plan.",
        "Demo store": "Demo na tindahan",
        "This store lives only on this device and is for trying Kahera. Register to sign in with your email, invite your staff and set up receipts.": "Nasa device na ito lang ang tindahang ito, pang-subok ng Kahera. Magrehistro para makapag-sign in gamit ang email, makapag-imbita ng tauhan at maayos ang resibo.",
        "Online payment with GCash, BPI and card opens soon. Your store keeps working until your plan ends.": "Malapit nang magbukas ang bayad gamit ang GCash, BPI at card. Gagana ang tindahan mo hanggang matapos ang plan.",
        "You're signed in as": "Naka-sign in ka bilang",
        ", which is not a Kahera admin account.": ", na hindi Kahera admin account.",
        "Owner email": "Email ng may-ari",
        "Stores appear here when owners register.": "Lalabas dito ang mga tindahan kapag nagrehistro ang may-ari.",
        "Secure sign-in for you and your staff": "Ligtas na sign-in para sa iyo at sa tauhan mo",
        "Pick a plan, create your account and add your store details.": "Pumili ng plan, gumawa ng account at ilagay ang detalye ng tindahan.",
        "Demo store opened.": "Binuksan ang demo na tindahan.",
        "Demo store created.": "Handa na ang demo na tindahan.",
        "We sent a new code.": "Nagpadala kami ng bagong code.",
        "Password changed.": "Napalitan na ang password.",
        "You joined the store.": "Sumali ka na sa tindahan.",
        "Removed from the store.": "Inalis sa tindahan.",
        "Role updated.": "Napalitan ang tungkulin.",
        "Settings saved.": "Na-save ang settings.",
        "Name saved.": "Na-save ang pangalan.",
        "Signed out of all devices.": "Naka-sign out na sa lahat ng device.",
        "This account is not a Kahera admin.": "Hindi Kahera admin ang account na ito.",
        "Confirm your email first. We sent you a new code.": "Kumpirmahin muna ang email mo. Nagpadala kami ng bagong code.",
        "The photo couldn't be uploaded. Check your connection and try again.": "Hindi na-upload ang litrato. Tingnan ang internet mo at subukan ulit.",
        "Your store is ready, but the photo couldn't be uploaded. Add it again in Settings.": "Handa na ang tindahan mo, pero hindi na-upload ang litrato. Idagdag ulit sa Settings.",
        "Enter your full name.": "Ilagay ang buong pangalan mo.",
        "Enter a valid email address.": "Maglagay ng tamang email address.",
        "Use at least 8 characters.": "Gumamit ng hindi bababa sa 8 character.",
        "Use both letters and numbers.": "Gumamit ng letra at numero.",
        "Use 72 characters or fewer.": "Hanggang 72 character lang.",
        "The two passwords don't match.": "Hindi magkapareho ang dalawang password.",
        "Enter the 6-digit code from the email.": "Ilagay ang 6-digit na code mula sa email.",
        "Enter your password.": "Ilagay ang password mo.",
        "Enter your current password.": "Ilagay ang kasalukuyang password mo.",
        "Enter your name.": "Ilagay ang pangalan mo.",
        "The ZIP code has 4 digits.": "Apat na digit ang ZIP code.",
        "Write the TIN like 123-456-789-000.": "Isulat ang TIN nang ganito: 123-456-789-000.",
        "An account with that email already exists. Sign in instead.": "May account na ang email na iyan. Mag-sign in na lang.",
        "That email and password don't match. Check them and try again.": "Hindi tugma ang email at password. Tingnan at subukan ulit.",
        "Confirm your email first. We sent you a 6-digit code.": "Kumpirmahin muna ang email mo. Nagpadala kami ng 6-digit na code.",
        "Use at least 8 characters, with letters and numbers.": "Gumamit ng hindi bababa sa 8 character, may letra at numero.",
        "That code is wrong or has expired. Check it or send a new one.": "Mali o expired na ang code. Tingnan ulit o magpadala ng bago.",
        "Too many emails sent. Wait a minute, then try again.": "Masyadong maraming email ang naipadala. Maghintay ng isang minuto, tapos subukan ulit.",
        "Too many tries. Wait a minute, then try again.": "Masyadong maraming subok. Maghintay ng isang minuto, tapos subukan ulit.",
        "Your new password must be different from the old one.": "Dapat iba ang bagong password sa luma.",
        "Your session has ended. Please sign in again.": "Natapos na ang session mo. Mag-sign in ulit.",
        "Check the email address and try again.": "Tingnan ang email address at subukan ulit.",
        "Confirm your email first.": "Kumpirmahin muna ang email mo.",
        "You don't have permission to do that in this store.": "Wala kang pahintulot gawin iyan sa tindahang ito.",
        "An account can own up to 5 stores.": "Hanggang 5 tindahan lang ang puwede sa isang account.",
        "Pick Manager or Cashier.": "Pumili ng Manager o Kahera.",
        "That person is already in this store.": "Kasama na sa tindahang ito ang taong iyan.",
        "This store has too many pending invitations. Cancel some first.": "Masyadong maraming naghihintay na imbitasyon. Kanselahin muna ang ilan.",
        "This invitation is not for your account.": "Hindi para sa account mo ang imbitasyong ito.",
        "This invitation was already used or cancelled.": "Nagamit na o kinansela ang imbitasyong ito.",
        "This invitation has expired. Ask the owner to send a new one.": "Expired na ang imbitasyong ito. Humingi ng bago sa may-ari.",
        "The owner's access can't be changed.": "Hindi puwedeng palitan ang access ng may-ari.",
        "This store is paused. Contact Kahera support.": "Naka-pause ang tindahang ito. Kontakin ang Kahera support.",
        "This store's plan has ended. Renew to make changes.": "Tapos na ang plan ng tindahang ito. Mag-renew para makapagbago.",
        "Your current password is incorrect.": "Mali ang kasalukuyang password mo.",
        "Something went wrong. Please try again.": "May nangyaring mali. Subukan ulit.",
        "You're offline. Connect to the internet and try again.": "Offline ka. Kumonekta sa internet at subukan ulit.",
        "Some details are not in the right format. Check them and try again.": "May detalyeng mali ang format. Tingnan at subukan ulit.",
        "Kahera is not connected to its server on this copy of the app.": "Hindi nakakonekta sa server ang Kahera na ito.",
        "Paused by Kahera admin": "Pinause ng Kahera admin",
        "(optional)": "(opsyonal)",
        ", less than a sachet of 3-in-1.": ", mas mura pa sa isang sachet ng 3-in-1.",
        "/month": "/buwan",
        "/year": "/taon",
        "About 10 minutes": "Mga 10 minuto",
        "About 2 minutes": "Mga 2 minuto",
        "Access until": "May access hanggang",
        Account: "Account",
        Actions: "Aksyon",
        Active: "Aktibo",
        "Active until": "Aktibo hanggang",
        "Add a product": "Magdagdag ng paninda",
        "Add a store": "Magdagdag ng tindahan",
        "Add common items": "Idagdag ang karaniwang paninda",
        "Add item": "Magdagdag",
        "Add one": "Dagdagan ng isa",
        "Add product": "Magdagdag ng paninda",
        "Add something you sell.": "Magdagdag ng paninda mo.",
        "Add store": "Magdagdag ng tindahan",
        "Add the products you sell with their prices and current stock. You can also start with a list of common sari-sari items and edit from there.":
          "Ilagay ang mga paninda mo kasama ang presyo at stock. Puwede ka ring magsimula sa listahan ng karaniwang paninda sa sari-sari store at baguhin na lang.",
        "Add your paninda": "Ilagay ang paninda mo",
        "Add your paninda to start selling": "Ilagay ang paninda mo para makapagbenta",
        Admin: "Admin",
        All: "Lahat",
        "All features included": "Kasama lahat ng feature",
        "All stocked up": "Kumpleto ang stock",
        "All features": "Lahat ng feature",
        Amount: "Halaga",
        "Amount due today": "Babayaran ngayon",
        "Any phone": "Kahit anong phone",
        "Applied to every sale": "Sinusunod sa bawat benta",
        Auto: "Auto",
        "Auto-generated picture": "Kusang ginawang larawan",
        "Average sale": "Karaniwang benta",
        Back: "Bumalik",
        "Bank transfer": "Bank transfer",
        Barangay: "Barangay",
        Benta: "Benta",
        "Best day": "Pinakamabentang araw",
        "Best month": "Pinakamabentang buwan",
        "Best seller": "Pinakamabenta",
        "Best sellers, 30 days": "Pinakamabenta, 30 araw",
        "Billed every 30 days": "Sinisingil kada 30 araw",
        "Billed every 30 days. Cancel any time. That's around":
          "Sinisingil kada 30 araw. Puwedeng ihinto anumang oras. Iyan ay mga",
        "Billing period": "Panahon ng singil",
        "Can I switch between Monthly and Yearly?": "Puwede ba akong lumipat sa Buwanan o Taunan?",
        Cancel: "Kanselahin",
        "Cancel any time": "Puwedeng ihinto anumang oras",
        Card: "Card",
        "Card number": "Numero ng card",
        Cash: "Cash",
        "Cash and GCash": "Cash at GCash",
        "Cash received": "Ibinayad na cash",
        Category: "Kategorya",
        "Category icon": "Icon ng kategorya",
        "Change PIN": "Palitan ang PIN",
        Charge: "Singilin",
        Choose: "Pumili",
        "Choose a plan": "Pumili ng plano",
        "Choose a product\u2026": "Pumili ng paninda\u2026",
        "Choose how you'd like to pay.": "Piliin kung paano ka magbabayad.",
        "City or municipality": "Lungsod o bayan",
        Clear: "Burahin",
        Close: "Isara",
        "Complete sale": "Tapusin ang benta",
        Confirm: "Kumpirmahin",
        Continue: "Magpatuloy",
        Cost: "Puhunan",
        "Cost each": "Puhunan bawat isa",
        "Counting sukli\u2026": "Binibilang ang sukli\u2026",
        "Create PIN and continue": "Gumawa ng PIN at magpatuloy",
        "Create a 4-digit PIN": "Gumawa ng 4-digit na PIN",
        "Create a 4-digit admin PIN. You'll use it to manage every store on Kahera.":
          "Gumawa ng 4-digit na admin PIN. Gagamitin mo ito sa pamamahala ng lahat ng tindahan sa Kahera.",
        "Enter the admin PIN to manage stores.": "Ilagay ang admin PIN para mapamahalaan ang mga tindahan.",
        "Admin PIN": "Admin PIN",
        "Enter it again": "Ulitin ito",
        "Current sale": "Kasalukuyang benta",
        Customers: "Mamimili",
        "Customers today": "Mamimili ngayon",
        "Daily sales and profit reports": "Araw-araw na ulat ng benta at kita",
        "Daily summary": "Buod ng araw",
        Dashboard: "Dashboard",
        Day: "Araw",
        Delete: "Burahin",
        Deliveries: "Mga delivery",
        Delivery: "Delivery",
        "Delivery and restock records": "Talaan ng delivery at restock",
        "Delivery saved": "Naitala ang delivery",
        "Delivery total": "Kabuuang delivery",
        "Do I need special hardware?": "Kailangan ko ba ng espesyal na gamit?",
        Done: "Tapos na",
        "Edit product": "I-edit ang paninda",
        "Ending within 7 days": "Matatapos sa loob ng 7 araw",
        Ends: "Matatapos",
        "Enter a selling price.": "Ilagay ang presyo ng benta.",
        "Enter the PIN again": "Ulitin ang PIN",
        "Enter the store name.": "Ilagay ang pangalan ng tindahan.",
        "Enter your card number, expiry and CVC.": "Ilagay ang numero ng card, expiry at CVC.",
        "Enter your store code and PIN.": "Ilagay ang store code at PIN mo.",
        "Enter your store name.": "Ilagay ang pangalan ng tindahan mo.",
        "Enter a product name.": "Ilagay ang pangalan ng paninda.",
        "Enter a 10-digit mobile number, like 917 123 4567.":
          "Ilagay ang 10-digit na mobile number, tulad ng 917 123 4567.",
        "Enter a 10-digit mobile number.": "Ilagay ang 10-digit na mobile number.",
        "Enter the owner's name.": "Ilagay ang pangalan ng may-ari.",
        "Enter your city or municipality.": "Ilagay ang lungsod o bayan mo.",
        "That PIN is incorrect.": "Mali ang PIN.",
        "The PIN must be 4 digits.": "Dapat 4 na digit ang PIN.",
        "Your PIN must be 4 digits.": "Dapat 4 na digit ang PIN mo.",
        "The two PINs don't match.": "Hindi magkapareho ang dalawang PIN.",
        "No store has that code. Check it and try again.": "Walang tindahang may ganyang code. Suriin at subukan ulit.",
        "Est. profit": "Tantyang kita",
        "Est. profit today": "Tantyang kita ngayon",
        "Every day": "Araw-araw",
        "Every sale updates your stock. When something runs low, Kahera flags it so your palengke list is ready.":
          "Bawat benta ay nagbabawas sa stock mo. Kapag paubos na ang isang paninda, sasabihan ka ng Kahera para handa na ang listahan mo sa palengke.",
        "Every store registered on Kahera, their plans and payments.":
          "Lahat ng tindahang naka-rehistro sa Kahera, ang kanilang plano at bayad.",
        "Everything in Monthly": "Lahat ng nasa Buwanan",
        "Everything in the free trial": "Lahat ng nasa libreng trial",
        "Everything on your shelves, with prices and stock.": "Lahat ng nasa estante mo, kasama ang presyo at stock.",
        Exact: "Eksakto",
        Expiry: "Expiry",
        "Flag as low stock at this count.": "Markahang paubos kapag umabot sa bilang na ito.",
        "Flag items running out": "Markahan ang paubos na paninda",
        "Flagged from today's sales": "Ayon sa benta ngayong araw",
        Free: "Libre",
        "Free trial": "Libreng trial",
        "Full name": "Buong pangalan",
        GCash: "GCash",
        "GCash number": "GCash number",
        Home: "Home",
        "How customers usually pay": "Paano karaniwang nagbabayad ang mamimili",
        "How it works": "Paano ito gumagana",
        "How your store is doing today, this month and this year.":
          "Kumusta ang tindahan mo ngayong araw, ngayong buwan at ngayong taon.",
        "Ignored for free trials.": "Hindi kailangan sa libreng trial.",
        "Included in every plan": "Kasama sa bawat plano",
        Inventory: "Imbentaryo",
        "Items on hand": "Hawak na stock",
        "Keep all your sales history": "Itago ang lahat ng kasaysayan ng benta",
        "Know what to buy before it runs out.": "Alamin kung ano ang bibilhin bago maubos.",
        "Kulang pa": "Kulang pa",
        Less: "Mas kaunti",
        Location: "Lokasyon",
        "Low items are flagged as you sell, so your palengke list writes itself.":
          "Minamarkahan ang paubos habang nagbebenta ka, kaya kusang nabubuo ang listahan mo sa palengke.",
        "Low or out of stock": "Paubos o ubos na",
        "Low stock": "Paubos",
        "Low stock alert": "Babala: paubos",
        "Low-stock warning": "Babala sa paubos",
        "Low-stock warnings": "Babala sa paubos na paninda",
        "MM/YY": "MM/YY",
        "Made from the name and category. Take a real photo any time.":
          "Ginawa mula sa pangalan at kategorya. Puwede kang kumuha ng totoong litrato anumang oras.",
        Manage: "Pamahalaan",
        Maya: "Maya",
        BPI: "BPI",
        Mobile: "Mobile",
        "Mobile number": "Mobile number",
        Month: "Buwan",
        "Month total": "Kabuuan ng buwan",
        Monthly: "Buwanan",
        "Monthly plan": "Buwanang plano",
        More: "Mas marami",
        "Most stores pick this": "Ito ang pinipili ng karamihan",
        "Needs attention": "Kailangang asikasuhin",
        "Needs restocking": "Kailangang i-restock",
        "New PIN": "Bagong PIN",
        "New admin PIN": "Bagong admin PIN",
        "New delivery": "Bagong delivery",
        "New end date": "Bagong petsa ng pagtatapos",
        "New look": "Ibang itsura",
        "New sale": "Bagong benta",
        "New to Kahera?": "Bago sa Kahera?",
        Next: "Susunod",
        "Next customer": "Susunod na suki",
        "No deliveries yet. Saved deliveries appear here.":
          "Wala pang delivery. Lalabas dito ang mga naitalang delivery.",
        "No payment needed": "Walang kailangang bayaran",
        "No products here.": "Walang paninda rito.",
        "No sales": "Walang benta",
        "No sales yet today. Your first suki is on the way.": "Wala pang benta ngayon. Parating na ang una mong suki.",
        "No sales yet. Head to Sell to make your first one.":
          "Wala pang benta. Pumunta sa Benta para sa una mong benta.",
        "No stores match.": "Walang tugmang tindahan.",
        "No. Kahera runs in the browser of any phone, tablet or computer you already have.":
          "Hindi. Gumagana ang Kahera sa browser ng kahit anong phone, tablet o computer na meron ka na.",
        "Nothing is running low right now.": "Walang paubos sa ngayon.",
        "On free trial": "Naka-libreng trial",
        "One simple price": "Isang simpleng presyo",
        "Open my store": "Buksan ang tindahan ko",
        "Open store": "Buksan ang tindahan",
        "Optional. Add a photo of yourself so your store card feels like yours.":
          "Opsyonal. Maglagay ng litrato mo para mas personal ang store card mo.",
        "Out of stock": "Ubos na",
        Owner: "May-ari",
        "Owner photo": "Litrato ng may-ari",
        "Owner's name": "Pangalan ng may-ari",
        PIN: "PIN",
        "Paid through": "Binayaran sa",
        "Palengke list ready": "Handa na ang listahan sa palengke",
        "Paninda added": "Naidagdag ang paninda",
        "Para sa tindahan": "Para sa tindahan",
        "Pause store": "I-pause ang tindahan",
        "Turn store back on": "Buksan muli ang tindahan",
        "Pay for your plan": "Bayaran ang plano mo",
        "Pay once a year": "Isang bayad kada taon",
        "Pay with your GCash number": "Magbayad gamit ang GCash number mo",
        "Pay with BPI or any bank app": "Magbayad gamit ang BPI o anumang bank app",
        Paying: "Nagbabayad",
        "Paying stores": "Nagbabayad na tindahan",
        Payment: "Bayad",
        "Payment method": "Paraan ng pagbayad",
        "Payments collected": "Nakolektang bayad",
        Performance: "Takbo ng negosyo",
        "Pick a plan, add your store details and get a store code with your own PIN.":
          "Pumili ng plano, ilagay ang detalye ng tindahan, at kumuha ng store code na may sarili mong PIN.",
        "Pick the products that arrived. Quantities are added to your stock when you save.":
          "Piliin ang mga dumating na paninda. Madadagdag sa stock ang dami kapag nag-save ka.",
        Plan: "Plano",
        "Plan ends": "Matatapos ang plano",
        "Platform admin": "Admin ng platform",
        "Portraits are AI-generated faces from the SFHQ dataset.": "Ang mga mukha ay gawa ng AI mula sa SFHQ dataset.",
        Previous: "Nakaraan",
        Price: "Presyo",
        Pricing: "Presyo",
        "Priority help when you need it": "Unang tulong kapag kailangan mo",
        "Priority support": "Unang suporta",
        Product: "Paninda",
        "Product and owner photos": "Litrato ng paninda at may-ari",
        "Product name": "Pangalan ng paninda",
        "Product photo": "Litrato ng paninda",
        Products: "Paninda",
        Qty: "Dami",
        Quantity: "Dami",
        "Ready before your first": "Handa bago dumating ang una mong",
        Receipts: "Mga resibo",
        "Recent deliveries": "Mga huling delivery",
        "Recent sales": "Mga huling benta",
        "Record deliveries and new stock.": "Itala ang mga delivery at bagong stock.",
        "Record payment": "Itala ang bayad",
        "Record payment and extend": "Itala ang bayad at i-extend",
        "Register a store on behalf of an owner, for example after they pay you directly.":
          "Mag-rehistro ng tindahan para sa may-ari, halimbawa kapag direkta silang nagbayad sa iyo.",
        "Register store": "Mag-rehistro",
        "Register your store": "I-rehistro ang tindahan mo",
        Registered: "Naka-rehistro",
        Remove: "Alisin",
        "Remove one": "Bawasan ng isa",
        "Remove photo": "Alisin ang litrato",
        "Renew or change plan": "I-renew o palitan ang plano",
        "Renew plan": "I-renew ang plano",
        Reports: "Ulat",
        "Reset PIN": "I-reset ang PIN",
        Restock: "Restock",
        "Restock before it runs out": "Mag-restock bago maubos",
        "Restock these": "I-restock ang mga ito",
        Sale: "Benta",
        "Sale complete": "Tapos ang benta",
        "Sale recorded": "Naitala ang benta",
        Sales: "Benta",
        "Sales and profit at closing": "Benta at kita pagsara ng tindahan",
        "Sales by hour": "Benta kada oras",
        "Sales today": "Benta ngayon",
        "Sales trend": "Takbo ng benta",
        "Sales you make will show up here.": "Lalabas dito ang mga benta mo.",
        "Sales, 30 days": "Benta, 30 araw",
        "Sales, estimated profit and best sellers, worked out from every sale you ring up.":
          "Benta, tantyang kita at pinakamabenta, mula sa bawat benta mo.",
        "Sales, restock and reports": "Benta, restock at ulat",
        "Save changes": "I-save",
        "Save delivery": "I-save ang delivery",
        "Save details": "I-save ang detalye",
        "Search products": "Maghanap ng paninda",
        "Search store, owner, code or city": "Maghanap ng tindahan, may-ari, code o lungsod",
        "Search stores": "Maghanap ng tindahan",
        "See your day, and your week.": "Tingnan ang benta mo sa araw at linggo.",
        Sell: "Benta",
        "Sell and restock": "Magbenta at mag-restock",
        "Sell at the counter": "Magbenta sa tindahan",
        "Selling price": "Presyo ng benta",
        "Set it once.": "Isang beses lang i-set.",
        "Set them once. Kahera handles the rest.": "Isang beses mo lang i-set. Ang Kahera na ang bahala.",
        "Set your rules once": "I-set ang mga patakaran mo",
        Settings: "Settings",
        "Shown on your store card so staff and Kahera support know who they're helping.":
          "Makikita sa store card mo para kilala ka ng mga katuwang at ng Kahera support.",
        "Sign in": "Mag-sign in",
        "Sign in to your store": "Mag-sign in sa tindahan mo",
        "Sign in with this code and your 4-digit PIN.": "Mag-sign in gamit ang code na ito at ang 4-digit na PIN mo.",
        "Sign out": "Mag-sign out",
        "Sold per": "Benta kada",
        "Start free for 14 days": "Libre sa unang 14 na araw",
        "Start free for 14 days. No payment needed until you're sure.":
          "Libre sa unang 14 na araw. Walang bayad hangga't hindi ka sigurado.",
        "Start free trial": "Simulan ang libreng trial",
        "Start from a list of common sari-sari items, snap a photo, then set your own prices and stock.":
          "Magsimula sa listahan ng karaniwang paninda, kumuha ng litrato, at ilagay ang sarili mong presyo at stock.",
        Status: "Status",
        Stock: "Stock",
        "Stock on hand": "Hawak na stock",
        "Stock value at cost": "Halaga ng stock sa puhunan",
        Store: "Tindahan",
        "Store code": "Store code",
        "Store details": "Detalye ng tindahan",
        "Store details, plan and PIN.": "Detalye ng tindahan, plano at PIN.",
        "Store hours": "Oras ng tindahan",
        "Store hours, low-stock warnings and how you take payment. Kahera applies them every time you sell or restock.":
          "Oras ng tindahan, babala sa paubos at paraan ng bayad. Sinusunod ito ng Kahera tuwing nagbebenta o nagre-restock ka.",
        "Store name": "Pangalan ng tindahan",
        "Store ready": "Handa na ang tindahan",
        Stores: "Mga tindahan",
        "Kahera Store": "Kahera Store",
        "Kahera keeps track of every sale, every sukli and every restock, so your sari-sari store runs itself while you serve your suki.":
          "Binabantayan ng Kahera ang bawat benta, sukli at restock, para tuloy-tuloy ang takbo ng sari-sari store mo habang inaasikaso mo ang mga suki.",
        "Kahera remembers the rest.": "Ang Kahera na ang tatanda sa iba.",
        Sukli: "Sukli",
        "Sukli shown instantly": "Agad makikita ang sukli",
        Supplier: "Supplier",
        "Switch to dark mode": "Lumipat sa dark mode",
        "Switch to light mode": "Lumipat sa light mode",
        "Take photo": "Kumuha ng litrato",
        "Tap a product to add it to the sale.": "Pindutin ang paninda para idagdag sa benta.",
        "Tap again to delete": "Pindutin ulit para burahin",
        "Tap products to add them to the sale.": "Pindutin ang mga paninda para idagdag sa benta.",
        "Tap to sell, see the sukli right away, and record deliveries when your supplier comes.":
          "Pindutin para magbenta, makita agad ang sukli, at itala ang delivery pagdating ng supplier.",
        "Tap what the customer bought and enter their cash. The sukli shows right away and stock updates on its own.":
          "Pindutin ang binili ng mamimili at ilagay ang cash nila. Agad lalabas ang sukli at kusang mababawasan ang stock.",
        "Tell us about your store": "Ikuwento ang tindahan mo",
        "This is what appears on your sales screen and receipts.": "Ito ang lalabas sa benta at mga resibo mo.",
        "This month": "Ngayong buwan",
        "This prototype simulates payment. No money is charged.":
          "Kunwaring bayad lang ito sa prototype. Walang perang sisingilin.",
        "Three steps from sign-up to your first sale. No training, no hardware to buy. Any phone or tablet will do.":
          "Tatlong hakbang mula pag-sign up hanggang sa unang benta. Walang training, walang gamit na bibilhin. Puwede ang kahit anong phone o tablet.",
        Today: "Ngayon",
        Total: "Kabuuan",
        "Total paid": "Kabuuang bayad",
        Trial: "Trial",
        "Try a demo": "Subukan ang demo",
        "Try a demo store": "Subukan ang demo",
        "Try every feature with your real paninda. No card, no GCash, no commitment.":
          "Subukan ang lahat ng feature gamit ang totoong paninda mo. Walang card, walang GCash, walang obligasyon.",
        "Two months free": "Libre ang dalawang buwan",
        "Type the product name and a picture is drawn for you.":
          "I-type ang pangalan ng paninda at gagawan ka ng larawan.",
        "Unlimited products": "Walang limitasyon sa paninda",
        "Unlimited sales and products": "Walang limitasyon sa benta at paninda",
        "Update the details of this product.": "Baguhin ang detalye ng paninda.",
        "Upgrade any time": "Puwedeng mag-upgrade anumang oras",
        "Upgrade to a paid plan": "Lumipat sa bayad na plano",
        "Use auto picture": "Gamitin ang auto na larawan",
        "Use common sari-sari items": "Gamitin ang karaniwang paninda",
        "Use icon": "Gamitin ang icon",
        "Using the simple category icon instead of a picture.":
          "Simpleng icon ng kategorya ang gamit sa halip na larawan.",
        "Visa or Mastercard": "Visa o Mastercard",
        "Warn me at": "Babalaan ako sa",
        "What happens after the free trial?": "Ano ang mangyayari pagkatapos ng libreng trial?",
        "When you are open": "Kung kailan bukas ang tindahan",
        "Why Kahera": "Bakit Kahera",
        Menu: "Menu",
        Session: "Session",
        Sections: "Mga seksyon",
        "Kahera home": "Home ng Kahera",
        "Write the code down or take a screenshot. Anyone who will use the store's device needs it.":
          "Isulat ang code o kumuha ng screenshot. Kailangan ito ng sinumang gagamit ng device ng tindahan.",
        Year: "Taon",
        "Year total": "Kabuuan ng taon",
        Yearly: "Taunan",
        "Yes. Go to Settings, then Renew or change plan, and pick the one that suits your store.":
          "Oo. Pumunta sa Settings, tapos I-renew o palitan ang plano, at piliin ang bagay sa tindahan mo.",
        "You can change your plan later from your store settings.":
          "Puwede mong palitan ang plano mamaya sa settings ng tindahan.",
        "You'll use this to sign in to your store.": "Gagamitin mo ito sa pag-sign in sa tindahan mo.",
        "You've made": "Kumita ka na ng",
        "Your cost": "Puhunan mo",
        "Your next sale is": "Ang susunod mong benta,",
        "14 days free": "Libre ng 14 na araw",
        "Works without internet": "Gumagana kahit walang internet",
        "Any phone or tablet": "Kahit anong phone o tablet",
        "Your own photo is shown on the Sell screen.": "Litrato mo mismo ang makikita sa Benta.",
        "Your own store code and PIN": "Sariling store code at PIN",
        "Your plan": "Plano mo",
        "Your products and sales stay saved. Pick Monthly or Yearly to keep selling, whenever you are ready.":
          "Naka-save pa rin ang paninda at benta mo. Pumili ng Buwanan o Taunan para makapagbenta ulit, kapag handa ka na.",
        "Your store code": "Store code mo",
        "Your store is ready": "Handa na ang tindahan mo",
        "Your store rules": "Mga patakaran ng tindahan mo",
        "already counted.": "bilang na agad.",
        "customer of the day.": "suki ng araw.",
        "e.g. Candy": "hal. Kendi",
        "e.g. Lucky Me Pancit Canton": "hal. Lucky Me Pancit Canton",
        "e.g. Marikina": "hal. Marikina",
        "e.g. Puregold, palengke, distributor": "hal. Puregold, palengke, distributor",
        "e.g. San Roque": "hal. San Roque",
        "e.g. Tindahan ni Aling Nena": "hal. Tindahan ni Aling Nena",
        "extra hardware to buy": "dagdag na gamit na bibilhin",
        "for 14 days": "sa loob ng 14 na araw",
        "free to try everything": "libreng subukan ang lahat",
        from: "mula sa",
        "or tablet you already have": "o tablet na meron ka na",
        "per month": "kada buwan",
        "per store.": "kada tindahan.",
        "per year": "kada taon",
        "so far today.": "ngayong araw.",
        "to ring up a sale": "para makapagbenta",
        today: "ngayon",
        "vs same days last month": "kumpara sa parehong araw noong nakaraang buwan",
        "vs same period last year": "kumpara sa parehong panahon noong nakaraang taon",
        "vs the day before": "kumpara kahapon",
        "vs this time yesterday": "kumpara sa ganitong oras kahapon",
        "vs last month": "kumpara sa nakaraang buwan",
        "vs last year": "kumpara sa nakaraang taon",
        "Built for the Filipino tindahan": "Gawa para sa tindahang Pilipino",
        "\xA9 2026 Kahera. Made for Filipino small stores.":
          "\xA9 2026 Kahera. Gawa para sa maliliit na tindahang Pilipino.",
        "This store is paused": "Naka-pause ang tindahang ito",
        "Your plan has ended": "Tapos na ang plano mo",
        "Cash received is less than the total.": "Kulang ang ibinayad na cash sa kabuuan.",
        "Enter how many arrived for at least one product.":
          "Ilagay kung ilan ang dumating para sa kahit isang paninda.",
        "PIN changed.": "Napalitan ang PIN.",
        "Photo removed.": "Naalis ang litrato.",
        "Photo saved.": "Na-save ang litrato.",
        "Product saved. It is now at the top.": "Na-save ang paninda. Nasa itaas na ito.",
        "Saving on this device only.": "Sa device na ito lang nase-save.",
        "Storage is full. Older history may not be saved.":
          "Puno na ang storage. Maaaring hindi ma-save ang lumang kasaysayan.",
        "Store details saved.": "Na-save ang detalye ng tindahan.",
        "You already have all the common items.": "Nasa iyo na ang lahat ng karaniwang paninda.",
        "That photo couldn't be used. Try another one.": "Hindi magamit ang litratong iyan. Subukan ang iba.",
        Photo: "Litrato",
        Ready: "Handa",
        Monday: "Lunes",
        Sun: "Lin",
        Mon: "Lun",
        Tue: "Mar",
        Wed: "Miy",
        Thu: "Huw",
        Fri: "Biy",
        Sat: "Sab",
        January: "Enero",
        February: "Pebrero",
        March: "Marso",
        April: "Abril",
        May: "Mayo",
        June: "Hunyo",
        July: "Hulyo",
        August: "Agosto",
        September: "Setyembre",
        October: "Oktubre",
        November: "Nobyembre",
        December: "Disyembre",
        Jan: "Ene",
        Feb: "Peb",
        Mar: "Mar",
        Apr: "Abr",
        Jun: "Hun",
        Jul: "Hul",
        Aug: "Ago",
        Sep: "Set",
        Oct: "Okt",
        Nov: "Nob",
        Dec: "Dis",
        Noodles: "Pansit",
        Drinks: "Inumin",
        Coffee: "Kape",
        Milk: "Gatas",
        Snacks: "Sitsirya",
        Candy: "Kendi",
        Bread: "Tinapay",
        Canned: "De-lata",
        Staples: "Pangunahin",
        Condiments: "Sawsawan",
        Frozen: "Malamig",
        Toiletries: "Panligo",
        Household: "Panlinis",
        Others: "Iba pa",
        Uncategorized: "Walang kategorya",
        pc: "piraso",
        pack: "pakete",
        sachet: "sachet",
        bottle: "bote",
        can: "lata",
        cup: "baso",
        bar: "bareta",
        kg: "kilo",
        box: "kahon",
        Out: "Ubos",
        Sample: "Sample",
        "Remove sample stores": "Alisin ang mga sample na tindahan",
        "Previous page": "Nakaraang pahina",
        "Next page": "Susunod na pahina",
        "Store photo": "Larawan ng tindahan",
        "Your own photo is shown on your store card.": "Litrato mo mismo ang makikita sa store card mo.",
        "Auto-generated store picture": "Kusang ginawang larawan ng tindahan",
        "Made from your store name. Take a photo of your store or yourself any time.":
          "Ginawa mula sa pangalan ng tindahan mo. Puwede kang kumuha ng litrato ng tindahan o ng sarili mo anumang oras.",
        Initials: "Inisyal",
        "Showing your initials instead of a picture.": "Inisyal mo ang ipinapakita sa halip na larawan.",
        "Type your store name and a picture is drawn for you.":
          "I-type ang pangalan ng tindahan at gagawan ka ng larawan.",
        "Use initials": "Gamitin ang inisyal",
        "Change store photo": "Palitan ang larawan ng tindahan",
        "Restock records": "Talaan ng restock",
        "Restock saved": "Na-restock na",
        "Tap to sell, see the sukli right away, and record what you buy at the grocery or palengke.":
          "Pindutin para magbenta, makita agad ang sukli, at itala ang mga pinamili mo sa grocery o palengke.",
        "Record what you bought to refill your shelves.": "Itala ang mga pinamili mo para mapuno ulit ang estante.",
        Restocking: "Pagre-restock",
        "Where you bought it": "Saan binili",
        "e.g. Puregold, palengke, grocery": "hal. Puregold, palengke, grocery",
        "New restock": "Bagong restock",
        "Total spent": "Kabuuang gastos",
        "Save restock": "I-save ang restock",
        "Recent restocks": "Mga huling restock",
        "No restocks yet. Saved restocks appear here.": "Wala pang restock. Lalabas dito ang mga naitalang restock.",
        "Pick the products you bought. Quantities are added to your stock when you save.":
          "Piliin ang mga pinamili mong paninda. Madadagdag sa stock ang dami kapag nag-save ka.",
        "14 days to try everything": "14 araw para subukan ang lahat",
        "2 months free": "Libre ang 2 buwan",
        "3 items, ready to charge": "3 item, handa nang singilin",
        "Delete store": "Burahin ang tindahan",
        Eggs: "Itlog",
        "Eggs \xD74": "Itlog \xD74",
        Language: "Wika",
        "Switch to English": "Switch to English",
        New: "Bago",
        Updated: "Binago",
        Paused: "Naka-pause",
        Expired: "Expired",
        "Renew soon": "Mag-renew na",
        "Done ": "Tapos na",
      },
      hA = {
        January: "Enero",
        February: "Pebrero",
        March: "Marso",
        April: "Abril",
        May: "Mayo",
        June: "Hunyo",
        July: "Hulyo",
        August: "Agosto",
        September: "Setyembre",
        October: "Oktubre",
        November: "Nobyembre",
        December: "Disyembre",
      },
      Oa = {
        pc: "piraso",
        pack: "pakete",
        sachet: "sachet",
        bottle: "bote",
        can: "lata",
        cup: "baso",
        bar: "bareta",
        kg: "kilo",
        box: "kahon",
      },
      Ht = [
        [/^Invitation saved for (.+)\.$/, "Na-save ang imbitasyon para sa $1."],
        [/^You left (.+)\.$/, "Umalis ka na sa $1."],
        [/^(.+) is registered\. Your 14-day free trial has started\.$/, "Nakarehistro na ang $1. Nagsimula na ang 14 na araw na libreng trial mo."],
        [/^Add (.+), (₱[\d,.]+)$/, "Idagdag ang $1, $2"],
        [/^Edit (.+)$/, "I-edit ang $1"],
        [/^(.+) \((\d+) left\)$/, "$1 ($2 natitira)"],
        [/^(\d+) left$/, "$1 natitira"],
        [/^Low: (\d+) (\w+) left$/, (a, A, t) => `Paubos: ${A} ${Oa[t] || t} natitira`],
        [/^(\d+) (pc|pack|sachet|bottle|can|cup|bar|kg|box) left$/, (a, A, t) => `${A} ${Oa[t]} natitira`],
        [/^(\d+) (pc|pack|sachet|bottle|can|cup|bar|kg|box)$/, (a, A, t) => `${A} ${Oa[t]}`],
        [
          /^(January|February|March|April|May|June|July|August|September|October|November|December) (\d+): no sales$/,
          (a, A, t) => `${hA[A]} ${t}: walang benta`,
        ],
        [
          /^(January|February|March|April|May|June|July|August|September|October|November|December) (\d+): (₱[\d,.]+)$/,
          (a, A, t, e) => `${hA[A]} ${t}: ${e}`,
        ],
        [
          /^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})$/,
          (a, A, t) => `${hA[A]} ${t}`,
        ],
        [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+)$/, (a, A, t) => `${gA[A] || A} ${t}`],
        [/^(₱[\d,.]+) each$/, "$1 bawat isa"],
        [/^Showing (\d+)–(\d+) of (\d+) stores$/, "Ipinapakita ang $1\u2013$2 sa $3 na tindahan"],
        [/^Removed (\d+) sample stores\.$/, "Naalis ang $1 sample na tindahan."],
        [/^Busiest at (\d+) (AM|PM)$/, "Pinakamabenta ng $1 $2"],
        [/^Review sale, (\d+) items?$/, "Tingnan ang benta, $1 item"],
        [/^Charge (₱[\d,.]+)$/, "Singilin $1"],
        [/^Pay (₱[\d,.]+)$/, "Magbayad ng $1"],
        [/^Monthly — (₱[\d,.]+)$/, "Buwanan \u2014 $1"],
        [/^Yearly — (₱[\d,.]+)$/, "Taunan \u2014 $1"],
        [/^Free trial — (₱[\d,.]+)$/, "Libreng trial \u2014 $1"],
        [/^Warn at (\d+)$/, "Babala sa $1"],
        [/^Total (₱[\d,.]+), cash (₱[\d,.]+)$/, "Kabuuan $1, cash $2"],
        [/^(\d+) items?$/, "$1 item"],
        [/^(\d+) sold$/, "$1 nabenta"],
        [/^(\d+) customers?$/, "$1 mamimili"],
        [/^(\d+) selling days?$/, "$1 araw na may benta"],
        [/^(\d+) products?$/, "$1 paninda"],
        [/^Just now · (\d+) items?$/, "Ngayon lang \xB7 $1 item"],
        [/^(\d+) min ago · (\d+) items?$/, "$1 min ang nakalipas \xB7 $2 item"],
        [/^(\d+) hr ago · (\d+) items?$/, "$1 oras ang nakalipas \xB7 $2 item"],
        [/^(.+) · (\d+) items?$/, "$1 \xB7 $2 item"],
        [/^(.+) \+(\d+) more$/, "$1 +$2 pa"],
        [/^(.+) · (\d+) products?$/, "$1 \xB7 $2 paninda"],
        [/^Restock saved\. (\d+) items added to stock\.$/, "Na-save ang restock. $1 item ang naidagdag sa stock."],
        [/^Demo store created\. Code (\S+), PIN (\d+)\.$/, "Handa na ang demo na tindahan. Code $1, PIN $2."],
        [/^Demo store opened\. Code (\S+), PIN (\d+)\.$/, "Binuksan ang demo na tindahan. Code $1, PIN $2."],
        [/^New PIN for (.+)$/, "Bagong PIN para sa $1"],
        [
          /^Give this PIN to (.+)\. The old PIN no longer works\.$/,
          "Ibigay ang PIN na ito kay $1. Hindi na gagana ang lumang PIN.",
        ],
        [/^Sales for the last (\d+) days$/, "Benta sa nakaraang $1 araw"],
        [/^vs previous (\d+) days$/, "kumpara sa nakaraang $1 araw"],
        [/^Works out to about (₱[\d,.]+) a month\. That's around$/, "Mga $1 kada buwan. Iyan ay mga"],
        [/^(₱[\d,.]+) a day$/, "$1 kada araw"],
        [/^(.+) added at the top\.$/, "Naidagdag ang $1 sa itaas."],
        [/^(.+) deleted\.$/, "Nabura ang $1."],
        [/^(.+) is out of stock\. Restock it first\.$/, "Ubos na ang $1. Mag-restock muna."],
        [/^Only (\d+) (\w+) of (.+) left\.$/, (a, A, t, e) => `${A} ${Oa[t] || t} na lang ang natitirang ${e}.`],
        [/^(.+) is paused\.$/, "Naka-pause ang $1."],
        [/^(.+) is back on\.$/, "Bukas na ulit ang $1."],
        [/^(.+) extended to (.+)\.$/, "Na-extend ang $1 hanggang $2."],
        [/^Payment received\. Your plan runs until (.+)\.$/, "Natanggap ang bayad. Tatagal ang plano mo hanggang $1."],
        [
          /^Added (\d+) common items?\. Edit prices and stock to match your store\.$/,
          "Naidagdag ang $1 karaniwang paninda. Baguhin ang presyo at stock ayon sa tindahan mo.",
        ],
        [/^Add all (\d+) low-stock items?$/, "Idagdag ang $1 paubos na paninda"],
        [
          /^(.+) is registered on the (.+) plan\.$/,
          (a, A, t) =>
            `Naka-rehistro ang ${A} sa ${{ "free trial": "libreng trial", monthly: "buwanang", yearly: "taunang" }[t] || t} plano.`,
        ],
        [/^(.+) is on Kahera$/, "Nasa Kahera na ang $1"],
        [/^Send these to (.+) so they can sign in\.$/, "Ipadala ito kay $1 para makapag-sign in siya."],
        [
          /^(.+) plan$/,
          (a, A) => ({ "Free trial": "Libreng trial", Monthly: "Buwanang plano", Yearly: "Taunang plano" })[A] || a,
        ],
        [
          /^(.+) was paused by Kahera\. Contact support to turn it back on\. Your products and sales are kept safe\.$/,
          "Ipinause ng Kahera ang $1. Makipag-ugnayan sa support para mabuksan ulit. Ligtas ang paninda at benta mo.",
        ],
        [
          /^(.+)'s (.+) plan ended on (.+)\. Renew to keep selling\. Your products and sales are kept safe\.$/,
          "Natapos ang plano ng $1 noong $3. Mag-renew para makapagbenta ulit. Ligtas ang paninda at benta mo.",
        ],
        [/^Magandang (\w+), (.+)$/, "Magandang $1, $2"],
        [/^(\d+) taps$/, "$1 pindot"],
        [/^(\d+) days$/, "$1 araw"],
        [/^(\d+) min ago$/, "$1 min ang nakalipas"],
        [/^(\d+) hr ago$/, "$1 oras ang nakalipas"],
        [/^Just now$/, "Ngayon lang"],
        [/^Saved on this phone · (\d+) to sync$/, "Naka-save sa phone na ito · $1 hindi pa naka-sync"],
        [/^Syncing (\d+)…$/, "Nagsi-sync ng $1…"],
        [/^(\d+) changes? not saved$/, "$1 pagbabagong hindi na-save"],
        [/^Sale of (₱[\d,.]+)$/, "Benta na $1"],
        [/^Product: (.+)$/, "Produkto: $1"],
        [/^Refund (₱[\d,.]+)$/, "I-refund ang $1"],
        [/^Refund of (₱[\d,.]+)$/, "Refund na $1"],
        [/^Refunded (₱[\d,.]+) in cash\.$/, "Na-refund ang $1 bilang cash."],
        [/^Refunded (₱[\d,.]+) by GCash\.$/, "Na-refund ang $1 sa GCash."],
        [/^Refunded (₱[\d,.]+) by Maya\.$/, "Na-refund ang $1 sa Maya."],
        [/^Refunded (₱[\d,.]+) by BPI\.$/, "Na-refund ang $1 sa BPI."],
        [/^Refunded (₱[\d,.]+) off the utang\.$/, "Ibinawas ang $1 sa utang."],
        [/^(.+) only owes (₱[\d,.]+)\.$/, "$2 lang ang utang ni $1."],
        [/^(\d+(?:\.\d+)?) returned$/, "$1 ibinalik"],
        [/^(\d+(?:\.\d+)?) sold$/, "$1 nabenta"],
        [/^Last bought (.+)$/, "Huling bili $1"],
        [/^(\d+) restocks$/, "$1 restock"],
        [/^(\d+) products$/, "$1 produkto"],
        [/^Supplier added: (.+)$/, "Naidagdag ang supplier: $1"],
        [/^Supplier removed: (.+)\. Their restocks are kept\.$/, "Inalis ang supplier: $1. Nananatili ang mga restock nila."],
        [/^(₱[\d,.]+) sales$/, "$1 benta"],
        [/^([−-]?₱[\d,.]+) profit$/, "$1 kita"],
        [/^Stock for (\d+\+?) days$/, "Stock para sa $1 araw"],
        [/^Show all (\d+)$/, "Ipakita lahat ($1)"],
        [/^Last sold (.+)$/, "Huling nabenta $1"],
        [/^(\d+) left$/, "$1 natitira"],
        [/^(\d+) products? have no cost set, so profit for them counts as ₱0\. Add your cost in Products\.$/, "$1 produkto ang walang puhunan, kaya ₱0 ang kita nila. Ilagay ang puhunan sa Paninda."],
        [/^1 product has no cost set, so profit for them counts as ₱0\. Add your cost in Products\.$/, "1 produkto ang walang puhunan, kaya ₱0 ang kita nito. Ilagay ang puhunan sa Paninda."],
        [/^Opened (.+)$/, "Binuksan $1"],
        [/^Last closing: (.+)$/, "Huling pagsara: $1"],
        [/^Short by (₱[\d,.]+)$/, "Kulang ng $1"],
        [/^Over by (₱[\d,.]+)$/, "Sobra ng $1"],
        [/^Drawer opened with (₱[\d,.]+)\.$/, "Nabuksan ang kaha na may $1."],
        [/^Add "(.+)" as a new customer$/, 'Idagdag si "$1" bilang bagong customer'],
        [/^This goes over (.+)'s utang limit\.$/, "Lalampas ito sa limit ng utang ni $1."],
        [/^Payment saved\. (.+) still owes (₱[\d,.]+)\.$/, "Na-save ang bayad. May utang pa si $1 na $2."],
        [/^Payment saved\. (.+) is paid up\.$/, "Na-save ang bayad. Bayad na si $1."],
        [/^Customer added: (.+)$/, "Naidagdag ang customer: $1"],
        [/^Customer removed: (.+)$/, "Naalis ang customer: $1"],
        [/^Expense saved: (₱[\d,.]+)\.$/, "Na-save ang gastos: $1."],
        [/^Paid with (GCash|BPI|Maya)$/, "Bayad sa $1"],
        [/^(GCash|BPI|Maya) reference no\.$/, "Reference no. ng $1"],
        [/^Show (GCash|BPI|Maya) QR$/, "Ipakita ang $1 QR"],
        [/^Add your (GCash|BPI|Maya) QR in Settings to show it here\.$/, "Idagdag ang $1 QR mo sa Settings para maipakita rito."],
        [/^Scan to pay with (GCash|BPI|Maya)$/, "I-scan para magbayad sa $1"],
        [/^(GCash|BPI|Maya) QR saved\.$/, "Na-save ang $1 QR."],
        [/^Scan with (GCash|BPI|Maya), or send to the number$/, "I-scan gamit ang $1, o ipadala sa numero"],
        [/^Scan with (BPI) or any bank app$/, "I-scan gamit ang $1 o kahit anong bank app"],
        [/^Open Kahera's (GCash|Maya|BPI) and find this reference number and amount before approving\.$/, "Buksan ang $1 ng Kahera at hanapin ang reference number at halagang ito bago aprubahan."],
        [/^Customers scan this to pay you with (GCash|BPI|Maya)\.$/, "Ito ang isa-scan ng customer para magbayad sa iyo gamit ang $1."],
        [/^(GCash|BPI|Maya) QR removed\.$/, "Naalis ang $1 QR."],
        [/^has (\d+) products? saved on this phone from before accounts\.$/, "ay may $1 produktong naka-save sa phone na ito mula bago pa ang mga account."],
        [/^Copy into (.+)$/, "Kopyahin sa $1"],
        [/^Copied (\d+) products?\. They will sync to your account\.$/, "Nakopya ang $1 produkto. Isi-sync ito sa account mo."],
        [/^(\d+) days? left$/, "$1 araw na lang"],
        [/^(\d+) paying$/, "$1 nagbabayad"],
        [/^Asked (\w{3} \d.+) \xB7$/, "Humiling $1 \xB7"],
        [/^Send by (\w{3} \d.+)$/, "Ipadala bago ang $1"],
        [/^Late: was due (.+)$/, "Huli na: dapat noong $1"],
        [/^Withdrawal requests \((\d+)\)$/, "Mga hiling na withdraw ($1)"],
      ];
    function uA(a) {
      if (a == null) return null;
      const A = a.replace(/\s+/g, " ").trim();
      if (!A) return null;
      if (Object.prototype.hasOwnProperty.call(gA, A)) return a.replace(a.trim(), gA[A]);
      for (const [t, e] of Ht)
        if (t.test(A)) {
          const o = A.replace(t, e);
          return o === A ? null : a.replace(a.trim(), o);
        }
      return null;
    }
    function mA(a) {
      ["placeholder", "aria-label", "title"].forEach((A) => {
        const t = a.getAttribute && a.getAttribute(A);
        if (t) {
          const e = uA(t);
          e !== null && e !== t && a.setAttribute(A, e);
        }
      });
    }
    function _A(a) {
      if (s.lang !== "tl" || !a) return;
      if (a.nodeType === 3) {
        const o = uA(a.nodeValue);
        o !== null && o !== a.nodeValue && (a.nodeValue = o);
        return;
      }
      if (a.nodeType !== 1 || (a.closest && a.closest("script,style,[data-notl]"))) return;
      mA(a);
      const A = document.createTreeWalker(a, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let t;
      const e = [];
      for (; (t = A.nextNode());)
        if (t.nodeType === 1) {
          if (t.matches("script,style")) continue;
          mA(t);
        } else e.push(t);
      e.forEach((o) => {
        const i = o.parentElement;
        if (!i || i.closest("script,style,[data-notl]")) return;
        const n = uA(o.nodeValue);
        n !== null && n !== o.nodeValue && (o.nodeValue = n);
      });
    }
    (addEventListener("pagehide", () => {
      Object.keys(Y.pending).forEach((a) => {
        (clearTimeout(Y.timers[a]), Y.flush(a));
      });
    }),
      (async function () {
        const A = performance.now();
        try {
          (await Y.init(),
            (s.platform = (await Y.get("platform")) || {
              stores: [],
              adminPin: null,
              createdAt: Date.now(),
              prunedOne: !0,
            }),
            (s.platform.stores = s.platform.stores || []));
          let t = null;
          try {
            t = JSON.parse(localStorage.getItem("suki:session") || "null");
          } catch {}
          if (!s.platform.prunedOne && s.platform.stores.length > 1) {
            const e = s.platform.stores.slice().sort((i, n) => n.createdAt - i.createdAt),
              o =
                (t && t.storeId && _(t.storeId)) ||
                e.find((i) => i.demo || (i.name === "Tindahan ni Aling Nena" && i.pin === "1234")) ||
                e[0];
            (s.platform.stores
              .filter((i) => i.id !== o.id)
              .forEach((i) => {
                (Y.save("s_" + i.id, { products: [], sales: [], restocks: [], daily: {} }),
                  Y.save("av_" + i.id, { d: "" }));
              }),
              (s.platform.stores = [o]),
              (s.platform.prunedOne = !0),
              J(),
              t && t.storeId && t.storeId !== o.id && (t = null));
          }
          try {
            await kBoot();
          } catch (e) {
            console.warn(e);
          }
          if (
            ((document.documentElement.lang = s.lang === "tl" ? "fil" : "en"),
            new MutationObserver((e) => {
              if (s.lang === "tl")
                for (const o of e)
                  o.type === "characterData"
                    ? _A(o.target)
                    : o.type === "attributes"
                      ? mA(o.target)
                      : o.addedNodes.forEach(_A);
            }).observe(document.body, {
              childList: !0,
              subtree: !0,
              characterData: !0,
              attributes: !0,
              attributeFilter: ["placeholder", "aria-label", "title"],
            }),
            t && t.role === "store" && _(t.storeId))
          ) {
            await Ba(t.storeId, t.admin);
            return;
          }
          if (t && t.role === "admin" && s.isAdmin) {
            await qa();
            return;
          }
          (s.authNote ? (s.view = "signin") : s.auth && (s.view = "stores"), D());
        } finally {
          (gt(A), jt());
        }
      })());
    async function jt() {
      const go = location.hash.match(/^#(signin|register|agent)$/);
      if (go && go[1] === "agent" && ["landing", "stores", "signin"].includes(s.view)) return (history.replaceState(null, "", location.pathname), za.agentStart());
      if (go && s.view === "landing") {
        history.replaceState(null, "", location.pathname);
        return go[1] === "signin" ? ((s.view = "signin"), D()) : za.startReg({ dataset: {} });
      }
      const sec = location.hash.match(/^#(why|how|pricing)$/);
      if (sec && s.view === "landing") {
        history.replaceState(null, "", location.pathname);
        return requestAnimationFrame(() => {
          const el = document.getElementById(sec[1]);
          el && window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 76 });
        });
      }
      const a = location.hash.match(/^#(demo|landing)(?:\/([a-z]+))?(?:\/(en|tl))?$/);
      if (!a) return;
      const [, A, t, e] = a.length === 4 ? a : [a[0], a[1], void 0, a[2]];
      try {
        const o = e || (t === "en" || t === "tl" ? t : null);
        if (
          (o && s.lang !== o && ((s.lang = o), (document.documentElement.lang = s.lang === "tl" ? "fil" : "en")),
          A === "landing")
        ) {
          ((s.view = "landing"), D());
          return;
        }
        (await za.demo(), t && oA.some((n) => n[0] === t) && (s.tab = t), D());
        const i = document.getElementById("toast");
        i && i.classList.remove("show");
      } catch {}
    }
  })());
