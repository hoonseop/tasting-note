// 구조 보정 키트: 기준 컵과 바꾼 컵 넷(레몬즙·설탕·보드카·홍차)
// 연습 1: 순서대로 한 컵씩, 고르면 바로 정답과 설명
// 연습 2: 주최자가 컵 1~4에 섞어 붙인 것을 맞히기. 제출 뒤에만 배치 코드를 넣을 수 있고, 제출한 답은 고칠 수 없다.
import { h, mount, go, topbar, toast } from '../ui.js';
import { getMeeting, saveMeeting } from '../meetings.js';
import { KIT_CHANGES, KIT_ORDER } from '../scoring.js';
import { decodeAny, CodeError } from '../codec.js';
import { applyDecoded } from '../meetings.js';
import { codeContext } from './receive.js';

const ORD = ['첫째', '둘째', '셋째', '넷째'];

function changeChoices(current, onPick, { disabled = false, name } = {}) {
  return h('div', { class: 'choices', role: 'radiogroup', 'aria-label': name },
    KIT_CHANGES.map((c) => h('button', {
      type: 'button', class: 'choice' + (current === c.id ? ' selected' : ''), role: 'radio', 'aria-checked': String(current === c.id),
      disabled: disabled || null, onclick: () => onPick(c.id),
    }, h('span', {}, c.label))));
}

export async function kitView(key, part) {
  const m = await getMeeting(key);
  if (!m || m.type !== 'kit') { go('#/receive'); return; }
  m.kit = m.kit || {};
  if (part === '1') return kitPractice1(m);
  return kitPractice2(m);
}

function kitPractice1(m) {
  const k = m.kit;
  k.p1 = Array.isArray(k.p1) ? k.p1 : [null, null, null, null];
  const step = k.p1.findIndex((x) => x === null);

  const save = async () => { await saveMeeting(m); };

  if (step < 0) {
    const score = KIT_ORDER.filter((c, i) => k.p1[i] === c).length;
    k.p1done = true; k.p1score = score; save();
    mount(topbar('연습 1 · 순서대로', `#/meeting/${m.key}`), h('main', { class: 'page' },
      h('h1', {}, '연습 1을 마쳤어요'),
      h('p', { class: 'lead' }, `네 컵 중 ${score}컵을 맞혔어요.`),
      h('ul', { class: 'kit-summary' }, KIT_ORDER.map((c, i) => h('li', {}, `${ORD[i]} 컵: ${KIT_CHANGES[c].cup} → ${KIT_CHANGES[c].short}` + (k.p1[i] === c ? ' ○' : ` (내 답: ${KIT_CHANGES[k.p1[i]].short})`)))),
      h('a', { class: 'btn btn-primary btn-xl', href: `#/kit/${m.key}/2` }, '연습 2 · 섞어서 맞히기로'),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: async () => { k.p1 = [null, null, null, null]; k.p1done = false; await save(); kitPractice1(m); } }, '연습 1 다시 하기'),
    ));
    return;
  }

  let picked = null;
  const area = h('div', {});
  const draw = () => {
    const correct = KIT_ORDER[step];
    area.replaceChildren(...[
      h('p', { class: 'lead' }, `기준 컵을 먼저 마시고, ${ORD[step]} 컵을 마셔 보세요. 무엇이 달라졌나요?`),
      changeChoices(picked, (v) => { picked = v; draw(); }, { disabled: picked !== null, name: `${ORD[step]} 컵` }),
      picked !== null ? h('section', { class: 'notice ' + (picked === correct ? '' : 'notice-warn'), role: 'status' },
        h('strong', {}, picked === correct ? '맞았어요! ' : `정답은 ${KIT_CHANGES[correct].cup}(${KIT_CHANGES[correct].short}) 컵이에요. `),
        h('p', {}, KIT_CHANGES[correct].explain)) : null,
      picked !== null ? h('button', {
        type: 'button', class: 'btn btn-primary btn-xl',
        onclick: async () => { k.p1[step] = picked; await save(); kitPractice1(m); },
      }, step < 3 ? '다음 컵' : '결과 보기') : null,
    ].filter(Boolean));
  };
  draw();
  mount(topbar('연습 1 · 순서대로', `#/meeting/${m.key}`),
    h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '1', 'aria-valuemax': '4', 'aria-valuenow': String(step + 1) },
      h('div', { class: 'progress-bar', style: { width: `${((step + 1) / 4) * 100}%` } })),
    h('main', { class: 'page' }, h('h1', {}, `${ORD[step]} 컵 (${step + 1} / 4)`), area));
}

