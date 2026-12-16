// 기록 쓰기: 한 화면에 한 가지씩 차례대로
import { h, mount, go, helpButton, choiceGroup, today, loadData, toast } from '../ui.js';
import { COLORS, DEPTHS, huesFor, NOSE_INTENSITY, SCALES, tanninMode } from '../labels.js';
import { notes, meta, newId } from '../db.js';
import * as settings from '../settings.js';

function emptyNote() {
  return {
    id: null, name: '', color: null, date: today(), session: null,
    depth: null, hue: null, noseIntensity: null, aromas: [], aromaCustom: [],
    sweetness: null, acidity: null, tannin: null, alcohol: null, body: null, finish: null,
    grape: null, grapeOther: '', food: '', comment: '', rating: 0,
  };
}

export async function noteFormView(editId) {
  const [help, aromas, varieties, sessions] = await Promise.all([
    loadData('help'), loadData('aromas'), loadData('varieties'), loadData('sessions'),
  ]);

  let d;
  if (editId) {
    const n = await notes.get(editId);
    if (!n) { go('#/notes'); return; }
    d = { ...emptyNote(), ...n };
  } else {
    const draft = await meta.get('draft');
    if (draft && draft.name && !draft.id) {
      const resume = await askResume(draft);
      d = resume ? { ...emptyNote(), ...draft } : emptyNote();
    } else d = emptyNote();
  }

  const saveDraft = () => { if (!editId) meta.set('draft', d); };

  // ---- 단계 정의 ----
  const steps = [
    { key: 'name', title: '어떤 와인인가요?', required: () => d.name.trim() !== '', render: stepName },
    { key: 'color', title: '와인 종류를 골라 주세요', required: () => !!d.color, render: stepColor },
    { key: 'date', title: '언제 마셨나요?', render: stepDate },
    { key: 'depth', group: '외관', title: '색이 얼마나 진한가요?', render: () => single('depth', DEPTHS, help.depth) },
    { key: 'hue', group: '외관', title: '어떤 색인가요?', render: () => single('hue', huesFor(d.color), help.hue) },
    { key: 'noseIntensity', group: '향', title: '향이 얼마나 강한가요?', render: () => single('noseIntensity', NOSE_INTENSITY, help.noseIntensity) },
    { key: 'aromas', group: '향', title: '어떤 향이 나나요?', render: stepAromas },
    ...SCALES.map((s) => ({
      key: s.id, group: '맛', title: `${s.label}는 어떤가요?`,
      skip: () => s.id === 'tannin' && tanninMode(d.color) === 'hidden',
      render: () => single(s.id, s.options, help[s.id],
        s.id === 'tannin' && tanninMode(d.color) === 'optional' ? '로제·스위트 와인은 떫은맛이 없을 수 있어요. 느껴지지 않으면 고르지 말고 다음을 누르세요.' : null),
    })),
    { key: 'grape', title: '어떤 품종 같나요?', render: stepGrape },
    { key: 'food', title: '음식과 함께 마셔 보니 어땠나요?', render: stepFood },
    { key: 'comment', title: '한 줄 소감과 마음에 든 정도', render: stepComment, last: true },
  ];
  const visible = () => steps.filter((s) => !(s.skip && s.skip()));
  let index = 0;

  function show() {
    const list = visible();
    const step = list[index];
    const body = step.render();
    const err = h('p', { class: 'error', hidden: true }, '먼저 골라 주세요.');
    const next = h('button', {
      type: 'button', class: 'btn btn-primary btn-xl',
      onclick: async () => {
        if (step.required && !step.required()) { err.hidden = false; return; }
        if (step.last) { await save(); return; }
        index++; saveDraft(); show();
      },
    }, step.last ? '저장하기' : '다음');
    const prev = index > 0 ? h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { index--; show(); } }, '이전') : null;

    mount(
      h('header', { class: 'topbar' },
        h('button', { class: 'back', type: 'button', onclick: quit }, '그만 쓰기'),
        h('span', { class: 'topbar-title' }, editId ? '기록 고치기' : '새 기록'),
        h('span', { class: 'progress-text' }, `${index + 1} / ${list.length}`),
      ),
      h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '1', 'aria-valuemax': String(list.length), 'aria-valuenow': String(index + 1) },
        h('div', { class: 'progress-bar', style: { width: `${((index + 1) / list.length) * 100}%` } })),
      h('main', { class: 'page step', 'data-step': step.key },
        step.group ? h('p', { class: 'step-group' }, step.group) : null,
        h('h1', {}, step.title),
        body,
        err,
        h('div', { class: 'bottom-actions row' }, prev, next),
      ),
    );
  }

  async function quit() {
    if (editId) { go(`#/note/${editId}`); return; }
    saveDraft();
    if (d.name) toast('쓰던 기록은 저장해 두었어요. 다음에 이어서 쓸 수 있어요.');
    go('#/');
  }

  async function save() {
    const now = Date.now();
    const note = { ...d, name: d.name.trim(), id: d.id || newId(), createdAt: d.createdAt || now, updatedAt: now };
    if (tanninMode(note.color) === 'hidden') note.tannin = null;
    await notes.put(note);
    await settings.rememberName(note.name);
    if (!editId) await meta.remove('draft');
    go(`#/saved/${note.id}`);
  }

  // ---- 각 단계 화면 ----
  function stepName() {
    const input = h('input', { class: 'input', type: 'text', id: 'wine-name', maxlength: '60', value: d.name, placeholder: '라벨에 적힌 이름', autocomplete: 'off' });
    input.addEventListener('input', () => { d.name = input.value; });
    const recent = settings.get('recentNames') || [];
    return [
      h('label', { class: 'field-label', for: 'wine-name' }, '와인 이름'),
      input,
      recent.length ? [
        h('p', { class: 'field-label' }, '최근에 쓴 이름에서 고르기'),
        h('div', { class: 'chips' }, recent.map((n) => h('button', {
          type: 'button', class: 'chip', onclick: () => { d.name = n; input.value = n; },
        }, n))),
      ] : null,
    ];
  }

  function stepColor() {
    return choiceGroup(COLORS, d.color, (v) => {
      d.color = v;
      // 종류가 바뀌면 색조 선택을 다시 하도록 비움
      if (!huesFor(v).some((x) => x.id === d.hue)) d.hue = null;
    }, { label: '와인 종류' });
  }

  function stepDate() {
    const input = h('input', { class: 'input', type: 'date', id: 'wine-date', value: d.date });
    const matchSession = () => sessions.sessions.find((s) => s.date === d.date);
    const opts = [{ id: '__none', label: '모임이 아니에요' }, ...sessions.sessions.map((s) => ({ id: s.id, label: s.label }))];
    let group = choiceGroup(opts, d.session || '__none', (v) => { d.session = v === '__none' ? null : v; }, { label: '회차' });
    const holder = h('div', {}, group);
    input.addEventListener('change', () => {
      d.date = input.value || today();
      const s = matchSession();
      if (s) { d.session = s.id; group = choiceGroup(opts, d.session, (v) => { d.session = v === '__none' ? null : v; }, { label: '회차' }); holder.replaceChildren(group); }
    });
    if (!d.session && !editId) { const s = matchSession(); if (s) { d.session = s.id; holder.replaceChildren(choiceGroup(opts, d.session, (v) => { d.session = v === '__none' ? null : v; }, { label: '회차' })); } }
    return [
      h('label', { class: 'field-label', for: 'wine-date' }, '날짜'),
      input,
      h('p', { class: 'field-label' }, '모임 회차 (모임에서 마셨다면 골라 주세요)'),
      holder,
    ];
  }

  function single(key, options, helpText, extra) {
    return [
      helpText ? h('div', { class: 'help-row' }, helpButton(helpText)) : null,
      extra ? h('p', { class: 'notice' }, extra) : null,
      choiceGroup(options, d[key], (v) => { d[key] = v; }, { label: key }),
      d[key] !== null ? null : h('p', { class: 'muted' }, '잘 모르겠으면 고르지 않고 다음을 눌러도 돼요.'),
    ];
  }

  function stepAromas() {
    const sel = new Set(d.aromas);
    const custom = h('input', { class: 'input', type: 'text', id: 'aroma-custom', maxlength: '20', placeholder: '예: 감초' });
    const customList = h('div', { class: 'chips' });
    const drawCustom = () => customList.replaceChildren(...d.aromaCustom.map((t) => h('button', {
      type: 'button', class: 'chip selected', 'aria-label': `${t} 지우기`,
      onclick: () => { d.aromaCustom = d.aromaCustom.filter((x) => x !== t); drawCustom(); },
    }, t, ' ✕')));
    drawCustom();
    const addCustom = () => {
      const v = custom.value.trim();
      if (v && !d.aromaCustom.includes(v)) { d.aromaCustom = [...d.aromaCustom, v]; drawCustom(); }
      custom.value = '';
    };
    custom.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } });

    return [
      h('div', { class: 'help-row' }, helpButton(help.aromas)),
      h('p', { class: 'muted' }, '여러 개 골라도 돼요.'),
      aromas.levels.map((lv) => h('section', { class: 'aroma-level' },
        h('h2', {}, lv.label, h('span', { class: 'muted small' }, ` ${lv.hint}`)),
        lv.groups.map((g) => h('div', { class: 'aroma-group' },
          h('h3', {}, g.label),
          h('div', { class: 'chips' }, g.chips.map((c) => {
            const b = h('button', {
              type: 'button', class: 'chip' + (sel.has(c.id) ? ' selected' : ''), 'aria-pressed': String(sel.has(c.id)),
              onclick: () => {
                if (sel.has(c.id)) sel.delete(c.id); else sel.add(c.id);
                d.aromas = [...sel];
                b.classList.toggle('selected', sel.has(c.id));
                b.setAttribute('aria-pressed', String(sel.has(c.id)));
              },
            }, c.label);
            return b;
          })),
        )),
      )),
      h('section', { class: 'aroma-level' },
        h('h2', {}, '목록에 없는 향'),
        h('div', { class: 'inline-form' }, custom, h('button', { type: 'button', class: 'btn btn-secondary', onclick: addCustom }, '넣기')),
        customList,
      ),
    ];
  }

  function stepGrape() {
    const opts = [...varieties.varieties.map((v) => ({ id: v.id, label: v.name })), { id: 'other', label: '기타' }];
    const other = h('input', { class: 'input', type: 'text', maxlength: '30', placeholder: '품종 이름(알면)', value: d.grapeOther, hidden: d.grape !== 'other' });
    other.addEventListener('input', () => { d.grapeOther = other.value; });
    return [
      h('div', { class: 'help-row' }, helpButton(help.grape)),
      h('p', { class: 'muted' }, '고르지 않아도 돼요.'),
      choiceGroup(opts, d.grape, (v) => { d.grape = v; other.hidden = v !== 'other'; }, { label: '품종' }),
      other,
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => { d.grape = null; show(); } }, '고른 것 지우기'),
    ];
  }

  function stepFood() {
    const ta = h('textarea', { class: 'input', id: 'food', rows: '3', maxlength: '200', placeholder: '예: 치즈와 먹으니 덜 떫었다' });
    ta.value = d.food;
    ta.addEventListener('input', () => { d.food = ta.value; });
    return [
      h('div', { class: 'help-row' }, helpButton(help.food)),
      h('label', { class: 'field-label', for: 'food' }, '짧은 메모 (안 써도 돼요)'),
      ta,
    ];
  }

  function stepComment() {
    const ta = h('textarea', { class: 'input', id: 'comment', rows: '2', maxlength: '100', placeholder: '예: 상큼해서 여름에 마시고 싶다' });
    ta.value = d.comment;
    ta.addEventListener('input', () => { d.comment = ta.value; });
    const starWrap = h('div', { class: 'stars', role: 'radiogroup', 'aria-label': '마음에 든 정도' });
    const drawStars = () => starWrap.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h('button', {
      type: 'button', class: 'star' + (n <= d.rating ? ' on' : ''), role: 'radio', 'aria-checked': String(n === d.rating), 'aria-label': `별 ${n}개`,
      onclick: () => { d.rating = n; drawStars(); },
    }, n <= d.rating ? '★' : '☆')));
    drawStars();
    return [
      h('div', { class: 'help-row' }, helpButton(help.comment)),
      h('label', { class: 'field-label', for: 'comment' }, '한 줄 소감'),
      ta,
      h('p', { class: 'field-label' }, '마음에 든 정도'),
      starWrap,
    ];
  }

  show();
}

function askResume(draft) {
  return new Promise((resolve) => {
    mount(h('main', { class: 'page' },
      h('h1', {}, '쓰다 만 기록이 있어요'),
      h('p', { class: 'lead' }, `"${draft.name}" 기록을 이어서 쓸까요?`),
      h('div', { class: 'bottom-actions' },
        h('button', { type: 'button', class: 'btn btn-primary btn-xl', onclick: () => resolve(true) }, '이어서 쓰기'),
        h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => resolve(false) }, '새로 쓰기'),
      ),
    ));
  });
}
