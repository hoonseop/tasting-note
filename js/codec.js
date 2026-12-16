// 모임 정보를 QR·코드에 담고 꺼내기. 서버 없이 이 글자들만 오간다.
//
// 1) 긴 형식 (QR, 단체방에 붙여 넣는 긴 코드)
//    본문 P = 'WN' + 형식버전(1) + 종류 + JSON + '|' + 검사값(CRC32, 16진수 8자리)
//      종류 L: 모임 목록(회차, 종류, 잔 목록)   R: 공개(블라인드 정답, 비공개 잔 이름)
//    QR에는 P를 그대로(UTF-8) 담고, 긴 코드는 'WNB' + base64url(P) 로 만든다(카카오톡에서 깨지지 않는 글자만).
// 2) 짧은 코드 (불러 주기 쉬운 숫자)
//    종류(1) + 형식버전(1) + 내용 + 검사 숫자 2자리(ISO 7064 mod 97). 4자리씩 끊어 보여 준다.
//      종류 1: 모임 정보(블라인드 잔 색, 키트)  2: 블라인드 정답(품종·산도·타닌·바디)  3: 키트 연습 2 배치
//    QR로 보낼 때는 'WNS' + 숫자.
//
// 정답이 저장소에 들어가지 않도록, 이 파일에는 형식만 있고 내용은 모임 당일 주최자 휴대폰에서 만들어진다.

import { COLORS } from './labels.js';
import { COUNTRIES } from './note-model.js';

export const CODE_VERSION = 1;
const PREFIX = 'WN';

export class CodeError extends Error {}
const ERR = {
  bad: '코드를 읽을 수 없어요. 주최자가 보여 준 코드인지 확인해 주세요.',
  broken: '코드가 잘렸거나 글자가 바뀌었어요. 처음부터 끝까지 다시 넣어 주세요.',
  version: '다른 버전의 코드예요. 설정 → 그 밖의 기능 → 새 버전 확인하기로 앱을 새로 바꾼 뒤 다시 해 주세요.',
};

// ---------- 공통 ----------
let crcTable = null;
export function crc32(str) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  const bytes = new TextEncoder().encode(str);
  let crc = 0xffffffff;
  for (const b of bytes) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

// QR 라이브러리는 글자를 1바이트씩 넣으므로, 한글은 UTF-8 바이트 글자로 바꿔 넘긴다.
export function toQrBytes(str) {
  let bin = '';
  for (const b of new TextEncoder().encode(str)) bin += String.fromCharCode(b);
  return bin;
}

const colorIndex = (id) => COLORS.findIndex((c) => c.id === id);
const colorAt = (i) => COLORS[i]?.id ?? null;

// ---------- 긴 형식 ----------
function wrapLong(kind, obj) {
  const body = `${PREFIX}${CODE_VERSION}${kind}${JSON.stringify(obj)}`;
  return `${body}|${crc32(body)}`;
}

export function toLongCode(payloadText) {
  return 'WNB' + b64urlEncode(payloadText);
}

// 빈 값은 뒤에서부터 잘라 짧게
function trimTail(arr) {
  const a = [...arr];
  while (a.length && (a[a.length - 1] === '' || a[a.length - 1] === null || a[a.length - 1] === undefined || (Array.isArray(a[a.length - 1]) && !a[a.length - 1].length))) a.pop();
  return a;
}

const labelOf = (g) => [g.name || '', g.vintage || '', g.producer || '', g.country || '', g.region || '', g.labelGrapes || []];

// 모임 목록. reduced=true 이면 이름과 색만(QR 용량을 줄일 때)
export function encodeList(m, { reduced = false } = {}) {
  const obj = { k: m.key, t: m.type, s: m.session || null, n: m.label || '', d: m.date || '' };
  if (m.type === 'blind' && m.cert) obj.c = 1;
  if (reduced) obj.r = 1;
  obj.g = (m.glasses || []).map((g) => {
    const c = colorIndex(g.color);
    if (m.type !== 'tasting') return [c];
    if (g.hidden) return [c, 1];
    return trimTail([c, 0, ...(reduced ? [g.name || ''] : labelOf(g))]);
  });
  return wrapLong('L', obj);
}

// 공개: 블라인드는 정답(a)과 와인 정보(w) 모두, 일반 시음은 비공개 잔의 와인 정보만
export function encodeReveal(m) {
  const obj = { k: m.key };
  if (m.type === 'blind') obj.a = m.glasses.map((g) => [g.ans.grape, g.ans.acidity, g.ans.tannin, g.ans.body]);
  obj.w = m.glasses.map((g, i) => ((m.type === 'blind' || g.hidden) ? [i, ...trimTail(labelOf(g))] : null)).filter(Boolean);
  return wrapLong('R', obj);
}

