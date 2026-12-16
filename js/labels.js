// 화면에 보이는 선택지 이름. 기록에는 id와 0·1·2 단계 값이 저장된다.

export const COLORS = [
  { id: 'sparkling', label: '스파클링', swatch: '#f3e7a6' },
  { id: 'white', label: '화이트', swatch: '#f1e08a' },
  { id: 'rose', label: '로제', swatch: '#f4a7b0' },
  { id: 'red', label: '레드', swatch: '#8e1b33' },
  { id: 'sweet', label: '스위트', swatch: '#d99a2b' },
];

export const DEPTHS = ['옅음', '중간', '진함'];

const WHITE_HUES = [
  { id: 'lemon', label: '레몬색', swatch: '#f4ec9a' },
  { id: 'gold', label: '금색', swatch: '#e7c24a' },
  { id: 'amber', label: '호박색', swatch: '#c98a26' },
];
const RED_HUES = [
  { id: 'purple', label: '보라', swatch: '#5a1846' },
  { id: 'ruby', label: '루비', swatch: '#9b1030' },
  { id: 'garnet', label: '석류색', swatch: '#8a2a2a' },
  { id: 'tawny', label: '적갈색', swatch: '#8a4a26' },
];
const ROSE_HUES = [
  { id: 'pink', label: '분홍', swatch: '#f7a8bd' },
  { id: 'salmon', label: '연어색', swatch: '#f4a183' },
  { id: 'orange', label: '주황', swatch: '#e98a4a' },
];

export function huesFor(color) {
  switch (color) {
    case 'red': return RED_HUES;
    case 'rose': return ROSE_HUES;
    case 'sweet': return [...WHITE_HUES, RED_HUES[3]];
    default: return WHITE_HUES; // 화이트, 스파클링
  }
}

export const ALL_HUES = [...WHITE_HUES, ...RED_HUES, ...ROSE_HUES];

export const NOSE_INTENSITY = ['약함', '중간', '강함'];

// 맛 여섯 척도
export const SCALES = [
  { id: 'sweetness', label: '당도', options: ['드라이', '약간 단맛', '단맛'] },
  { id: 'acidity', label: '산도', options: ['낮음', '중간', '높음'] },
  { id: 'tannin', label: '타닌', options: ['낮음', '중간', '높음'] },
  { id: 'alcohol', label: '알코올', options: ['낮음', '중간', '높음'] },
  { id: 'body', label: '바디', options: ['가벼움', '중간', '묵직함'] },
  { id: 'finish', label: '여운', options: ['짧음', '중간', '김'] },
];

// 타닌: 화이트·스파클링은 숨김, 로제·스위트는 선택 사항, 레드는 필수
export function tanninMode(color) {
  if (color === 'white' || color === 'sparkling') return 'hidden';
  if (color === 'rose' || color === 'sweet') return 'optional';
  return 'required';
}

export function colorLabel(id) {
  return COLORS.find((c) => c.id === id)?.label ?? '';
}

export function hueLabel(id) {
  return ALL_HUES.find((h) => h.id === id)?.label ?? '';
}
