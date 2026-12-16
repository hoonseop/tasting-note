// 모임 정보 저장(휴대폰 안). 참석자: 받은 모임과 채점 결과. 주최자: 미리 만든 모임(정답 포함, 주최자 휴대폰에만).
import { meta, notes } from './db.js';
import { normalizeNote } from './note-model.js';
import { scoreBlind, scoreKit } from './scoring.js';
import { CodeError } from './codec.js';

const KEY = 'meetings';
const HOST_KEY = 'hostMeetings';

export const glassName = (m, i) => (m.type === 'blind' ? `잔 ${String.fromCharCode(65 + i)}` : `잔 ${i + 1}`);

// ---------- 참석자 ----------
export async function listMeetings() {
  return (await meta.get(KEY)) || [];
}
export async function getMeeting(key) {
  return (await listMeetings()).find((m) => m.key === key) || null;
}
export async function saveMeeting(m) {
  const list = (await listMeetings()).filter((x) => x.key !== m.key);
  await meta.set(KEY, [{ ...m, updatedAt: Date.now() }, ...list].slice(0, 30));
}

// 가장 최근에 받은 모임(새 기록 쓰기에서 잔을 고를 때)
export async function recentMeeting(type) {
  const list = await listMeetings();
  const two = 2 * 24 * 3600 * 1000;
  return list.filter((m) => (!type || m.type === type) && Date.now() - (m.receivedAt || 0) < two)
    .sort((a, b) => (b.receivedAt || 0) - (a.receivedAt || 0))[0] || null;
}

export async function meetingNotes(key) {
  return (await notes.all()).filter((n) => n.meetingKey === key);
}

// 잔마다 가장 최근에 고친 기록
export function notesByGlass(m, list) {
  return m.glasses.map((_, i) => list.filter((n) => n.glass === i).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0] || null);
}

// 받은 코드 적용. 돌려주는 값: { meeting, what }
export async function applyDecoded(dec) {
  if (dec.kind === 'list') return applyList(dec.meeting);
  if (dec.kind === 'reveal') return applyReveal(dec.reveal);
  if (dec.kind === 'kit') return applyKit(dec.perm);
  throw new CodeError('코드를 읽을 수 없어요.');
}

async function applyList(incoming) {
  const cur = await getMeeting(incoming.key);
  let m;
  if (cur && cur.type === incoming.type && cur.glasses.length === incoming.glasses.length) {
    // 같은 모임을 다시 받음(예: QR로 이름만 받은 뒤 긴 코드로 라벨 정보까지): 받은 쪽 정보가 더 많을 때만 덮는다
    m = { ...cur, label: incoming.label || cur.label, session: incoming.session || cur.session, date: incoming.date || cur.date };
    m.glasses = cur.glasses.map((g, i) => {
      const n = incoming.glasses[i];
      if (incoming.reduced && !cur.reduced) return { ...g, name: g.name || n.name };
      return { ...g, ...n };
    });
    m.reduced = cur.reduced && incoming.reduced;
  } else {
    m = { ...incoming, receivedAt: Date.now() };
  }
  await saveMeeting(m);
  return { meeting: m, what: 'list' };
}

// 정답을 받기 직전: 채점될 칸 중 비어 있는 칸 수(기록이 없는 잔은 그 잔의 채점 칸 모두).
// 이미 채점했거나 정답이 아닌 코드면 0. 받은 정답으로 계산하므로 채점에서 빠지는 타닌은 세지 않는다.
export async function blindBlanks(dec) {
  if (!dec || dec.kind !== 'reveal' || !dec.reveal.answers) return 0;
  const m = await getMeeting(dec.reveal.key);
  if (!m || m.type !== 'blind' || m.result || dec.reveal.answers.length !== m.glasses.length) return 0;
  const byGlass = notesByGlass(m, await meetingNotes(m.key));
  const mine = byGlass.map((n) => (n ? { grape: n.grape, acidity: n.acidity, tannin: n.tannin, body: n.body } : null));
  const res = scoreBlind(m.glasses, dec.reveal.answers, mine, { cert: m.cert });
  let blanks = 0;
  for (const row of res.rows) {
    blanks += row.items.filter((it) => it.mine == null).length;
    if (!row.grape.mine) blanks++;
  }
  return blanks;
}

async function applyReveal(r) {
  const m = await getMeeting(r.key);
  if (!m) throw new CodeError('이 코드에 맞는 모임이 이 휴대폰에 없어요. 먼저 "오늘 모임 받기"로 모임을 받아 주세요.');
  if (r.answers && (m.type !== 'blind' || r.answers.length !== m.glasses.length)) throw new CodeError('이 모임의 정답 코드가 아니에요. 주최자에게 다시 확인해 주세요.');
  const list = await meetingNotes(m.key);
  const byGlass = notesByGlass(m, list);

  // 블라인드 채점은 처음 정답을 받았을 때 한 번만 한다(그 뒤로는 고칠 수 없음)
  if (r.answers && !m.result) {
    const mine = byGlass.map((n) => (n ? { grape: n.grape, acidity: n.acidity, tannin: n.tannin, body: n.body } : null));
    m.answers = r.answers;
    m.result = { ...scoreBlind(m.glasses, r.answers, mine, { cert: m.cert }), at: Date.now() };
  }
  // 와인 이름과 라벨 정보: 모임 목록에도, 그 잔에 쓴 기록에도 채운다
  const wines = r.wines || {};
  for (const [idx, w] of Object.entries(wines)) {
    const i = Number(idx);
    if (!m.glasses[i]) continue;
    m.glasses[i] = { ...m.glasses[i], ...w, revealed: true };
    for (const n of list.filter((x) => x.glass === i)) {
      await notes.put(normalizeNote({ ...n, name: w.name || n.name, vintage: w.vintage, producer: w.producer, country: w.country, region: w.region, labelGrapes: w.labelGrapes, revealed: true, pendingName: false, updatedAt: Date.now() }));
    }
  }
  if (Object.keys(wines).length) m.revealedAt = Date.now();
  await saveMeeting(m);
  return { meeting: m, what: r.answers ? 'answers' : 'names' };
}

async function applyKit(perm) {
  const list = await listMeetings();
  const m = list.filter((x) => x.type === 'kit' && x.kit && x.kit.p2 && x.kit.p2.submittedAt)
    .sort((a, b) => b.kit.p2.submittedAt - a.kit.p2.submittedAt)[0];
  if (!m) throw new CodeError('키트 배치 코드예요. 키트 화면의 "연습 2"에서 답을 먼저 제출한 뒤 넣어 주세요.');
  // 채점은 한 번만. 제출한 답은 고칠 수 없다.
  if (!m.kit.p2.result) {
    m.kit.p2.perm = perm;
    m.kit.p2.result = { ...scoreKit(m.kit.p2.answers, perm), at: Date.now() };
    await saveMeeting(m);
  }
  return { meeting: m, what: 'kit' };
}

// ---------- 주최자 ----------
export async function hostList() {
  return (await meta.get(HOST_KEY)) || [];
}
export async function hostGet(key) {
  return (await hostList()).find((m) => m.key === key) || null;
}
export async function hostSave(m) {
  const list = (await hostList()).filter((x) => x.key !== m.key);
  await meta.set(HOST_KEY, [{ ...m, updatedAt: Date.now() }, ...list]);
}
export async function hostRemove(key) {
  await meta.set(HOST_KEY, (await hostList()).filter((x) => x.key !== key));
}
export function newKey(existing = []) {
  for (;;) {
    const k = String(1000 + Math.floor(Math.random() * 9000));
    if (!existing.includes(k)) return k;
  }
}
