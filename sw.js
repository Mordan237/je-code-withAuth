/* Je Code — service worker : fonctionnement hors ligne.
   Tous les fichiers de l'application sont mis en cache à l'installation.
   Quand Internet est disponible, la nouvelle version est téléchargée en arrière-plan
   et utilisée au prochain lancement. Changer VERSION à chaque mise à jour. */
const VERSION = 'jecode-3.1.0';
const FICHIERS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'icons/icone.svg', 'icons/og.png', 'icons/icone-192.png', 'icons/icone-512.png', 'icons/icone-masquable-512.png', 'icons/apple-touch-icon.png',
  'vendor/blockly/blockly_compressed.js', 'vendor/blockly/blocks_compressed.js', 'vendor/blockly/msg/fr.js',
  'vendor/blockly/media/sprites.png', 'vendor/blockly/media/sprites.svg', 'vendor/blockly/media/delete-icon.svg',
  'vendor/blockly/media/dropdown-arrow.svg', 'vendor/blockly/media/foldout-icon.svg', 'vendor/blockly/media/resize-handle.svg',
  'vendor/blockly/media/1x1.gif', 'vendor/blockly/media/quote0.png', 'vendor/blockly/media/quote1.png', 'vendor/blockly/media/pilcrow.png',
  'vendor/qrcode/qrcode.js',
  'js/interactions.js', 'js/outils.js', 'js/icones.js', 'js/confirme.js', 'js/chat.js', 'js/fusion.js', 'js/ir.js', 'js/langage.js', 'js/python.js', 'js/monde.js', 'js/robots/dash.js', 'js/robots/sphero.js', 'js/robots/bluebot.js', 'js/robots/registre.js', 'js/robots/cartes.js', 'js/moteur.js',
  'js/stockage.js', 'js/defis.js', 'js/modes/blocs.js', 'js/modes/fleches.js', 'js/modes/trace.js', 'js/modes/texte.js', 'js/visage.js', 'js/modes/voix.js', 'js/modes/telecommande.js', 'js/makecode.js', 'js/microbit-modeles.js', 'js/modes/microbit.js', 'js/app.js', 'js/alertes.js', 'js/atelier.js', 'js/duo.js', 'js/visite.js', 'vendor/supabase/supabase.js', 'js/config.js', 'js/serveur.js', 'js/espace.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(cles => Promise.all(cles.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Fichiers de l'application : cache d'abord, mise à jour en arrière-plan.
   Polices Google : mises en cache au premier passage. */
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const police = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== location.origin && !police) return;
  /* La configuration du serveur doit toujours être la plus récente. */
  if (url.pathname.endsWith('/js/config.js')) { e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(VERSION).then(k => k.put(req, c)); return r; }).catch(() => caches.match(req, { ignoreSearch: true }))); return; }
  e.respondWith(caches.open(VERSION).then(async cache => {
    const enCache = await cache.match(req, { ignoreSearch: true });
    const reseau = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; }).catch(() => null);
    if (enCache) { e.waitUntil(reseau); return enCache; }
    const r = await reseau; if (r) return r;
    if (req.mode === 'navigate') return cache.match('index.html');
    return new Response('', { status: 504, statusText: 'Hors ligne' });
  }));
});
