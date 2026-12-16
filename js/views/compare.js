// 비교 보기: 같은 회차(또는 같은 모임)의 기록 2~3개를 골라 여섯 척도와 향을 나란히
import { h, mount, go, topbar, loadData } from '../ui.js';
import { SCALES, colorLabel, NOSE_INTENSITY } from '../labels.js';
import { notes } from '../db.js';
import { getMeeting } from '../meetings.js';

const MAX = 3;

export async function compareView(scope) {
  const [kind, id] = [scope.slice(0, 1), scope.slice(2)];
  const [aromas, sessions] = await Promise.all([loadData('aromas'), loadData('sessions')]);
  const aromaMap = {};
  for (const lv of aromas.levels) for (const g of lv.groups) for (const c of g.chips) aromaMap[c.id] = c.label;

  let title = '';
  let back = '#/notes/session';
  let list = await notes.all();
  if (kind === 'm') {
    const m = await getMeeting(id);
    title = m ? m.label : '';
    back = m ? `#/meeting/${id}` : back;
    list = list.filter((n) => n.meetingKey === id);
    if (!title && list[0]) title = list[0].meetingLabel;
  } else if (kind === 's') {
    title = (sessions.sessions.find((s) => s.id === id) || {}).label || '';
    list = list.filter((n) => n.session === id);
  } else { go('#/notes'); return; }
  list.sort((a, b) => (a.glass ?? 99) - (b.glass ?? 99) || (a.createdAt || 0) - (b.createdAt || 0));

  const picked = new Set(list.slice(0, Math.min(2, list.length)).map((n) => n.id));
  const pickBox = h('div', { class: 'chips', role: 'group', 'aria-label': '비교할 기록' });
  const table = h('div', { class: 'compare-wrap' });
  const msg = h('p', { class: 'muted small', role: 'status' });

  const cell = (n, s) => {
    const v = n[s.id];
    if (v == null) return '-';
    return s.options[v];
  };

  function draw() {
    pickBox.replaceChildren(...list.map((n) => {
      const on = picked.has(n.id);
      return h('button', {
        type: 'button', class: 'chip' + (on ? ' selected' : ''), 'aria-pressed': String(on),
        onclick: () => {
          if (on) picked.delete(n.id);
          else if (picked.size >= MAX) { msg.textContent = '세 개까지 고를 수 있어요. 하나를 먼저 빼 주세요.'; return; }
          else picked.add(n.id);
          msg.textContent = '';
          draw();
        },
      }, n.name);
    }));
    const cols = list.filter((n) => picked.has(n.id));
    if (cols.length < 2) { table.replaceChildren(h('p', { class: 'notice' }, '비교할 기록을 두 개나 세 개 골라 주세요.')); return; }
    const rows = [
      ['종류', (n) => colorLabel(n.color)],
      ...SCALES.map((s) => [s.label, (n) => cell(n, s), s.id]),
      ['향 세기', (n) => (n.noseIntensity != null ? NOSE_INTENSITY[n.noseIntensity] : '-')],
      ['느낀 향', (n) => [...(n.aromas || []).map((a) => aromaMap[a] || a), ...(n.aromaCustom || [])].join(', ') || '-'],
    ];
    table.replaceChildren(h('table', { class: 'compare-table' },
      h('thead', {}, h('tr', {}, h('th', {}, ''), cols.map((n) => h('th', { scope: 'col' }, n.name)))),
      h('tbody', {}, rows.map(([label, fn, sid]) => {
        const vals = cols.map(fn);
        const differ = sid && new Set(vals).size > 1;
        return h('tr', { class: differ ? 'differ' : '' }, h('th', { scope: 'row' }, label), vals.map((v) => h('td', {}, v)));
      })),
    ), h('p', { class: 'muted small' }, '색이 칠해진 줄은 고른 단계가 서로 다른 척도예요.'));
  }

  mount(topbar('나란히 비교', back), h('main', { class: 'page' },
    h('h1', {}, '나란히 비교하기'),
    h('p', { class: 'lead' }, `${title || '같은 모임'}에서 쓴 기록 중 두세 개를 골라 주세요.`),
    list.length < 2 ? h('p', { class: 'notice' }, '이 모임에서 쓴 기록이 두 개 이상 있어야 비교할 수 있어요.') : [pickBox, msg, table],
  ));
  if (list.length >= 2) draw();
}
