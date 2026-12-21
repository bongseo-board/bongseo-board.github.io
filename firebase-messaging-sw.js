/* 칠판 웹 푸시 시험용 서비스 워커 (2026-12-21) — push-test.html이 등록한다.
   · 범위는 /firebase-cloud-messaging-push-scope 뿐이라 칠판 입구의 /sw.js(오프라인 화면)와 겹치지 않는다.
   · 설정값은 push-test.html 한 곳에만 있고, 등록 주소의 ?c= 로 넘겨받는다.
   · 뒤에 있을 때·크롬이 닫혔을 때 온 알림은 Firebase가 저절로 띄운다. 여기서 또 띄우면 두 번 뜨므로 띄우지 않는다. */
importScripts('https://www.gstatic.com/firebasejs/13.5.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/13.5.0/firebase-messaging-compat.js');

self.addEventListener('install', function () { self.skipWaiting(); });

firebase.initializeApp(JSON.parse(new URL(self.location.href).searchParams.get('c')));
firebase.messaging();
