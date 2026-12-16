// 주최자 화면: 회차 만들기, 잔 목록, 블라인드 정답, 내보내기(QR·코드)
// 만든 목록과 정답은 주최자 휴대폰에만 저장된다. 저장소에는 아무것도 들어가지 않는다.
import { h, mount, go, topbar, toast, loadData, choiceGroup, formatDate, today } from '../ui.js';
import { COLORS, SCALES, colorLabel } from '../labels.js';
import { COUNTRIES, toGrapeKey, grapeName, vintageError, normalizeVintage } from '../note-model.js';
import { hostList, hostGet, hostSave, hostRemove, newKey, glassName } from '../meetings.js';
import { checkHostPassword, isHost, hostLogout } from '../host-auth.js';
import { RANGE_SETS, rangeFromLevels } from '../scoring.js';
import { KIT_CHANGES, KIT_ORDER } from '../scoring.js';
import { encodeList, encodeReveal, encodeSetupShort, encodeAnswersShort, encodeKitShort, toLongCode, PERMS } from '../codec.js';
import { qrCanvas, MAX_QR_VERSION, MAX_QR_VERSION_REDUCED } from '../qr.js';
import { shareButtons } from '../share.js';
import { stamp } from '../backup.js';
import { TYPE_LABEL } from './meeting.js';

const MAX_GLASSES = 9;
const CERT_GLASSES = 5;
const NO_TANNIN = ['white', 'sparkling', 'rose'];
// 레드는 타닌 기준이 꼭 필요, 스위트는 고르면 채점에 넣는다
const tanninNeeded = (color) => color === 'red';
const tanninShown = (color) => !NO_TANNIN.includes(color);

function needLogin() {
  if (isHost()) return false;
  go('#/host');
  return true;
}

function blankGlass(color = 'red') {
  return { color, name: '', vintage: '', producer: '', country: null, region: '', labelGrapes: [], hidden: false, ans: { grape: null, acidity: null, tannin: null, body: null } };
}

// 블라인드 정답이 다 채워졌는지. 빠진 것의 설명 목록을 돌려준다.
function glassMissing(g, cert) {
  const a = g.ans || {};
  const miss = [];
  if (!a.grape) miss.push('품종');
  if (cert && a.grape === 'other') miss.push('품종(수료 평가는 기타 불가)');
  if (a.acidity == null) miss.push('산도');
  if (tanninNeeded(g.color) && a.tannin == null) miss.push('타닌');
  if (a.body == null) miss.push('바디');
  return miss;
}
export function missingAnswers(m) {
  if (m.type !== 'blind') return [];
  const out = [];
  m.glasses.forEach((g, i) => {
    const miss = glassMissing(g, m.cert);
    if (miss.length) out.push(`${glassName(m, i)}: ${miss.join(', ')}`);
  });
  if (m.cert && m.glasses.length !== CERT_GLASSES) out.push(`수료 평가는 ${CERT_GLASSES}잔이어야 해요.`);
  return out;
}

