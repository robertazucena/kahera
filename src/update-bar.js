// Offline app shell: a new version waits until the user taps Update, so the
// page is never swapped out mid-sale. Used by the app and by the guide page.
import { registerSW } from 'virtual:pwa-register';

export function startUpdates() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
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
}
