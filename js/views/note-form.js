// 기록 쓰기: 한 화면에 한 가지씩 차례대로
import { h, mount, go, helpButton, choiceGroup, today, loadData, toast } from '../ui.js';
import { COLORS, DEPTHS, huesFor, NOSE_INTENSITY, SCALES, tanninMode } from '../labels.js';
import { notes, meta, newId } from '../db.js';
import * as settings from '../settings.js';
import { COUNTRIES, emptyLabel, normalizeNote, vintageError, toGrapeKey, hasLabel, LABEL_FIELDS } from '../note-model.js';
import { getMeeting, meetingNotes, notesByGlass, glassName, recentMeeting } from '../meetings.js';
import { colorLabel } from '../labels.js';

// 블라인드에서 타닌을 묻지 않고 채점에서도 빼는 색(docs/requirements.md 1절 [2단계] 블라인드)
const BLIND_NO_TANNIN = ['white', 'sparkling', 'rose'];
// 채점한 블라인드 기록에서 고칠 수 없는 칸(채점 대상)
const SCORED_KEYS = ['acidity', 'tannin', 'body', 'grape', 'grapeOther'];

function emptyNote() {
  return {
    id: null, name: '', color: null, date: today(), session: null,
    depth: null, hue: null, noseIntensity: null, aromas: [], aromaCustom: [],
    sweetness: null, acidity: null, tannin: null, alcohol: null, body: null, finish: null,
    grape: null, grapeOther: '', food: '', comment: '', rating: 0,
    ...emptyLabel(),
  };
}