// ---------- 들어가기와 목록 ----------
export async function hostView() {
  if (!isHost()) {
    const pw = h('input', { class: 'input', type: 'password', id: 'host-pw', autocomplete: 'off' });
    const err = h('p', { class: 'error', role: 'alert', hidden: true }, '비밀번호가 맞지 않아요.');
    const enter = async () => {
      if (await checkHostPassword(pw.value)) go('#/host'); else err.hidden = false;
    };
    pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') enter(); });
    mount(topbar('주최자', '#/settings'), h('main', { class: 'page' },
      h('h1', {}, '주최자 화면'),
      h('p', { class: 'lead' }, '모임 목록과 정답을 만드는 곳이에요. 참석자는 쓸 일이 없어요.'),
      h('label', { class: 'field-label', for: 'host-pw' }, '주최자 비밀번호'),
      pw, err,
      h('button', { type: 'button', class: 'btn btn-primary', onclick: enter }, '들어가기'),
    ));
    return;
  }
  const list = await hostList();
  mount(topbar('주최자', '#/settings'), h('main', { class: 'page' },
    h('h1', {}, '주최자 화면'),
    h('p', { class: 'muted' }, '여기서 만든 목록과 정답은 이 휴대폰에만 저장돼요. 모임 당일 QR과 코드로만 보내요.'),
    h('button', {
      type: 'button', class: 'btn btn-primary btn-xl',
      onclick: async () => {
        const sessions = (await loadData('sessions')).sessions;
        const next = sessions.find((s) => s.date >= today()) || null;
        const m = { key: newKey(list.map((x) => x.key)), type: 'tasting', session: next ? next.id : null, label: next ? next.label : '', date: next ? next.date : today(), cert: false, glasses: [], kitPerm: PERMS[Math.floor(Math.random() * PERMS.length)] };
        await hostSave(m);
        go(`#/host/m/${m.key}`);
      },
    }, '＋ 새 회차 만들기'),
    list.length ? h('ul', { class: 'note-list' }, list.map((m) => h('li', {}, h('a', { class: 'note-item', href: `#/host/m/${m.key}` },
      h('span', { class: 'note-main' },
        h('span', { class: 'note-name' }, m.label || '(이름 없음)'),
        h('span', { class: 'note-sub' }, `${TYPE_LABEL[m.type]}${m.type === 'blind' && m.cert ? '(수료 평가)' : ''} · ${formatDate(m.date)} · ${m.type === 'kit' ? '키트' : `${m.glasses.length}잔`}`)))))) : h('p', { class: 'empty' }, '아직 만든 회차가 없어요.'),
    h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => { hostLogout(); go('#/settings'); } }, '주최자 화면 나가기'),
  ));
}

