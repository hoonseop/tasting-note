// 기록을 이미지 카드로 만들고, 휴대폰 기본 공유 창(카카오톡 등)으로 보내거나 파일로 저장한다.
import { h, toast, stars, formatDate } from './ui.js';
import { SCALES, colorLabel, hueLabel, DEPTHS, NOSE_INTENSITY } from './labels.js';
import * as settings from './settings.js';

const FONT = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Segoe UI", sans-serif';
const W = 1080;
const PAD = 72;
const WINE = '#7a1f3d';

function font(size, weight = 400) { return `${weight} ${size}px ${FONT}`; }

function wrap(ctx, text, maxWidth) {
  const lines = [];
  for (const para of String(text || '').split('\n')) {
    let line = '';
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = ch; }
      else line = test;
    }
    lines.push(line);
  }
  return lines;
}

// 높이를 먼저 계산한 뒤 그리기 위해, 그리기 명령을 모아 두는 방식
function layout(build) {
  const probe = document.createElement('canvas').getContext('2d');
  const ops = [];
  let y = 0;
  const api = {
    get y() { return y; },
    gap(n) { y += n; },
    text(str, size, { weight = 400, color = '#111', maxWidth = W - PAD * 2, x = PAD, lh = 1.4 } = {}) {
      probe.font = font(size, weight);
      const lines = wrap(probe, str, maxWidth);
      for (const l of lines) {
        ops.push({ t: 'text', s: l, x, y: y + size, size, weight, color });
        y += size * lh;
      }
    },
    textAt(str, size, x, yy, { weight = 400, color = '#111' } = {}) {
      ops.push({ t: 'text', s: str, x, y: yy + size, size, weight, color });
    },
    rect(x, yy, w, hh, color, r = 0) { ops.push({ t: 'rect', x, y: yy, w, h: hh, color, r }); },
    advance(n) { y += n; },
  };
  build(api);
  return { ops, height: Math.ceil(y) };
}

function render({ ops, height }) {
  const c = document.createElement('canvas');
  c.width = W; c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, W, height);
  for (const op of ops) {
    if (op.t === 'rect') {
      ctx.fillStyle = op.color;
      if (op.r && ctx.roundRect) { ctx.beginPath(); ctx.roundRect(op.x, op.y, op.w, op.h, op.r); ctx.fill(); }
      else ctx.fillRect(op.x, op.y, op.w, op.h);
    } else {
      ctx.font = font(op.size, op.weight);
      ctx.fillStyle = op.color;
      ctx.fillText(op.s, op.x, op.y);
    }
  }
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}

function header(api, title, sub) {
  api.rect(0, 0, W, 170, WINE);
  api.gap(46);
  api.text(title, 44, { weight: 700, color: '#fff' });
  if (sub) api.text(sub, 32, { color: '#f6dbe3' });
  api.gap(170 - api.y + 50);
}

function footer(api, { noNick = false } = {}) {
  api.gap(30);
  api.rect(PAD, api.y, W - PAD * 2, 3, '#e5d6d6');
  api.gap(24);
  const nick = !noNick && settings.get('shareNickname') ? settings.get('nickname') : '';
  api.text((nick ? `${nick} · ` : '') + '와인 시음 노트', 30, { color: '#555' });
  api.gap(40);
}

function section(api, label) {
  api.gap(18);
  api.text(label, 34, { weight: 700, color: WINE });
  api.gap(4);
}

// 향: '세기: 중간' 줄과 향 목록 줄을 나눈다(기록 보기 화면과 같은 방식)
export function noseLines(note, aromaLabel) {
  const lines = [];
  if (note.noseIntensity != null) lines.push(`세기: ${NOSE_INTENSITY[note.noseIntensity]}`);
  const aromas = [...(note.aromas || []).map(aromaLabel), ...(note.aromaCustom || [])];
  if (aromas.length) lines.push(aromas.join(', '));
  return lines;
}

export function noteCard(note, aromaLabel) {
  return render(layout((api) => {
    header(api, '와인 시음 노트', formatDate(note.date) + (note.sessionLabel ? ` · ${note.sessionLabel}` : ''));
    api.text(note.name || '(이름 없음)', 60, { weight: 800, lh: 1.25 });
    api.gap(8);
    api.text(colorLabel(note.color), 36, { color: '#333' });
    if (note.labelLine) api.text(note.labelLine, 32, { color: '#555' });
    api.text(stars(note.rating), 56, { color: '#b8860b' });

    section(api, '외관');
    const look = [note.depth != null ? DEPTHS[note.depth] : '', hueLabel(note.hue)].filter(Boolean).join(' · ');
    api.text(look || '-', 36);

    section(api, '향');
    const nose = noseLines(note, aromaLabel);
    if (!nose.length) api.text('-', 36);
    for (const line of nose) api.text(line, 36);

    section(api, '맛');
    for (const s of SCALES) {
      const v = note[s.id];
      if (s.id === 'tannin' && (v === null || v === undefined)) continue;
      const rowY = api.y;
      api.textAt(s.label, 36, PAD, rowY, { weight: 600 });
      const bx = PAD + 200;
      for (let i = 0; i < 3; i++) {
        api.rect(bx + i * 120, rowY + 6, 108, 34, v != null && i <= v ? WINE : '#eadede', 17);
      }
      api.textAt(v != null ? s.options[v] : '-', 34, bx + 390, rowY, { color: '#333' });
      api.gap(62);
    }

    if (note.grape) { section(api, '내가 생각한 품종'); api.text(note.grapeLabel || '', 36); }
    if (note.food) { section(api, '음식과 함께'); api.text(note.food, 34); }
    if (note.comment) { section(api, '한 줄 소감'); api.text(note.comment, 38, { weight: 600 }); }
    footer(api);
  }));
}

