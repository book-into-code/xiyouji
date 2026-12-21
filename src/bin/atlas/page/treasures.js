/* 法宝谱：六十七件法宝的图鉴。每件从哪一回现世、经过谁的手、最后归了谁，
   都按 Rust 实际执行前后的持有人记账，同一幕里的往返也保留。另有「人宝关系网」：谁和谁之间交接过东西。 */

const TRANSFERS_BY_ITEM = {};
for (const t of D.transfers) (TRANSFERS_BY_ITEM[t.item] || (TRANSFERS_BY_ITEM[t.item] = [])).push(t);
const HOLDERS = (() => {
  const m = new Map();
  for (const t of D.transfers) for (const who of [t.from, t.to]) if (who != null) {
    if (!m.has(who)) m.set(who, new Set());
    m.get(who).add(t.item);
  }
  return m;
})();
const moves = t => TRANSFERS_BY_ITEM[t].length - 1;

function relicCard(t, opts = {}) {
  const end = D.end.owners[t];
  return h('a', { class: 'relic' + (opts.mini ? ' mini' : ''), href: href('treasures', t), 'data-page': opts.page ? '' : null, 'aria-current': String(t === opts.current) },
    opts.mini ? null : h('span', { class: 'moves', title: `易手 ${moves(t)} 次` }, moves(t) ? `${cn(moves(t))}易` : ''),
    itemGlyph(t, opts.mini ? '' : 'lg'),
    h('b', null, t),
    opts.mini ? null : h('small', null, end ? [end in PIDX ? face(end, 'sm') : null, `归${end}`] : '不再记账'));
}

/** 一件法宝身上的规矩，写成白话。 */
function relicNotes(t) {
  const end = D.end.owners[t];
  const notes = [];
  if (D.bells[t]) notes.push(`摇它会${D.bells[t] === '烟火飞沙' ? '涌出烟火飞沙' : '只是空响'}；天书会核对摇铃的人是不是正拿着它、响声对不对。`);
  if (t === '紫金红葫芦' || t === '羊脂玉净瓶') notes.push('叫一声名字，谁应声就把谁收进去——用化名也逃不掉。');
  if (['金箍棒', '六般神兵', '火部器械', '金丹砂'].includes(t)) notes.push('会被金刚琢一下套走。');
  if (t === '金刚琢') notes.push('只有在独角兕手里，才能套走别人的兵器。');
  if (t === '紧箍') notes.push('悟空成佛后自己脱落，从此不再记账，也不能再戴回去。');
  if (t === '紫金钵盂') notes.push('取有字真经时，它得在阿傩、伽叶手里。');
  if (t === '通关文牒') notes.push('真经传入东土时，它得在唐太宗手里。');
  const closing = D.closing.find(([item]) => item === t);
  if (closing) notes.push(`合卷时它应当归${closing[1]}——${end === closing[1] ? '最后确实如此。' : `最后却在${end || '无人'}处。`}`);
  return notes;
}

/** 一件法宝的来历，写成一段话。 */
function relicStory(t) {
  const list = TRANSFERS_BY_ITEM[t];
  const first = E[list[0].e], end = D.end.owners[t];
  const holders = new Set(list.map(x => x.to).filter(Boolean));
  const n = moves(t);
  return [
    sceneLink(first.s), ` 现世，归${list[0].to}所有。`,
    n ? `此后${cn(n)}度易手，先后经过${cn(holders.size)}位主人。` : '此后一直没有换过主人。',
    end ? `合卷时在${end}手里。` : '后来不再记账。',
  ];
}

