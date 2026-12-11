/* 봉서보드 서비스 워커 (v0.23, 12/11) — 설치형 앱(PWA)용
   · 오프라인이면 «연결 중» 화면(offline.html)만 보여 준다. 화면·자료는 저장하지 않는다(늘 서버에서 새로 받음)
   · 같은 파일을 두 곳에서 쓴다: bongseo-board.github.io/sw.js(칠판) · bongseo-board.web.app/t/sw.js(교사, tools/build.js가 복사)
   · offline.html은 이 파일과 같은 폴더(서비스 워커 범위) 안에 둔다 */
var CACHE = 'bsb-offline-v2';
var OFF = new URL('offline.html', self.registration.scope).href;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE)
    .then(function (c) { return c.add(new Request(OFF, { cache: 'reload' })); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys()
    .then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});

// 화면 열기(주소 이동)만 맡는다 — 연결이 안 되면 «연결 중» 화면. 그 밖의 요청(서버 부르기·그림 등)은 손대지 않는다
self.addEventListener('fetch', function (e) {
  if (e.request.mode !== 'navigate') return;
  // 브라우저에 저장된 옛 사본을 쓰지 않고 늘 서버에서 — 그래야 연결이 끊겼을 때 «연결 중» 화면이 나온다
  e.respondWith(fetch(e.request, { cache: 'no-store' }).catch(function () {
    return caches.match(OFF).then(function (r) {
      return r || new Response('봉서보드 — 인터넷 연결 중…', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    });
  }));
});
