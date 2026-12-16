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

// 바깥 브라우저로 넘길 주소: 해시(#/kakao 등)를 뗀 앱 기본 주소(…/tasting-note/).
// 해시를 그대로 넘기면 바깥 브라우저도 #/kakao 화면으로 열려 다시 카카오톡으로 넘기는 일이 반복된다.
export function appBaseUrl() {
  return new URL('./', location.href).href;
}

export function kakaoOpenExternalUrl() {
  return 'kakaotalk://web/openExternal?url=' + encodeURIComponent(appBaseUrl());
}

export function chromeIntentUrl() {
  const base = new URL(appBaseUrl());
  const scheme = base.protocol.replace(':', '');
  const rest = base.href.replace(/^https?:\/\//, '');
  return `intent://${rest}#Intent;scheme=${scheme};package=com.android.chrome;end`;
}

// 카카오톡 안의 브라우저에서 휴대폰 기본 브라우저로 넘기기.
// 카카오톡 인앱 브라우저일 때만 동작한다(바깥 브라우저에서 부르면 아무것도 하지 않음).
export function openExternalBrowser() {
  if (!isKakao) return false;
  try {
    location.href = kakaoOpenExternalUrl();
  } catch (e) { /* 무시 */ }
  if (isAndroid) {
    // 위 방법이 안 되면 크롬으로 열기 시도
    setTimeout(() => {
      if (document.visibilityState !== 'visible') return;
      try {
        location.href = chromeIntentUrl();
      } catch (e) { /* 무시 */ }
    }, 1500);
  }
  return true;
}

// 자동 전환은 한 번만 시도한다(같은 창에서는 다시 시도하지 않음).
const AUTO_KEY = 'kakaoAutoOpenTried';
export function autoOpenExternalOnce() {
  if (!isKakao || sessionStorage.getItem(AUTO_KEY)) return false;
  sessionStorage.setItem(AUTO_KEY, '1');
  return openExternalBrowser();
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