export function sessionCard(title, notes) {
  return render(layout((api) => {
    header(api, title, `${notes.length}잔의 기록`);
    for (const n of notes) {
      api.text(n.name || '(이름 없음)', 44, { weight: 700, lh: 1.3 });
      if (n.labelLine) api.text(n.labelLine, 30, { color: '#555' });
      api.text(`${colorLabel(n.color)}  ${stars(n.rating)}` + (n.grapeLabel ? `  · ${n.grapeLabel}(추측)` : ''), 32, { color: '#333' });
      if (n.comment) api.text(n.comment, 32, { color: '#444' });
      api.gap(12);
      api.rect(PAD, api.y, W - PAD * 2, 2, '#eee2e2');
      api.gap(26);
    }
    footer(api);
  }));
}

// 블라인드 결과 카드·수료 카드 (별칭, 날짜, 모임 이름, 구조 점수, 맞힌 품종 수)
export function blindCard(m, r) {
  const nick = settings.get('shareNickname') ? settings.get('nickname') : '';
  const passed = r.cert && r.passed;
  return render(layout((api) => {
    header(api, passed ? '블라인드 수료 카드' : (r.cert ? '블라인드 결과 카드' : '블라인드 연습 결과'), formatDate(m.date) + (m.label ? ` · ${m.label}` : ''));
    if (nick) api.text(nick, 52, { weight: 800 });
    if (passed) { api.gap(6); api.text('수료 기준을 넘었어요. 축하해요!', 40, { weight: 700, color: WINE }); }
    api.gap(20);
    api.text(`구조 점수  ${r.percent}%  (${r.correct} / ${r.total})`, 44, { weight: 700 });
    api.text(`맞힌 품종  ${r.grapes} / ${r.glassCount}잔`, 44, { weight: 700 });
    api.gap(10);
    api.text('구조: 산도·타닌·바디가 주최자 기준과 같은 비율', 28, { color: '#666' });
    if (r.cert) api.text('수료 기준: 구조 70% 이상, 품종 5잔 중 3잔 이상', 28, { color: '#666' });
    footer(api, { noNick: true });
  }));
}

export function kitCard(m, k) {
  const nick = settings.get('shareNickname') ? settings.get('nickname') : '';
  return render(layout((api) => {
    header(api, '구조 보정 키트', formatDate(m.date) + (m.label ? ` · ${m.label}` : ''));
    if (nick) api.text(nick, 48, { weight: 800 });
    api.gap(10);
    if (k.p1 != null) api.text(`연습 1 순서대로  ${k.p1} / 4`, 42, { weight: 700 });
    if (k.p2 != null) api.text(`연습 2 섞어서 맞히기  ${k.p2} / 4`, 42, { weight: 700 });
    api.gap(10);
    api.text('레몬즙 → 산도, 설탕 → 단맛, 보드카 → 알코올, 홍차 → 타닌', 30, { color: '#555' });
    footer(api, { noNick: true });
  }));
}

// ---- 보내기·저장 ----

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename, style: { display: 'none' } });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
}

export function canShareFile(file) {
  try { return !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { return false; }
}

// 공유 창은 버튼을 누른 순간에 바로 열어야 하므로, 파일을 미리 만들어 둔 뒤 버튼을 보여 준다.
export function shareButtons(blobPromise, filename, { sendLabel = '카카오톡으로 보내기', saveLabel = '파일로 저장하기', onDone, hint: hintText } = {}) {
  let file = null;
  const send = h('button', { type: 'button', class: 'btn btn-primary', disabled: true }, '준비 중…');
  const save = h('button', { type: 'button', class: 'btn btn-secondary', disabled: true }, saveLabel);
  const hint = h('p', { class: 'hint' }, hintText || '카카오톡을 고른 뒤 "나와의 채팅"을 누르면 나에게 보내져요.');
  const wrap = h('div', { class: 'share-box' }, send, hint, save);

  blobPromise.then((blob) => {
    file = new File([blob], filename, { type: blob.type });
    if (canShareFile(file)) {
      send.disabled = false;
      send.textContent = sendLabel;
    } else {
      // 공유 창을 못 여는 환경: 저장만 안내
      send.remove();
      hint.textContent = '이 휴대폰에서는 바로 보내기가 안 돼요. 파일로 저장한 뒤 카카오톡에서 보내 주세요.';
    }
    save.disabled = false;
  }).catch(() => { send.textContent = '만들지 못했어요'; });

  send.addEventListener('click', async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: filename });
      onDone && onDone('shared');
    } catch (e) {
      if (e && e.name === 'AbortError') return; // 사용자가 닫음
      download(file, filename);
      onDone && onDone('saved');
    }
  });
  save.addEventListener('click', () => {
    if (!file) return;
    download(file, filename);
    toast('저장했어요. 휴대폰의 "다운로드" 또는 "파일"에서 찾을 수 있어요.');
    onDone && onDone('saved');
  });
  return wrap;
}
