// Entry point. The store app (src/app.js) was recovered from the original
// minified build (legacy/script.js) by formatting only; behaviour is unchanged.
import './app.js';
import { startUpdates } from './update-bar.js';

// Offline app shell (Phase 03). A new version waits until the user taps Update.
startUpdates();
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // Ask the browser not to evict the offline data (sales waiting to sync).
  navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {});
}