// ---------- 회차 편집 ----------
export async function hostMeetingView(key) {
  if (needLogin()) return;
  const m = await hostGet(key);
  if (!m) { go('#/host'); return; }
  const sessions = (await loadData('sessions')).sessions;
  const save = () => hostSave(m);
  const redraw = async () => { await save(); hostMeetingView(key); };

  // 회차: 목록에서 고르거나 직접 입력
  const custom = !m.session;
  const sessOpts = [...sessions.map((s) => ({ id: s.id, label: `${s.label} · ${formatDate(s.date)}` })), { id: '__custom', label: '직접 입력' }];
  const nameIn = h('input', { class: 'input', type: 'text', id: 'm-label', maxlength: '30', value: m.label, placeholder: '예: 송년 시음' });
  nameIn.addEventListener('change', () => { m.label = nameIn.value.trim(); save(); });
  const dateIn = h('input', { class: 'input', type: 'date', id: 'm-date', value: m.date });
  dateIn.addEventListener('change', () => { m.date = dateIn.value; save(); });

  const certBox = h('input', { type: 'checkbox', class: 'switch', id: 'm-cert', checked: m.cert || null });
  certBox.addEventListener('change', async () => {
    if (certBox.checked) {
      if (m.glasses.length > CERT_GLASSES && !confirm(`수료 평가는 ${CERT_GLASSES}잔이에요. ${CERT_GLASSES + 1}번째 잔부터 지울까요?`)) { certBox.checked = false; return; }
      m.glasses = m.glasses.slice(0, CERT_GLASSES);
      while (m.glasses.length < CERT_GLASSES) m.glasses.push(blankGlass());
      // 수료 평가는 정답 품종에 기타를 쓸 수 없다
      m.glasses.forEach((g) => { if (g.ans && g.ans.grape === 'other') g.ans.grape = null; });
    }
    m.cert = certBox.checked;
    redraw();
  });

  const glassItems = m.type === 'kit' ? null : h('ol', { class: 'glass-list host-glasses' }, m.glasses.map((g, i) => {
    const bits = [colorLabel(g.color)];
    if (g.name) bits.push(g.name);
    if (m.type === 'tasting' && g.hidden) bits.push('비공개');
    const miss = m.type === 'blind' ? glassMissing(g, m.cert).length > 0 : false;
    return h('li', { class: 'glass-item' },
      h('span', { class: 'dot', 'data-color': g.color }),
      h('span', { class: 'glass-main' }, h('span', { class: 'glass-title' }, glassName(m, i)), h('span', { class: 'note-sub' }, bits.join(' · ')),
        miss ? h('span', { class: 'note-sub warn' }, '정답을 아직 다 넣지 않았어요') : null),
      h('span', { class: 'row-actions' },
        h('a', { class: 'btn btn-secondary small-btn', href: `#/host/glass/${key}/${i}` }, '고치기'),
        i > 0 ? h('button', { type: 'button', class: 'btn btn-ghost small-btn', 'aria-label': `${glassName(m, i)} 위로`, onclick: () => { [m.glasses[i - 1], m.glasses[i]] = [m.glasses[i], m.glasses[i - 1]]; redraw(); } }, '▲') : null,
        m.cert ? null : h('button', { type: 'button', class: 'btn btn-ghost small-btn', 'aria-label': `${glassName(m, i)} 지우기`, onclick: () => { if (confirm(`${glassName(m, i)}을 지울까요?`)) { m.glasses.splice(i, 1); redraw(); } } }, '✕'),
      ));
  }));

  let kitBox = null;
  if (m.type === 'kit') {
    if (!m.kitPerm) m.kitPerm = PERMS[0];
    kitBox = h('section', { class: 'set-block' },
      h('h2', {}, '연습 2 컵 배치'),
      h('p', { class: 'muted' }, '컵 1~4에 아래처럼 넣어 주세요. 참석자에게는 답을 제출한 뒤에 배치 코드를 불러 줘요.'),
      h('ul', { class: 'kit-summary' }, m.kitPerm.map((c, i) => h('li', {}, `컵 ${i + 1}: ${KIT_CHANGES[c].cup} (${KIT_CHANGES[c].short})`))),
      h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { let p; do { p = PERMS[Math.floor(Math.random() * PERMS.length)]; } while (p.join('') === m.kitPerm.join('')); m.kitPerm = p; redraw(); } }, '무작위 배치'),
      h('p', { class: 'muted small' }, `연습 1은 ${KIT_ORDER.map((c) => KIT_CHANGES[c].cup).join(' → ')} 순서예요.`),
    );
  }

  mount(topbar('회차 만들기', '#/host'), h('main', { class: 'page' },
    h('h1', {}, m.label || '새 회차'),
    h('p', { class: 'muted small' }, `모임 번호 ${m.key}`),
    h('section', { class: 'set-block' },
      h('h2', {}, '회차'),
      choiceGroup(sessOpts, custom ? '__custom' : m.session, (v) => {
        if (v === '__custom') { m.session = null; }
        else { const s = sessions.find((x) => x.id === v); m.session = s.id; m.label = s.label; m.date = s.date; }
        redraw();
      }, { label: '회차' }),
      custom ? [
        h('label', { class: 'field-label', for: 'm-label' }, '모임 이름'), nameIn,
        h('label', { class: 'field-label', for: 'm-date' }, '날짜'), dateIn,
      ] : null,
    ),
    h('section', { class: 'set-block' },
      h('h2', {}, '종류'),
      choiceGroup([{ id: 'tasting', label: '일반 시음' }, { id: 'blind', label: '블라인드' }, { id: 'kit', label: '구조 보정 키트' }], m.type, (v) => {
        m.type = v;
        if (v !== 'blind') m.cert = false;
        redraw();
      }, { label: '종류' }),
      m.type === 'blind' ? [
        h('label', { class: 'switch-row', for: 'm-cert' }, certBox, h('span', {}, `수료 평가 켜기 (${CERT_GLASSES}잔 고정)`)),
        h('p', { class: 'muted small' }, '끄면 연습으로만 채점해요. 수료 기준: 구조 70% 이상, 품종 5잔 중 3잔 이상.'),
      ] : null,
    ),
    m.type === 'kit' ? kitBox : h('section', { class: 'set-block' },
      h('h2', {}, `잔 목록 (${m.glasses.length}잔)`),
      m.type === 'blind' ? h('p', { class: 'muted small' }, '참석자에게는 "잔 A, 잔 B"와 색만 보여요. 이름과 품종은 정답 공개 때 보내요.') : null,
      glassItems,
      !m.cert && m.glasses.length < MAX_GLASSES ? h('button', {
        type: 'button', class: 'btn btn-secondary',
        onclick: async () => { m.glasses.push(blankGlass()); await save(); go(`#/host/glass/${key}/${m.glasses.length - 1}`); },
      }, '＋ 잔 추가') : null,
    ),
    h('a', { class: 'btn btn-primary btn-xl', href: `#/host/share/${key}` }, 'QR·코드로 보내기'),
    h('button', {
      type: 'button', class: 'btn btn-danger',
      onclick: async () => { if (!confirm('이 회차를 지울까요? 만든 목록과 정답이 이 휴대폰에서 사라져요.')) return; await hostRemove(key); go('#/host'); },
    }, '이 회차 지우기'),
  ));
}

