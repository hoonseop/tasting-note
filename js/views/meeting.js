// 참석자: 받은 모임 화면(잔 목록), 블라인드 결과·수료
import { h, mount, go, topbar, formatDate, loadData, helpButton } from '../ui.js';
import { colorLabel, SCALES } from '../labels.js';
import { getMeeting, meetingNotes, notesByGlass, glassName } from '../meetings.js';
import { labelParts, grapeName } from '../note-model.js';
import { RANGE_SETS } from '../scoring.js';
import { blindCard, kitCard, shareButtons } from '../share.js';
import { stamp } from '../backup.js';

export const TYPE_LABEL = { tasting: '일반 시음', blind: '블라인드', kit: '구조 보정 키트' };
const cardName = (kind) => `winenote-${kind}-${stamp()}-${Date.now().toString(36).slice(-4)}.png`;

export async function meetingView(key) {
  const m = await getMeeting(key);
  if (!m) { go('#/receive'); return; }
  const varieties = (await loadData('varieties')).varieties;
  const byGlass = notesByGlass(m, await meetingNotes(key));

  const head = [
    h('h1', {}, m.label || '오늘 모임'),
    h('p', { class: 'lead' }, [TYPE_LABEL[m.type], m.date ? formatDate(m.date) : ''].filter(Boolean).join(' · ')),
  ];

  let body;
  if (m.type === 'kit') {
    const k = m.kit || {};
    body = [
      h('p', {}, '기준 컵과 비교하며 무엇이 달라졌는지 맞혀 보는 연습이에요.'),
      h('a', { class: 'btn btn-primary btn-xl', href: `#/kit/${key}/1` }, '연습 1 · 순서대로'),
      h('a', { class: 'btn btn-secondary btn-xl', href: `#/kit/${key}/2` }, '연습 2 · 섞어서 맞히기'),
      (k.p1done || (k.p2 && k.p2.result)) ? [
        h('h2', {}, '키트 결과 카드'),
        shareButtons(kitCard(m, { p1: k.p1done ? k.p1score : null, p2: k.p2 && k.p2.result ? k.p2.result.correct : null }), cardName('kit'), { saveLabel: '사진으로 저장하기' }),
      ] : null,
    ];
  } else {
    const done = m.type === 'blind' && m.result;
    body = [
      m.reduced ? h('p', { class: 'notice' }, 'QR에는 와인 이름만 들어 있어요. 단체방의 긴 코드를 "오늘 모임 받기"에 넣으면 라벨 정보도 채워져요.') : null,
      m.type === 'blind' ? h('p', { class: 'notice' }, m.cert
        ? h('span', {}, h('strong', {}, '수료 평가 모임이에요. '), '잔마다 기록하고 품종을 하나 골라 주세요. 와인 이름은 정답 공개 뒤에 보여요.')
        : '잔마다 기록하고 품종을 하나 골라 주세요. 와인 이름은 정답 공개 뒤에 보여요.') : null,
      h('ol', { class: 'glass-list' }, m.glasses.map((g, i) => {
        const note = byGlass[i];
        const title = m.type === 'blind'
          ? `${glassName(m, i)} · ${colorLabel(g.color)}` + (g.revealed && g.name ? ` · ${g.name}` : '')
          : (g.hidden && !g.revealed ? `${glassName(m, i)} (나중에 공개)` : `${glassName(m, i)} · ${g.name || ''}`);
        const line = (m.type === 'tasting' && (!g.hidden || g.revealed)) || (m.type === 'blind' && g.revealed) ? labelParts(g, varieties).join(' · ') : '';
        return h('li', { class: 'glass-item' },
          h('span', { class: 'dot', 'data-color': g.color }),
          h('span', { class: 'glass-main' },
            h('span', { class: 'glass-title' }, title),
            line ? h('span', { class: 'note-sub' }, line) : null,
            m.type !== 'blind' ? h('span', { class: 'note-sub' }, colorLabel(g.color)) : null),
          note ? h('a', { class: 'btn btn-secondary small-btn', href: `#/note/${note.id}` }, '기록 보기')
            : (done ? h('span', { class: 'muted small' }, '기록 없음')
              : h('a', { class: 'btn btn-primary small-btn', href: `#/new/m/${key}/${i}` }, '기록 쓰기')),
        );
      })),
      m.type === 'tasting' ? h('a', { class: 'btn btn-secondary', href: `#/compare/m:${key}` }, '두세 잔 나란히 비교하기') : null,
      m.type === 'tasting' && m.glasses.some((g) => g.hidden && !g.revealed) ? h('a', { class: 'btn btn-ghost', href: '#/receive' }, '비공개 잔 공개 코드 넣기') : null,
      m.type === 'blind' ? (done
        ? h('a', { class: 'btn btn-primary btn-xl', href: `#/meeting/${key}/result` }, '결과 보기')
        : h('a', { class: 'btn btn-primary btn-xl', href: '#/receive' }, '정답 받기 (QR 또는 코드)')) : null,
    ];
  }

  mount(topbar('오늘 모임', '#/'), h('main', { class: 'page' }, head, body,
    h('a', { class: 'btn btn-ghost', href: '#/receive' }, '다른 모임 받기')));
}

