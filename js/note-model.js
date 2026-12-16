// 기록 한 건의 구조와 형식 버전.
// 형식 1 (v0.1.0~0.1.3): 라벨 정보 없음.
// 형식 2 (v0.1.4~): 빈티지, 생산자, 나라·지역, 라벨에 적힌 품종(여러 개, 직접 입력 가능)을 더함. 모두 선택 사항.
// 저장된 옛 기록은 고치지 않고, 읽을 때 normalizeNote()로 빈 칸을 채워 쓴다(다시 저장할 때 형식 2가 된다).

export const NOTE_FORMAT = 2;

export const COUNTRIES = [
  { id: 'fr', label: '프랑스' },
  { id: 'it', label: '이탈리아' },
  { id: 'es', label: '스페인' },
  { id: 'de', label: '독일' },
  { id: 'us', label: '미국' },
  { id: 'au', label: '호주' },
  { id: 'nz', label: '뉴질랜드' },
  { id: 'cl', label: '칠레' },
  { id: 'ar', label: '아르헨티나' },
  { id: 'za', label: '남아공' },
  { id: 'pt', label: '포르투갈' },
  { id: 'other', label: '기타' },
];

export function countryLabel(id) {
  return COUNTRIES.find((c) => c.id === id)?.label ?? '';
}

// 라벨 정보 칸 (최근 이름을 고를 때 함께 채우는 칸이기도 하다)
export const LABEL_FIELDS = ['vintage', 'producer', 'country', 'region', 'labelGrapes'];

export function emptyLabel() {
  return { vintage: '', producer: '', country: null, region: '', labelGrapes: [] };
}

const str = (v) => (typeof v === 'string' ? v : '');

export function normalizeNote(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const n = { ...raw };
  n.vintage = normalizeVintage(n.vintage);
  n.producer = str(n.producer);
  n.country = COUNTRIES.some((c) => c.id === n.country) ? n.country : null;
  n.region = str(n.region);
  n.labelGrapes = Array.isArray(n.labelGrapes) ? n.labelGrapes.filter((g) => typeof g === 'string' && g.trim()) : [];
  if (!Array.isArray(n.aromas)) n.aromas = [];
  if (!Array.isArray(n.aromaCustom)) n.aromaCustom = [];
  n.v = NOTE_FORMAT;
  return n;
}

// 빈티지: 숫자 4자리 또는 NV. 그 밖의 값은 비운다.
export function normalizeVintage(v) {
  const s = String(v ?? '').trim();
  if (/^nv$/i.test(s)) return 'NV';
  return /^\d{4}$/.test(s) ? s : '';
}

// 입력 확인: 비어 있거나, NV이거나, 1900년부터 내년까지의 네 자리 숫자
export function vintageError(v) {
  const s = String(v ?? '').trim();
  if (!s || /^nv$/i.test(s)) return '';
  if (!/^\d{4}$/.test(s)) return '빈티지는 숫자 4자리(예: 2019)로 적거나 NV를 눌러 주세요.';
  const y = Number(s);
  if (y < 1900 || y > new Date().getFullYear() + 1) return '빈티지 연도를 다시 확인해 주세요.';
  return '';
}

// 라벨 품종: 8품종이면 id로, 아니면 적은 이름 그대로 저장한다.
// 직접 적은 이름이 8품종 이름과 같으면 id로 바꾼다(예: '샤르도네' → chardonnay).
export function toGrapeKey(text, varieties) {
  const t = String(text || '').trim();
  if (!t) return '';
  const hit = varieties.find((v) => v.id === t || v.name === t || v.name.replace(/\(.*\)/, '').trim() === t);
  return hit ? hit.id : t;
}

export function grapeName(key, varieties) {
  return varieties.find((v) => v.id === key)?.name ?? key;
}

// 기록 상세·카드에 쓰는 라벨 정보 한 줄. 값이 있는 것만 잇는다.
export function labelParts(n, varieties) {
  const place = [n.region, countryLabel(n.country)].filter(Boolean).join(', ');
  return [
    n.vintage,
    n.producer,
    place,
    (n.labelGrapes || []).map((g) => grapeName(g, varieties)).join(', '),
  ].filter(Boolean);
}

export function hasLabel(n) {
  return !!(n.vintage || n.producer || n.country || n.region || (n.labelGrapes && n.labelGrapes.length));
}

// 최근에 쓴 와인: 옛 형식은 이름 글자만, 새 형식은 이름과 라벨 정보.
export function normalizeRecent(item) {
  if (typeof item === 'string') return { name: item, ...emptyLabel() };
  if (!item || typeof item.name !== 'string') return null;
  const n = normalizeNote(item);
  const out = { name: item.name };
  for (const k of LABEL_FIELDS) out[k] = n[k];
  return out;
}
