// 기록 목록, 기록 보기, 저장 완료 화면
import { h, mount, go, topbar, stars, formatDate, loadData, toast } from '../ui.js';
import { SCALES, colorLabel, hueLabel, DEPTHS, NOSE_INTENSITY } from '../labels.js';
import { notes } from '../db.js';
import { noteCard, sessionCard, shareButtons } from '../share.js';
import { stamp } from '../backup.js';
import { labelParts, grapeName, countryLabel } from '../note-model.js';
import { getMeeting, notesByGlass, meetingNotes } from '../meetings.js';

// 파일 이름은 영문으로 (한글 이름을 버리는 브라우저가 있음)
const cardName = (kind) => `winenote-${kind}-${stamp()}-${Date.now().toString(36).slice(-4)}.png`;
import { homeGuideCard } from './guides.js';

async function lookups() {
  const [aromas, varieties, sessions] = await Promise.all([loadData('aromas'), loadData('varieties'), loadData('sessions')]);
  const aromaMap = {};
  for (const lv of aromas.levels) for (const g of lv.groups) for (const c of g.chips) aromaMap[c.id] = c.label;
  const grapeMap = Object.fromEntries(varieties.varieties.map((v) => [v.id, v.name]));
  const sessionMap = Object.fromEntries(sessions.sessions.map((s) => [s.id, s.label]));
  const enrich = (n) => ({
    ...n,
    grapeLabel: n.grape === 'other' ? (n.grapeOther ? `기타(${n.grapeOther})` : '기타') : (grapeMap[n.grape] || ''),
    sessionLabel: sessionMap[n.session] || n.meetingLabel || '',
    labelGrapeNames: (n.labelGrapes || []).map((g) => grapeName(g, varieties.varieties)),
    labelLine: labelParts(n, varieties.varieties).join(' · '),
  });
  return { aromaLabel: (id) => aromaMap[id] || id, enrich, sessions: sessions.sessions, varieties: varieties.varieties };
}



// 품종별 묶기: 라벨에 적힌 품종이 있으면 그것으로(블렌드는 품종마다 모두),
// 없으면 내가 생각한 품종으로 묶고 '(추측)'을 붙인다. 직접 적은 품종은 그 이름으로 묶는다.
export function grapeGroups(list, varieties) {
  const map = new Map();
  const add = (key, title, order, n) => {
    if (!map.has(key)) map.set(key, { key, title, order, items: [] });
    map.get(key).items.push(n);
  };
  const vIndex = (id) => varieties.findIndex((v) => v.id === id);
  for (const n of list) {
    const lg = n.labelGrapes || [];
    if (lg.length) {
      for (const g of lg) {
        const i = vIndex(g);
        add('L:' + g, grapeName(g, varieties), i >= 0 ? i * 2 : 100, n);
      }
    } else if (n.grape && n.grape !== 'other') {
      const i = vIndex(n.grape);
      add('G:' + n.grape, `${grapeName(n.grape, varieties)} (추측)`, i >= 0 ? i * 2 + 1 : 101, n);
    } else if (n.grape === 'other') {
      add('G:other', '기타 (추측)', 200, n);
    } else {
      add('none', '품종을 적지 않음', 300, n);
    }
  }
  return [...map.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'ko'));
}

function noteItem(n) {
  return h('a', { class: 'note-item', href: `#/note/${n.id}` },
    h('span', { class: 'dot', 'data-color': n.color }),
    h('span', { class: 'note-main' },
      h('span', { class: 'note-name' }, n.name),
      h('span', { class: 'note-sub' }, `${formatDate(n.date)} · ${colorLabel(n.color)}` + (n.labelGrapeNames.length ? ` · ${n.labelGrapeNames.join(', ')}` : (n.grapeLabel ? ` · ${n.grapeLabel}(추측)` : ''))),
    ),
    h('span', { class: 'note-stars', 'aria-label': `별 ${n.rating || 0}개` }, stars(n.rating)),
  );
}

