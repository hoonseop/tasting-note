// 품종 카드 8장
import { h, mount, topbar, loadData } from '../ui.js';
import { SCALES, colorLabel } from '../labels.js';

function rangeText(scale, r) {
  if (!r) return '해당 없음';
  const [a, b] = r;
  return a === b ? scale.options[a] : `${scale.options[a]} ~ ${scale.options[b]}`;
}

function rangeBar(r) {
  return h('span', { class: 'scale-bar', 'aria-hidden': 'true' }, [0, 1, 2].map((i) => h('span', {
    // 보통 값까지는 진하게, 범위로 넓어지는 부분은 연하게
    class: !r ? '' : i <= r[0] ? 'on' : i <= r[1] ? 'on light' : '',
  })));
}

export async function varietiesView() {
  const { varieties } = await loadData('varieties');
  mount(topbar('품종 카드', '#/'), h('main', { class: 'page' },
    h('h1', {}, '대표 품종 8가지'),
    h('p', { class: 'muted' }, '올해 함께 익힐 품종이에요. 눌러서 자세히 보세요.'),
    h('div', { class: 'card-grid' }, varieties.map((v) => h('a', { class: 'variety-tile', href: `#/variety/${v.id}`, 'data-color': v.color },
      h('span', { class: 'tile-name' }, v.name),
      h('span', { class: 'tile-sub' }, colorLabel(v.color)),
    ))),
  ));
}

export async function varietyView(id) {
  const { varieties } = await loadData('varieties');
  const v = varieties.find((x) => x.id === id);
  if (!v) { location.hash = '#/varieties'; return; }
  const compare = v.compare.map((c) => varieties.find((x) => x.id === c)).filter(Boolean);

  mount(topbar('품종 카드', '#/varieties'), h('main', { class: 'page' },
    h('h1', {}, v.name),
    h('p', { class: 'lead' }, colorLabel(v.color)),
    h('p', { class: 'quote' }, v.tip),
    h('h2', {}, '대표 향'),
    h('div', { class: 'chips static' }, v.aromas.map((a) => h('span', { class: 'chip' }, a))),
    h('h2', {}, '맛의 구조 (보통 이 정도예요)'),
    h('dl', { class: 'detail' }, SCALES.map((s) => h('div', { class: 'detail-row' },
      h('dt', {}, s.label),
      h('dd', {}, v.structure[s.id] ? rangeBar(v.structure[s.id]) : null, ' ', rangeText(s, v.structure[s.id])),
    ))),
    h('h2', {}, '대표 산지'),
    h('ul', { class: 'plain-list' }, v.regions.map((r) => h('li', {}, r))),
    h('h2', {}, '함께 비교해 보면 좋은 품종'),
    h('div', { class: 'menu' }, compare.map((c) => h('a', { class: 'btn btn-secondary', href: `#/variety/${c.id}` }, c.name))),
  ));
}