// ---------- 잔 편집(라벨 정보, 블라인드 정답) ----------
export async function hostGlassView(key, idx) {
  if (needLogin()) return;
  const m = await hostGet(key);
  const i = Number(idx);
  if (!m || !m.glasses[i]) { go(`#/host/m/${key}`); return; }
  const varieties = (await loadData('varieties')).varieties;
  const g = m.glasses[i];
  g.ans = g.ans || { grape: null, acidity: null, tannin: null, body: null };
  const save = () => hostSave(m);
  const err = h('p', { class: 'error', role: 'alert', hidden: true });

  const text = (id, label, field, opts = {}) => {
    const el = h('input', { class: 'input', type: 'text', id, maxlength: opts.max || '60', value: g[field] || '', placeholder: opts.ph || '', autocomplete: 'off', inputmode: opts.inputmode || null });
    el.addEventListener('change', () => { g[field] = el.value.trim(); save(); });
    return [h('label', { class: 'field-label', for: id }, label), el];
  };

  // 라벨 품종: 8품종 칩 + 직접 입력
  const grapeChips = h('div', { class: 'chips' });
  const drawLabelGrapes = () => grapeChips.replaceChildren(
    ...varieties.map((v) => {
      const on = g.labelGrapes.includes(v.id);
      return h('button', { type: 'button', class: 'chip' + (on ? ' selected' : ''), 'aria-pressed': String(on), onclick: () => { g.labelGrapes = on ? g.labelGrapes.filter((x) => x !== v.id) : [...g.labelGrapes, v.id]; save(); drawLabelGrapes(); } }, v.name);
    }),
    ...g.labelGrapes.filter((x) => !varieties.some((v) => v.id === x)).map((x) => h('button', { type: 'button', class: 'chip selected', onclick: () => { g.labelGrapes = g.labelGrapes.filter((y) => y !== x); save(); drawLabelGrapes(); } }, x, ' ✕')),
  );
  drawLabelGrapes();
  const customGrape = h('input', { class: 'input', type: 'text', id: 'g-grape-custom', maxlength: '30', placeholder: '예: 메를로' });
  const addGrape = () => { const k = toGrapeKey(customGrape.value, varieties); if (k && !g.labelGrapes.includes(k)) { g.labelGrapes.push(k); save(); drawLabelGrapes(); } customGrape.value = ''; };

  const country = h('div', {});
  const drawCountry = () => country.replaceChildren(h('div', { class: 'chips', role: 'radiogroup', 'aria-label': '나라' }, COUNTRIES.map((c) => h('button', {
    type: 'button', class: 'chip' + (g.country === c.id ? ' selected' : ''), role: 'radio', 'aria-checked': String(g.country === c.id),
    onclick: () => { g.country = g.country === c.id ? null : c.id; save(); drawCountry(); },
  }, c.label))));
  drawCountry();

  const hiddenBox = h('input', { type: 'checkbox', class: 'switch', id: 'g-hidden', checked: g.hidden || null });
  hiddenBox.addEventListener('change', () => { g.hidden = hiddenBox.checked; save(); });

  // 블라인드 정답
  const answerBox = h('div', { id: 'answer-box' });
  function drawAnswers() {
    const grapeOpts = [...varieties.map((v) => ({ id: v.id, label: v.name })), ...(m.cert ? [] : [{ id: 'other', label: '기타' }])];
    const scales = ['acidity', 'tannin', 'body'].filter((k) => k !== 'tannin' || tanninShown(g.color));
    answerBox.replaceChildren(...[
      h('h2', {}, '정답 (블라인드)'),
      h('p', { class: 'field-label' }, '품종'),
      m.cert ? h('p', { class: 'muted small' }, '수료 평가에서는 기타를 고를 수 없어요. 블렌드는 주된 품종 하나를 골라 주세요.') : null,
      choiceGroup(grapeOpts, g.ans.grape, (v) => { g.ans.grape = v; save(); }, { label: '정답 품종' }),
      scales.map((k) => levelPicker(k)),
      g.color === 'sweet' ? h('p', { class: 'muted small' }, '스위트 와인의 타닌은 고르면 채점에 넣고, 비워 두면 빼요.') : null,
    ].flat().filter(Boolean));
  }
  // 한 척도의 기준: 기본은 한 단계. "두 단계 허용"을 켜면 이웃한 두 단계를 함께 고를 수 있다(낮음+높음은 막음).
  function levelPicker(k) {
    const scale = SCALES.find((s) => s.id === k);
    const code = g.ans[k];
    let two = code != null && code >= 3;
    let levels = code == null ? [] : [...RANGE_SETS[code]];
    const wrap = h('div', { class: 'level-picker', 'data-scale': k });
    const msg = h('p', { class: 'error', role: 'alert', hidden: true });
    const twoBox = h('input', { type: 'checkbox', class: 'switch', id: `two-${k}`, checked: two || null });
    const chips = h('div', { class: 'choices', role: 'group', 'aria-label': `${scale.label} 기준` });
    const commit = () => {
      if (!levels.length) { g.ans[k] = null; save(); return true; }
      const c = rangeFromLevels(levels);
      if (c == null) { msg.textContent = `${scale.options[0]}과 ${scale.options[2]}은 함께 고를 수 없어요. 이웃한 두 단계만 골라 주세요.`; msg.hidden = false; return false; }
      msg.hidden = true;
      g.ans[k] = c; save(); return true;
    };
    const draw = () => chips.replaceChildren(...scale.options.map((label, lv) => {
      const on = levels.includes(lv);
      return h('button', {
        type: 'button', class: 'choice' + (on ? ' selected' : ''), 'aria-pressed': String(on),
        onclick: () => {
          const before = [...levels];
          if (!two) levels = on ? [] : [lv];
          else if (on) levels = levels.filter((x) => x !== lv);
          else if (levels.length >= 2) { msg.textContent = '두 단계까지만 고를 수 있어요. 하나를 먼저 빼 주세요.'; msg.hidden = false; return; }
          else levels = [...levels, lv].sort();
          if (!commit()) levels = before;
          draw();
        },
      }, h('span', {}, label));
    }));
    twoBox.addEventListener('change', () => {
      two = twoBox.checked;
      if (!two && levels.length > 1) { levels = [1]; commit(); } // 끄면 가운데 한 단계로
      msg.hidden = true;
      draw();
    });
    draw();
    wrap.append(h('p', { class: 'field-label' }, scale.label), chips,
      h('label', { class: 'switch-row small', for: `two-${k}` }, twoBox, h('span', {}, '두 단계 허용 (경계에 있는 와인만)')), msg);
    return wrap;
  }

  const colorPick = choiceGroup(COLORS, g.color, (v) => {
    g.color = v;
    if (!tanninShown(v)) g.ans.tannin = null;
    save();
    if (m.type === 'blind') drawAnswers();
  }, { label: '색' });
  if (m.type === 'blind') drawAnswers();

  const done = h('button', {
    type: 'button', class: 'btn btn-primary btn-xl',
    onclick: async () => {
      const ve = vintageError(g.vintage);
      if (ve) { err.textContent = ve; err.hidden = false; return; }
      g.vintage = normalizeVintage(g.vintage);
      await save();
      go(`#/host/m/${key}`);
    },
  }, '저장하고 목록으로');

  mount(topbar(glassName(m, i), `#/host/m/${key}`), h('main', { class: 'page' },
    h('h1', {}, `${glassName(m, i)} 정보`),
    h('p', { class: 'field-label' }, '색'), colorPick,
    m.type === 'blind' ? answerBox : null,
    m.type === 'blind' ? [h('h2', {}, '와인 정보'), h('p', { class: 'muted small' }, '이름과 라벨 정보는 정답 공개 때만 참석자에게 가요.')] : null,
    text('g-name', '와인 이름', 'name', { ph: '라벨에 적힌 이름' }),
    text('g-vintage', '빈티지 (숫자 4자리 또는 NV)', 'vintage', { max: '4', inputmode: 'text' }),
    text('g-producer', '생산자', 'producer'),
    h('p', { class: 'field-label' }, '나라'), country,
    text('g-region', '지역', 'region', { max: '40' }),
    h('p', { class: 'field-label' }, '라벨에 적힌 품종'), grapeChips,
    h('div', { class: 'inline-form' }, customGrape, h('button', { type: 'button', class: 'btn btn-secondary', onclick: addGrape }, '넣기')),
    m.type === 'tasting' ? [
      h('label', { class: 'switch-row', for: 'g-hidden' }, hiddenBox, h('span', {}, '나중에 공개 (처음에는 "잔 번호 (나중에 공개)"로만 보여요)')),
    ] : null,
    err,
    done,
  ));
}