export async function notesView(mode = 'date') {
  const L = await lookups();
  const all = (await notes.all()).map(L.enrich).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt - a.createdAt));

  const search = h('input', { class: 'input', type: 'search', id: 'search', placeholder: '이름, 생산자, 산지, 품종, 향으로 찾기', 'aria-label': '기록 찾기' });
  const listBox = h('div', { class: 'note-list' });

  const tabs = h('div', { class: 'tabs', role: 'tablist' },
    [['date', '날짜순'], ['session', '회차별'], ['grape', '품종별']].map(([id, label]) => h('a', {
      class: 'tab' + (mode === id ? ' active' : ''), role: 'tab', 'aria-selected': String(mode === id), href: `#/notes/${id}`,
    }, label)),
  );

  const matches = (n, q) => {
    if (!q) return true;
    const hay = [n.name, n.comment, n.food, n.grapeLabel, n.sessionLabel, colorLabel(n.color), ...(n.aromas || []).map(L.aromaLabel), ...(n.aromaCustom || []),
      n.producer, n.region, countryLabel(n.country), n.vintage, ...n.labelGrapeNames].join(' ').toLowerCase();
    return hay.includes(q.toLowerCase());
  };

  function draw() {
    const q = search.value.trim();
    const list = all.filter((n) => matches(n, q));
    if (!all.length) {
      listBox.replaceChildren(h('p', { class: 'empty' }, '아직 기록이 없어요.'), h('a', { class: 'btn btn-primary', href: '#/new' }, '＋ 첫 기록 쓰기'));
      return;
    }
    if (!list.length) { listBox.replaceChildren(h('p', { class: 'empty' }, '찾는 기록이 없어요.')); return; }

    if (mode === 'session') {
      // 회차 목록에 없는 모임(주최자가 날짜·이름을 직접 넣은 모임)은 모임 이름으로 묶는다
      const groupKey = (n) => n.session || (n.meetingKey ? 'm:' + n.meetingKey : null);
      const extra = [];
      for (const n of list) if (!n.session && n.meetingKey && !extra.some((x) => x.key === 'm:' + n.meetingKey)) extra.push({ key: 'm:' + n.meetingKey, title: n.meetingLabel || '모임', compare: 'm:' + n.meetingKey });
      const groups = [...L.sessions.map((s) => ({ key: s.id, title: s.label, compare: 's:' + s.id })), ...extra, { key: null, title: '모임 밖에서 마신 와인' }];
      listBox.replaceChildren(...groups.flatMap((g) => {
        const items = list.filter((n) => groupKey(n) === g.key);
        if (!items.length) return []; // 빈 묶음은 아무것도 그리지 않음
        const shareHolder = h('div');
        return h('section', { class: 'group' },
          h('h2', {}, g.title, h('span', { class: 'count' }, ` ${items.length}개`)),
          items.map(noteItem),
          g.compare && items.length >= 2 ? h('a', { class: 'btn btn-secondary', href: `#/compare/${g.compare}` }, '두세 개 나란히 비교하기') : null,
          g.key ? h('button', {
            type: 'button', class: 'btn btn-secondary',
            onclick: (e) => {
              e.currentTarget.remove();
              shareHolder.replaceChildren(shareButtons(sessionCard(`${g.title} 기록`, items), cardName('session'), { saveLabel: '사진으로 저장하기' }));
            },
          }, '이 회차 기록을 한 장으로 보관하기') : null,
          shareHolder,
        );
      }));
    } else if (mode === 'grape') {
      listBox.replaceChildren(...grapeGroups(list, L.varieties).map((g) => h('section', { class: 'group' },
        h('h2', {}, g.title, h('span', { class: 'count' }, ` ${g.items.length}개`)), g.items.map(noteItem))));
    } else {
      listBox.replaceChildren(...list.map(noteItem));
    }
  }
  search.addEventListener('input', draw);

  mount(topbar('내 기록', '#/'), h('main', { class: 'page' },
    h('h1', {}, '내 기록'),
    tabs,
    search,
    listBox,
  ));
  draw();
}

function row(label, value) {
  if (value === '' || value === null || value === undefined) return null;
  return h('div', { class: 'detail-row' }, h('dt', {}, label), h('dd', {}, value));
}

function scaleBar(v) {
  return h('span', { class: 'scale-bar', 'aria-hidden': 'true' }, [0, 1, 2].map((i) => h('span', { class: i <= v ? 'on' : '' })));
}

