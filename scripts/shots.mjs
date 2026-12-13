// Takes the home-page screenshots from the demo store.
// Run the dev server first (npm run dev), then: node scripts/shots.mjs [baseUrl]
// Writes public/shots/{desk,phone}-{tl,en}-{light,dark}.webp
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const BASE = process.argv[2] || 'http://localhost:5173';
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = new URL('../public/shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME });

async function open(lang, theme, tab, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, colorScheme: theme });
  await ctx.addInitScript(([l, t]) => {
    localStorage.setItem('suki:lang', l);
    localStorage.setItem('suki:theme', t);
  }, [lang, theme]);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/#demo/${tab}/${lang}`, { waitUntil: 'networkidle' });
  // Let the loading screen finish and the charts draw.
  await page.waitForFunction(() => !document.getElementById('pre') || getComputedStyle(document.getElementById('pre')).opacity === '0' || document.getElementById('pre').hidden, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2200);
  // No loader, toasts, update bars or blinking carets in the pictures.
  await page.addStyleTag({ content: '#pre,#toast,.kupd,.update-bar{display:none!important}*{caret-color:transparent!important}' });
  return { ctx, page };
}

// Saves a PNG, then converts it to WebP with Pillow (python3 -m pip install pillow).
async function save(page, name) {
  const png = `${OUT}${name}.png`;
  await page.screenshot({ path: png });
  execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],quality=82,method=6)', png, `${OUT}${name}.webp`]);
  execFileSync('rm', [png]);
  console.log('wrote', name + '.webp');
}

for (const lang of ['tl', 'en']) {
  for (const theme of ['light', 'dark']) {
    // Desktop: the dashboard.
    {
      const { ctx, page } = await open(lang, theme, 'reports', { width: 1280, height: 800 });
      await save(page, `desk-${lang}-${theme}`);
      await ctx.close();
    }
    // Phone: a sale in progress at the till.
    {
      const { ctx, page } = await open(lang, theme, 'sell', { width: 390, height: 844 });
      const tiles = page.locator('button.tile[data-act="add"]');
      for (const [i, n] of [[0, 2], [5, 3], [1, 1]]) {
        for (let k = 0; k < n; k++) { await tiles.nth(i).click(); await page.waitForTimeout(120); }
      }
      await page.waitForTimeout(900);
      await save(page, `phone-${lang}-${theme}`);
      await ctx.close();
    }
  }
}
await browser.close();
