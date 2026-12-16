// 서비스 워커 등록과 '새 버전이 있습니다' 안내
import { h } from './ui.js';

let registration = null;
let reloading = false;
let userAskedReload = false; // 사용자가 '새로고침'을 눌렀을 때만 다시 불러온다

export async function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch (e) {
    return;
  }

  // 이미 기다리는 새 버전이 있으면 바로 안내
  if (registration.waiting && navigator.serviceWorker.controller) showBanner();

  registration.addEventListener('updatefound', () => {
    const w = registration.installing;
    if (!w) return;
    w.addEventListener('statechange', () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) showBanner();
    });
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !userAskedReload) return;
    reloading = true;
    location.reload();
  });

  // 앱으로 돌아올 때마다 새 버전 확인 (인터넷이 없으면 조용히 넘어감)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate();
  });
}

export function checkForUpdate() {
  if (registration) registration.update().catch(() => {});
}

function showBanner() {
  if (document.getElementById('update-banner')) return;
  const bar = h('div', { id: 'update-banner', class: 'update-banner', role: 'alert' },
    h('p', {}, '새 버전이 있습니다.'),
    h('button', {
      type: 'button', class: 'btn btn-light',
      onclick: () => {
        const w = registration && registration.waiting;
        userAskedReload = true;
        if (w) w.postMessage({ type: 'SKIP_WAITING' });
        else location.reload();
      },
    }, '새로고침'),
  );
  document.body.append(bar);
}

// 설정 화면에 표시할 현재 버전 (sw.js의 VERSION)
export async function getVersion() {
  if (!('serviceWorker' in navigator)) return '';
  try {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((r) => setTimeout(() => r(null), 3000)),
    ]);
    const target = navigator.serviceWorker.controller || (reg && reg.active);
    if (!target) return '';
    return await new Promise((resolve) => {
      const ch = new MessageChannel();
      ch.port1.onmessage = (e) => resolve(e.data.version || '');
      target.postMessage({ type: 'GET_VERSION' }, [ch.port2]);
      setTimeout(() => resolve(''), 2000);
    });
  } catch (e) {
    return '';
  }
}