export async function noteDetailView(id) {
  const L = await lookups();
  const raw = await notes.get(id);
  if (!raw) { go('#/notes'); return; }
  const n = L.enrich(raw);
  const aromaList = [...(n.aromas || []).map(L.aromaLabel), ...(n.aromaCustom || [])];
  const meeting = n.meetingKey ? await getMeeting(n.meetingKey) : null;
  const locked = n.blind && meeting && meeting.result; // 채점한 블라인드 기록: 산도·타닌·바디·품종만 고칠 수 없다
  // 공개된 모임 잔: 내가 생각한 품종과 실제 품종을 나란히
  let actualGrape = '';
  if (n.blind && meeting && meeting.answers && meeting.answers[n.glass]) {
    const a = meeting.answers[n.glass].grape;
    actualGrape = a === 'other' ? '기타' : grapeName(a, L.varieties);
  } else if (n.revealed && n.labelGrapeNames.length) actualGrape = n.labelGrapeNames.join(', ');

  mount(topbar('기록 보기', '#/notes'), h('main', { class: 'page' },
    h('h1', {}, n.name),
    h('p', { class: 'lead' }, `${formatDate(n.date)} · ${colorLabel(n.color)}` + (n.sessionLabel ? ` · ${n.sessionLabel}` : '')),
    h('p', { class: 'big-stars', 'aria-label': `별 ${n.rating || 0}개` }, stars(n.rating)),
    n.comment ? h('p', { class: 'quote' }, n.comment) : null,

    // 라벨 정보: 값이 있는 칸만
    n.labelLine ? [
      h('h2', {}, '라벨 정보'),
      h('dl', { class: 'detail' },
        row('빈티지', n.vintage),
        row('생산자', n.producer),
        row('산지', [n.region, countryLabel(n.country)].filter(Boolean).join(', ')),
        row('라벨에 적힌 품종', n.labelGrapeNames.join(', ')),
      ),
    ] : null,

    h('h2', {}, '외관'),
    h('dl', { class: 'detail' },
      row('진하기', n.depth != null ? DEPTHS[n.depth] : '-'),
      row('색', hueLabel(n.hue) || '-'),
    ),
    h('h2', {}, '향'),
    h('dl', { class: 'detail' },
      row('세기', n.noseIntensity != null ? NOSE_INTENSITY[n.noseIntensity] : '-'),
      row('느낀 향', aromaList.length ? aromaList.join(', ') : '-'),
    ),
    h('h2', {}, '맛'),
    h('dl', { class: 'detail' },
      SCALES.map((s) => {
        const v = n[s.id];
        if (s.id === 'tannin' && v == null && n.color !== 'red') return null;
        return h('div', { class: 'detail-row' }, h('dt', {}, s.label), h('dd', {}, v != null ? [scaleBar(v), ' ', s.options[v]] : '-'));
      }),
    ),
    h('dl', { class: 'detail' },
      row('내가 생각한 품종', n.grapeLabel || (actualGrape ? '고르지 않음' : '')),
      row('실제 품종', actualGrape),
      row('음식과 함께', n.food),
    ),
    locked ? h('p', { class: 'muted', id: 'locked-note' }, '정답을 받은 뒤에는 산도·타닌·바디·품종을 고칠 수 없어요.') : null,
    meeting ? h('a', { class: 'btn btn-ghost', href: `#/meeting/${meeting.key}` }, `${meeting.label || '모임'} 화면으로`) : null,

    h('h2', {}, '이 기록 보관하기'),
    shareButtons(noteCard(n, L.aromaLabel), cardName('note'), { saveLabel: '사진으로 저장하기' }),

    h('div', { class: 'bottom-actions row' },
      h('a', { class: 'btn btn-secondary', href: `#/edit/${n.id}` }, '고치기'),
      h('button', {
        type: 'button', class: 'btn btn-danger',
        onclick: async () => {
          if (!confirm('이 기록을 지울까요? 지운 기록은 되돌릴 수 없어요.')) return;
          await notes.remove(n.id);
          toast('기록을 지웠어요.');
          go('#/notes');
        },
      }, '지우기'),
    ),
  ));
}

export async function savedView(id) {
  const L = await lookups();
  const raw = await notes.get(id);
  if (!raw) { go('#/'); return; }
  const n = L.enrich(raw);
  const isMeeting = !!(n.session || n.meetingKey);
  const meeting = n.meetingKey ? await getMeeting(n.meetingKey) : null;
  let nextGlass = -1;
  if (meeting) {
    const byGlass = notesByGlass(meeting, await meetingNotes(meeting.key));
    nextGlass = byGlass.findIndex((x, i) => !x && i > n.glass);
    if (nextGlass < 0) nextGlass = byGlass.findIndex((x) => !x);
  }

  mount(h('main', { class: 'page' },
    h('p', { class: 'done-mark', 'aria-hidden': 'true' }, '✓'),
    h('h1', {}, '저장했어요'),
    h('p', { class: 'lead' }, `"${n.name}" 기록이 이 휴대폰에 저장됐어요.`),

    h('section', { class: 'notice notice-warn keep-notice', role: 'alert' },
      h('strong', {}, isMeeting ? '오늘 기록을 따로 보관하세요.' : '기록을 따로 보관해 두면 안전해요.'),
      h('p', {}, '휴대폰을 바꾸거나 오래 열지 않으면 기록이 사라질 수 있어요. 카카오톡 "나와의 채팅"으로 보내 두세요.'),
    ),
    shareButtons(noteCard(n, L.aromaLabel), cardName('note'), { sendLabel: '이 기록 카카오톡으로 보내기', saveLabel: '사진으로 저장하기' }),
    isMeeting ? h('a', { class: 'btn btn-secondary', href: '#/backup' }, '오늘까지 기록 전체 보관하기') : null,
    isMeeting ? homeGuideCard() : null,

    h('div', { class: 'bottom-actions' },
      meeting && nextGlass >= 0 ? h('a', { class: 'btn btn-primary btn-xl', href: `#/new/m/${meeting.key}/${nextGlass}` }, '＋ 다음 잔 기록하기')
        : (meeting ? null : h('a', { class: 'btn btn-primary btn-xl', href: '#/new' }, '＋ 다음 잔 기록하기')),
      meeting ? h('a', { class: meeting && nextGlass < 0 ? 'btn btn-primary btn-xl' : 'btn btn-secondary', href: `#/meeting/${meeting.key}` }, '모임 화면으로') : null,
      h('a', { class: 'btn btn-ghost', href: '#/' }, '처음 화면으로'),
    ),
  ));
}
