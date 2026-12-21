/* 因果：一条伏笔从「埋下」到「收束」是一根红线。同名的伏笔可以跨很多回，合卷时一根都不能悬着。
   点一根线或一条伏笔，右边展开埋下与收束两处原文；这一页只把那根线描粗，不翻页。 */

VIEWS.threads = {
  label: '因果',
  render(root, arg) {
    const page = h('div', { class: 'page' });
    root.append(page);
    const TH = D.threads.map((t, i) => {
      const a = E[t.start], b = E[t.end];
      return { ...t, i, a, b, span: S[b.s].c - S[a.s].c, scenes: b.s - a.s };
    });
    const sel = TH.find(t => t.name === arg) || null;
    const longest = TH.reduce((m, t) => t.span > m.span ? t : m, TH[0]);
    const sameScene = TH.filter(t => t.scenes === 0).length;
    const sameChapter = TH.filter(t => t.span === 0).length;
    const maxOpen = Math.max(...T.open.map(o => o[1]));
    page.append(pageHead('因果线', '「埋下伏笔」给一条线索起个名字，「收束」写明它的下文。同一条伏笔没收之前不能再埋，没埋过的也不能收；合卷时一根线都不能悬着。', '伏笔'),
      tiles([[TH.length, '条伏笔'], [D.end.threads.length, '条合卷时还悬着'], [`${longest.span} 回`, `最长的一条：「${longest.name}」`], [sameChapter, '条在同一回里收束'], [maxOpen, '条最多同时悬着']]));

    const width = cardWidth(page);
    const LW = 20, H = 300, base = 230;
    const x = linear(0, END, LW, width - 12);
    const maxSpan = Math.max(...TH.map(t => t.b.pos - t.a.pos));
    const arcH = d => 8 + Math.sqrt(d / maxSpan) * (base - 26);
    const svg = s('svg', { width, height: H, role: 'img', 'aria-label': '因缘弧线图：每条弧从起因连到了结' });
    for (let c = 10; c <= 100; c += 10) { const xx = Math.round(x(chapterStart(c))) + .5; svg.append(s('line', { class: 'hair', x1: xx, x2: xx, y1: 10, y2: base })); }
    svg.append(s('line', { class: 'axis', x1: LW, x2: width - 12, y1: base + .5, y2: base + .5 }));
    const arcs = s('g', { class: 'arcs' }), hi = s('g');
    const geom = new Map();
    for (const t of TH) {
      const x0 = x(t.a.pos), x1 = x(t.b.pos), hh = arcH(t.b.pos - t.a.pos);
      const d = x1 - x0 < 1.5 ? `M${x0} ${base}L${x0} ${base - 6}` : `M${x0} ${base}C${x0} ${base - hh * 1.33} ${x1} ${base - hh * 1.33} ${x1} ${base}`;
      geom.set(t.i, { d, x0, x1 });
      const path = s('path', { d, fill: 'none', stroke: 'var(--zhu)', 'stroke-width': 1.1, opacity: .55 });
      const hit = s('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 8, tabindex: 0, style: 'cursor:pointer' });
      hover(hit, () => frag(h('div', { class: 'tip-h' }, `「${t.name}」`), h('div', { class: 'tip-s' }, `埋于${sceneName(t.a.s)}`), tipQuote(t.a, 50), h('div', { class: 'tip-s' }, `收于${sceneName(t.b.s)} · 隔 ${t.span} 回`), h('div', null, t.result), h('div', { class: 'tip-s' }, '点一下，右边读两处原文')));
      hit.addEventListener('click', () => { pick(t); openPeek('threads', t.name); });
      arcs.append(path, hit);
    }
    /** 把选中的那根线描粗，标出两端。 */
    function pick(t) {
      svg.classList.toggle('has-sel', !!t);
      hi.replaceChildren();
      if (!t) return;
      const g = geom.get(t.i);
      hi.append(s('path', { d: g.d, fill: 'none', stroke: 'var(--zhu)', 'stroke-width': 2.8, 'pointer-events': 'none' }),
        s('circle', { cx: g.x0, cy: base, r: 4.5, fill: 'var(--zhu)' }), s('circle', { cx: g.x1, cy: base, r: 4.5, fill: 'var(--card)', stroke: 'var(--zhu)', 'stroke-width': 2 }));
      for (const a of grid.children) a.setAttribute('aria-current', String(a.dataset.i === String(t.i)));
    }
    svg.append(arcs, hi);
    // 未了条数
    const y = linear(0, maxOpen, H - 6, base + 22);
    let d = `M${x(0)} ${y(0)}`, prev = y(0), line = '';
    for (const [p, n] of T.open) { d += `L${x(p)} ${prev}L${x(p)} ${y(n)}`; line += `${line ? 'L' : 'M'}${x(p)} ${prev}L${x(p)} ${y(n)}`; prev = y(n); }
    d += `L${x(END)} ${y(0)}Z`;
    svg.append(s('path', { d, fill: 'var(--zhu)', opacity: .12 }), s('path', { d: line, fill: 'none', stroke: 'var(--zhu)', 'stroke-width': 1.5, opacity: .8 }));
    svg.append(s('text', { x: LW, y: base + 16, class: 'kai', style: 'font-size:12.5px' }, `同时悬着的伏笔（最多 ${maxOpen} 条）`));
    const axis = s('g');
    for (let c = 10; c <= 100; c += 10) { const xx = x(chapterStart(c)); axis.append(s('text', { x: xx, y: base - 4, 'text-anchor': 'middle', class: 'num', style: 'font-size:10px' }, `${c}回`)); }
    svg.append(axis);
    // 未了条数的十字准星
    const cross = s('line', { x1: 0, x2: 0, y1: base + 20, y2: H - 4, stroke: 'var(--ink)', 'stroke-width': 1, opacity: 0 });
    const band = s('rect', { x: LW, y: base + 4, width: width - LW - 12, height: H - base - 4, fill: 'transparent' });
    band.addEventListener('pointermove', ev => {
      const r = svg.getBoundingClientRect();
      const pos = x.inv(ev.clientX - r.left);
      const si = Math.max(0, Math.min(END - 1, Math.floor(pos)));
      cross.setAttribute('x1', x(si + .5)); cross.setAttribute('x2', x(si + .5)); cross.setAttribute('opacity', .5);
      const st = sceneEnd[si];
      tip.show(ev.clientX, ev.clientY, frag(h('div', { class: 'tip-h' }, sceneName(si)), h('div', null, h('span', { class: 'tip-v' }, st.threads.length), ' 条悬着'), h('div', { class: 'tip-s' }, st.threads.slice(0, 8).join('、') + (st.threads.length > 8 ? '……' : ''))));
    });
    band.addEventListener('pointerleave', () => { cross.setAttribute('opacity', 0); tip.hide(); });
    svg.append(band, cross);
    page.append(h('div', { class: 'card', style: 'margin-top:16px' },
      h('h2', null, '一百七十五根红线'), h('p', { class: 'sub' }, '每根线从埋下伏笔的那一幕牵到收束的那一幕，隔得越远拱得越高。悬停看埋下时的原文，点一根线在右边读两处原文；下面的淡红色是每一刻还悬着几条。'),
      h('div', { style: 'overflow-x:auto' }, svg)));

    const input = h('input', { type: 'search', placeholder: '找一条伏笔，例如 柳叶', value: sel ? '' : arg || '', 'aria-label': '搜索伏笔' });
    let sortBy = 'start';
    const grid = h('div', { class: 'yarn' });
    const sortSeg = h('div', { class: 'seg' }, [['start', '按埋下先后'], ['span', '按隔得多远']].map(([k, label]) =>
      h('button', { type: 'button', 'aria-pressed': String(k === sortBy), onclick: ev => { sortBy = k; for (const b of sortSeg.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget)); fill(); } }, label)));
    function fill() {
      const q = input.value.trim();
      let list = TH.filter(t => !q || t.name.includes(q) || (t.result || '').includes(q));
      if (sortBy === 'span') list = list.slice().sort((p, q2) => q2.b.pos - q2.a.pos - (p.b.pos - p.a.pos));
      grid.replaceChildren(...list.map(t => h('a', { href: href('threads', t.name), 'data-i': t.i, 'aria-current': String(!!sel && sel.i === t.i), onclick: () => pick(t) },
        h('b', null, t.name),
        h('div', { class: 'span' }, h('span', null, `第${S[t.a.s].c}回`), h('span', { class: 'bar' }, h('i', { style: `left:${t.a.pos / END * 100}%;width:${Math.max(.6, (t.b.pos - t.a.pos) / END * 100)}%` })), h('span', null, `第${S[t.b.s].c}回`)),
        h('div', { class: 'res' }, t.result))));
    }
    input.addEventListener('input', fill);
    fill();
    page.append(h('div', { class: 'card' },
      h('div', { class: 'card-h' }, h('h2', null, '每一条伏笔'), h('div', { class: 'row' }, input, sortSeg)),
      h('div', { style: 'margin-top:12px;max-height:640px;overflow-y:auto;padding:2px' }, grid)));
    if (sel) { pick(sel); openPeek('threads', sel.name); }
  },
};