function parseLong(text) {
  const bar = text.lastIndexOf('|');
  if (bar < 0) throw new CodeError(ERR.bad);
  const body = text.slice(0, bar);
  const check = text.slice(bar + 1).trim().toLowerCase();
  if (!/^WN\d/.test(body)) throw new CodeError(ERR.bad);
  const ver = Number(body[2]);
  if (crc32(body) !== check) throw new CodeError(ERR.broken);
  if (ver !== CODE_VERSION) throw new CodeError(ERR.version);
  const kind = body[3];
  let obj;
  try { obj = JSON.parse(body.slice(4)); } catch (e) { throw new CodeError(ERR.bad); }
  if (kind === 'L') return { kind: 'list', meeting: listFromObj(obj) };
  if (kind === 'R') return { kind: 'reveal', reveal: revealFromObj(obj) };
  throw new CodeError(ERR.version);
}

const TYPES = ['tasting', 'blind', 'kit'];
const str = (v, max = 80) => (typeof v === 'string' ? v.slice(0, max) : '');
const glassLabel = (arr) => ({
  name: str(arr[0]), vintage: str(arr[1], 4), producer: str(arr[2]),
  country: COUNTRIES.some((c) => c.id === arr[3]) ? arr[3] : null,
  region: str(arr[4], 40), labelGrapes: Array.isArray(arr[5]) ? arr[5].filter((x) => typeof x === 'string').slice(0, 8) : [],
});

function listFromObj(o) {
  if (!o || !/^\d{4}$/.test(String(o.k)) || !TYPES.includes(o.t) || !Array.isArray(o.g) || o.g.length > 12) throw new CodeError(ERR.bad);
  const glasses = o.g.map((a) => {
    if (!Array.isArray(a) || !colorAt(a[0])) throw new CodeError(ERR.bad);
    const g = { color: colorAt(a[0]), hidden: a[1] === 1 };
    if (o.t === 'tasting' && !g.hidden) Object.assign(g, glassLabel(a.slice(2)));
    return g;
  });
  return {
    key: String(o.k), type: o.t, session: typeof o.s === 'string' ? o.s : null, label: str(o.n, 40), date: /^\d{4}-\d\d-\d\d$/.test(o.d) ? o.d : '',
    cert: o.t === 'blind' && o.c === 1, reduced: o.r === 1, glasses,
  };
}

function revealFromObj(o) {
  if (!o || !/^\d{4}$/.test(String(o.k))) throw new CodeError(ERR.bad);
  const r = { key: String(o.k), wines: {} };
  if (Array.isArray(o.a)) r.answers = o.a.map((a) => ({ grape: a[0] ?? null, acidity: a[1] ?? null, tannin: a[2] ?? null, body: a[3] ?? null }));
  for (const w of o.w || []) if (Array.isArray(w) && Number.isInteger(w[0])) r.wines[w[0]] = glassLabel(w.slice(1));
  return r;
}

// ---------- 짧은 코드 ----------
export function mod97Check(body) {
  const r = (BigInt(body + '00') % 97n);
  return String(98n - r).padStart(2, '0');
}
function mod97Valid(digits) { return digits.length > 2 && BigInt(digits) % 97n === 1n; }

export function groupDigits(d) { return d.replace(/(\d{4})(?=\d)/g, '$1-'); }

function shortCode(kind, body) {
  const b = `${kind}${CODE_VERSION}${body}`;
  return groupDigits(b + mod97Check(b));
}

const RADIX = 9 * 5 * 6 * 5; // 품종 9(8품종+기타) × 산도 5 × 타닌 6(5는 '없음') × 바디 5
const packLen = (n) => String(BigInt(RADIX) ** BigInt(n) - 1n).length;

// 모임 정보 짧은 코드: 블라인드(잔 색, 수료 평가 여부) 또는 키트
export function encodeSetupShort(m, sessions) {
  const t = m.type === 'kit' ? 2 : 1;
  const si = m.session ? sessions.findIndex((s) => s.id === m.session) + 1 : 0;
  if (si > 9) throw new Error('회차 번호가 너무 커요');
  const colors = m.type === 'blind' ? m.glasses.map((g) => colorIndex(g.color)).join('') : '';
  return shortCode(1, `${m.key}${t}${si}${m.cert ? 1 : 0}${m.type === 'blind' ? m.glasses.length : 0}${colors}`);
}

