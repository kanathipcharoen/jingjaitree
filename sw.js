/* Jingjai Tree: ใช้งานออฟไลน์ — แก้ไฟล์ใดๆ ต้องเพิ่มเลขเวอร์ชันนี้ ไม่งั้นมือถือยังใช้ไฟล์เก่า */
const CACHE = 'jingjaitree-v2';
const FILES = ['./', 'css/app.css', 'js/geo.js', 'js/db.js', 'js/report.js', 'js/measure.js', 'js/app.js',
  'vendor/docx.js', 'vendor/pdfkit.js', 'fonts/Sarabun_400Regular.ttf', 'fonts/Sarabun_700Bold.ttf',
  'icons/logo.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'manifest.webmanifest',
  'samples/1.jpg', 'samples/2.jpg', 'samples/3.jpg', 'samples/4.jpg'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('jingjaitree-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// หน้างานสัญญาณอ่อน: ใช้ไฟล์ในเครื่องก่อนเสมอ ไม่รอเน็ต
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request)).then(r => r || fetch(e.request)));
});
