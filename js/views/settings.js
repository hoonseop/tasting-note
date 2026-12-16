// 설정, 전체 기록 보관, 기록 되살리기
import { h, mount, topbar, choiceGroup, toast, go } from '../ui.js';
import * as settings from '../settings.js';
import { notes } from '../db.js';
import { getVersion, checkForUpdate } from '../update.js';
import { shareButtons } from '../share.js';
import { buildBackupBlob, backupFilename, markBackedUp, restoreFromText, unsavedCount } from '../backup.js';
import { isStandalone } from '../platform.js';
import { feedbackText, copyText } from '../feedback.js';

export async function settingsView() {
  const sizes = [{ id: 'normal', label: '보통' }, { id: 'large', label: '크게' }, { id: 'xlarge', label: '아주 크게' }];
  const nick = h('input', { class: 'input', type: 'text', id: 'nick', maxlength: '12', value: settings.get('nickname') });
  const toggle = h('input', { type: 'checkbox', id: 'share-nick', class: 'switch', checked: settings.get('shareNickname') });
  toggle.addEventListener('change', () => settings.set('shareNickname', toggle.checked));
  const version = h('span', {}, '확인 중…');
  // 의견 보내기: 별칭이나 기록 내용은 넣지 않는다
  const fbPreview = h('pre', { class: 'feedback-preview', 'aria-label': '보낼 글' }, feedbackText(null));
  const fbCopy = h('button', { type: 'button', class: 'btn btn-secondary', hidden: true, onclick: async () => {
    toast(await copyText(fbPreview.textContent) ? '글을 복사했어요. 카카오톡 대화창에 붙여 넣어 주세요.' : '복사하지 못했어요. 위 글을 길게 눌러 복사해 주세요.');
  } }, '글 복사하기');
  const canShare = typeof navigator.share === 'function';
  const fbSend = h('button', { type: 'button', class: 'btn btn-primary', hidden: !canShare, onclick: async () => {
    try {
      await navigator.share({ text: fbPreview.textContent });
    } catch (e) {
      if (e && e.name === 'AbortError') return; // 사용자가 닫음
      fbSend.hidden = true; fbCopy.hidden = false;
    }
  } }, '의견 보내기');
  fbCopy.hidden = canShare; // 공유 창을 열 수 없으면 처음부터 복사 버튼
  getVersion().then((v) => { version.textContent = v || '알 수 없음'; fbPreview.textContent = feedbackText(v); });
  const count = await notes.count();
  const unsaved = await unsavedCount();
  const last = settings.get('lastBackupAt');

  mount(topbar('설정', '#/'), h('main', { class: 'page' },
    h('h1', {}, '설정'),

    h('section', { class: 'set-block' },
      h('h2', {}, '글자 크기'),
      choiceGroup(sizes, settings.get('fontSize'), (v) => settings.set('fontSize', v), { label: '글자 크기' }),
    ),

    h('section', { class: 'set-block' },
      h('h2', {}, '기록 보관'),
      h('p', {}, `기록 ${count}개` + (last ? ` · 마지막 보관 ${new Date(last).toLocaleDateString('ko-KR')}` : ' · 아직 보관한 적 없음')),
      unsaved ? h('p', { class: 'notice notice-warn' }, `보관하지 않은 기록이 ${unsaved}개 있어요.`) : null,
      h('a', { class: 'btn btn-primary', href: '#/backup' }, '전체 기록 보관하기'),
      !isStandalone() ? h('a', { class: 'btn btn-secondary', href: '#/home-guide/reminder' }, '홈 화면에 추가하는 방법') : null,
    ),

    h('section', { class: 'set-block' },
      h('h2', {}, '별칭'),
      h('label', { class: 'field-label', for: 'nick' }, '별칭(실명 대신)'),
      h('div', { class: 'inline-form' }, nick, h('button', {
        type: 'button', class: 'btn btn-secondary',
        onclick: async () => { const v = nick.value.trim(); if (!v) return; await settings.set('nickname', v); toast('별칭을 바꿨어요.'); },
      }, '바꾸기')),
      h('label', { class: 'switch-row', for: 'share-nick' }, toggle, h('span', {}, '보관용 사진에 별칭 넣기')),
    ),

    h('section', { class: 'set-block' },
      h('h2', {}, '의견 보내기'),
      h('p', {}, '불편했던 점을 주최자에게 알려 주세요. 아래 글이 채워진 채로 공유 창이 열려요. 카카오톡에서 받는 사람을 고르고, "불편했던 점:" 뒤에 적어 보내 주세요.'),
      fbPreview,
      fbSend, fbCopy,
      h('p', { class: 'muted small' }, '별칭이나 기록 내용은 들어가지 않아요.'),
    ),

    h('section', { class: 'set-block' },
      h('h2', {}, '개인정보'),
      h('p', {}, '이 앱은 어떤 정보도 모으지 않아요. 기록과 별칭은 이 휴대폰 안에만 저장돼요.'),
      h('p', { class: 'muted' }, '이 사이트를 열면 호스팅 업체(GitHub)가 보안 목적으로 접속 IP를 기록합니다. 앱 자체는 어떤 정보도 수집하지 않습니다.'),
    ),

    h('details', { class: 'set-block more' },
      h('summary', {}, '그 밖의 기능'),
      h('p', {}, '휴대폰을 바꿨거나 기록이 사라졌을 때, 예전에 보관한 파일로 기록을 되살릴 수 있어요.'),
      h('a', { class: 'btn btn-secondary', href: '#/restore' }, '보관한 기록 되살리기'),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => { checkForUpdate(); toast('새 버전을 확인하고 있어요.'); } }, '새 버전 확인하기'),
    ),

    h('p', { class: 'version muted' }, '버전 ', version, ' · ', h('span', { class: 'beta-tag inline' }, '시험판')),
    h('p', { class: 'host-entry' }, h('a', { href: '#/host' }, '주최자')),
  ));
}

