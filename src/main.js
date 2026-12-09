// Entry point. The store app (src/app.js) was recovered from the original
// minified build (legacy/script.js) by formatting only; behaviour is unchanged.
import './app.js';
import { registerSW } from 'virtual:pwa-register';

// Offline app shell (Phase 03). A new version waits until the user taps Update.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const update = registerSW({
    onNeedRefresh() {
      if (document.getElementById('kupdate')) return;
      const tl = (localStorage.getItem('suki:lang') || 'tl') === 'tl';
      const bar = document.createElement('div');
      bar.id = 'kupdate';
      bar.className = 'kupdate';
      bar.setAttribute('role', 'status');
      bar.setAttribute('data-notl', '');
      bar.innerHTML = `<span>${tl ? 'May bagong bersyon ng Kahera.' : 'A new version of Kahera is ready.'}</span><button class="btn sm primary" type="button">${tl ? 'I-update' : 'Update'}</button>`;
      bar.querySelector('button').onclick = () => update(true);
      document.body.appendChild(bar);
    },
  });
  // Ask the browser not to evict the offline data (sales waiting to sync).
  navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {});
}