// 블라인드 정답 짧은 코드. 품종은 varieties 순서(0~7), 기타 8.
export function encodeAnswersShort(m, varieties) {
  let n = 0n;
  for (const g of m.glasses) {
    const gi = g.ans.grape === 'other' ? 8 : varieties.findIndex((v) => v.id === g.ans.grape);
    if (gi < 0) throw new Error('정답 품종을 골라 주세요');
    const v = ((gi * 5 + g.ans.acidity) * 6 + (g.ans.tannin ?? 5)) * 5 + g.ans.body;
    n = n * BigInt(RADIX) + BigInt(v);
  }
  return shortCode(2, `${m.key}${m.glasses.length}${String(n).padStart(packLen(m.glasses.length), '0')}`);
}

// 키트 연습 2 배치: perm[컵 번호-1] = 바뀐 것(0 산도, 1 단맛, 2 알코올, 3 타닌)
export const PERMS = (() => {
  const out = [];
  const go = (rest, acc) => { if (!rest.length) out.push(acc); rest.forEach((x, i) => go([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, x])); };
  go([0, 1, 2, 3], []);
  return out;
})();
export function encodeKitShort(perm) {
  const i = PERMS.findIndex((p) => p.join('') === perm.join(''));
  if (i < 0) throw new Error('배치가 올바르지 않아요');
  return shortCode(3, String(i).padStart(2, '0'));
}

function parseShort(digits, ctx) {
  if (digits.length < 6 || !mod97Valid(digits)) throw new CodeError(ERR.broken);
  const kind = Number(digits[0]);
  const ver = Number(digits[1]);
  const body = digits.slice(2, -2);
  if (ver !== CODE_VERSION) throw new CodeError(ERR.version);
  if (kind === 1) {
    const key = body.slice(0, 4); const t = Number(body[4]); const si = Number(body[5]); const cert = body[6] === '1'; const count = Number(body[7]);
    const colors = body.slice(8);
    if (![1, 2].includes(t) || colors.length !== count || (t === 1 && count < 1)) throw new CodeError(ERR.bad);
    const s = si ? ctx.sessions[si - 1] : null;
    if (si && !s) throw new CodeError(ERR.version);
    const glasses = [...colors].map((c) => { if (!colorAt(Number(c))) throw new CodeError(ERR.bad); return { color: colorAt(Number(c)), hidden: true }; });
    return { kind: 'list', meeting: { key, type: t === 2 ? 'kit' : 'blind', session: s ? s.id : null, label: s ? s.label : (t === 2 ? '구조 보정 키트' : '블라인드 모임'), date: s ? s.date : '', cert: t === 1 && cert, reduced: false, glasses } };
  }
  if (kind === 2) {
    const key = body.slice(0, 4); const count = Number(body[4]); const packed = body.slice(5);
    if (!count || packed.length !== packLen(count)) throw new CodeError(ERR.bad);
    let n = BigInt(packed);
    const answers = [];
    for (let i = 0; i < count; i++) {
      let v = Number(n % BigInt(RADIX)); n /= BigInt(RADIX);
      const body5 = v % 5; v = Math.floor(v / 5);
      const tan = v % 6; v = Math.floor(v / 6);
      const ac = v % 5; v = Math.floor(v / 5);
      const gi = v;
      answers.unshift({ grape: gi === 8 ? 'other' : ctx.varieties[gi]?.id, acidity: ac, tannin: tan === 5 ? null : tan, body: body5 });
    }
    if (n !== 0n || answers.some((a) => !a.grape)) throw new CodeError(ERR.bad);
    return { kind: 'reveal', reveal: { key, answers, wines: {} } };
  }
  if (kind === 3) {
    const p = PERMS[Number(body)];
    if (body.length !== 2 || !p) throw new CodeError(ERR.bad);
    return { kind: 'kit', perm: p };
  }
  throw new CodeError(ERR.bad);
}

// 붙여 넣거나 찍은 글자에서 코드를 찾아 읽는다. ctx: { sessions, varieties }
export function decodeAny(text, ctx) {
  const t = String(text || '').trim();
  if (!t) throw new CodeError('코드를 넣어 주세요.');
  // 긴 코드: 카카오톡에서 복사하면 앞뒤에 다른 글이 붙을 수 있다
  const long = t.match(/WNB[A-Za-z0-9_-]{8,}/);
  if (long) {
    let inner;
    try { inner = b64urlDecode(long[0].slice(3)); } catch (e) { throw new CodeError(ERR.broken); }
    return parseLong(inner);
  }
  const s = t.match(/^WNS(\d+)$/);
  if (s) return parseShort(s[1], ctx);
  if (/^WN\d/.test(t)) return parseLong(t);
  const digits = t.replace(/[\s-]/g, '');
  if (/^\d+$/.test(digits)) return parseShort(digits, ctx);
  throw new CodeError(ERR.bad);
}
