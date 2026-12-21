/* 人物志（首页）：五位取经人的列传。遭遇——被擒、负伤、离队、变虎——一次一张卡，配原文与难簿；
   再往下是神通、行囊、修行之路（Status::permits 允许的全部转变，实线是书里真走过的）、全书行迹与生平。 */

/* ───── 遭遇：处境时间线上的每一段被擒、负伤、离队、变虎 ───── */
const TROUBLES = [['被擒', '被擒', '擒'], ['受伤', '负伤', '伤'], ['离队', '离队', '离'], ['虎身', '变虎', '虎']];
const TRIAL_EVENTS = E.filter(e => e.k === '历难');
const EPISODES = new Map();
/** 某人某种处境的每一段：起止位置、进入与离开的那一笔。 */
function episodes(p, v) {
  const key = p + v;
  if (EPISODES.has(key)) return EPISODES.get(key);
  const segs = T.status[p], out = [];
  segs.forEach((sg, i) => {
    if (sg.v !== v) return;
    const next = segs[i + 1];
    out.push({ a: sg.a, b: sg.b, start: E[sg.e0], end: next && next.e0 != null ? E[next.e0] : null });
  });
  EPISODES.set(key, out);
  return out;
}
/** 这一段遭遇在难簿上记作哪一难，同时还有谁也落在同样的处境里。 */
function episodeContext(p, v, ep) {
  const c0 = S[ep.start.s].c, c1 = ep.end ? S[ep.end.s].c : 100;
  const trial = TRIAL_EVENTS.find(e => e.pos >= ep.a && e.pos <= ep.b)
    || TRIAL_EVENTS.find(e => S[e.s].c >= c0 && S[e.s].c <= c1)
    || TRIAL_EVENTS.find(e => Math.abs(S[e.s].c - c0) <= 1);
  const mates = PILGRIMS.filter(q => q !== p && T.status[q].some(sg => sg.v === v && sg.a < ep.b && sg.b > ep.a));
  return { trial, mates };
}
function episodeCard(p, v, ep, i, compact) {
  const word = TROUBLES.find(x => x[0] === v)[1];
  const { trial, mates } = episodeContext(p, v, ep);
  const s0 = S[ep.start.s], s1 = ep.end ? S[ep.end.s] : null;
  const L = statusLook(v);
  const fill = L.fill === 'none' ? 'var(--card-3)' : L.fill;
  return h('li', { class: 'ep' },
    h('span', { class: 'ep-seal', style: `--c:${fill};--ci:${L.fill === 'none' ? 'var(--ink)' : L.ink}`, 'aria-hidden': 'true' }, cn(i + 1)),
    h('div', { class: 'ep-main' },
      h('div', { class: 'ep-title' },
        h('a', { href: readHref(ep.start.s, ep.start.idx), title: '读这一段原文' }, `第${s0.c}回 · ${s0.place}`),
        compact ? null : h('span', { class: 'ep-ch' }, `〈${s0.ch.title}〉`),
        trial ? h('a', { class: 'ep-trial', href: readHref(trial.s, trial.idx), title: '难簿上的这一难' }, `第${cn(trial.a[0])}难 · ${trial.a[1]}`) : null),
      quote(ep.start, compact ? 46 : 78),
      h('div', { class: 'ep-foot' },
        ep.end
          ? [h('a', { href: readHref(ep.end.s, ep.end.idx), title: '读他怎么脱身' }, '→ ', s1.c === s0.c ? '同一回里' : `第${s1.c}回`, '，', sayText(ep.end).replace(p, '').trim()),
            h('span', { class: 'faint' }, ep.end.s === ep.start.s ? ' · 就在同一幕' : ` · 隔了 ${ep.end.s - ep.start.s} 幕`)]
          : h('span', null, '直到书末'),
        mates.length ? h('span', { class: 'ep-mates', title: `同时${word}的还有${mates.join('、')}` }, `同时${word}：`, mates.map(q => face(q, 'sm'))) : null)));
}


