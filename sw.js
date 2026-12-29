/* Simpan berkas aplikasi supaya tetap terbuka saat internet lokasi acara putus atau macet. Jaringan didahulukan, tapi tidak ditunggu lama. */
const NAMA = 'timekeeper-v4', BERKAS = ['./', 'index.html', 'css/style.css', 'js/core.js', 'js/store.js', 'js/files.js', 'js/grid.js', 'js/live.js', 'js/report.js', 'js/app.js', 'vendor/exceljs.min.js', 'vendor/docx.js', ...['nunito-latin-700', 'nunito-latin-800', 'inter-latin-400', 'inter-latin-600', 'ibm-plex-mono-latin-400', 'ibm-plex-mono-latin-600'].map(f => `vendor/fonts/${f}-normal.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(NAMA).then(c => c.addAll(BERKAS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('timekeeper-') && x !== NAMA).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const simpanan = () => caches.match(e.request, { ignoreSearch: true });
  const jaringan = fetch(e.request).then(r => { if (r.ok) { const s = r.clone(); caches.open(NAMA).then(c => c.put(e.request, s)); } return r; });
  e.respondWith((async () => {
    const cepat = await Promise.race([jaringan.catch(() => null), new Promise(ok => setTimeout(ok, 3500, null))]);
    if (cepat && cepat.status < 500) return cepat;
    return await simpanan() || cepat || jaringan;
  })());
});