function kitPractice2(m) {
  const k = m.kit;
  k.p2 = k.p2 || { answers: [null, null, null, null] };
  const p = k.p2;
  const submitted = !!p.submittedAt;
  const err = h('p', { class: 'error', role: 'alert', hidden: true });

  let lower;
  if (p.result) {
    const r = p.result;
    lower = [
      h('h2', {}, `결과: 네 컵 중 ${r.correct}컵`),
      h('table', { class: 'result-table' },
        h('thead', {}, h('tr', {}, h('th', {}, '컵'), h('th', {}, '내 답'), h('th', {}, '정답'), h('th', {}, ''))),
        h('tbody', {}, r.rows.map((row) => h('tr', { class: row.ok ? 'ok' : 'no' },
          h('th', {}, `컵 ${row.cup}`), h('td', {}, row.mine == null ? '-' : KIT_CHANGES[row.mine].short),
          h('td', {}, `${KIT_CHANGES[row.answer].short} (${KIT_CHANGES[row.answer].cup})`), h('td', {}, row.ok ? '○' : '×'))))),
      r.rows.filter((row) => !row.ok).map((row) => h('p', { class: 'help-text' }, `컵 ${row.cup}: ${KIT_CHANGES[row.answer].explain}`)),
      h('a', { class: 'btn btn-primary', href: `#/meeting/${m.key}` }, '결과 카드 보관하기'),
    ];
  } else if (submitted) {
    const ta = h('input', { class: 'input', id: 'kit-code', inputmode: 'numeric', autocomplete: 'off', placeholder: '예: 3107-25' });
    lower = [
      h('p', { class: 'notice' }, '답을 제출했어요. 이제 고칠 수 없어요.'),
      h('label', { class: 'field-label', for: 'kit-code' }, '주최자가 불러 주는 배치 코드'),
      ta,
      h('button', {
        type: 'button', class: 'btn btn-primary',
        onclick: async () => {
          err.hidden = true;
          try {
            const dec = decodeAny(ta.value, await codeContext());
            if (dec.kind !== 'kit') throw new CodeError('키트 배치 코드가 아니에요. 주최자에게 다시 확인해 주세요.');
            await applyDecoded(dec);
            toast('채점했어요.');
            kitView(m.key, '2');
          } catch (e) {
            err.textContent = e instanceof CodeError ? e.message : '코드를 읽을 수 없어요.'; err.hidden = false;
          }
        },
      }, '채점하기'),
    ];
  } else {
    lower = [
      h('button', {
        type: 'button', class: 'btn btn-primary btn-xl',
        onclick: async () => {
          if (p.answers.some((x) => x === null)) { err.textContent = '네 컵 모두 골라 주세요.'; err.hidden = false; return; }
          if (!confirm('제출하면 답을 고칠 수 없어요. 제출할까요?')) return;
          p.submittedAt = Date.now();
          await saveMeeting(m);
          kitPractice2(m);
        },
      }, '답 제출하기'),
      h('p', { class: 'muted small' }, '제출한 뒤에 주최자가 불러 주는 배치 코드를 넣으면 채점돼요.'),
    ];
  }

  mount(topbar('연습 2 · 섞어서 맞히기', `#/meeting/${m.key}`), h('main', { class: 'page' },
    h('h1', {}, '연습 2 · 섞어서 맞히기'),
    h('p', { class: 'lead' }, '컵 1~4에는 레몬즙·설탕·보드카·홍차가 섞여 있어요. 기준 컵과 비교해 컵마다 무엇이 달라졌는지 골라 주세요.'),
    p.result ? lower : null, // 채점한 뒤에는 결과를 먼저 보여 준다
    [0, 1, 2, 3].map((i) => h('section', { class: 'kit-cup' },
      h('h2', {}, `컵 ${i + 1}`),
      changeChoices(p.answers[i], async (v) => { p.answers[i] = v; await saveMeeting(m); kitPractice2(m); }, { disabled: submitted, name: `컵 ${i + 1}` }),
    )),
    err,
    p.result ? null : lower,
  ));
}