const levelText = (scaleId, code) => {
  if (code == null) return '해당 없음';
  const opts = SCALES.find((s) => s.id === scaleId).options;
  return RANGE_SETS[code].map((x) => opts[x]).join(' 또는 ');
};
const mineText = (scaleId, v) => (v == null ? '고르지 않음' : SCALES.find((s) => s.id === scaleId).options[v]);

export async function blindResultView(key) {
  const m = await getMeeting(key);
  if (!m || !m.result) { go(m ? `#/meeting/${key}` : '#/receive'); return; }
  const [help, varieties] = await Promise.all([loadData('help'), loadData('varieties')]);
  const V = varieties.varieties;
  const gName = (id) => (id === 'other' ? '기타' : (id ? grapeName(id, V) : '고르지 않음'));
  const r = m.result;
  const passed = r.cert && r.passed;

  let headline;
  if (passed) headline = h('section', { class: 'celebrate' }, h('p', { class: 'done-mark', 'aria-hidden': 'true' }, '✓'), h('h1', {}, '축하해요! 수료 기준을 넘었어요'), h('p', { class: 'lead' }, '한 해 동안 익힌 순서대로 잘 맛보셨어요.'));
  else if (r.cert) headline = h('section', {}, h('h1', {}, '블라인드 결과가 나왔어요'), h('p', { class: 'lead' }, '잔마다 내 답과 기준을 나란히 놓고 보세요. 다른 부분이 다음 시음의 좋은 연습거리예요.'));
  else headline = h('section', {}, h('h1', {}, '블라인드 연습 결과'), h('p', { class: 'lead' }, '연습으로 채점했어요. 잔마다 내 답과 기준을 비교해 보세요.'));

  mount(topbar('블라인드 결과', `#/meeting/${key}`), h('main', { class: 'page' },
    headline,
    h('div', { class: 'score-box' },
      h('p', {}, h('strong', {}, `구조 점수 ${r.percent}%`), ` (${r.correct} / ${r.total}항목)`),
      h('p', {}, h('strong', {}, `맞힌 품종 ${r.grapes} / ${r.glassCount}잔`)),
      r.cert ? h('p', { class: 'muted small' }, '수료 기준: 구조 70% 이상, 품종 5잔 중 3잔 이상') : null,
    ),
    r.rows.map((row, i) => {
      const g = m.glasses[i];
      return h('section', { class: 'result-glass' },
        h('h2', {}, `${glassName(m, i)} · ${colorLabel(g.color)}` + (g.name ? ` · ${g.name}` : '')),
        h('table', { class: 'result-table' },
          h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, '내 답'), h('th', {}, '기준'), h('th', {}, ''))),
          h('tbody', {},
            h('tr', { class: row.grape.ok ? 'ok' : 'no' }, h('th', {}, '품종'), h('td', {}, gName(row.grape.mine)), h('td', {}, gName(row.grape.answer)), h('td', { 'aria-label': row.grape.ok ? '맞음' : '다름' }, row.grape.ok ? '○' : '×')),
            row.items.map((it) => h('tr', { class: it.ok ? 'ok' : 'no' },
              h('th', {}, SCALES.find((s) => s.id === it.key).label),
              h('td', {}, mineText(it.key, it.mine)),
              h('td', {}, levelText(it.key, it.answer)),
              h('td', { 'aria-label': it.ok ? '맞음' : '다름' }, it.ok ? '○' : '×'))),
          )),
        // 다른 항목에는 그 척도의 설명
        row.items.filter((it) => !it.ok).map((it) => h('div', { class: 'help-row' }, h('span', { class: 'muted small' }, `${SCALES.find((s) => s.id === it.key).label}: `), helpButton(help[it.key]))),
        !row.grape.ok && row.grape.answer && row.grape.answer !== 'other' ? h('a', { class: 'small', href: `#/variety/${row.grape.answer}` }, `${gName(row.grape.answer)} 품종 카드 보기 ›`) : null,
      );
    }),
    h('h2', {}, passed ? '수료 카드 보관하기' : '결과 카드 보관하기'),
    shareButtons(blindCard(m, r), cardName(passed ? 'certificate' : 'blind'), { saveLabel: '사진으로 저장하기' }),
    h('div', { class: 'bottom-actions' }, h('a', { class: 'btn btn-secondary', href: `#/meeting/${key}` }, '모임 화면으로')),
  ));
}