// ---------- 보내기: QR과 코드 ----------
const SHARE_INTRO = '와인 노트 앱 → 오늘 모임 받기 → 코드 넣기에 이 글 전체를 붙여 넣어 주세요.\n';

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
  const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }); ta.value = text;
  document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
  return Promise.resolve();
}

function longCodeBox(id, payload, label) {
  const text = SHARE_INTRO + toLongCode(payload);
  const ta = h('textarea', { class: 'input code-box', id, rows: '3', readonly: true });
  ta.value = text;
  return h('div', { class: 'long-code' },
    h('label', { class: 'field-label', for: id }, label),
    ta,
    h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => copyText(text).then(() => toast('복사했어요. 단체방에 붙여 넣어 주세요.')) }, '긴 코드 복사하기'),
    h('p', { class: 'muted small' }, `${text.length}자`),
  );
}

function qrBlock(text, fileKind) {
  const c = qrCanvas(text);
  if (!c) return null;
  const big = () => {
    const overlay = h('div', { class: 'qr-overlay', role: 'dialog', 'aria-label': '크게 띄운 QR', onclick: () => overlay.remove() },
      qrCanvas(text, 1200), h('p', {}, '화면을 누르면 닫혀요'));
    document.body.append(overlay);
  };
  const blob = new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'));
  return h('div', { class: 'qr-block' },
    h('div', { class: 'qr-holder', 'data-qr-version': c.dataset.version }, c),
    h('button', { type: 'button', class: 'btn btn-primary', onclick: big }, 'QR 크게 띄우기'),
    shareButtons(blob, `winenote-${fileKind}-${stamp()}.png`, { sendLabel: 'QR 이미지 단체방에 보내기', saveLabel: 'QR 이미지 저장하기', hint: '단체방에 올리면 참석자가 "사진에서 QR 읽기"로 받을 수 있어요.' }),
  );
}