function holderGantt(t, width) {
  const segs = T.owner[t];
  const holders = [];
  for (const sg of segs) if (!holders.includes(sg.v)) holders.push(sg.v);
  const uses = (T.refs[t] || []).filter(i => !['得宝', '易手', '套走', '箍落'].includes(E[i].k));
  // 只画有事发生的那段：从入册到最后一笔交接或查验，前后各留一回；一直持有到书末的画成出界的箭头
  const moments = [...TRANSFERS_BY_ITEM[t].map(x => E[x.e].pos), ...uses.map(i => E[i].pos)];
  const first = Math.min(...moments), last = Math.max(...moments);
  const c0 = Math.max(1, S[Math.floor(first)].c - 1), c1 = Math.min(100, S[Math.floor(last)].c + 1);
  const a = chapterStart(c0), b = c1 === 100 ? END : chapterStart(c1 + 1);
  const LW = 110, RH = 24;
  const x = linear(a, b, LW, width - 12);
  const height = holders.length * RH + 34;
  const svg = s('svg', { width, height, role: 'img', 'aria-label': `${t}的持有人时间线` });
  const span = c1 - c0 + 1, every = span <= 12 ? 1 : span <= 30 ? 2 : span <= 60 ? 5 : 10;
  for (let c = c0; c <= c1; c++) {
    if (c % every && c !== c0) continue;
    const xx = Math.round(x(chapterStart(c))) + .5;
    svg.append(s('line', { class: 'hair', x1: xx, x2: xx, y1: 0, y2: holders.length * RH }), s('text', { x: xx, y: holders.length * RH + 16, 'text-anchor': 'middle', class: 'num' }, `${c}`));
  }
  svg.append(s('text', { x: width - 12, y: holders.length * RH + 30, 'text-anchor': 'end', style: 'font-size:10.5px' }, '回'));
  holders.forEach((who, r) => {
    const y = r * RH;
    const label = s('text', { x: LW - 10, y: y + RH / 2 + 4, 'text-anchor': 'end', style: 'fill:var(--ink)' }, who.length > 7 ? who.slice(0, 7) + '…' : who);
    svg.append(s('a', { href: who in PIDX ? href('people', who) : href('holder', who) }, s('title', null, who), label));
    svg.append(s('line', { class: 'hair', x1: LW, x2: width - 12, y1: y + RH - .5, y2: y + RH - .5 }));
    for (const sg of segs.filter(sg => sg.v === who)) {
      const x0 = x(sg.a), x1 = x(Math.min(sg.b, b));
      if (sg.b > b) svg.append(s('text', { x: width - 14, y: y + RH / 2 + 4, 'text-anchor': 'end', style: 'font-size:10.5px;fill:var(--ink);paint-order:stroke;stroke:var(--surface);stroke-width:3px' }, sg.b >= END ? `一直到合卷 →` : `至 ${S[Math.floor(sg.b)].c} 回 →`));
      const rect = s('rect', { x: x0, y: y + 5, width: Math.max(3, x1 - x0), height: RH - 10, rx: 3, fill: holderFill(who, r % 2), tabindex: 0 });
      hover(rect, () => frag(h('div', { class: 'tip-h' }, `${who}持有`), h('div', { class: 'tip-s' }, `自 ${sceneName(E[sg.e0].s)}`), h('div', { class: 'tip-s' }, sg.e1 != null ? `至 ${sceneName(E[sg.e1].s)}` : sg.b >= END ? '直到书末' : ''), tipQuote(E[sg.e0]), h('div', { class: 'tip-s' }, '点一下读它到手的那一段')));
      rect.style.cursor = 'pointer';
      rect.addEventListener('click', () => openPeek('read', `${S[E[sg.e0].s].c}.${S[E[sg.e0].s].k}`, { e: sg.e0 }));
      svg.append(rect);
    }
  });
  for (const i of uses) {
    const e = E[i];
    const holderAt = stateAfter(i).owners[t];
    const r = holders.indexOf(holderAt);
    if (r < 0) continue;
    const c = s('circle', { cx: x(e.pos), cy: r * RH + RH / 2, r: 3.2, fill: 'var(--ink)', stroke: 'var(--surface)', 'stroke-width': 1.5, tabindex: 0, style: 'cursor:pointer' });
    hover(c, () => frag(h('div', { class: 'tip-h' }, sceneName(e.s)), say(e), tipQuote(e)));
    c.addEventListener('click', () => openPeek('read', `${S[e.s].c}.${S[e.s].k}`, { e: i }));
    svg.append(c);
  }
  return svg;
}

