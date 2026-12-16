// 개발용: 안내용 그림(SVG)을 만든다.  실행: node tools/make-guide-svgs.mjs
// 실제 화면 캡처가 아니라, 누를 곳을 빨간 테두리로 표시한 단순한 그림이다.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONT = "-apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
const PW = 190; const PH = 360; const GAP = 46; const TOP = 20;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, s, { size = 15, weight = 400, fill = '#222', anchor = 'start' } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`;
const rect = (x, y, w, h, { fill = '#fff', stroke = 'none', sw = 0, rx = 6 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const mark = (x, y, w, h) => rect(x - 4, y - 4, w + 8, h + 8, { fill: 'none', stroke: '#e00000', sw: 5, rx: 10 });

function phone(i, n, content) {
  const x = 10 + i * (PW + GAP);
  const sx = x + 10; const sy = TOP + 28; const sw = PW - 20; const sh = PH - 56;
  let s = rect(x, TOP, PW, PH, { fill: '#2b2b2b', rx: 26 });
  s += rect(sx, sy, sw, sh, { fill: '#f7f7f7', rx: 6 });
  s += content(sx, sy, sw, sh);
  // 단계 번호
  s += `<circle cx="${x + 18}" cy="${TOP + 14}" r="17" fill="#7a1f3d" stroke="#fff" stroke-width="3"/>`;
  s += text(x + 18, TOP + 20, String(i + 1), { size: 18, weight: 800, fill: '#fff', anchor: 'middle' });
  if (i < n - 1) {
    const ax = x + PW + 6; const ay = TOP + PH / 2;
    s += `<path d="M${ax} ${ay}h${GAP - 16}" stroke="#7a1f3d" stroke-width="6"/><path d="M${ax + GAP - 18} ${ay - 11}l12 11-12 11z" fill="#7a1f3d"/>`;
  }
  return s;
}

function svg(panels, caption) {
  const n = panels.length;
  const W = 20 + n * PW + (n - 1) * GAP;
  const H = PH + TOP + (caption ? 44 : 14);
  const body = panels.map((p, i) => phone(i, n, p)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="${FONT}" role="img">
<rect width="${W}" height="${H}" fill="#f5f0f1"/>
${body}
${caption ? text(W / 2, PH + TOP + 32, caption, { size: 18, weight: 700, fill: '#7a1f3d', anchor: 'middle' }) : ''}
</svg>
`;
}

// 공통 화면 조각
const pageLines = (sx, sy, sw, from = 40, to = 200) => {
  let s = '';
  for (let y = from; y < to; y += 22) s += rect(sx + 14, sy + y, sw - 28 - (y % 3) * 14, 10, { fill: '#d9d9d9', rx: 5 });
  return s;
};
const sheet = (sx, sy, sw, sh, items, hi, top = 0.42) => {
  const y0 = sy + sh * top;
  let s = rect(sx, sy, sw, sh, { fill: 'rgba(0,0,0,.35)', rx: 6 });
  s += rect(sx, y0, sw, sh - (y0 - sy), { fill: '#fff', rx: 14 });
  items.forEach((it, k) => {
    const y = y0 + 16 + k * 38;
    s += text(sx + 18, y + 20, it, { size: 15, weight: k === hi ? 800 : 400 });
    if (k === hi) s += mark(sx + 8, y, sw - 16, 30);
  });
  return s;
};

const shareIcon = (x, y) => `<g transform="translate(${x} ${y})" fill="none" stroke="#1a73e8" stroke-width="2.5"><path d="M4 10v16h18V10"/><path d="M13 2v16M7 8l6-6 6 6"/></g>`;

