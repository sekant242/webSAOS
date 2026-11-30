/* sw.js — service worker WebSAOS 2.0.
 * Стратегия network-first: свежие файлы при онлайне, кэш — офлайн-резерв.
 * (В 1.13 воркер пытались регистрировать из blob: URL — браузеры это запрещают.)
 */
'use strict';
const CACHE = 'websaos-2.0-v3';
const PRECACHE = ['./', 'index.html', 'css/style.css', 'css/themes.css', 'icon.svg', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).catch(() => undefined));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  // cache: 'no-cache' — всегда сверяемся с сервером (условный запрос), иначе браузерный
  // HTTP-кэш мог бы отдать устаревшие js/css после обновления системы.
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => undefined);
        }
        return res;
      })
      // Офлайн-резерв: тот же файл из кэша; index.html — только для переходов по страницам
      // (раньше HTML мог уйти вместо .js — скрипт падал с SyntaxError).
      .catch(() => caches.match(e.request).then(hit => hit || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
  );
});
