// 카카오톡에서 바깥 브라우저로 여는 안내, 홈 화면 추가 안내
import { h, mount, go } from '../ui.js';
import * as settings from '../settings.js';
import { isKakao, isIOS, isAndroid, isSamsungBrowser, isStandalone, openExternalBrowser, autoOpenExternalOnce, canPromptInstall, promptInstall } from '../platform.js';

export function kakaoView() {
  // 카카오톡 밖(바깥 브라우저)에서 이 화면으로 들어오면 전환 없이 바로 처음 화면으로
  if (!isKakao) { location.replace('#/'); return; }
  // 먼저 한 번만 자동으로 넘겨 보고, 안 되면 아래 그림 안내를 따라 하게 한다.
  const firstTry = !sessionStorage.getItem('kakaoAutoOpenTried');
  if (firstTry) setTimeout(autoOpenExternalOnce, 300);

  const android = h('section', { class: 'guide' },
    h('h2', {}, '갤럭시(안드로이드)라면'),
    h('img', { class: 'guide-img', src: './img/guide/kakao-android.svg', alt: '화면 아래 오른쪽 점 세 개(더보기)를 누르고, 다른 브라우저로 열기를 누릅니다.' }),
    h('ol', { class: 'steps' },
      h('li', {}, '화면 아래 오른쪽 ', h('b', {}, '점 세 개(⋮)'), '를 누르세요.'),
      h('li', {}, h('b', {}, '다른 브라우저로 열기'), '를 누르세요.'),
    ),
  );
  const ios = h('section', { class: 'guide' },
    h('h2', {}, '아이폰이라면'),
    h('img', { class: 'guide-img', src: './img/guide/kakao-ios.svg', alt: '화면 아래 공유 버튼을 누르고, Safari로 열기를 누릅니다.' }),
    h('ol', { class: 'steps' },
      h('li', {}, '화면 아래 ', h('b', {}, '공유 버튼(네모에 위쪽 화살표)'), '을 누르세요.'),
      h('li', {}, h('b', {}, 'Safari로 열기'), '를 누르세요.'),
    ),
    h('p', { class: 'muted' }, '기본 브라우저를 크롬으로 쓰면 크롬에서 열립니다.'),
  );

  mount(h('main', { class: 'page' },
    h('h1', {}, '휴대폰 기본 브라우저로 열어 주세요'),
    h('p', { class: 'lead' }, firstTry
      ? '카카오톡 안에서 쓰면 기록이 사라질 수 있어요. 잠시 뒤 자동으로 넘어가요. 넘어가지 않으면 아래처럼 해 주세요.'
      : '카카오톡 안에서 쓰면 기록이 사라질 수 있어요. 아래 "다시 시도하기"를 누르거나, 그림처럼 해 주세요.'),
    h('button', { type: 'button', class: 'btn btn-primary btn-xl', onclick: openExternalBrowser }, '다시 시도하기'),
    isIOS ? [ios, android] : [android, ios],
    h('button', {
      type: 'button', class: 'btn btn-ghost small',
      onclick: () => { sessionStorage.setItem('stayInKakao', '1'); go('#/'); },
    }, '그래도 여기서 계속하기 (권하지 않아요)'),
  ));
}

function iosSteps() {
  return h('section', { class: 'guide' },
    h('h2', {}, '아이폰'),
    h('img', { class: 'guide-img', src: './img/guide/home-ios.svg', alt: '공유 버튼(크롬은 주소창 오른쪽, 사파리는 화면 아래)을 누르고, 홈 화면에 추가를 누른 뒤, 오른쪽 위 추가를 누릅니다.' }),
    h('ol', { class: 'steps' },
      h('li', {}, h('b', {}, '공유 버튼(네모에 위쪽 화살표)'), '을 누르세요. 사파리는 화면 아래, 크롬은 주소창 오른쪽에 있어요. 다른 브라우저는 공유 메뉴를 여세요.'),
      h('li', {}, '목록을 올려 ', h('b', {}, '홈 화면에 추가'), '를 누르세요.'),
      h('li', {}, '오른쪽 위 ', h('b', {}, '추가'), '를 누르세요.'),
      h('li', {}, '이제부터는 ', h('b', {}, '홈 화면의 와인 노트 아이콘'), '으로 여세요.'),
    ),
  );
}

