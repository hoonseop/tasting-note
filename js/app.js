// 앱 시작과 화면 이동
import { loadSettings, get } from './settings.js';
import { registerWorker } from './update.js';
import { requestPersist } from './db.js';
import { isKakao, isStandalone } from './platform.js';
import { mount, h } from './ui.js';
import { homeView } from './views/home.js';
import { welcomeView } from './views/welcome.js';
import { kakaoView, homeGuideView } from './views/guides.js';
import { noteFormView } from './views/note-form.js';
import { notesView, noteDetailView, savedView } from './views/notes.js';
import { varietiesView, varietyView } from './views/varieties.js';
import { glossaryView } from './views/glossary.js';
import { settingsView, backupView, restoreView } from './views/settings.js';
import { receiveView } from './views/receive.js';
import { meetingView, blindResultView } from './views/meeting.js';
import { kitView } from './views/kit.js';
import { compareView } from './views/compare.js';
import { hostView, hostMeetingView, hostGlassView, hostShareView } from './views/host.js';

const routes = [
  [/^#?\/?$/, () => homeView()],
  [/^#\/welcome$/, () => welcomeView()],
  [/^#\/kakao$/, () => kakaoView()],
  [/^#\/home-guide(?:\/([\w-]+))?$/, (m) => homeGuideView(m[1])],
  [/^#\/new$/, () => noteFormView(null)],
  [/^#\/new\/m\/(\d{4})\/(\d+)$/, (m) => noteFormView(null, { key: m[1], glass: m[2] })],
  [/^#\/receive$/, () => receiveView()],
  [/^#\/meeting\/(\d{4})$/, (m) => meetingView(m[1])],
  [/^#\/meeting\/(\d{4})\/result$/, (m) => blindResultView(m[1])],
  [/^#\/kit\/(\d{4})\/([12])$/, (m) => kitView(m[1], m[2])],
  [/^#\/compare\/([ms]:[\w-]+)$/, (m) => compareView(m[1])],
  [/^#\/host$/, () => hostView()],
  [/^#\/host\/m\/(\d{4})$/, (m) => hostMeetingView(m[1])],
  [/^#\/host\/glass\/(\d{4})\/(\d+)$/, (m) => hostGlassView(m[1], m[2])],
  [/^#\/host\/share\/(\d{4})$/, (m) => hostShareView(m[1])],
  [/^#\/edit\/([\w-]+)$/, (m) => noteFormView(m[1])],
  [/^#\/notes(?:\/(\w+))?$/, (m) => notesView(m[1])],
  [/^#\/note\/([\w-]+)$/, (m) => noteDetailView(m[1])],
  [/^#\/saved\/([\w-]+)$/, (m) => savedView(m[1])],
  [/^#\/varieties$/, () => varietiesView()],
  [/^#\/variety\/(\w+)$/, (m) => varietyView(m[1])],
  [/^#\/glossary$/, () => glossaryView()],
  [/^#\/settings$/, () => settingsView()],
  [/^#\/backup$/, () => backupView()],
  [/^#\/restore$/, () => restoreView()],
];

async function route() {
  const hash = location.hash || '#/';

  // 카카오톡 안에서 열렸으면 먼저 바깥 브라우저로 안내
  if (isKakao && !sessionStorage.getItem('stayInKakao') && hash !== '#/kakao') {
    location.replace('#/kakao');
    return;
  }
  // 처음 열면 닉네임부터
  if (!get('welcomeDone') && !['#/welcome', '#/kakao'].includes(hash) && !hash.startsWith('#/home-guide') && hash !== '#/restore') {
    location.replace('#/welcome');
    return;
  }

  for (const [re, view] of routes) {
    const m = hash.match(re);
    if (m) {
      try {
        await view(m);
      } catch (e) {
        console.error(e);
        mount(h('main', { class: 'page' }, h('h1', {}, '문제가 생겼어요'), h('p', {}, '처음 화면으로 돌아가 다시 시도해 주세요.'), h('a', { class: 'btn btn-primary', href: '#/' }, '처음 화면으로')));
      }
      return;
    }
  }
  location.replace('#/');
}

async function start() {
  await loadSettings();
  document.documentElement.dataset.standalone = String(isStandalone());
  window.addEventListener('hashchange', route);
  await route();
  registerWorker();
  requestPersist();
}

start();
