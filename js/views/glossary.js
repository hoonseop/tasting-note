// 용어집 (data/glossary.json에서 회차별로 늘어난다)
import { h, mount, topbar, loadData } from '../ui.js';

export async function glossaryView() {
  const [{ terms }, { sessions }] = await Promise.all([loadData('glossary'), loadData('sessions')]);
  const rounds = [...new Set(terms.map((t) => t.round))].sort((a, b) => a - b);
  const search = h('input', { class: 'input', type: 'search', placeholder: '용어 찾기', 'aria-label': '용어 찾기' });
  const box = h('div');

  const draw = () => {
    const q = search.value.trim();
    box.replaceChildren(...rounds.flatMap((r) => {
      const items = terms.filter((t) => t.round === r && (!q || (t.term + t.desc).includes(q)));
      if (!items.length) return []; // 빈 묶음은 아무것도 그리지 않음
      return h('section', { class: 'group' },
        h('h2', {}, (sessions.find((s) => s.no === r) || {}).label || `${r}차`),
        h('dl', { class: 'glossary' }, items.map((t) => [h('dt', {}, t.term), h('dd', {}, t.desc)])),
      );
    }));
    if (!box.children.length) box.append(h('p', { class: 'empty' }, '찾는 용어가 없어요.'));
  };
  search.addEventListener('input', draw);

  mount(topbar('용어집', '#/'), h('main', { class: 'page' },
    h('h1', {}, '와인 용어집'),
    h('p', { class: 'muted' }, '모임 때마다 새 용어가 늘어나요.'),
    search,
    box,
  ));
  draw();
}
