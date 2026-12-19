import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const OUT_DIR = path.resolve(process.cwd(), 'out');

if (!fs.existsSync(OUT_DIR)) {
  console.error('out/ directory not found. Run "next build" first.');
  process.exit(1);
}

// Always ensure .nojekyll exists in out/ for GitHub Pages
fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '');

const PRECACHE_EXTS = new Set([
  '.html',
  '.js',
  '.css',
  '.json',
  '.txt',
  '.png',
  '.svg',
  '.ico',
  '.webp',
  '.woff2',
  '.woff',
]);

function walk(dir, baseDir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full, baseDir));
    } else {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      const ext = path.extname(entry.name).toLowerCase();
      if (rel === 'sw.js' || rel.endsWith('.map')) continue;
      if (rel.startsWith('404')) continue;
      if (PRECACHE_EXTS.has(ext)) {
        results.push(`./${rel}`);
      }
    }
  }
  return results;
}

const files = walk(OUT_DIR, OUT_DIR);
// Add root directory & clean trailing-slash routes for offline navigation
const routeEntries = new Set(['./']);
for (const f of files) {
  if (f.endsWith('/index.html')) {
    routeEntries.add(f.slice(0, -'index.html'.length));
  }
}

const assets = Array.from(new Set([...routeEntries, ...files])).sort();
const hash = crypto.createHash('sha256').update(assets.join('|')).digest('hex').slice(0, 10);
const cacheName = `math-heroes-${hash}`;

const swCode = `/* Auto-generated offline service worker for Math Heroes */
const CACHE_NAME = '${cacheName}';
const PRECACHE_ASSETS = ${JSON.stringify(assets, null, 2)};

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache individually so one optional asset never breaks offline install
      await Promise.allSettled(
        PRECACHE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
        )
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('math-heroes-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests (HTML pages): try cache first for instant mobile offline load,
  // update in background when online, fallback to root index.html if offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached =
          (await cache.match(req, { ignoreSearch: true })) ||
          (await cache.match(url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '/index.html'))) ||
          (await cache.match('./index.html'));

        if (cached) {
          // Background refresh
          fetch(req)
            .then((resp) => {
              if (resp && resp.ok) cache.put(req, resp.clone());
            })
            .catch(() => {});
          return cached;
        }

        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) {
            cache.put(req, fresh.clone());
          }
          return fresh;
        } catch {
          return (await cache.match('./index.html')) || Response.error();
        }
      })()
    );
    return;
  }

  // Static assets (JS, CSS, fonts, images, RSC .txt): cache-first
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((resp) => {
          if (resp && resp.ok && resp.type === 'basic') {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return resp;
        })
        .catch(() => new Response('', { status: 504, statusText: 'Offline' }));
    })
  );
});
`;

fs.writeFileSync(path.join(OUT_DIR, 'sw.js'), swCode, 'utf8');
console.log(`Generated out/sw.js (${cacheName}) with ${assets.length} precached entries.`);
