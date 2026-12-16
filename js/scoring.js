// 블라인드·키트 채점 (docs/requirements.md 2-3 결정 사항)
// - 산도·타닌·바디는 주최자 기준과 같으면 맞음. 주최자가 이웃한 두 단계를 함께 정답으로 지정하면 둘 중 어느 것이든 맞음.
// - 화이트·스파클링·로제는 타닌을 빼고 계산한다. 답하지 않은 항목은 틀림.
// - 구조 점수 = 맞은 항목 수 ÷ 전체 항목 수. 품종은 추측한 품종이 정답과 같으면 맞음.
// - 수료: 수료 평가를 켠 블라인드(5잔)에서 구조 70% 이상이고 품종 3잔 이상.

// 정답 단계 값: 0 낮음, 1 중간, 2 높음, 3 낮음·중간, 4 중간·높음 (낮음·높음 함께는 없다)
export const RANGE_SETS = [[0], [1], [2], [0, 1], [1, 2]];
export const STRUCT_KEYS = ['acidity', 'tannin', 'body'];

// 고른 단계들 → 정답 단계 값. 이웃하지 않은 두 단계(낮음·높음)나 세 단계는 null(허용 안 함)
export function rangeFromLevels(levels) {
  const s = [...new Set(levels)].sort();
  const i = RANGE_SETS.findIndex((r) => r.length === s.length && r.every((x, k) => x === s[k]));
  return i >= 0 ? i : null;
}

export function rangeAccepts(code, answer) {
  return code != null && answer != null && RANGE_SETS[code].includes(answer);
}

export function tanninCounts(color, tanninAns) {
  if (color === 'white' || color === 'sparkling' || color === 'rose') return false;
  return tanninAns != null;
}

// glasses: [{ color }], answers: [{ grape, acidity, tannin, body }], mine: [{ grape, acidity, tannin, body } | null]
export function scoreBlind(glasses, answers, mine, { cert = false } = {}) {
  let correct = 0; let total = 0; let grapes = 0;
  const rows = glasses.map((g, i) => {
    const a = answers[i] || {};
    const m = mine[i] || {};
    const items = STRUCT_KEYS.filter((k) => k !== 'tannin' || tanninCounts(g.color, a.tannin)).map((k) => {
      const ok = rangeAccepts(a[k], m[k] ?? null);
      total++; if (ok) correct++;
      return { key: k, mine: m[k] ?? null, answer: a[k], ok };
    });
    const grapeOk = !!m.grape && m.grape === a.grape;
    if (grapeOk) grapes++;
    return { items, grape: { mine: m.grape || null, answer: a.grape, ok: grapeOk } };
  });
  const passed = cert && glasses.length === 5 && total > 0 && correct * 10 >= total * 7 && grapes >= 3;
  return { rows, correct, total, percent: total ? Math.round((correct / total) * 100) : 0, grapes, glassCount: glasses.length, cert, passed };
}

// 키트: 바뀐 것 0 산도(레몬즙), 1 단맛(설탕), 2 알코올(보드카), 3 타닌(홍차)
export const KIT_CHANGES = [
  { id: 0, label: '산도가 올라갔어요', short: '산도', cup: '레몬즙', scale: 'acidity', explain: '레몬즙을 넣은 컵이에요. 마신 뒤 침이 더 고이죠? 그게 산도예요.' },
  { id: 1, label: '단맛이 올라갔어요', short: '단맛', cup: '설탕', scale: 'sweetness', explain: '설탕을 넣은 컵이에요. 혀끝에서 단맛이 느껴지고, 신맛과 떫은맛이 조금 부드러워져요.' },
  { id: 2, label: '알코올이 올라갔어요', short: '알코올', cup: '보드카', scale: 'alcohol', explain: '보드카를 넣은 컵이에요. 삼킨 뒤 목과 가슴이 더 따뜻해지죠? 그게 알코올이에요.' },
  { id: 3, label: '타닌(떫은맛)이 올라갔어요', short: '타닌', cup: '홍차', scale: 'tannin', explain: '진한 홍차를 넣은 컵이에요. 잇몸과 혀가 마르고 떫어지죠? 그게 타닌이에요.' },
];

// 연습 1(순서대로): 컵 순서는 레몬즙, 설탕, 보드카, 홍차
export const KIT_ORDER = [0, 1, 2, 3];

export function scoreKit(answers, perm) {
  const rows = perm.map((correct, i) => ({ cup: i + 1, mine: answers[i] ?? null, answer: correct, ok: answers[i] === correct }));
  return { rows, correct: rows.filter((r) => r.ok).length, total: rows.length };
}
