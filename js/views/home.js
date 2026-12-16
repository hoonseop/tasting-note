import { h, mount, go } from '../ui.js';
import * as settings from '../settings.js';
import { notes } from '../db.js';
import { unsavedCount } from '../backup.js';
import { isIOSBrowser } from '../platform.js';
import { listMeetings } from '../meetings.js';
import { TYPE_LABEL } from './meeting.js';

export async function homeView() {
  const nick = settings.get('nickname');
  const count = await notes.count();
  const unsaved = await unsavedCount();
  // 최근 2주 안에 받은 모임은 처음 화면에서 바로 열 수 있게
  const recent = (await listMeetings()).filter((m) => Date.now() - (m.receivedAt || 0) < 14 * 24 * 3600 * 1000).slice(0, 2);

  const startNew = () => {
    // 아이폰(사파리·크롬 등 모든 브라우저, 홈 화면 앱이 아닐 때) 첫 기록 전에는 홈 화면 추가를 강하게 권한다 ('나중에'로 넘어갈 수 있음)
    if (isIOSBrowser() && count === 0 && !settings.get('homeGuideDismissedAt')) go('#/home-guide/before-first');
    else go('#/new');
  };

  mount(h('main', { class: 'page home' },
    h('h1', { class: 'home-title' }, '와인 시음 노트'),
    h('p', { class: 'beta-tag' }, '시험판'),
    nick ? h('p', { class: 'lead' }, `${nick}님, 반가워요.`) : null,
    h('p', { class: 'muted' }, `지금까지 쓴 기록 ${count}개`),

    unsaved > 0 ? h('a', { class: 'notice notice-warn', href: '#/backup' },
      h('strong', {}, `따로 보관하지 않은 기록이 ${unsaved}개 있어요.`),
      h('span', {}, ' 눌러서 보관하기 ›')) : null,

    h('nav', { class: 'menu' },
      h('a', { class: 'btn btn-meeting btn-xl', href: '#/receive' }, '오늘 모임 받기'),
      recent.map((m) => h('a', { class: 'btn btn-secondary', href: `#/meeting/${m.key}` }, `${m.label || '모임'} · ${TYPE_LABEL[m.type]} ›`)),
      h('button', { type: 'button', class: 'btn btn-primary btn-xl', onclick: startNew }, '＋ 새 기록 쓰기'),
      h('a', { class: 'btn btn-secondary btn-xl', href: '#/notes' }, '내 기록 보기'),
      h('a', { class: 'btn btn-secondary', href: '#/varieties' }, '품종 카드 8장'),
      h('a', { class: 'btn btn-secondary', href: '#/glossary' }, '와인 용어집'),
      h('a', { class: 'btn btn-ghost', href: '#/settings' }, '설정 · 글자 크기 · 기록 보관'),
    ),
  ));
}
