// Responde do cache (funciona offline na academia) e atualiza o cache em segundo plano.
const CACHE = 'treino-v20';
const ARQUIVOS = ['./', 'index.html', 'app.js', 'logic.js', 'exercicios.js', 'corpo.js', 'dieta.js', 'alimentos.js', 'manifest.webmanifest', 'gdt-180.png', 'gdt-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' }))))));

self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const salvo = await c.match(e.request);
    // no-cache fura o cache HTTP do Pages: evita misturar versões
    const rede = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => salvo);
    return salvo || rede;
  }));
});