function chain(t) {
  const list = TRANSFERS_BY_ITEM[t];
  const out = h('div', { class: 'chain' });
  list.forEach((tr, i) => {
    const e = E[tr.e];
    if (i === 0) out.append(h('div', { class: 'station' }, holderChip(tr.to)));
    else {
      const verb = { 易手: '交到', 套走: '被套走', 箍落: '自落', 取经: '交出' }[e.k] || e.k;
      const hop = h('a', { class: 'hop', href: readHref(e.s, e.idx) },
        h('small', null, `第${S[e.s].c}回 ${verb}`), h('div', { class: 'line' }), h('small', null, S[e.s].place));
      hover(hop, () => frag(h('div', { class: 'tip-h' }, sceneName(e.s)), say(e), tipQuote(e), h('div', { class: 'tip-s' }, '点一下读原文')));
      out.append(hop);
      out.append(h('div', { class: 'station' }, tr.to == null ? h('span', { class: 'chip plain', style: 'border-style:dashed' }, '不再记账') : holderChip(tr.to)));
    }
  });
  return out;
}

function holderNetwork(width, focus) {
  const linked = new Set();
  for (const t of D.transfers) if (t.from != null && t.to != null) { linked.add(t.from); linked.add(t.to); }
  const nodes = [...HOLDERS.keys()].filter(n => linked.has(n)).map(name => ({ name, items: HOLDERS.get(name).size }));
  const idx = Object.fromEntries(nodes.map((n, i) => [n.name, i]));
  const pairs = new Map();
  for (const t of D.transfers) if (t.from != null && t.to != null) {
    const key = [t.from, t.to].sort().join('\u0000');
    if (!pairs.has(key)) pairs.set(key, { a: idx[t.from], b: idx[t.to], n: 0, items: new Set() });
    const p = pairs.get(key); p.n++; p.items.add(t.item);
  }
  const links = [...pairs.values()];
  const height = 600, cx = width / 2, cy = height / 2;
  // 确定性的 Fruchterman–Reingold 布局：同一份数据每次画出同一张图，最后整体缩放进画布
  nodes.forEach((n, i) => { const a = i * 2.39996; const r = 12 * Math.sqrt(i + 1); n.x = cx + Math.cos(a) * r; n.y = cy + Math.sin(a) * r; });
  const k = Math.sqrt(width * height / nodes.length) * .8;
  for (let it = 0; it < 500; it++) {
    const temp = 80 * (1 - it / 500) + .5;
    for (const n of nodes) { n.dx = 0; n.dy = 0; }
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const A = nodes[i], B = nodes[j];
      const dx = A.x - B.x, dy = A.y - B.y, d = Math.max(1, Math.hypot(dx, dy));
      if (d > k * 2.5) continue;
      const f = k * k / d / d;
      A.dx += dx * f; A.dy += dy * f; B.dx -= dx * f; B.dy -= dy * f;
    }
    for (const l of links) {
      const A = nodes[l.a], B = nodes[l.b];
      const dx = A.x - B.x, dy = A.y - B.y, d = Math.max(1, Math.hypot(dx, dy));
      const f = d / k * (1 + Math.log2(l.n) * .5);
      A.dx -= dx * f; A.dy -= dy * f; B.dx += dx * f; B.dy += dy * f;
    }
    for (const n of nodes) {
      n.dx += (cx - n.x) * .03; n.dy += (cy - n.y) * .045;
      const d = Math.max(.01, Math.hypot(n.dx, n.dy));
      n.x += n.dx / d * Math.min(d, temp); n.y += n.dy / d * Math.min(d, temp);
    }
  }
  const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
  const fitX = linear(Math.min(...xs), Math.max(...xs), 60, width - 60), fitY = linear(Math.min(...ys), Math.max(...ys), 36, height - 28);
  for (const n of nodes) { n.x = fitX(n.x); n.y = fitY(n.y); }
  const svg = s('svg', { width, height, role: 'img', 'aria-label': '宝物持有人网络' });
  const near = focus != null ? new Set(links.filter(l => l.a === idx[focus] || l.b === idx[focus]).flatMap(l => [l.a, l.b])) : null;
  for (const l of links) {
    const A = nodes[l.a], B = nodes[l.b];
    const on = near && (l.a === idx[focus] || l.b === idx[focus]);
    const line = s('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, stroke: on ? 'var(--ink)' : 'var(--axis)', 'stroke-width': Math.min(5, .8 + l.n * .5), opacity: near && !on ? .25 : .9 });
    const hit = s('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, stroke: 'transparent', 'stroke-width': 10 });
    hover(hit, () => frag(h('div', { class: 'tip-h' }, `${A.name} ⇄ ${B.name}`), h('div', null, h('span', { class: 'tip-v' }, `${l.n} 次`), ' 交接'), h('div', { class: 'tip-s' }, [...l.items].join('、'))));
    svg.append(line, hit);
  }
  for (const n of nodes) {
    const r = 4 + Math.sqrt(n.items) * 3;
    const dim = near && !near.has(idx[n.name]);
    const g = s('a', { href: n.name in PIDX ? href('people', n.name) : href('holder', n.name) },
      s('circle', { cx: n.x, cy: n.y, r, fill: holderFill(n.name, false), stroke: n.name === focus ? 'var(--ink)' : 'var(--surface)', 'stroke-width': n.name === focus ? 2.5 : 1.5, opacity: dim ? .35 : 1 }));
    if (n.items >= 3 || n.name in PIDX || n.name === focus || (near && near.has(idx[n.name])))
      g.append(s('text', { x: n.x, y: n.y - r - 4, 'text-anchor': 'middle', style: `fill:var(--ink);font-size:11px;paint-order:stroke;stroke:var(--surface);stroke-width:3px;opacity:${dim ? .4 : 1}` }, n.name));
    hover(g, () => frag(h('div', { class: 'tip-h' }, n.name), h('div', null, h('span', { class: 'tip-v' }, `${n.items} 件`), ' 经手'), h('div', { class: 'tip-s' }, [...HOLDERS.get(n.name)].join('、'))));
    svg.append(g);
  }
  return svg;
}

VIEWS.treasures = {
  label: '法宝',
  render(root, arg, q) {
    const holder = q.get('holder');
    const mode = q.get('view') === 'net' ? 'net' : 'item';
    const t = TREASURE_IDX[arg] != null && T.owner[arg] ? arg : null;
    const page = h('div', { class: 'page' });
    root.append(page);
    const width = cardWidth(page);
    const tabs = h('div', { class: 'seg' },
      h('a', { href: href('treasures'), 'aria-current': String(mode === 'item' && !t && !holder) }, '图鉴'),
      h('a', { href: href('treasures', '', { view: 'net' }), 'aria-current': String(mode === 'net') }, '人宝关系网'));
    page.append(pageHead('法宝谱', `${T.order.length} 件法宝、${D.transfers.length} 次现世与交接、${HOLDERS.size} 位主人。宝贝换手时，天书要核对交出的人确实拿着它；祭起、摇铃、呼名之前，也要核对它在谁手里。`, '图鉴', tabs));

    if (mode === 'net') {
      page.append(h('div', { class: 'card' }, h('h2', null, '人宝关系网'),
        h('p', { class: 'sub' }, '圆点是经手过宝贝的人，越大经手越多；连线是两人之间交接过东西，越粗交接越多。悬停看交接了什么，点一个人在右边看他经手的宝贝。'),
        legend([[h('span', { class: 'dot', style: 'background:var(--p1)' }), '取经人用各自的颜色'], [h('span', { class: 'dot', style: 'background:var(--n0)' }), '其余的人']]),
        h('div', { style: 'overflow-x:auto;margin-top:8px' }, holderNetwork(width, holder)),
        (() => {
          const linked = new Set(D.transfers.filter(x => x.from != null && x.to != null).flatMap(x => [x.from, x.to]));
          const alone = [...HOLDERS.keys()].filter(n => !linked.has(n));
          return alone.length ? h('p', { class: 'small muted', style: 'margin:8px 0 0' }, `宝贝一直在自己手里、从没交接过的（${alone.length}）：`, alone.map(n => [holderChip(n), ' '])) : null;
        })()));
      return;
    }

    if (holder) {
      const items = [...(HOLDERS.get(holder) || [])];
      page.append(h('div', { class: 'card' },
        h('div', { class: 'card-h' }, h('h2', null, `${holder}经手的法宝`), h('a', { class: 'small', href: href('treasures', '', { holder, view: 'net' }), 'data-page': '' }, '在关系网里看 →')),
        h('div', { class: 'codex', style: 'margin-top:12px' }, items.map(it => {
          const segs = T.owner[it].filter(sg => sg.v === holder);
          const card = relicCard(it);
          card.append(h('small', { class: 'faint' }, segs.length ? segs.map(sg => `第${S[E[sg.e0].s].c}回${sg.e1 != null ? `–${S[E[sg.e1].s].c}回` : '起'}`).join('、') : '只是经手'));
          return card;
        }))));
      return;
    }

    if (!t) {
      // 图鉴
      const input = h('input', { type: 'search', placeholder: '找一件宝贝，或一个人', 'aria-label': '筛选法宝' });
      let order = loadSetting('localStorage', 'atlas.tsort') || 'first';
      let who = null;
      const grid = h('div', { class: 'codex' });
      const count = h('span', { class: 'small muted' });
      const whoBtns = PILGRIMS.map(p => h('button', { type: 'button', title: `${p}拿过的`, 'aria-pressed': 'true', onclick: () => { who = who === p ? null : p; fill(); } }, face(p)));
      const sortSeg = h('div', { class: 'seg' }, [['first', '按现世先后'], ['moves', '按易手多少']].map(([k, label]) => h('button', { type: 'button', 'aria-pressed': String(order === k), onclick: () => { order = k; saveSetting('localStorage', 'atlas.tsort', k); fill(); } }, label)));
      function fill() {
        const qq = input.value.trim();
        let list = T.order.slice();
        if (order === 'moves') list.sort((a, b) => moves(b) - moves(a));
        if (who) list = list.filter(x => HOLDERS.get(who)?.has(x));
        if (qq) list = list.filter(x => x.includes(qq) || TRANSFERS_BY_ITEM[x].some(y => (y.from || '').includes(qq) || (y.to || '').includes(qq)));
        whoBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(!who || who === PILGRIMS[i])));
        for (const b of sortSeg.children) b.setAttribute('aria-pressed', String(b.textContent.includes(order === 'first' ? '先后' : '多少')));
        count.textContent = `${list.length} 件`;
        grid.replaceChildren(...list.map(x => relicCard(x)));
      }
      input.addEventListener('input', fill);
      page.append(h('div', { class: 'filters' }, input, h('div', { class: 'who-filter' }, h('span', { class: 'small muted' }, '谁拿过：'), whoBtns), sortSeg, count, h('span', { class: 'small faint' }, '点一件宝贝，右边看它的来历和原文')), grid);
      fill();
      return;
    }

    // 单件
    const list = TRANSFERS_BY_ITEM[t];
    const holders = new Set(list.map(x => x.to).filter(Boolean));
    const end = D.end.owners[t];
    const notes = relicNotes(t);
    page.append(
      h('div', { class: 'card' },
        h('div', { class: 'relic-head' },
          itemGlyph(t, 'xl'),
          h('div', null, h('h2', null, t), h('p', { class: 'story' }, relicStory(t)),
            notes.length ? h('ul', { class: 'small', style: 'margin:8px 0 0;padding-left:1.2em;font-family:var(--kai);font-size:14.5px' }, notes.map(n => h('li', null, n))) : null),
          h('dl', null, [[moves(t), '次易手'], [holders.size, '位主人'], [(T.refs[t] || []).length, '笔天书']].map(([v, l]) =>
            h('div', null, h('dd', null, v), h('dt', null, l)))))),
      h('div', { class: 'card' }, h('h2', null, '一路经过谁的手'), h('p', { class: 'sub' }, '按发生的先后。同一幕里来回交接，也一笔一笔列出来。'), chain(t)),
      h('div', { class: 'card' }, h('h2', null, '在谁手里，多久'),
        h('p', { class: 'sub' }, '每行一位主人，条带是拿着它的时段；黑点是祭起、摇铃、挥扇、呼名这些要核对它在谁手里的时刻。'),
        h('div', { style: 'overflow-x:auto' }, holderGantt(t, width))),
      h('div', { class: 'card' }, h('h2', null, '相关情节'),
        h('p', { class: 'sub' }, '天书里写到它的，以及规矩里暗中要核对它的（比如打人参果要有金击子、念紧箍咒要悟空戴着紧箍）。每条附一句原文，点开在右边读整幕。'),
        h('ol', { class: 'life', style: 'margin-top:12px' }, (T.refs[t] || []).map(i => storyItem(E[i], { len: 40 })))),
      h('div', { class: 'ornament' }, '其他法宝'),
      h('div', { class: 'strip' }, T.order.map(x => relicCard(x, { mini: true, current: t, page: true }))));
    requestAnimationFrame(() => { const cur = page.querySelector('.strip [aria-current="true"]'); if (cur) cur.scrollIntoView({ inline: 'center', block: 'nearest' }); window.scrollTo(0, 0); });
  },
};

