// 앱 설정(닉네임, 글자 크기 등). 모두 기기 안에만 저장한다.
import { meta } from './db.js';

const DEFAULTS = {
  nickname: '',
  fontSize: 'normal',      // normal | large | xlarge
  shareNickname: true,     // 공유 이미지에 닉네임 넣기
  welcomeDone: false,
  homeGuideDismissedAt: 0, // 아이폰 첫 기록 전 권유에서 '나중에' 누른 시각
  lastBackupAt: 0,
  recentNames: [],
};

const state = { ...DEFAULTS };

export async function loadSettings() {
  const saved = await meta.get('settings');
  Object.assign(state, DEFAULTS, saved || {});
  applyFontSize();
  return state;
}

export function get(key) { return state[key]; }

export async function set(key, value) {
  state[key] = value;
  await meta.set('settings', { ...state });
  if (key === 'fontSize') applyFontSize();
}

export function snapshot() { return { ...state }; }

export function applyFontSize() {
  document.documentElement.dataset.font = state.fontSize;
}

export async function rememberName(name) {
  const n = (name || '').trim();
  if (!n) return;
  const list = [n, ...state.recentNames.filter((x) => x !== n)].slice(0, 8);
  await set('recentNames', list);
}
