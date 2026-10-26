// Gemmer den side, man står på, og alle dens filer i service workerens cache, så værktøjet virker offline bagefter –
// også eksport, der henter ekstra filer (PDF, Web Workers). Listen over filerne skrives i <meta name="nck-offline">
// ved build (scripts/pwa-shell.mjs). Forsiderne og offline-siderne er precachet og har ingen liste.
// Når alt ligger i cachen, sættes `data-offline-ready` på <html> (bruges af tests).

export async function cacheThisPage(): Promise<void> {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="nck-offline"]');
  if (!meta || !('serviceWorker' in navigator) || !('caches' in window)) return;
  const urls = [location.pathname, ...meta.content.split(' ').filter(Boolean)];
  try {
    const registration = await navigator.serviceWorker.ready;
    const missing: string[] = [];
    for (const url of urls) if (!(await caches.match(url))) missing.push(new URL(url, location.href).href);
    if (missing.length && registration.active) {
      // Workbox' router henter hver adresse gennem sin egen regel (sider: NetworkFirst, filer: CacheFirst) og svarer på porten.
      const channel = new MessageChannel();
      const done = new Promise((resolve) => (channel.port1.onmessage = resolve));
      registration.active.postMessage({ type: 'CACHE_URLS', payload: { urlsToCache: missing } }, [channel.port2]);
      await done;
    }
    document.documentElement.dataset.offlineReady = 'true';
  } catch {
    // Uden cache (privat vindue, fyldt lager) virker siden stadig online.
  }
}