export async function backupView() {
  const count = await notes.count();
  mount(topbar('전체 기록 보관', '#/settings'), h('main', { class: 'page' },
    h('h1', {}, '전체 기록 보관하기'),
    count === 0 ? h('p', { class: 'empty' }, '아직 보관할 기록이 없어요.') : [
      h('p', { class: 'lead' }, `기록 ${count}개를 파일 하나로 만들어 보관해요.`),
      h('ol', { class: 'steps' },
        h('li', {}, '아래 ', h('b', {}, '카카오톡으로 보내기'), '를 누르세요.'),
        h('li', {}, '목록에서 ', h('b', {}, '카카오톡'), '을 고르세요.'),
        h('li', {}, h('b', {}, '나와의 채팅'), '을 골라 보내세요.'),
      ),
      shareButtons(buildBackupBlob(), backupFilename(), {
        onDone: async () => { await markBackedUp(); toast('보관했어요.'); },
      }),
      h('p', { class: 'muted' }, '이 파일은 나중에 기록을 되살릴 때 써요. 지우지 말고 두세요.'),
    ],
  ));
}

export function restoreView() {
  const input = h('input', { type: 'file', id: 'restore-file', accept: '.txt,.json,text/plain,application/json', class: 'file-input' });
  const result = h('div', { role: 'status' });
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0];
    if (!f) return;
    try {
      const text = await f.text();
      const r = await restoreFromText(text);
      if (!settings.get('welcomeDone') && settings.get('nickname')) await settings.set('welcomeDone', true);
      result.replaceChildren(
        h('p', { class: 'notice' }, h('strong', {}, '되살렸어요. '), `새로 들어온 기록 ${r.added}개, 바뀐 기록 ${r.updated}개, 이미 있던 기록 ${r.same}개.`),
        h('button', { type: 'button', class: 'btn btn-primary', onclick: () => go(settings.get('welcomeDone') ? '#/notes' : '#/welcome') }, '기록 보러 가기'),
      );
    } catch (e) {
      result.replaceChildren(h('p', { class: 'error' }, e.message));
    }
    input.value = '';
  });

  mount(topbar('기록 되살리기', settings.get('welcomeDone') ? '#/settings' : '#/welcome'), h('main', { class: 'page' },
    h('h1', {}, '보관한 기록 되살리기'),
    h('p', { class: 'lead' }, '예전에 "전체 기록 보관하기"로 만든 파일을 고르세요.'),
    h('ol', { class: 'steps' },
      h('li', {}, '카카오톡 "나와의 채팅"에서 보관 파일을 눌러 휴대폰에 먼저 저장하세요.'),
      h('li', {}, '아래 버튼을 눌러 그 파일(winenote-backup-날짜.txt)을 고르세요.'),
    ),
    h('label', { class: 'btn btn-primary btn-xl', for: 'restore-file' }, '보관 파일 고르기'),
    input,
    result,
    h('p', { class: 'muted' }, '지금 휴대폰에 있는 기록은 지워지지 않아요. 같은 기록은 더 최근 것으로 남겨요.'),
  ));
}
