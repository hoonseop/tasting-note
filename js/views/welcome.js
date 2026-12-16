// 처음 열었을 때: 소개 → 닉네임 → 홈 화면 추가 안내
import { h, mount, go } from '../ui.js';
import * as settings from '../settings.js';

export function welcomeView() {
  step1();
}

function step1() {
  mount(h('main', { class: 'page' },
    h('h1', {}, '와인 시음 노트에 오신 것을 환영해요'),
    h('p', { class: 'lead' }, '와인을 마시며 보고, 맡고, 맛본 것을 차례대로 적는 노트예요.'),
    h('ul', { class: 'plain-list' },
      h('li', {}, '회원가입이 없어요.'),
      h('li', {}, '기록은 이 휴대폰 안에만 저장돼요.'),
      h('li', {}, '인터넷이 약한 곳에서도 쓸 수 있어요.'),
    ),
    h('div', { class: 'bottom-actions' },
      h('button', { type: 'button', class: 'btn btn-primary btn-xl', onclick: step2 }, '시작하기'),
      h('a', { class: 'btn btn-ghost', href: '#/restore' }, '예전에 보관한 기록이 있어요'),
    ),
  ));
}

function step2() {
  const input = h('input', {
    id: 'nickname', class: 'input', type: 'text', maxlength: '12', autocomplete: 'off',
    placeholder: '예: 포도알', value: settings.get('nickname') || '',
  });
  const err = h('p', { class: 'error', hidden: true }, '별칭을 한 글자 이상 적어 주세요.');
  const next = async () => {
    const v = input.value.trim();
    if (!v) { err.hidden = false; input.focus(); return; }
    await settings.set('nickname', v);
    await settings.set('welcomeDone', true);
    go('#/home-guide/welcome');
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') next(); });
  mount(h('main', { class: 'page' },
    h('h1', {}, '어떻게 불러 드릴까요?'),
    h('label', { for: 'nickname', class: 'field-label' }, '별칭(닉네임)'),
    input,
    err,
    h('p', { class: 'notice' }, '실명 대신 별칭을 써 주세요. 별칭은 이 휴대폰 안에만 저장돼요.'),
    h('div', { class: 'bottom-actions' },
      h('button', { type: 'button', class: 'btn btn-primary btn-xl', onclick: next }, '다음'),
    ),
  ));
}