/** 走过的转变及其次数，取自身份时间线相邻两段。 */
function walked(p) {
  const counts = new Map(), first = new Map();
  const segs = T.status[p];
  segs.forEach((sg, i) => {
    if (!first.has(sg.v)) first.set(sg.v, sg.e0 == null ? null : E[sg.e0].s);
    if (i) { const key = segs[i - 1].v + '→' + sg.v; counts.set(key, (counts.get(key) || 0) + 1); }
  });
  return { counts, first };
}

function fsm(p, width) {
  const legal = D.transitions[p].map(([a, b]) => ({ a, b, rule: 'permits' }));
  legal.push({ a: '同行', b: '正果', rule: '授职' });
  const nodes = new Set(['未现']);
  legal.forEach(e => { nodes.add(e.a); nodes.add(e.b); });
  const layer = new Map([['未现', 0]]);
  const queue = ['未现'];
  while (queue.length) {
    const v = queue.shift();
    for (const e of legal) if (e.a === v && e.rule === 'permits' && !layer.has(e.b)) { layer.set(e.b, layer.get(v) + 1); queue.push(e.b); }
  }
  layer.set('正果', layer.get('同行') + 2);
  const cols = new Map();
  for (const n of nodes) { const l = layer.get(n); if (!cols.has(l)) cols.set(l, []); cols.get(l).push(n); }
  const nCols = Math.max(...layer.values()) + 1;
  const NW = 78, NH = 30;
  const maxRows = Math.max(...[...cols.values()].map(c => c.length));
  const height = Math.max(220, maxRows * 62 + 130);
  const gap = Math.min(150, (width - 40 - NW) / Math.max(1, nCols - 1));
  const pos = new Map();
  for (const [l, list] of cols) {
    list.forEach((n, i) => {
      const cy = height / 2 + (i - (list.length - 1) / 2) * 62 + 24;
      pos.set(n, { x: 20 + l * gap, y: cy - NH / 2 });
    });
  }
  const { counts, first } = walked(p);
  const svg = s('svg', { width, height, class: 'fsm', role: 'img', 'aria-label': `${p}的转变规则图` });
  svg.append(s('defs', null,
    s('marker', { id: `arr-${PIDX[p]}`, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, s('path', { d: 'M0 0L10 5L0 10z', fill: 'var(--ink)' })),
    s('marker', { id: `arr-${PIDX[p]}-d`, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, s('path', { d: 'M0 0L10 5L0 10z', fill: 'var(--ink-3)' }))));
  const edges = s('g'), labels = s('g');
  for (const e of legal) {
    const A = pos.get(e.a), B = pos.get(e.b);
    const n = counts.get(e.a + '→' + e.b) || 0;
    const la = layer.get(e.a), lb = layer.get(e.b);
    const mutual = legal.some(o => o.a === e.b && o.b === e.a);
    let d, lx, ly, anchor = 'middle';
    if (e.rule === '授职') {
      const between = [...pos.entries()].filter(([n]) => layer.get(n) > la && layer.get(n) < lb).map(([, P]) => P.y);
      const peak = Math.min(A.y, ...between) - 28;
      // 从源框右上角出发、落在目标框左上角，避开两框上方的「始于」注记
      const x1 = A.x + NW - 6, y1 = A.y, x2 = B.x + 6, y2 = B.y - 2;
      const top = y1 - (y1 - peak) / .75;
      d = `M${x1} ${y1}C${x1} ${top} ${x2} ${top} ${x2} ${y2}`;
      lx = (x1 + x2) / 2; ly = peak - 5;
    } else if (lb > la) {
      const off = mutual ? -7 : 0;
      const x1 = A.x + NW, y1 = A.y + NH / 2 + off, x2 = B.x - 2, y2 = B.y + NH / 2 + off;
      const mx = (x1 + x2) / 2;
      d = `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
      // 注记贴在箭头末端、远离曲线的一侧：目标在下方时放到回程线下面，否则放在上面
      lx = x2 - 6; anchor = 'end';
      ly = B.y > A.y ? y2 + (mutual ? 14 : 0) + 13 : y2 - 5;
    } else if (la - lb === 1 && mutual) {
      const x1 = A.x, y1 = A.y + NH / 2 + 7, x2 = B.x + NW + 2, y2 = B.y + NH / 2 + 7;
      const mx = (x1 + x2) / 2;
      d = `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
      lx = x1 + (x2 - x1) * .3; ly = y1 + (y2 - y1) * .3 + 13;
    } else {
      // 回到更早一层的边从框下绕过去；源框正下方还有别的框时，先从左侧下到两列之间的空隙再绕
      const below = [...pos.entries()].filter(([o, P]) => o !== e.a && layer.get(o) === la && P.y > A.y).map(([, P]) => P.y + NH);
      const x2 = B.x + NW / 2, y2 = B.y + NH + 2;
      const floor = Math.max(A.y + NH, y2, ...below);
      const dip = floor + 28 + Math.abs(A.x - B.x) * .06;
      if (below.length) {
        const x0 = A.x, y0 = A.y + NH / 2 + 7, gx = A.x - (gap - NW) / 2;
        d = `M${x0} ${y0}C${x0 - 14} ${y0} ${gx} ${y0 + 4} ${gx} ${y0 + 20}L${gx} ${dip - 22}C${gx} ${dip} ${x2} ${dip} ${x2} ${y2}`;
        lx = (gx + x2) / 2; ly = dip - 4;
      } else {
        const x1 = A.x + NW / 2, y1 = A.y + NH;
        d = `M${x1} ${y1}C${x1} ${dip} ${x2} ${dip} ${x2} ${y2}`;
        lx = (x1 + x2) / 2; ly = dip - 4;
      }
    }
    const used = n > 0;
    const path = s('path', {
      d, fill: 'none', stroke: used ? 'var(--ink)' : 'var(--ink-3)', 'stroke-width': used ? Math.min(4, 1.2 + Math.log2(n + 1) * .7) : 1,
      'stroke-dasharray': used ? null : '3 3', 'marker-end': `url(#arr-${PIDX[p]}${used ? '' : '-d'})`, opacity: used ? .85 : .7,
    });
    const hit = s('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 12, tabindex: 0 });
    hover(hit, () => frag(h('div', { class: 'tip-h' }, `${e.a} → ${e.b}`),
      h('div', { class: 'tip-s' }, e.rule === '授职' ? '由 授职(…) 进入，不经 转身' : '转身 规则允许'),
      h('div', null, used ? h('span', null, h('span', { class: 'tip-v' }, `${n} 次`), ' 书中走过') : '书中从未走过')));
    edges.append(path, hit);
    const backN = mutual ? counts.get(e.b + '→' + e.a) || 0 : 0;
    const text = e.rule === '授职' ? `授职 ×${n}` : !mutual ? `×${n}` : lb > la ? (n === backN ? `×${n}` : `×${n} / 回 ×${backN}`) : null;
    if (used && text) labels.append(s('text', { x: lx, y: ly, 'text-anchor': anchor, class: 'num', style: 'font-size:10.5px;fill:var(--ink);paint-order:stroke;stroke:var(--surface);stroke-width:3px' }, text));
  }
  svg.append(edges);
  for (const [n, P] of pos) {
    const L = statusLook(n);
    const seen = first.has(n) || n === '未现';
    const g = s('g', { tabindex: 0 });
    g.append(s('rect', {
      x: P.x, y: P.y, width: NW, height: NH, rx: 6,
      fill: seen && !L.dashed && L.fill !== 'none' ? L.fill : 'var(--surface)',
      stroke: seen ? (L.dashed || L.fill === 'none' ? 'var(--ink-2)' : 'none') : 'var(--ink-3)',
      'stroke-dasharray': !seen || L.dashed ? '4 3' : null,
    }));
    g.append(s('text', { x: P.x + NW / 2, y: P.y + NH / 2 + 4.5, 'text-anchor': 'middle', class: 'node', style: `fill:${seen && L.fill !== 'none' && !L.dashed ? L.ink : 'var(--ink)'}` }, n));
    const f = first.get(n);
    if (f != null) g.append(s('text', { x: P.x + NW / 2, y: P.y - 5, 'text-anchor': 'middle', class: 'when' }, `始于 ${S[f].c} 回`));
    hover(g, () => frag(h('div', { class: 'tip-h' }, n), h('div', { class: 'tip-s' }, f != null ? `首次进入：${sceneName(f)}` : n === '未现' ? '开卷时的处境' : '规则允许，书中未到')));
    svg.append(g);
  }
  svg.append(labels);
  return svg;
}

/** 以全书为横轴的多行时间线。rows: [{label, h, draw(g, x, y, h)}] */
function timeline(rows, width, opts = {}) {
  const LW = opts.labelW || 92, pad = 10;
  const x = linear(0, END, LW, width - pad);
  let y = 6;
  const svg = s('svg', { width, height: 10, role: 'img', 'aria-label': opts.label || '全书时间线' });
  for (let c = 10; c <= 100; c += 10) {
    const xx = Math.round(x(chapterStart(c))) + .5;
    svg.append(s('line', { class: 'hair', x1: xx, x2: xx, y1: 0, y2: 4000 }));
  }
  for (const r of rows) {
    if (r.section) {
      svg.append(s('text', { x: 0, y: y + 14, class: 'serif', style: 'font-weight:600;font-size:12px;fill:var(--ink)' }, r.section));
      y += 20; continue;
    }
    svg.append(s('text', { x: LW - 8, y: y + r.h / 2 + 4, 'text-anchor': 'end', style: 'fill:var(--ink)' }, r.label));
    const g = s('g');
    r.draw(g, x, y, r.h);
    svg.append(g);
    y += r.h;
  }
  const axis = s('g');
  chapterAxis(axis, x, y + 2);
  svg.append(axis);
  svg.setAttribute('height', y + 24);
  return svg;
}
function segRect(g, x, a, b, y, hh, fill, extra = {}) {
  const x0 = x(a), x1 = x(b), w = x1 - x0, inset = w > 3 ? .75 : 0;
  const r = s('rect', { x: x0 + inset, y, width: Math.max(1.5, w - inset * 2), height: hh, rx: 2, fill, ...extra });
  g.append(r);
  return r;
}

VIEWS.people = {
  label: '人物',
  render(root, arg, q) {
    const p = PIDX[arg] != null ? arg : '悟空';
    const page = h('div', { class: 'page' });
    root.append(page);
    const end = D.end;
    const segs = T.status[p];
    const held = D.enums.Treasure.filter(t => (T.owner[t] || []).some(sg => sg.v === p));
    const arts = end.arts[p] || [];
    const casts = T.arts[p].filter(m => !m.learn).length;
    const path = [];
    for (const sg of segs) if (!['未现', '被擒', '受伤', '虎身', '离队'].includes(sg.v) && !path.includes(sg.v)) path.push(sg.v);
    const joined = segs.find(sg => sg.v === '同行');

    page.append(pageHead('人物', '五位取经人，一人一本账：一路被擒几回、负伤几回、离队几回，学了哪些神通，背过哪些宝贝。点任何名字、任何一回，右边都会展开那一段原文，这一页原地不动。', '列传'));
    page.append(h('nav', { class: 'cast', 'aria-label': '取经人' }, PILGRIMS.map(x => {
      const n = v => episodes(x, v).length;
      const tally = TROUBLES.filter(([v]) => n(v)).map(([v, , g]) => `${g} ${n(v)}`).join(' · ');
      return h('a', { class: 'cast-card', href: href('people', x), 'data-page': '', 'aria-current': x === p ? 'page' : null, style: `--c:${pc(x)}` },
        face(x, 'lg'), h('b', null, x), h('small', null, D.end.ranks[x]), h('span', { class: 'tally' }, tally || '一路无事'));
    })));

    // 遭遇
    const kinds = TROUBLES.filter(([v]) => episodes(p, v).length);
    let cur = kinds.some(([v]) => v === q.get('t')) ? q.get('t') : kinds.length ? kinds[0][0] : null;
    const list = h('ol', { class: 'ep-list' });
    const seg = h('div', { class: 'seg', role: 'tablist' });
    const statBtns = [];
    function show(v, scroll) {
      cur = v;
      replace('people', p, v ? { t: v } : null);
      for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.v === v));
      for (const b of statBtns) b.setAttribute('aria-pressed', String(b.dataset.v === v));
      list.replaceChildren(...(v ? episodes(p, v).map((ep, i) => episodeCard(p, v, ep, i, false)) : []));
      if (scroll) trouble.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    seg.append(...kinds.map(([v, word]) => h('button', { type: 'button', 'data-v': v, onclick: () => show(v) }, `${word} ${episodes(p, v).length}`)));
    const trouble = h('div', { class: 'card trouble' },
      h('div', { class: 'card-h' }, h('h2', null, '遭遇'), seg),
      h('p', { class: 'sub' }, kinds.length ? '一张卡是一回落难：在哪一回、难簿上记作第几难、原文怎么写、后来怎么脱身。点地点或引文，右边读整幕。' : `${p}一路没有被擒、负伤或离队。`),
      list);

    const stat = (v, word) => {
      const n = episodes(p, v).length;
      const b = h('button', { type: 'button', class: 'stat', 'data-v': v, disabled: !n, onclick: () => show(v, true) }, h('b', null, n), h('span', null, `次${word}`));
      statBtns.push(b);
      return b;
    };
    const side = h('div', { class: 'card sheet-side' },
      face(p, 'xl'),
      h('h2', null, p),
      h('div', { class: 'rank' }, end.ranks[p] || ''),
      h('p', { class: 'path' }, path.join(' → ')),
      h('div', { class: 'stats' },
        stat('被擒', '被擒'), stat('受伤', '负伤'), stat('离队', '离队'),
        h('a', { class: 'stat', href: '#skills', 'data-page': '', onclick: ev => { ev.preventDefault(); page.querySelector('#skills').scrollIntoView({ behavior: 'smooth' }); } }, h('b', null, arts.length), h('span', null, '门神通')),
        h('div', { class: 'stat' }, h('b', null, casts), h('span', null, '次施法')),
        h('a', { class: 'stat', href: '#bag', 'data-page': '', onclick: ev => { ev.preventDefault(); page.querySelector('#bag').scrollIntoView({ behavior: 'smooth' }); } }, h('b', null, held.length), h('span', null, '件法宝'))),
      h('p', { class: 'small muted', style: 'margin:14px 0 0' },
        joined ? `第${S[Math.floor(joined.a)].c}回入伙` : '', joined ? ' · ' : '', `书中 ${E.filter(e => personRefs(e).has(p)).length} 笔天书与他有关`));
    page.append(h('div', { class: 'sheet' }, side, trouble));
    show(cur);

    // 神通与行囊
    const myArts = [...new Set(T.arts[p].map(m => m.art))].sort((a, b) => ART_IDX[a] - ART_IDX[b]);
    const skills = h('div', { class: 'skills' }, myArts.map(a => {
      const marks = T.arts[p].filter(m => m.art === a);
      const learn = marks.find(m => m.learn);
      const uses = marks.length - (learn ? 1 : 0);
      const el = h('a', { class: 'skill', href: href('art', a), style: `--c:${pc(p)}` },
        h('span', { class: 'rune' }, ART_GLYPH[a] || a[0]),
        h('div', null, h('b', null, a), h('small', null, learn ? `第${S[E[learn.e].s].c}回学会` : '书中未写何时学会'),
          h('div', { class: 'pips' }, Array.from({ length: Math.min(uses, 24) }, () => h('i')), uses > 24 ? h('i', { class: 'more' }, `+${uses - 24}`) : null)));
      hover(el, () => frag(h('div', { class: 'tip-h' }, `${p} · ${a}`), h('div', { class: 'tip-s' }, learn ? `学会于${sceneName(E[learn.e].s)}` : ''), h('div', null, h('span', { class: 'tip-v' }, uses), ' 次施展'), learn ? tipQuote(E[learn.e]) : null));
      return el;
    }));
    const bag = h('div', { class: 'bag-grid' }, held.map(t => {
      const mine = T.owner[t].filter(sg => sg.v === p);
      const first = S[E[mine[0].e0].s].c, last = mine.at(-1);
      const tail = last.e1 == null ? '合卷仍在身边' : `第${S[E[last.e1].s].c}回交出`;
      return hover(h('a', { class: 'bag-slot', href: href('treasures', t) }, itemGlyph(t, 'lg'), h('b', null, t), h('small', null, `第${first}回到手`)),
        () => frag(h('div', { class: 'tip-h' }, t), h('div', { class: 'tip-s' }, `${mine.length} 度到${p}手里 · ${tail}`), tipQuote(E[mine[0].e0])));
    }));
    page.append(h('div', { class: 'grid2', style: 'margin-top:18px' },
      h('div', { class: 'card', id: 'skills' }, h('div', { class: 'card-h' }, h('h2', null, '神通'), h('span', { class: 'small muted' }, '小竖条是施展的次数')), h('div', { style: 'margin-top:10px' }, myArts.length ? skills : h('p', { class: 'muted' }, '书中没有写他学过法术。'))),
      h('div', { class: 'card', id: 'bag' }, h('div', { class: 'card-h' }, h('h2', null, '行囊'), h('span', { class: 'small muted' }, '全书中到过他手里的宝贝')), h('div', { style: 'margin-top:10px' }, held.length ? bag : h('p', { class: 'muted' }, '他手里从没有过宝贝。')))));

    // 修行之路
    const fsmCard = h('div', { class: 'card', style: 'margin-top:18px' },
      h('div', { class: 'card-h' }, h('h2', null, '修行之路'), h('a', { class: 'small', href: href('rust', 'permits'), 'data-page': '' }, '这张图在 Rust 里是 Status::permits →')),
      h('p', { class: 'sub' }, '方框是他可能处于的身份或处境，箭头是规矩允许的每一步。实线是书里真走过的，旁注次数；虚线是规矩允许、书里却没发生的。正果由「授职」直接进入。'));
    page.append(fsmCard);
    const width = cardWidth(page);
    fsmCard.append(h('div', { style: 'overflow-x:auto' }, fsm(p, Math.max(width, 640))));

    // 全书行迹
    const openAt = e => openPeek('read', `${S[e.s].c}.${S[e.s].k}`, { e: e.idx });
    const rows = [{ section: '身份与面貌' }];
    rows.push({
      label: '处境', h: 26, draw(g, x, y, hh) {
        for (const sg of T.status[p]) {
          if (sg.v === '未现') continue;
          const L = statusLook(sg.v);
          const r = segRect(g, x, sg.a, sg.b, y + 3, hh - 6, L.dashed ? 'none' : L.fill, L.dashed ? { stroke: 'var(--ink-3)', 'stroke-dasharray': '3 2' } : {});
          r.setAttribute('tabindex', 0);
          const e0 = sg.e0 != null ? E[sg.e0] : null;
          hover(r, () => frag(h('div', { class: 'tip-h' }, sg.v), h('div', { class: 'tip-s' }, `${sceneName(Math.floor(sg.a))} 起`), sg.b < END ? h('div', { class: 'tip-s' }, `至 ${sceneName(Math.min(END - 1, Math.floor(sg.b)))}`) : null, e0 ? tipQuote(e0) : null, e0 ? h('div', { class: 'tip-s' }, '点一下读原文') : null));
          if (e0) { r.style.cursor = 'pointer'; r.addEventListener('click', () => openAt(e0)); }
          const w = x(sg.b) - x(sg.a);
          if (sg.v !== '同行' && w > sg.v.length * 12 + 6) g.append(s('text', { x: (x(sg.a) + x(sg.b)) / 2, y: y + hh / 2 + 4, 'text-anchor': 'middle', class: 'kai', style: `fill:${L.dashed ? 'var(--ink-2)' : L.ink};pointer-events:none;font-size:12.5px` }, sg.v));
        }
      },
    });
    if (T.faces[p].length) rows.push({
      label: '面貌', h: 22, draw(g, x, y, hh) {
        for (const f of T.faces[p]) {
          const r = segRect(g, x, f.a, f.b, y + 3, hh - 6, 'url(#hatch-p)');
          hover(r, () => frag(h('div', { class: 'tip-h' }, `化作${f.v[1]}模样`), h('div', { class: 'tip-s' }, `${f.v[0]}施法 · ${sceneName(E[f.e0].s)} 至 ${sceneName(E[f.e1].s)}`), tipQuote(E[f.e0])));
          r.style.cursor = 'pointer';
          r.addEventListener('click', () => openAt(E[f.e0]));
          g.append(s('text', { x: x(f.b) + 6, y: y + hh / 2 + 4, class: 'kai', style: 'fill:var(--ink)' }, `化作${f.v[1]} · 第${S[E[f.e0].s].c}回`));
        }
      },
    });
    if (myArts.length) rows.push({ section: '神通（◆ 学会　● 施展）' });
    for (const art of myArts) rows.push({
      label: art, h: 16, draw(g, x, y, hh) {
        const marks = T.arts[p].filter(m => m.art === art);
        const learnedAt = marks.find(m => m.learn);
        if (learnedAt) g.append(s('line', { x1: x(E[learnedAt.e].pos), x2: x(END), y1: y + hh / 2, y2: y + hh / 2, stroke: pc(p), 'stroke-opacity': .35, 'stroke-width': 2 }));
        for (const m of marks) {
          const e = E[m.e], xx = x(e.pos), cy = y + hh / 2;
          const mark = m.learn ? s('path', { d: `M${xx} ${cy - 5}L${xx + 5} ${cy}L${xx} ${cy + 5}L${xx - 5} ${cy}Z`, fill: pc(p), stroke: 'var(--card)', 'stroke-width': 1.5, tabindex: 0 })
            : s('circle', { cx: xx, cy, r: 3, fill: pc(p), stroke: 'var(--card)', 'stroke-width': 1, tabindex: 0 });
          hover(mark, () => frag(h('div', { class: 'tip-h' }, sceneName(e.s)), say(e), tipQuote(e), h('div', { class: 'tip-s' }, '点一下读原文')));
          mark.addEventListener('click', () => openAt(e));
          mark.style.cursor = 'pointer';
          g.append(mark);
        }
      },
    });
    if (held.length) rows.push({ section: '行囊' });
    for (const t of held) rows.push({
      label: t, h: 14, draw(g, x, y, hh) {
        for (const sg of T.owner[t]) {
          if (sg.v !== p) continue;
          const r = segRect(g, x, sg.a, sg.b, y + 3, hh - 6, pc(p));
          hover(r, () => frag(h('div', { class: 'tip-h' }, `${t} 在${p}手里`), h('div', { class: 'tip-s' }, `${sceneName(E[sg.e0].s)} 起`), sg.e1 != null ? h('div', { class: 'tip-s' }, `${sceneName(E[sg.e1].s)} 交出`) : h('div', { class: 'tip-s' }, '直到合卷'), tipQuote(E[sg.e0])));
          r.style.cursor = 'pointer';
          r.addEventListener('click', () => openAt(E[sg.e0]));
        }
      },
    });
    const tlCard = h('div', { class: 'card' }, h('h2', null, '全书行迹'), h('p', { class: 'sub' }, '横轴是全书一百回。悬停看那一段原文，点一下在右边读整幕。'));
    page.append(tlCard);
    const tl = timeline(rows, Math.max(width, 640), { label: `${p}的全书行迹` });
    tl.prepend(s('defs', null, s('pattern', { id: 'hatch-p', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
      s('line', { x1: 0, y1: 0, x2: 0, y2: 5, stroke: pc(p), 'stroke-width': 2 }))));
    tlCard.append(h('div', { style: 'overflow-x:auto' }, tl));

    // 生平
    const life = E.filter(e =>
      (e.k === '转身' && e.a[0] === p) || (e.k === '易容' && e.a[1] === p) || (e.k === '复貌' && e.a[1] === p) ||
      (e.k === '习得' && e.a[0] === p) || (e.k === '授职' && e.a[0] === p) || (e.k === '箍落' && p === '悟空'));
    const big = e => e.k === '授职' || (e.k === '转身' && (e.a[2] === '同行' && e.a[1] === '候经' || ['猴王', '齐天大圣', '山下', '江流儿', '法师', '候经'].includes(e.a[2])));
    page.append(h('div', { class: 'card' },
      h('div', { class: 'card-h' }, h('h2', null, '生平'), h('span', { class: 'small muted' }, `身份变化、学法、变化面貌与受封，共 ${life.length} 件；每件附一句原文`)),
      h('ol', { class: 'life', style: `margin-top:12px;--c:${pc(p)}` }, life.map(e => storyItem(e, { big: big(e), len: 40 })))));
  },
};
