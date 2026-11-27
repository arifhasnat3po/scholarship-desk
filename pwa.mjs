const installButton = document.getElementById('install-app');
const installDialog = document.getElementById('install-dialog');
const availability = document.getElementById('app-availability');
const availabilityText = document.getElementById('app-availability-text');
const updateButton = document.getElementById('update-app');
const standalone = window.matchMedia('(display-mode: standalone)');
let installPrompt, registration, offlineReady = false, reloadForUpdate = false;

function installed() { return standalone.matches || navigator.standalone === true; }
function showInstall() { installButton.hidden = installed(); }
showInstall();
standalone.addEventListener('change', showInstall);
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  showInstall();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  installButton.hidden = true;
  installDialog.close();
});

installButton.addEventListener('click', async () => {
  if (!installPrompt) { installDialog.showModal(); return; }
  const prompt = installPrompt;
  installPrompt = null; // Browsers allow each prompt to be used only once.
  installButton.disabled = true;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') installButton.hidden = true;
  } catch {
    installDialog.showModal();
  } finally {
    installButton.disabled = false;
  }
});
document.getElementById('install-close').addEventListener('click', () => installDialog.close());

function showAvailability() {
  availability.hidden = false;
  availability.dataset.offline = String(!navigator.onLine);
  availabilityText.textContent = !navigator.onLine
    ? (offlineReady ? 'Offline · your saved research and planner are available. Official sites need internet.' : 'Offline · reconnect once to save the app for offline use.')
    : (offlineReady ? 'Available offline on this device.' : 'Preparing offline access…');
}

function offerUpdate() {
  updateButton.hidden = false;
  updateButton.disabled = false;
  updateButton.textContent = 'Update app';
}

updateButton.addEventListener('click', () => {
  // The planner can warn before reloading if browser storage is unavailable.
  if (!window.dispatchEvent(new Event('scholarship:before-update', { cancelable: true }))) return;
  if (!registration?.waiting) { location.reload(); return; }
  reloadForUpdate = true;
  updateButton.disabled = true;
  updateButton.textContent = 'Updating…';
  registration.waiting.postMessage({ type: 'SKIP_WAITING' });
});

if ('serviceWorker' in navigator && window.isSecureContext) {
  let hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    offlineReady = true;
    showAvailability();
    if (reloadForUpdate) { location.reload(); return; }
    // A different tab accepted the update: let this tab reload in its own time.
    if (hadController) offerUpdate();
    hadController = true;
  });
  const checkUpdates = () => {
    if (registration && navigator.onLine && !document.hidden) registration.update().catch(() => {});
  };
  window.addEventListener('online', () => { showAvailability(); checkUpdates(); });
  window.addEventListener('offline', showAvailability);
  document.addEventListener('visibilitychange', checkUpdates);
  setInterval(checkUpdates, 60 * 60 * 1000);
  showAvailability();
  (async () => {
    try {
      registration = await navigator.serviceWorker.register(new URL('./sw.js', import.meta.url), { updateViaCache: 'none' });
      if (registration.waiting) offerUpdate();
      const watchInstalling = () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate();
          if (worker.state === 'redundant' && !offlineReady) {
            availabilityText.textContent = 'Offline access is not ready. Reopen the app while online to try again.';
          }
        });
      };
      registration.addEventListener('updatefound', watchInstalling);
      watchInstalling();
      await navigator.serviceWorker.ready;
      offlineReady = true;
      showAvailability();
    } catch {
      availability.hidden = false;
      availabilityText.textContent = 'Offline access is unavailable in this browser. You can still use the app online.';
    }
  })();
}
