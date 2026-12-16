// 휴대폰 종류와 실행 환경 알아보기 (기기 안에서만 판단하고 어디에도 보내지 않는다)

const ua = navigator.userAgent || '';

export const isKakao = /KAKAOTALK/i.test(ua);
export const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/i.test(ua);
export const isSamsungBrowser = /SamsungBrowser/i.test(ua);

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

// 아이폰 사파리처럼 '홈 화면 추가'를 하지 않으면 기록이 지워질 수 있는 환경
export function isIOSBrowser() {
  return isIOS && !isStandalone();
}

// 카카오톡 안의 브라우저에서 휴대폰 기본 브라우저로 넘기기
export function openExternalBrowser() {
  const url = location.href;
  try {
    location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url);
  } catch (e) { /* 무시 */ }
  if (isAndroid) {
    // 위 방법이 안 되면 크롬으로 열기 시도
    setTimeout(() => {
      if (document.visibilityState !== 'visible') return;
      const scheme = location.protocol.replace(':', '');
      const rest = url.replace(/^https?:\/\//, '');
      try {
        location.href = `intent://${rest}#Intent;scheme=${scheme};package=com.android.chrome;end`;
      } catch (e) { /* 무시 */ }
    }, 1500);
  }
}

// 안드로이드 크롬의 '홈 화면에 추가' 창
let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
});
export function canPromptInstall() { return !!installEvent; }
export async function promptInstall() {
  if (!installEvent) return false;
  installEvent.prompt();
  const choice = await installEvent.userChoice;
  installEvent = null;
  return choice && choice.outcome === 'accepted';
}