const guides = {
  'img/guide/kakao-android.svg': svg([
    (sx, sy, sw, sh) => pageLines(sx, sy, sw) + rect(sx, sy + sh - 44, sw, 44, { fill: '#fff', rx: 0 })
      + text(sx + 16, sy + sh - 16, '‹   ›', { size: 20 }) + text(sx + sw - 22, sy + sh - 14, '⋮', { size: 26, weight: 800, anchor: 'middle' })
      + mark(sx + sw - 38, sy + sh - 40, 32, 36),
    (sx, sy, sw, sh) => pageLines(sx, sy, sw) + sheet(sx, sy, sw, sh, ['새로고침', '복사하기', '다른 브라우저로 열기', '공유하기'], 2, 0.48),
  ], '점 세 개(⋮) → 다른 브라우저로 열기'),

  'img/guide/kakao-ios.svg': svg([
    (sx, sy, sw, sh) => pageLines(sx, sy, sw) + rect(sx, sy + sh - 44, sw, 44, { fill: '#fff', rx: 0 })
      + text(sx + 16, sy + sh - 16, '‹   ›', { size: 20 })
      + `<g transform="translate(${sx + sw - 34} ${sy + sh - 36})" fill="none" stroke="#222" stroke-width="2.5"><path d="M4 10v16h18V10"/><path d="M13 2v16M7 8l6-6 6 6"/></g>`
      + mark(sx + sw - 40, sy + sh - 40, 34, 36),
    (sx, sy, sw, sh) => pageLines(sx, sy, sw) + sheet(sx, sy, sw, sh, ['링크 복사', 'Safari로 열기', '공유하기'], 1, 0.56),
  ], '공유 버튼 → Safari로 열기'),

  // 아이폰은 브라우저마다 공유 버튼 자리만 다르다: 크롬은 주소창 오른쪽, 사파리는 화면 아래
  'img/guide/home-ios.svg': svg([
    (sx, sy, sw, sh) => rect(sx, sy, sw, 40, { fill: '#fff', rx: 0 }) + rect(sx + 8, sy + 9, sw - 52, 22, { fill: '#eee', rx: 11 })
      + shareIcon(sx + sw - 33, sy + 5) + mark(sx + sw - 38, sy + 2, 34, 34)
      + text(sx + sw - 8, sy + 66, '크롬은 여기', { size: 14, weight: 800, fill: '#e00000', anchor: 'end' })
      + pageLines(sx, sy, sw, 90, 220)
      + text(sx + sw / 2, sy + sh - 62, '사파리는 여기', { size: 14, weight: 800, fill: '#e00000', anchor: 'middle' })
      + rect(sx, sy + sh - 44, sw, 44, { fill: '#fff', rx: 0 })
      + shareIcon(sx + sw / 2 - 13, sy + sh - 38) + mark(sx + sw / 2 - 20, sy + sh - 42, 40, 38),
    (sx, sy, sw, sh) => pageLines(sx, sy, sw) + sheet(sx, sy, sw, sh, ['복사', '책갈피 추가', '홈 화면에 추가', '찾기'], 2, 0.4),
    (sx, sy, sw, sh) => rect(sx, sy, sw, 40, { fill: '#fff', rx: 0 }) + text(sx + 10, sy + 26, '취소', { size: 14, fill: '#1a73e8' })
      + text(sx + sw - 12, sy + 26, '추가', { size: 15, weight: 800, fill: '#1a73e8', anchor: 'end' }) + mark(sx + sw - 46, sy + 8, 40, 26)
      + rect(sx + 16, sy + 60, 52, 52, { fill: '#7a1f3d', rx: 12 }) + text(sx + 80, sy + 92, '와인 노트', { size: 15, weight: 700 }),
  ], '공유 버튼 → 홈 화면에 추가 → 추가'),

  'img/guide/home-android.svg': svg([
    (sx, sy, sw, sh) => rect(sx, sy, sw, 40, { fill: '#fff', rx: 0 }) + rect(sx + 8, sy + 9, sw - 52, 22, { fill: '#eee', rx: 11 })
      + text(sx + sw - 20, sy + 30, '⋮', { size: 26, weight: 800, anchor: 'middle' }) + mark(sx + sw - 36, sy + 4, 32, 32) + pageLines(sx, sy, sw, 60, 260),
    (sx, sy, sw, sh) => pageLines(sx, sy, sw, 60, 260) + rect(sx + 30, sy + 8, sw - 34, 190, { fill: '#fff', stroke: '#ccc', sw: 1, rx: 8 })
      + ['새 탭', '방문 기록', '홈 화면에 추가', '설정'].map((t, k) => text(sx + 44, sy + 36 + k * 42, t, { size: 15, weight: k === 2 ? 800 : 400 })).join('')
      + mark(sx + 34, sy + 96, sw - 42, 32),
    (sx, sy, sw, sh) => pageLines(sx, sy, sw, 40, 260) + rect(sx, sy, sw, sh, { fill: 'rgba(0,0,0,.35)', rx: 6 })
      + rect(sx + 10, sy + 90, sw - 20, 130, { fill: '#fff', rx: 12 }) + text(sx + 24, sy + 120, '홈 화면에 추가', { size: 15, weight: 700 })
      + text(sx + 24, sy + 150, '와인 노트', { size: 14 }) + text(sx + sw - 26, sy + 200, '추가', { size: 16, weight: 800, fill: '#1a73e8', anchor: 'end' })
      + mark(sx + sw - 70, sy + 180, 50, 28),
  ], '점 세 개(⋮) → 홈 화면에 추가 → 추가'),

  'docs/img/share-kakao.svg': svg([
    (sx, sy, sw, sh) => text(sx + 12, sy + 34, '저장했어요', { size: 17, weight: 800 })
      + rect(sx + 10, sy + 120, sw - 20, 40, { fill: '#7a1f3d', rx: 10 }) + text(sx + sw / 2, sy + 145, '카카오톡으로 보내기', { size: 13, weight: 700, fill: '#fff', anchor: 'middle' })
      + mark(sx + 10, sy + 120, sw - 20, 40),
    (sx, sy, sw, sh) => pageLines(sx, sy, sw) + rect(sx, sy + sh * 0.5, sw, sh * 0.5, { fill: '#fff', rx: 14 })
      + rect(sx + 18, sy + sh * 0.5 + 24, 46, 46, { fill: '#fee500', rx: 12 }) + `<ellipse cx="${sx + 41}" cy="${sy + sh * 0.5 + 45}" rx="14" ry="11" fill="#3a1d1d"/>`
      + text(sx + 41, sy + sh * 0.5 + 88, '카카오톡', { size: 12, anchor: 'middle' }) + mark(sx + 14, sy + sh * 0.5 + 20, 54, 76),
    (sx, sy, sw, sh) => text(sx + 12, sy + 30, '공유', { size: 16, weight: 800 })
      + ['나와의 채팅', '인문학모임', '친구 1'].map((t, k) => text(sx + 16, sy + 76 + k * 40, t, { size: 15, weight: k === 0 ? 800 : 400 })).join('')
      + mark(sx + 8, sy + 54, sw - 16, 32) + rect(sx + 10, sy + sh - 50, sw - 20, 38, { fill: '#fee500', rx: 10 }) + text(sx + sw / 2, sy + sh - 25, '확인', { size: 15, weight: 700, anchor: 'middle' }),
  ], '카카오톡으로 보내기 → 카카오톡 → 나와의 채팅'),

  'docs/img/pages-settings.svg': (() => {
    const scr = (title, rows, hi) => (sx, sy, sw) => rect(sx, sy, sw, 34, { fill: '#24292f', rx: 0 }) + text(sx + 10, sy + 23, title, { size: 13, weight: 700, fill: '#fff' })
      + rows.map((t, k) => text(sx + 14, sy + 66 + k * 36, t, { size: 14, weight: k === hi ? 800 : 400 })).join('')
      + (hi >= 0 ? mark(sx + 8, sy + 46 + hi * 36, sw - 16, 28) : '');
    return svg([
      scr('tasting-note', ['Code', 'Issues', 'Pull requests', 'Settings'], 3),
      scr('Settings', ['General', 'Branches', 'Pages', 'Secrets'], 2),
      scr('Pages', ['Source:', 'Deploy from a branch', 'Branch: main', 'Folder: / (root)', 'Save'], 1),
      scr('Pages', ['Branch: main ▾', '/ (root) ▾', 'Save'], 2),
    ], 'Settings → Pages → Deploy from a branch → main, / (root) → Save');
  })(),
};

for (const [file, content] of Object.entries(guides)) {
  const out = path.join(root, file);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, content);
  console.log('wrote', file);
}
