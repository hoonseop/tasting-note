// 주최자 화면 비밀번호 (가벼운 보안).
// 정적 사이트라 이 값과 확인 방법은 누구나 볼 수 있다. 그래서 정답·와인 목록은 저장소에 두지 않고,
// 모임 당일 주최자 휴대폰에서 만들어 QR·코드로만 보낸다(docs/requirements.md).
// 비밀번호를 바꾸는 법: node tools/host-password.mjs 새비밀번호 → 나온 값을 아래 HOST_HASH에 붙여 넣고 PR로 올린다.
export const HOST_HASH = '45e81d6f89a64d39fad7d9aebf6120b952eea75cb0775057e91059c219956b19';

const FLAG = 'hostOk';

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function checkHostPassword(pw) {
  const ok = (await sha256('tasting-note-host:' + String(pw || '').trim())) === HOST_HASH;
  if (ok) sessionStorage.setItem(FLAG, '1');
  return ok;
}

export function isHost() { return sessionStorage.getItem(FLAG) === '1'; }
export function hostLogout() { sessionStorage.removeItem(FLAG); }
