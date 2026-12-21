/* 봉서보드 서비스 워커 (v0.41, 12/21) — 설치형 앱(PWA)용 + 학생 호출 알림(푸시)
   · 오프라인이면 «연결 중» 화면(offline.html)만 보여 준다. 화면·자료는 저장하지 않는다(늘 서버에서 새로 받음)
   · v0.41: 학생 호출 알림 — 서버(호출알림.gs)가 보낸 호출을 띄운다. 칠판이 앞에서 잘 돌고 있으면 안 띄운다(화면이 직접 울림).
     누르면 칠판을 앞으로 가져오고 그 호출을 칠판 화면(호출알림UI)에 넘긴다. Firebase SDK는 여기서 쓰지 않는다(쓰면 알림이 두 번 뜬다)
   · 앱 저장소의 firebase/web/yc-sw.js(안 쓰기로 한 새 주소용)와는 따로 간다
   · offline.html은 이 파일과 같은 폴더(서비스 워커 범위) 안에 둔다 */
var CACHE = 'bsb-offline-v2';
var TAP_CACHE = 'bsb-call-tap', TAP_KEY = '/__call-tap';   // 방금 누른 호출을 화면에 넘기는 자리(화면이 읽고 바로 지움)
var OFF = new URL('offline.html', self.registration.scope).href;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE)
    .then(function (c) { return c.add(new Request(OFF, { cache: 'reload' })); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys()
    .then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE && k !== TAP_CACHE; }).map(function (k) { return caches.delete(k); })); })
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

/* ── 학생 호출 알림 ── */
var ICON = '/icons/icon-192.png';
function windows() { return self.clients.matchAll({ type: 'window', includeUncontrolled: true }); }
function pathOf(c) { return new URL(c.url).pathname; }
function isBoard(c) { var u = new URL(c.url); return u.pathname === '/' || u.pathname === '/index.html' ? !/[?&]role=teacher(&|$)/.test(u.search) : false; }

// 앞에 있는 칠판 화면에 «이 호출을 네가 울릴 수 있니?» — 1초 안에 답이 없으면 알림을 띄운다
function askBoard(c, call) {
  return new Promise(function (done) {
    var ch = new MessageChannel(), t = setTimeout(function () { done(false); }, 1000);
    ch.port1.onmessage = function (e) { clearTimeout(t); done(!!(e.data && e.data.handled)); };
    c.postMessage({ type: 'yc-call-ask', grade: call.grade, classNum: call.classNum }, [ch.port2]);
  });
}

self.addEventListener('push', function (e) {
  var p = {}; try { p = e.data ? e.data.json() : {}; } catch (x) {}
  var d = p.data || {}, n = p.notification || {};
  if (d.type !== 'call') {   // Firebase 콘솔에서 보낸 시험 알림 — 늘 띄우고, 시험 페이지가 열려 있으면 거기에도
    var title = n.title || d.title || '봉서보드', body = n.body || d.body || '';
    e.waitUntil(Promise.all([
      self.registration.showNotification(title, { body: body, icon: ICON }),
      windows().then(function (l) { l.forEach(function (c) { if (pathOf(c) === '/push-test.html') c.postMessage({ type: 'yc-push-test', title: title, body: body }); }); })
    ]));
    return;
  }
  var call = {};
  Object.keys(d).forEach(function (k) { if (k.indexOf('c_') === 0) call[k.slice(2)] = String(d[k]); });
  e.waitUntil(windows().then(function (l) {
    return Promise.all(l.filter(function (c) { return isBoard(c) && c.visibilityState === 'visible'; }).map(function (c) { return askBoard(c, call); }));
  }).then(function (a) {
    if (a.indexOf(true) >= 0) return;
    return self.registration.showNotification(d.title || '학생 호출', {
      body: d.body || '', icon: ICON, tag: 'yc-call-' + call.row, renotify: true, requireInteraction: true,
      silent: false, vibrate: [300, 150, 300], timestamp: Number(call.at) || Date.now(), data: { call: call }
    });
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var call = e.notification.data && e.notification.data.call;
  if (!call) { e.waitUntil(self.clients.openWindow('/push-test.html')); return; }
  var save = caches.open(TAP_CACHE).then(function (c) { return c.put(TAP_KEY, new Response(JSON.stringify({ at: Date.now(), call: call }))); }).catch(function () {});
  e.waitUntil(Promise.all([save, windows()]).then(function (r) {
    var b = r[1].filter(isBoard)[0];
    if (!b) return self.clients.openWindow('/');
    return b.focus().then(function (c) { (c || b).postMessage({ type: 'yc-call-tap' }); }, function () { return self.clients.openWindow('/'); });
  }));
});
