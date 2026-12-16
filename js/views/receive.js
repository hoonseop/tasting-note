// 오늘 모임 받기: 앱 안 'QR 찍기', '사진에서 QR 읽기', '코드 넣기'
import { h, mount, go, topbar, toast, loadData } from '../ui.js';
import { decodeAny, CodeError } from '../codec.js';
import { applyDecoded, blindBlanks } from '../meetings.js';
import { startCameraScan, readQrFromFile } from '../qr.js';

export async function codeContext() {
  const [sessions, varieties] = await Promise.all([loadData('sessions'), loadData('varieties')]);
  return { sessions: sessions.sessions, varieties: varieties.varieties };
}

// 받은 글자를 읽어 적용하고 알맞은 화면으로 간다. 실패하면 알기 쉬운 문장을 돌려준다.
// 블라인드 정답을 받기 직전에 빈 칸이 있으면 한 번 묻고, 취소하면 코드를 적용하지 않고 받은 모임 화면으로 간다(null을 돌려줌).
export async function receiveText(text) {
  const ctx = await codeContext();
  const dec = decodeAny(text, ctx);
  if (await blindBlanks(dec) > 0 && !confirm('답하지 않은 항목은 틀림으로 계산돼요. 그래도 채점할까요?')) {
    go(`#/meeting/${dec.reveal.key}`);
    return null;
  }
  const res = await applyDecoded(dec);
  const m = res.meeting;
  if (res.what === 'answers') { toast('정답을 받았어요. 채점했어요.'); go(`#/meeting/${m.key}/result`); }
  else if (res.what === 'names') { toast('와인 이름을 받았어요. 그 잔의 기록에 채웠어요.'); go(`#/meeting/${m.key}`); }
  else if (res.what === 'kit') { toast('배치 코드를 받았어요. 채점했어요.'); go(`#/kit/${m.key}/2`); }
  else { toast('오늘 모임을 받았어요.'); go(`#/meeting/${m.key}`); }
  return m;
}

export function receiveView() {
  const err = h('p', { class: 'error', role: 'alert', hidden: true });
  const showErr = (msg) => { err.textContent = msg; err.hidden = false; };
  const handle = async (text) => {
    err.hidden = true;
    try { await receiveText(text); return true; } catch (e) {
      showErr(e instanceof CodeError ? e.message : '코드를 읽을 수 없어요. 주최자에게 다시 확인해 주세요.');
      if (!(e instanceof CodeError)) console.error(e);
      return false;
    }
  };

  // 카메라
  const video = h('video', { class: 'scan-video', playsinline: true, muted: true, 'aria-label': 'QR 찍는 화면' });
  let stop = null;
  const camBox = h('div', { class: 'scan-box', hidden: true },
    h('p', { class: 'notice' }, '카메라 영상은 휴대폰 밖으로 나가지 않아요. 저장하지도 않아요.'),
    video,
    h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { if (stop) stop(); stop = null; camBox.hidden = true; } }, '그만 찍기'),
  );
  const camBtn = h('button', {
    type: 'button', class: 'btn btn-primary btn-xl',
    onclick: async () => {
      err.hidden = true;
      camBox.hidden = false;
      try {
        let lastBad = '';
        stop = await startCameraScan(video, async (text) => {
          if (text === lastBad) return false; // 같은 잘못된 QR을 계속 다시 읽지 않게
          const ok = await handle(text);
          if (!ok) lastBad = text;
          if (ok) stop = null;
          return ok;
        });
      } catch (e) {
        camBox.hidden = true;
        showErr('카메라를 쓸 수 없어요. 아래 "코드 넣기"나 "사진에서 QR 읽기"로 똑같이 받을 수 있어요.');
      }
    },
  }, 'QR 찍기');

  // 사진에서 읽기
  const file = h('input', { type: 'file', accept: 'image/*', id: 'qr-photo', class: 'file-input' });
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    file.value = '';
    if (!f) return;
    err.hidden = true;
    const text = await readQrFromFile(f).catch(() => null);
    if (!text) { showErr('사진에서 QR을 찾지 못했어요. QR이 크고 선명하게 나온 사진을 골라 주세요.'); return; }
    await handle(text);
  });

  // 코드 넣기
  const ta = h('textarea', { class: 'input', id: 'code-input', rows: '3', placeholder: '불러 준 숫자 또는 단체방의 글 전체', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });

  mount(topbar('오늘 모임 받기', '#/'), h('main', { class: 'page' },
    h('h1', {}, '오늘 모임 받기'),
    h('p', { class: 'lead' }, '주최자가 보여 주는 QR을 찍거나, 받은 코드를 넣어 주세요. 정답을 받을 때도 여기서 해요.'),
    err,
    camBtn,
    h('p', { class: 'muted small' }, '카메라 영상은 휴대폰 안에서만 읽고, 저장하거나 보내지 않아요.'),
    camBox,
    h('label', { class: 'btn btn-secondary', for: 'qr-photo' }, '사진에서 QR 읽기'),
    file,
    h('p', { class: 'muted small' }, '단체방에 올라온 QR 사진을 저장한 뒤 골라 주세요. 고른 사진은 휴대폰 안에서만 읽어요.'),
    h('h2', {}, '코드 넣기'),
    h('label', { class: 'field-label', for: 'code-input' }, '주최자가 불러 준 숫자나, 단체방의 긴 코드를 붙여 넣어 주세요'),
    ta,
    h('button', { type: 'button', class: 'btn btn-primary', onclick: () => handle(ta.value) }, '넣기'),
  ));
  window.addEventListener('hashchange', () => { if (stop) stop(); }, { once: true });
}