function shortCodeBox(code, label, note) {
  return h('div', { class: 'short-code' },
    h('p', { class: 'field-label' }, label),
    h('p', { class: 'big-code', 'data-code': code }, code),
    note ? h('p', { class: 'muted small' }, note) : null,
  );
}

// 목록 QR: 전체 정보가 버전 20 안에 들어가면 그대로, 아니면 이름과 색만(버전 25까지), 그래도 크면 QR 없이 긴 코드만
export function pickListQr(m) {
  const full = encodeList(m);
  const fc = qrCanvas(full, 100);
  if (fc && Number(fc.dataset.version) <= MAX_QR_VERSION) return { mode: 'full', text: full, full };
  const reduced = encodeList(m, { reduced: true });
  const rc = qrCanvas(reduced, 100);
  if (rc && Number(rc.dataset.version) <= MAX_QR_VERSION_REDUCED) return { mode: 'reduced', text: reduced, full };
  return { mode: 'none', text: null, full };
}

export async function hostShareView(key) {
  if (needLogin()) return;
  const m = await hostGet(key);
  if (!m) { go('#/host'); return; }
  const [sessions, varieties] = await Promise.all([loadData('sessions'), loadData('varieties')]);
  const back = `#/host/m/${key}`;

  if (m.type !== 'kit' && !m.glasses.length) {
    mount(topbar('보내기', back), h('main', { class: 'page' }, h('h1', {}, '잔이 아직 없어요'), h('a', { class: 'btn btn-primary', href: back }, '잔 추가하러 가기')));
    return;
  }
  const missing = missingAnswers(m);
  const sections = [];

  // 1. 모임 목록
  const pick = m.type === 'tasting' ? pickListQr(m) : { mode: 'full', text: encodeList(m), full: encodeList(m) };
  sections.push(h('section', { class: 'set-block', id: 'send-list' },
    h('h2', {}, '1. 모임 시작: 목록 보내기'),
    pick.mode === 'reduced' ? h('p', { class: 'notice' }, 'QR 하나에 다 들어가지 않아 QR에는 와인 이름과 색만 넣었어요. 라벨 정보는 아래 긴 코드를 단체방에 올려 주세요.') : null,
    pick.mode === 'none' ? h('p', { class: 'notice notice-warn' }, '잔이 많거나 이름이 길어 QR에 들어가지 않아요. 아래 긴 코드를 단체방에 올려 주세요.') : null,
    pick.text ? qrBlock(pick.text, 'list') : null,
    m.type === 'tasting' ? longCodeBox('long-list', pick.full, '긴 코드 (단체방에 올리기)') : null,
    m.type !== 'tasting' ? shortCodeBox(encodeSetupShort(m, sessions.sessions), '짧은 코드 (불러 주기)', 'QR을 찍기 어려운 분께 불러 주세요. 잔 색과 종류만 들어 있어요.') : null,
  ));

  // 2. 블라인드 정답 공개 / 비공개 잔 공개 / 키트 배치
  const revealArea = h('div', {});
  if (m.type === 'blind') {
    sections.push(h('section', { class: 'set-block', id: 'send-answers' },
      h('h2', {}, '2. 정답 공개'),
      missing.length ? h('div', { class: 'notice notice-warn' }, h('strong', {}, '정답을 아직 다 넣지 않았어요.'), h('ul', {}, missing.map((x) => h('li', {}, x)))) : null,
      missing.length ? null : h('button', {
        type: 'button', class: 'btn btn-primary', id: 'show-answers',
        onclick: (e) => {
          if (!confirm('참석자 모두 기록을 마쳤나요? 정답을 받은 뒤에는 산도·타닌·바디·품종을 고칠 수 없어요.')) return;
          e.currentTarget.remove();
          const payload = encodeReveal(m);
          revealArea.replaceChildren(
            qrBlock(payload, 'answers'),
            shortCodeBox(encodeAnswersShort(m, varieties.varieties), '짧은 정답 코드 (불러 주기)', '짧은 코드에는 채점에 필요한 것만 있어요. 와인 이름은 QR이나 긴 코드로 받아요.'),
            longCodeBox('long-answers', payload, '긴 코드 (이름·라벨 정보 포함, 단체방에 올리기)'),
          );
        },
      }, '정답 QR·코드 보이기'),
      revealArea,
    ));
  } else if (m.type === 'tasting' && m.glasses.some((g) => g.hidden)) {
    sections.push(h('section', { class: 'set-block', id: 'send-reveal' },
      h('h2', {}, '2. 비공개 잔 공개'),
      h('button', {
        type: 'button', class: 'btn btn-primary',
        onclick: (e) => {
          e.currentTarget.remove();
          const payload = encodeReveal(m);
          revealArea.replaceChildren(qrBlock(payload, 'reveal'), longCodeBox('long-reveal', payload, '긴 코드 (단체방에 올리기)'));
        },
      }, '공개 QR·코드 보이기'),
      revealArea,
    ));
  } else if (m.type === 'kit') {
    sections.push(h('section', { class: 'set-block', id: 'send-kit' },
      h('h2', {}, '2. 연습 2 배치 코드'),
      h('p', { class: 'muted' }, '참석자가 연습 2의 답을 제출한 뒤에 불러 주세요.'),
      h('button', {
        type: 'button', class: 'btn btn-primary',
        onclick: (e) => { e.currentTarget.remove(); revealArea.replaceChildren(shortCodeBox(encodeKitShort(m.kitPerm), '배치 코드')); },
      }, '배치 코드 보이기'),
      revealArea,
    ));
  }

  mount(topbar('QR·코드로 보내기', back), h('main', { class: 'page host-share' },
    h('h1', {}, m.label || '모임'),
    h('p', { class: 'lead' }, `${TYPE_LABEL[m.type]}${m.cert ? '(수료 평가)' : ''} · ${formatDate(m.date)}`),
    sections,
  ));
}
