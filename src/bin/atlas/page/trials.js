/* 八十一难：难簿上的每一难各在哪一回、原文怎么写、那一回谁落了难。难次与回次分开计数：
   一回可以记好几难，也可以一难不记。 */

VIEWS.trials = {
  label: '八十一难',
  render(root) {
    const page = h('div', { class: 'page' });
    root.append(page);
    const list = TRIAL_EVENTS.slice().sort((a, b) => a.a[0] - b.a[0]);
    const perChapter = Array(101).fill(0);
    for (const e of list) perChapter[S[e.s].c]++;
    page.append(pageHead('八十一难', '难簿上要记满八十一难，一难不能少，次序也不能乱——第几难只能接在上一难后面。九难一组，每一难附一句原文；点一难，右边读那一幕。', '难簿'));

    // 那一回谁落了难：被擒、负伤、变虎的段落与这一回有交集
    const fallen = c => {
      const a = chapterStart(c), b = c === 100 ? END : chapterStart(c + 1);
      const out = [];
      for (const p of PILGRIMS) for (const sg of T.status[p]) {
        if (!['被擒', '受伤', '虎身'].includes(sg.v) || sg.b <= a || sg.a >= b) continue;
        if (!out.some(x => x.p === p && x.v === sg.v)) out.push({ p, v: sg.v });
      }
      return out;
    };
    const word = v => v === '受伤' ? '负伤' : v === '虎身' ? '变虎' : '被擒';
    const busiest = Math.max(...perChapter);
    let gap = 0, run = 0, gapEnd = 0;
    for (let c = 1; c <= 100; c++) { run = perChapter[c] ? 0 : run + 1; if (run > gap) { gap = run; gapEnd = c; } }
    page.append(tiles([
      [81, '难'], [`${new Set(list.map(e => S[e.s].c)).size} 回`, '回里记了难'],
      [busiest, `难记在同一回（第${perChapter.indexOf(busiest)}回）`], [`${gap} 回`, `最长的空档（第${gapEnd - gap + 1}–${gapEnd}回）`],
    ]));

    const nines = h('div', { class: 'nines' }, Array.from({ length: 9 }, (_, g) => h('div', { class: 'card nine-card' },
      h('h3', null, h('span', null, `第${cn(g + 1)}九`), h('small', null, `第${cn(g * 9 + 1)}至${cn(g * 9 + 9)}难`)),
      h('ol', null, list.slice(g * 9, g * 9 + 9).map(e => {
        const x = excerpt(e, 34);
        const who = fallen(S[e.s].c);
        const a = h('a', { href: readHref(e.s, e.idx) },
          h('span', { class: cn(e.a[0]).length > 2 ? 'n n3' : 'n' }, cn(e.a[0])),
          h('span', { class: 'nm' }, h('b', null, e.a[1]), h('small', null, `第${S[e.s].c}回`),
            who.length ? h('span', { class: 'who' }, who.map(w => h('span', { title: `${w.p}${word(w.v)}`, class: 'fallen' }, face(w.p, 'sm')))) : null),
          h('span', { class: 'ex' }, markTerm(x.text, x.term)));
        hover(a, () => frag(h('div', { class: 'tip-h' }, `第${cn(e.a[0])}难 · ${e.a[1]}`), h('div', { class: 'tip-s' }, `${sceneName(e.s)} · 〈${S[e.s].ch.title}〉`),
          who.length ? h('div', null, who.map(w => `${w.p}${word(w.v)}`).join('、')) : null, tipQuote(e, 80)));
        return h('li', null, a);
      })))));
    page.append(nines);

    // 累计
    const width = cardWidth(page), H = 240, L = 40, B = 30;
    const x = linear(0, 100, L, width - 14), y = linear(0, 81, H - B, 12);
    const chart = s('svg', { width, height: H, role: 'img', 'aria-label': '累计难数随回次的阶梯线' });
    for (const v of [0, 27, 54, 81]) chart.append(s('line', { class: v ? 'hair' : 'axis', x1: L, x2: width - 14, y1: Math.round(y(v)) + .5, y2: Math.round(y(v)) + .5 }), s('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'num' }, String(v)));
    for (let c = 0; c <= 100; c += 10) chart.append(s('text', { x: x(c), y: H - B + 16, 'text-anchor': 'middle', class: 'num' }, String(c)));
    chart.append(s('text', { x: width - 14, y: H - 4, 'text-anchor': 'end', class: 'kai', style: 'font-size:12px' }, '回'));
    let d = `M${x(0)} ${y(0)}`, acc = 0;
    const cum = [0];
    for (let c = 1; c <= 100; c++) { acc += perChapter[c]; cum.push(acc); d += `L${x(c - 1)} ${y(cum[c - 1])}L${x(c - 1)} ${y(acc)}`; }
    d += `L${x(100)} ${y(81)}`;
    chart.append(s('path', { d: `M${x(0)} ${y(0)}L${x(100)} ${y(81)}`, stroke: 'var(--rule-2)', 'stroke-dasharray': '2 4', fill: 'none' }));
    chart.append(s('path', { d, fill: 'none', stroke: 'var(--zhu)', 'stroke-width': 2 }));
    chart.append(s('text', { x: x(100) - 4, y: y(81) - 6, 'text-anchor': 'end', style: 'fill:var(--ink);font-weight:600' }, '81'));
    const cross = s('line', { y1: 12, y2: H - B, stroke: 'var(--ink)', opacity: 0 });
    const dot = s('circle', { r: 4, fill: 'var(--zhu)', stroke: 'var(--card)', 'stroke-width': 2, opacity: 0 });
    const hit = s('rect', { x: L, y: 0, width: width - L - 14, height: H - B, fill: 'transparent', style: 'cursor:pointer' });
    const chAt = ev => { const r = chart.getBoundingClientRect(); return Math.max(1, Math.min(100, Math.ceil(x.inv(ev.clientX - r.left)))); };
    hit.addEventListener('pointermove', ev => {
      const c = chAt(ev);
      cross.setAttribute('x1', x(c - .5)); cross.setAttribute('x2', x(c - .5)); cross.setAttribute('opacity', .4);
      dot.setAttribute('cx', x(c - .5)); dot.setAttribute('cy', y(cum[c])); dot.setAttribute('opacity', 1);
      const here = list.filter(e => S[e.s].c === c);
      tip.show(ev.clientX, ev.clientY, frag(h('div', { class: 'tip-h' }, `第${c}回 · ${C[c - 1].title}`), h('div', null, '已历 ', h('span', { class: 'tip-v' }, cum[c]), ' 难'),
        here.length ? here.map(e => h('div', { class: 'tip-s' }, `第${cn(e.a[0])}难 ${e.a[1]}`)) : h('div', { class: 'tip-s' }, '这一回没有记难'), h('div', { class: 'tip-s' }, '点一下读这一回')));
    });
    hit.addEventListener('pointerleave', () => { cross.setAttribute('opacity', 0); dot.setAttribute('opacity', 0); tip.hide(); });
    hit.addEventListener('click', ev => {
      const c = chAt(ev);
      const e = list.find(t => S[t.s].c === c);
      openPeek('read', e ? `${c}.${S[e.s].k}` : `${c}.1`, e ? { e: e.idx } : null);
    });
    chart.append(cross, dot, hit);
    page.append(h('div', { class: 'card', style: 'margin-top:18px' }, h('h2', null, '一回一回攒下的难'), h('p', { class: 'sub' }, '阶梯线是每一回结束时已经记下的难数，虚线是平均每回 0.81 难的参照。平台说明连着几回没记难，陡坡说明一回里记了好几难。点任何一回读原文。'), h('div', { style: 'overflow-x:auto' }, chart)));
  },
};