// mk: 모임 잔에서 쓰기 { key, glass }
export async function noteFormView(editId, mk = null) {
  const [help, aromas, varieties, sessions] = await Promise.all([
    loadData('help'), loadData('aromas'), loadData('varieties'), loadData('sessions'),
  ]);

  let d;
  let meeting = null;
  let remember = true; // 최근 이름 목록에 넣을지(블라인드 잔, 공개 전 잔은 넣지 않음)
  let scoredLock = null; // 채점한 블라인드 기록: 채점 대상(산도·타닌·바디·품종)은 고칠 수 없다
  if (editId) {
    const n = await notes.get(editId);
    if (!n) { go('#/notes'); return; }
    d = { ...emptyNote(), ...n };
    if (d.meetingKey) {
      meeting = await getMeeting(d.meetingKey);
      remember = !d.blind && !d.pendingName;
      if (d.blind && meeting && meeting.result) {
        scoredLock = Object.fromEntries(SCORED_KEYS.map((k) => [k, n[k] ?? null]));
      }
    }
  } else if (mk) {
    meeting = await getMeeting(mk.key);
    const gi = Number(mk.glass);
    const g = meeting && meeting.glasses[gi];
    if (!g) { go(meeting ? `#/meeting/${mk.key}` : '#/receive'); return; }
    if (meeting.type === 'blind' && meeting.result) { go(`#/meeting/${mk.key}`); return; }
    const existing = notesByGlass(meeting, await meetingNotes(mk.key))[gi];
    if (existing) { go(`#/edit/${existing.id}`); return; }
    d = {
      ...emptyNote(), meetingKey: meeting.key, glass: gi, meetingLabel: meeting.label || '',
      date: meeting.date || today(), session: meeting.session || null, color: g.color,
    };
    if (meeting.type === 'blind') {
      // 블라인드: 이름·품종은 정답 공개 전까지 어디에도 없다
      d.name = glassName(meeting, gi); d.blind = true; remember = false;
    } else if (g.hidden && !g.revealed) {
      d.name = `${glassName(meeting, gi)} (나중에 공개)`; d.pendingName = true; remember = false;
    } else {
      d.name = g.name || glassName(meeting, gi);
      for (const k of LABEL_FIELDS) d[k] = Array.isArray(g[k]) ? [...g[k]] : (g[k] ?? d[k]);
    }
  } else {
    const draft = await meta.get('draft');
    if (draft && draft.name && !draft.id) {
      const resume = await askResume(draft);
      d = resume ? normalizeNote({ ...emptyNote(), ...draft }) : emptyNote();
    } else d = emptyNote();
  }

  const inMeeting = !!d.meetingKey;
  const saveDraft = () => { if (!editId && !inMeeting) meta.set('draft', d); };
  const tasting = editId || inMeeting ? null : await recentMeeting('tasting');
  const noTannin = () => tanninMode(d.color) === 'hidden' || (d.blind && BLIND_NO_TANNIN.includes(d.color));
  // 모임 잔에서 쓸 때는 이름·종류·날짜를 이미 알고 있으니 건너뛴다
  const glassTitle = inMeeting ? `${d.name} · ${colorLabel(d.color)}` : '';
  // 모임 잔 기록을 고칠 때는 이름 단계를 건너뛰므로, 라벨 정보만 고치는 단계를 따로 둔다(이름은 고치지 않음).
  // 일반 시음은 이름이 공개된 잔, 블라인드는 정답을 받은 뒤에만.
  const labelEdit = !!editId && inMeeting && (d.blind ? !!(meeting && meeting.result) : !d.pendingName);

  // ---- 단계 정의 ----
  const steps = [
    { key: 'name', title: '어떤 와인인가요?', skip: () => inMeeting, required: () => d.name.trim() !== '', validate: () => vintageError(d.vintage), render: stepName },
    { key: 'color', title: '와인 종류를 골라 주세요', skip: () => inMeeting, required: () => !!d.color, render: stepColor },
    { key: 'date', title: '언제 마셨나요?', skip: () => inMeeting, render: stepDate },
    { key: 'label', title: '라벨 정보', skip: () => !labelEdit, validate: () => vintageError(d.vintage), render: stepLabel },
    { key: 'depth', group: '외관', title: '색이 얼마나 진한가요?', render: () => single('depth', DEPTHS, help.depth) },
    { key: 'hue', group: '외관', title: '어떤 색인가요?', render: () => single('hue', huesFor(d.color), help.hue) },
    { key: 'noseIntensity', group: '향', title: '향이 얼마나 강한가요?', render: () => single('noseIntensity', NOSE_INTENSITY, help.noseIntensity) },
    { key: 'aromas', group: '향', title: '어떤 향이 나나요?', render: stepAromas },
    ...SCALES.map((s) => ({
      key: s.id, group: '맛', title: `${s.label}는 어떤가요?`,
      skip: () => (s.id === 'tannin' && noTannin()) || (scoredLock && SCORED_KEYS.includes(s.id)),
      render: () => single(s.id, s.options, help[s.id],
        s.id === 'tannin' && tanninMode(d.color) === 'optional' ? '로제·스위트 와인은 떫은맛이 없을 수 있어요. 느껴지지 않으면 고르지 말고 다음을 누르세요.' : null),
    })),
    { key: 'grape', title: d.blind ? '이 잔의 품종은 무엇일까요?' : '내가 생각한 품종은?', skip: () => !!scoredLock, render: stepGrape },
    { key: 'food', title: '음식과 함께 마셔 보니 어땠나요?', render: stepFood },
    { key: 'comment', title: '한 줄 소감과 마음에 든 정도', render: stepComment, last: true },
  ];
  const visible = () => steps.filter((s) => !(s.skip && s.skip()));
  let index = 0;

  function show() {
    const list = visible();
    const step = list[index];
    const body = step.render();
    const err = h('p', { class: 'error', hidden: true, role: 'alert' }, '먼저 골라 주세요.');
    const next = h('button', {
      type: 'button', class: 'btn btn-primary btn-xl',
      onclick: async () => {
        if (step.required && !step.required()) { err.textContent = '먼저 골라 주세요.'; err.hidden = false; return; }
        const msg = step.validate && step.validate();
        if (msg) { err.textContent = msg; err.hidden = false; return; }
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
        glassTitle ? h('p', { class: 'step-glass' }, glassTitle) : null,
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
    if (inMeeting) { go(`#/meeting/${d.meetingKey}`); return; }
    saveDraft();
    if (d.name) toast('쓰던 기록은 저장해 두었어요. 다음에 이어서 쓸 수 있어요.');
    go('#/');
  }

  async function save() {
    const now = Date.now();
    const note = normalizeNote({
      ...d, name: d.name.trim(), producer: d.producer.trim(), region: d.region.trim(),
      id: d.id || newId(), createdAt: d.createdAt || now, updatedAt: now,
    });
    if (noTannin()) note.tannin = null;
    if (scoredLock) Object.assign(note, scoredLock); // 채점 대상은 받은 그대로 둔다
    await notes.put(note);
    if (remember) await settings.rememberWine(note);
    if (!editId) await meta.remove('draft');
    go(`#/saved/${note.id}`);
  }

  // ---- 각 단계 화면 ----
  function stepName() {
    const input = h('input', { class: 'input', type: 'text', id: 'wine-name', maxlength: '60', value: d.name, placeholder: '라벨에 적힌 이름', autocomplete: 'off' });
    input.addEventListener('input', () => { d.name = input.value; });
    const recent = settings.recentWines();
    const labelBox = labelSection();
    const today_ = tasting ? tasting.glasses.map((g, i) => ({ g, i })).filter(({ g }) => !g.hidden || g.revealed) : [];
    return [
      today_.length ? [
        h('p', { class: 'field-label' }, `오늘 모임 잔에서 고르기 (${tasting.label || '오늘 모임'})`),
        h('div', { class: 'chips' }, today_.map(({ g, i }) => h('button', {
          type: 'button', class: 'chip',
          onclick: async () => { await meta.remove('draft'); go(`#/new/m/${tasting.key}/${i}`); },
        }, `${glassName(tasting, i)} · ${g.name || ''}`))),
      ] : null,
      h('label', { class: 'field-label', for: 'wine-name' }, '와인 이름'),
      input,
      recent.length ? [
        h('p', { class: 'field-label' }, '최근에 쓴 이름에서 고르기'),
        h('div', { class: 'chips' }, recent.map((w) => h('button', {
          type: 'button', class: 'chip',
          onclick: () => {
            // 이름과 그때 적은 라벨 정보를 함께 채운다
            d.name = w.name; input.value = w.name;
            for (const k of LABEL_FIELDS) d[k] = Array.isArray(w[k]) ? [...w[k]] : w[k];
            labelBox.replaceWith(labelSection(hasLabel(d)));
          },
        }, w.name))),
      ] : null,
      labelBox,
    ];
  }

  // 모임 잔 기록 고치기: 라벨 정보만
  function stepLabel() {
    return [
      h('p', { class: 'muted' }, '와인 이름은 고칠 수 없어요.'),
      scoredLock ? h('p', { class: 'notice', id: 'locked-note' }, '정답을 받은 뒤에는 산도·타닌·바디·품종을 고칠 수 없어요.') : null,
      labelSection(true),
    ];
  }

  // 라벨 정보 더 적기(선택): 접어 두고, 펼치지 않으면 지금과 같은 흐름
  function labelSection(open = hasLabel(d)) {
    const box = h('details', { class: 'label-more', id: 'label-more', open: open || null });
    const fieldHelp = (key) => h('div', { class: 'help-row' }, helpButton(help[key]));

    // 빈티지
    const vint = h('input', { class: 'input', type: 'text', id: 'vintage', inputmode: 'numeric', maxlength: '4', placeholder: '예: 2019', value: d.vintage === 'NV' ? '' : d.vintage, autocomplete: 'off' });
    const nvBtn = h('button', { type: 'button', class: 'chip' + (d.vintage === 'NV' ? ' selected' : ''), 'aria-pressed': String(d.vintage === 'NV') }, 'NV');
    vint.addEventListener('input', () => {
      d.vintage = vint.value.trim();
      nvBtn.classList.remove('selected'); nvBtn.setAttribute('aria-pressed', 'false');
    });
    nvBtn.addEventListener('click', () => {
      const on = d.vintage !== 'NV';
      d.vintage = on ? 'NV' : '';
      vint.value = '';
      nvBtn.classList.toggle('selected', on); nvBtn.setAttribute('aria-pressed', String(on));
    });

    const producer = h('input', { class: 'input', type: 'text', id: 'producer', maxlength: '60', value: d.producer, placeholder: '라벨에 적힌 만든 곳', autocomplete: 'off' });
    producer.addEventListener('input', () => { d.producer = producer.value; });
    const region = h('input', { class: 'input', type: 'text', id: 'region', maxlength: '40', value: d.region, placeholder: '예: 토스카나, 나파 밸리', autocomplete: 'off' });
    region.addEventListener('input', () => { d.region = region.value; });

    // 라벨에 적힌 품종: 8품종 여러 개 + 직접 입력
    const grapeChips = h('div', { class: 'chips', role: 'group', 'aria-label': '라벨에 적힌 품종' });
    const customList = h('div', { class: 'chips' });
    const drawGrapes = () => {
      grapeChips.replaceChildren(...varieties.varieties.map((v) => {
        const on = d.labelGrapes.includes(v.id);
        return h('button', {
          type: 'button', class: 'chip' + (on ? ' selected' : ''), 'aria-pressed': String(on),
          onclick: () => { d.labelGrapes = on ? d.labelGrapes.filter((g) => g !== v.id) : [...d.labelGrapes, v.id]; drawGrapes(); },
        }, v.name);
      }));
      customList.replaceChildren(...d.labelGrapes.filter((g) => !varieties.varieties.some((v) => v.id === g)).map((g) => h('button', {
        type: 'button', class: 'chip selected', 'aria-label': `${g} 지우기`,
        onclick: () => { d.labelGrapes = d.labelGrapes.filter((x) => x !== g); drawGrapes(); },
      }, g, ' ✕')));
    };
    drawGrapes();
    const custom = h('input', { class: 'input', type: 'text', id: 'label-grape-custom', maxlength: '30', placeholder: '예: 메를로', autocomplete: 'off' });
    const addCustom = () => {
      const key = toGrapeKey(custom.value, varieties.varieties);
      if (key && !d.labelGrapes.includes(key)) { d.labelGrapes = [...d.labelGrapes, key]; drawGrapes(); }
      custom.value = '';
    };
    custom.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } });

    function countryPicker() {
      const holder = h('div', {});
      // 나라는 작은 칩으로 하나만 고른다(12개라 큰 버튼이면 화면이 너무 길어진다). 다시 누르면 지워진다.
      const draw = () => holder.replaceChildren(h('div', { class: 'chips', role: 'radiogroup', 'aria-label': '나라' },
        COUNTRIES.map((c) => h('button', {
          type: 'button', class: 'chip' + (d.country === c.id ? ' selected' : ''), role: 'radio', 'aria-checked': String(d.country === c.id),
          onclick: () => { d.country = d.country === c.id ? null : c.id; draw(); },
        }, c.label))));
      draw();
      return holder;
    }

    box.append(
      h('summary', {}, '라벨 정보 더 적기(선택)'),
      h('p', { class: 'muted' }, '라벨을 보고 아는 것만 적어요. 비워 둬도 돼요.'),
      h('label', { class: 'field-label', for: 'vintage' }, '빈티지'),
      fieldHelp('vintage'),
      h('div', { class: 'inline-form' }, vint, nvBtn),
      h('label', { class: 'field-label', for: 'producer' }, '생산자'),
      fieldHelp('producer'),
      producer,
      h('p', { class: 'field-label' }, '산지'),
      fieldHelp('origin'),
      countryPicker(),
      h('label', { class: 'field-label', for: 'region' }, '지역'),
      region,
      h('p', { class: 'field-label' }, '라벨에 적힌 품종'),
      fieldHelp('labelGrapes'),
      h('p', { class: 'muted' }, '라벨에 적힌 사실이에요. 내가 짐작한 품종은 뒤에서 따로 골라요. 여러 개 골라도 돼요.'),
      grapeChips,
      h('div', { class: 'inline-form' }, custom, h('button', { type: 'button', class: 'btn btn-secondary', onclick: addCustom }, '넣기')),
      customList,
    );
    return box;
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
    const custom = h('input', { class: 'input', type: 'text', id: 'aroma-custom', maxlength: '20', placeholder: '예: 생강' });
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
          // 낯선 칩(휘발유, 타르 등)은 데이터의 help로 '이게 뭐예요?'를 붙인다
          g.chips.filter((c) => c.help).map((c) => h('div', { class: 'help-row chip-help', 'data-chip': c.id },
            h('span', { class: 'muted small' }, `${c.label}: `), helpButton(c.help))),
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
      h('p', { class: 'muted' }, d.blind ? '맛과 향으로 짐작해 하나만 골라요. 정답과 같으면 맞힌 거예요.' : '라벨을 보지 않고, 맛과 향으로 짐작해 보는 거예요. 고르지 않아도 돼요.'),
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