function androidSteps() {
  return h('section', { class: 'guide' },
    h('h2', {}, '갤럭시 (크롬 또는 삼성 인터넷)'),
    h('img', { class: 'guide-img', src: './img/guide/home-android.svg', alt: '오른쪽 위 점 세 개를 누르고 홈 화면에 추가를 누른 뒤 추가를 누릅니다.' }),
    h('ol', { class: 'steps' },
      h('li', {}, h('b', {}, '크롬'), ': 오른쪽 위 ', h('b', {}, '점 세 개(⋮)'), ' → ', h('b', {}, '홈 화면에 추가'), ' → ', h('b', {}, '추가')),
      h('li', {}, h('b', {}, '삼성 인터넷'), ': 아래 ', h('b', {}, '줄 세 개(≡)'), ' → ', h('b', {}, '현재 페이지 추가'), ' → ', h('b', {}, '홈 화면')),
      h('li', {}, '이제부터는 ', h('b', {}, '홈 화면의 와인 노트 아이콘'), '으로 여세요.'),
    ),
  );
}

// 다른 화면 안에 넣는 짧은 안내
export function homeGuideCard() {
  if (isStandalone()) return null;
  return h('a', { class: 'notice', href: '#/home-guide/reminder' },
    h('strong', {}, '홈 화면에 추가하셨나요?'),
    h('span', {}, ' 아이콘으로 열면 기록이 더 안전하게 남아요. 방법 보기 ›'));
}

export function homeGuideView(mode) {
  const before = mode === 'before-first';
  const next = before ? '#/new' : '#/';

  const installBtn = canPromptInstall() ? h('button', {
    type: 'button', class: 'btn btn-primary btn-xl',
    onclick: async () => { if (await promptInstall()) go(next); },
  }, '홈 화면에 바로 추가하기') : null;

  const later = async () => {
    // 첫 기록 전 강한 권유는 그 화면의 '나중에'로만 넘어간다
    if (before) await settings.set('homeGuideDismissedAt', Date.now());
    go(next);
  };

  let guides;
  if (isIOS) guides = [iosSteps()];
  else if (isAndroid || isSamsungBrowser) guides = [androidSteps()];
  else guides = [iosSteps(), androidSteps()];

  mount(h('main', { class: 'page' },
    h('h1', {}, isStandalone() ? '홈 화면에서 잘 열렸어요' : '홈 화면에 추가해 주세요'),
    isStandalone() ? h('p', { class: 'lead' }, '앞으로도 이 아이콘으로 열어 주세요.') : [
      before
        ? h('p', { class: 'notice notice-warn' }, h('strong', {}, '아이폰은 꼭 먼저 해 주세요. '), '브라우저에서 쓴 기록은 지워질 수 있고, 홈 화면 아이콘으로 옮겨지지도 않아요.')
        : h('p', { class: 'lead' }, '홈 화면에 아이콘을 만들어 두면 앱처럼 바로 열리고, 기록이 더 안전하게 남아요.'),
      installBtn,
      guides,
      h('p', { class: 'muted' }, '홈 화면 아이콘으로 처음 열면 별칭을 한 번 더 적어 주세요.'),
    ],
    h('div', { class: 'bottom-actions' },
      h('button', { type: 'button', class: 'btn ' + (isStandalone() ? 'btn-primary' : 'btn-ghost') + ' btn-xl', onclick: later }, isStandalone() ? '계속하기' : '나중에 할게요'),
    ),
  ));
}
