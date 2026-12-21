/* 总谱：全书 501 幕共用一条横轴，每种可表达的状态占一行声部。
   横向单位是「幕」，同一幕内的多条事件按先后细分，放大后能看到幕内的往返。 */

VIEWS.score = {
  label: '总谱',
  render(root) {
    const LABEL_W = 148, AXIS_H = 46;
    let w = Number(loadSetting('localStorage', 'atlas.w') || 7);
    const collapsed = new Set(JSON.parse(loadSetting('localStorage', 'atlas.collapsed') || '[]'));

    const bar = h('div', { class: 'score-bar' });
    const scroller = h('div', { class: 'score-scroll', tabindex: 0, 'aria-label': '总谱，方向键移动选中的幕' });
    const inspector = h('aside', { class: 'inspector', 'aria-live': 'polite' });
    root.append(h('div', { class: 'score' }, h('div', { class: 'score-main' }, bar, scroller), inspector));

    const zoom = h('input', { type: 'range', min: 3, max: 28, step: 1, value: w, 'aria-label': '每幕宽度', style: 'width:120px;accent-color:var(--ink)' });
    bar.append(
      h('span', { class: 'title' }, '全书总谱'),
      h('span', { class: 'small muted' }, `${S.length} 幕 · ${fmt(E.length)} 笔天书 · 单击选幕，双击读原文`),
      h('span', { class: 'spacer' }),
      legend([
        [sw('var(--journey)'), '同行'], [sw('var(--origin)'), '取经之前'], [sw('var(--capture)'), '被擒'],
        [sw('var(--hurt)'), '受伤'], [sw('repeating-linear-gradient(135deg, var(--tiger) 0 4px, color-mix(in srgb, var(--tiger) 70%, #000) 4px 6px)'), '虎身'], [sw('none', 'border:1px dashed var(--ink-3)'), '离队'], [sw('var(--fruit)'), '正果'],
      ]),
      h('label', { class: 'check' }, '缩放', zoom),
    );
    zoom.addEventListener('input', () => {
      const center = (scroller.scrollLeft + (scroller.clientWidth - LABEL_W) / 2) / w;
      w = Number(zoom.value);
      saveSetting('localStorage', 'atlas.w', w);
      draw();
      scroller.scrollLeft = center * w - (scroller.clientWidth - LABEL_W) / 2;
    });

    /* ── 声部定义 ── */
    const TRIALS = E.filter(e => e.k === '历难');
    const loadByScene = S.map(sc => {
      let load = 0;
      for (const i of sc.ev) if (E[i].o.v !== 'consistent') load++;
      return { load, total: sc.ev.length };
    });
    const maxLoad = Math.max(...loadByScene.map(x => x.total));
    const maxOpen = Math.max(...T.open.map(o => o[1]));

    function packThreads() {
      const rows = [];
      const list = D.threads.map((t, i) => ({ i, a: E[t.start].pos, b: t.end == null ? END : E[t.end].pos }))
        .sort((x, y) => x.a - y.a);
      for (const t of list) {
        const gap = 4 / w;
        let r = rows.findIndex(end => end + gap <= t.a);
        if (r < 0) { r = rows.length; rows.push(0); }
        rows[r] = Math.max(t.b, t.a + 2 / w);
        t.row = r;
      }
      return { list, rows: rows.length };
    }

    function lanes() {
      const L = [];
      const group = (key, label, rows) => { L.push({ group: key, label, h: 24 }); if (!collapsed.has(key)) L.push(...rows); };
      group('trials', '难簿', [{ key: 'trials', label: '八十一难', h: 30 }]);
      group('people', '人物', PILGRIMS.map(p => ({ key: 'person', p, label: p, h: 20, link: href('people', p) })));
      group('arts', '神通', PILGRIMS.map(p => ({ key: 'arts', p, label: p, h: 13, link: href('people', p) })));
      group('treasures', `法宝 · ${T.order.length}`, T.order.map(t => ({ key: 'treasure', t, label: t, h: 13, link: href('treasures', t) })));
      const packed = packThreads();
      group('threads', `因缘 · ${D.threads.length}`, [
        { key: 'open', label: '未了条数', h: 40 },
        { key: 'threads', label: '起止', h: packed.rows * 6 + 6, packed },
      ]);
      group('machines', '机关', [
        { key: 'sutras', label: '经书', h: 16 }, { key: 'mountain', label: '火焰山', h: 16 },
        { key: 'orchard', label: '人参果', h: 16 }, { key: 'hoop', label: '紧箍', h: 16 }, { key: 'trap', label: '葫芦与净瓶', h: 16 },
      ]);
      group('load', '动不得的笔', [{ key: 'load', label: '抽掉即崩', h: 44 }]);
      let y = 0;
      for (const l of L) { l.y = y; y += l.h; }
      return { L, height: y + 10 };
    }

    /* ── 绘制 ── */
    let geo, body, hoverCol, selCol, labelsSvg, axisSvg;
    const grid = h('div', { class: 'score-grid' });
    scroller.append(grid);

    function draw() {
      geo = lanes();
      const W = S.length * w;
      const x = pos => pos * w;
      grid.replaceChildren();

      // 横轴：卷与回
      axisSvg = s('svg', { width: W, height: AXIS_H, 'aria-hidden': 'true' });
      D.volumes.forEach((vol, v) => {
        const a = x(chapterStart(vol[0])), b = x(v + 1 < D.volumes.length ? chapterStart(D.volumes[v + 1][0]) : END);
        if (v % 2) axisSvg.append(s('rect', { x: a, y: 0, width: b - a, height: AXIS_H, fill: 'var(--wash)' }));
        axisSvg.append(s('text', { x: (a + b) / 2, y: 16, 'text-anchor': 'middle', class: 'serif', style: 'font-size:12px;fill:var(--ink)' }, b - a > 40 ? `卷${cn(v + 1)}` : cn(v + 1)));
      });
      const chW = 5 * w;
      const every = chW >= 24 ? 1 : chW >= 10 ? 5 : 10;
      for (const ch of C) {
        const xx = Math.round(x(ch.scenes[0])) + .5;
        const major = ch.n === 1 || ch.n % every === 0;
        axisSvg.append(s('line', { class: 'axis', x1: xx, x2: xx, y1: AXIS_H - (major ? 9 : 4), y2: AXIS_H }));
        if (major) axisSvg.append(s('text', { x: xx + 2, y: AXIS_H - 12, class: 'num', style: 'font-size:10.5px' }, String(ch.n)));
      }

      // 左侧名签
      labelsSvg = s('svg', { width: LABEL_W, height: geo.height });
      for (const l of geo.L) {
        if (l.group) {
          const g = s('g', { role: 'button', tabindex: 0, 'aria-expanded': String(!collapsed.has(l.group)), onclick: () => toggle(l.group), onkeydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(l.group); } } },
            s('rect', { x: 0, y: l.y, width: LABEL_W, height: l.h, fill: 'var(--surface-2)' }),
            s('text', { x: 12, y: l.y + 16, class: 'grp' }, `${collapsed.has(l.group) ? '▸' : '▾'} ${l.label}`));
          labelsSvg.append(g);
          continue;
        }
        const ty = l.y + l.h / 2 + 4;
        const text = s('text', { x: LABEL_W - 10, y: ty, 'text-anchor': 'end', style: l.h < 14 ? 'font-size:10.5px' : '' }, l.label);
        if (l.p && (l.key === 'person' || l.key === 'arts')) labelsSvg.append(s('circle', { cx: LABEL_W - 16 - l.label.length * (l.h < 14 ? 10.5 : 11.5), cy: ty - 4, r: 3.5, fill: pc(l.p) }));
        labelsSvg.append(l.link ? s('a', { href: l.link }, text) : text);
      }

      // 主体
      body = s('svg', { width: W, height: geo.height, class: 'score-body', role: 'img', 'aria-label': '总谱主体：横向为幕，纵向为各声部' });
      const defs = s('defs', null,
        s('pattern', { id: 'hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
          s('line', { x1: 0, y1: 0, x2: 0, y2: 5, stroke: 'var(--ink)', 'stroke-width': 1.6, 'stroke-opacity': .55 })));
      body.append(defs);
      D.volumes.forEach((vol, v) => {
        if (!(v % 2)) return;
        const a = x(chapterStart(vol[0])), b = x(v + 1 < D.volumes.length ? chapterStart(D.volumes[v + 1][0]) : END);
        body.append(s('rect', { x: a, y: 0, width: b - a, height: geo.height, fill: 'var(--wash)' }));
      });
      for (const l of geo.L) if (l.group) body.append(s('rect', { x: 0, y: l.y, width: W, height: l.h, fill: 'var(--surface-2)', opacity: .7 }), s('line', { class: 'hair', x1: 0, x2: W, y1: l.y + .5, y2: l.y + .5 }));
      hoverCol = s('rect', { y: 0, height: geo.height, width: w, fill: 'var(--ink)', opacity: 0, 'pointer-events': 'none' });
      selCol = s('rect', { y: 0, height: geo.height, width: w, fill: 'var(--focus)', opacity: .14, 'pointer-events': 'none' });
      body.append(hoverCol, selCol);
      for (const l of geo.L) if (!l.group) DRAW[l.key](body, l, x);
      const selLine = s('rect', { y: 0, height: geo.height, width: 1.5, fill: 'var(--focus)', 'pointer-events': 'none', id: 'sel-line' });
      body.append(selLine);

      grid.append(
        h('div', { class: 'score-corner', style: `height:${AXIS_H}px` }, h('div', { class: 'small muted', style: 'padding:6px 12px;line-height:1.35' }, '卷 / 回')),
        h('div', { class: 'score-axis' }, axisSvg),
        h('div', { class: 'score-labels' }, labelsSvg),
        h('div', null, body),
      );
      body.addEventListener('pointermove', onMove);
      body.addEventListener('pointerleave', () => { hoverCol.setAttribute('opacity', 0); tip.hide(); });
      body.addEventListener('click', ev => { const si = sceneAt(ev); if (si != null) choose(si, false); });
      body.addEventListener('dblclick', ev => { const si = sceneAt(ev); if (si != null) openPeek('read', `${S[si].c}.${S[si].k}`); });
      placeSel();
    }
    function toggle(key) {
      if (collapsed.has(key)) collapsed.delete(key); else collapsed.add(key);
      saveSetting('localStorage', 'atlas.collapsed', JSON.stringify([...collapsed]));
      const left = scroller.scrollLeft;
      draw();
      scroller.scrollLeft = left;
    }

    const seg = (g, a, b, y, hh, fill, x, extra = {}) => {
      const x0 = x(a), x1 = x(b), width = x1 - x0;
      const inset = width > 3 ? .75 : 0;
      g.append(s('rect', { x: x0 + inset, y, width: Math.max(1, width - inset * 2), height: hh, fill, rx: Math.min(2, hh / 4), ...extra }));
      return { x0, x1, width };
    };
    const label = (g, text, cx, y, width, color, size = 10.5) => {
      if (width < text.length * size + 6) return;
      g.append(s('text', { x: cx, y, 'text-anchor': 'middle', style: `font-size:${size}px;fill:${color};pointer-events:none` }, text));
    };

    const DRAW = {
      trials(g, l, x) {
        let last = -1, stack = 0;
        for (const e of TRIALS) {
          stack = e.s === last ? stack + 1 : 0; last = e.s;
          const xx = x(e.pos);
          g.append(s('line', { x1: xx, x2: xx, y1: l.y + 13 + stack * 2, y2: l.y + l.h - 3, stroke: 'var(--ink)', 'stroke-width': 1.5 }));
          const n = e.a[0];
          if (n === 1 || n % 9 === 0) g.append(s('text', { x: xx, y: l.y + 10, 'text-anchor': 'middle', class: 'num', style: 'font-size:9.5px' }, String(n)));
        }
      },
      person(g, l, x) {
        for (const sg of T.status[l.p]) {
          if (sg.v === '未现') continue;
          const L = statusLook(sg.v);
          const r = seg(g, sg.a, sg.b, l.y + 3, l.h - 6, L.dashed ? 'none' : L.fill, x,
            L.dashed ? { stroke: 'var(--ink-3)', 'stroke-dasharray': '3 2', 'stroke-width': 1 } : {});
          if (sg.v !== '同行') label(g, sg.v, (r.x0 + r.x1) / 2, l.y + l.h / 2 + 4, r.width, L.dashed ? 'var(--ink-2)' : L.ink);
        }
        for (const f of T.faces[l.p]) {
          const r = seg(g, f.a, f.b, l.y + 3, l.h - 6, 'url(#hatch)', x);
          label(g, `${f.v[1]}相`, (r.x0 + r.x1) / 2, l.y + l.h / 2 + 4, r.width, 'var(--ink)');
        }
      },
      arts(g, l, x) {
        const cy = l.y + l.h / 2;
        for (const m of T.arts[l.p]) {
          const xx = x(E[m.e].pos);
          if (m.learn) g.append(s('path', { d: `M${xx} ${cy - 4.5}L${xx + 4.5} ${cy}L${xx} ${cy + 4.5}L${xx - 4.5} ${cy}Z`, fill: pc(l.p), stroke: 'var(--surface)', 'stroke-width': 1.5 }));
          else g.append(s('circle', { cx: xx, cy, r: 2, fill: pc(l.p), opacity: .8 }));
        }
      },
      treasure(g, l, x) {
        let alt = false, prev = null;
        for (const sg of T.owner[l.t]) {
          if (!(sg.v in PIDX)) { if (prev && !(prev in PIDX) && prev !== sg.v) alt = !alt; }
          prev = sg.v;
          seg(g, sg.a, sg.b, l.y + 2, l.h - 4, holderFill(sg.v, alt), x);
        }
        for (const tr of T.trap[l.t] || []) {
          const x0 = x(tr.a), x1 = x(tr.b);
          g.append(s('rect', { x: x0, y: l.y + l.h - 3, width: Math.max(2, x1 - x0), height: 2.5, fill: 'var(--ink)' }));
        }
        for (const i of T.refs[l.t] || []) {
          const e = E[i];
          if (e.k === '得宝' || e.k === '易手' || e.k === '套走' || e.k === '箍落') continue;
          g.append(s('circle', { cx: x(e.pos), cy: l.y + l.h / 2, r: 1.4, fill: 'var(--ink)', opacity: .7 }));
        }
      },
      open(g, l, x) {
        const y = linear(0, maxOpen, l.y + l.h - 4, l.y + 5);
        let d = `M0 ${y(0)}`, line = '';
        let prevY = y(0);
        for (const [p, n] of T.open) { d += `L${x(p)} ${prevY}L${x(p)} ${y(n)}`; line += `${line ? 'L' : 'M'}${x(p)} ${prevY}L${x(p)} ${y(n)}`; prevY = y(n); }
        d += `L${x(END)} ${y(0)}Z`;
        g.append(s('path', { d, fill: 'var(--seq-2)', opacity: .55 }), s('path', { d: line, fill: 'none', stroke: 'var(--seq-5)', 'stroke-width': 1.5 }));
        g.append(s('line', { class: 'hair', x1: 0, x2: x(END), y1: y(0), y2: y(0) }));
        g.append(s('text', { x: 4, y: y(maxOpen) + 3, class: 'num', style: 'font-size:9.5px' }, `${maxOpen}`));
      },
      threads(g, l, x) {
        for (const t of l.packed.list) {
          const x0 = x(t.a), x1 = x(t.b);
          g.append(s('rect', { x: x0, y: l.y + 4 + t.row * 6, width: Math.max(2, x1 - x0), height: 4, rx: 1, fill: 'var(--seq-4)', 'data-thread': t.i }));
        }
      },
      sutras(g, l, x) {
        const steps = D.enums.Sutras;
        for (const sg of T.sutras) {
          if (sg.v === '未取经') continue;
          const k = steps.indexOf(sg.v);
          seg(g, sg.a, sg.b, l.y + 3, l.h - 6, `var(--seq-${Math.min(6, k + 1)})`, x);
        }
      },
      mountain(g, l, x) {
        for (const sg of T.mountain) {
          const [st, n] = sg.v;
          if (st === '未起火') continue;
          const fill = st === '烈火' ? (n > 1 ? 'var(--fire-4)' : 'var(--fire-3)') : st === '真扇' ? 'var(--fire-1)' : 'var(--surface-3)';
          const r = seg(g, sg.a, sg.b, l.y + 3, l.h - 6, fill, x);
          label(g, n == null ? st : `${st}${n}`, (r.x0 + r.x1) / 2, l.y + l.h / 2 + 4, r.width, st === '烈火' ? '#fff' : 'var(--ink)');
        }
      },
      orchard(g, l, x) {
        for (const e of E) for (const op of e.d) if (op[0] === 'orchard') {
          const xx = x(e.pos), cy = l.y + l.h / 2;
          g.append(s('path', { d: `M${xx} ${cy - 4}L${xx + 4} ${cy}L${xx} ${cy + 4}L${xx - 4} ${cy}Z`, fill: 'var(--p4)', stroke: 'var(--surface)', 'stroke-width': 1 }));
        }
      },
      hoop(g, l, x) {
        for (const e of E) {
          if (e.k === '念紧箍咒') g.append(s('line', { x1: x(e.pos), x2: x(e.pos), y1: l.y + 3, y2: l.y + l.h - 3, stroke: 'var(--ink)', 'stroke-width': 1.5 }));
          if (e.k === '箍落') g.append(s('circle', { cx: x(e.pos), cy: l.y + l.h / 2, r: 4, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.5 }));
          if (e.k === '得宝' && e.a[0] === '紧箍') g.append(s('circle', { cx: x(e.pos), cy: l.y + l.h / 2, r: 3, fill: 'var(--ink)' }));
        }
      },
      trap(g, l, x) {
        for (const [t, list] of Object.entries(T.trap)) for (const tr of list) {
          const r = seg(g, tr.a, tr.b, l.y + 3, l.h - 6, 'var(--ink-2)', x);
          label(g, tr.v, (r.x0 + r.x1) / 2, l.y + l.h / 2 + 4, r.width, 'var(--surface)');
        }
      },
      load(g, l, x) {
        const y = linear(0, maxLoad, l.y + l.h - 3, l.y + 4);
        loadByScene.forEach((v, si) => {
          const x0 = x(si) + (w > 4 ? .5 : 0), bw = Math.max(1, w - (w > 4 ? 1 : 0));
          g.append(s('rect', { x: x0, y: y(v.total), width: bw, height: y(0) - y(v.total), fill: 'var(--surface-3)' }));
          if (v.load) g.append(s('rect', { x: x0, y: y(v.load), width: bw, height: y(0) - y(v.load), fill: 'var(--ink-2)' }));
        });
      },
    };

    /* ── 悬停 ── */
    function sceneAt(ev) {
      const r = body.getBoundingClientRect();
      const si = Math.floor((ev.clientX - r.left) / w);
      return si >= 0 && si < S.length ? si : null;
    }
    function laneAt(ev) {
      const r = body.getBoundingClientRect();
      const y = ev.clientY - r.top;
      return geo.L.find(l => y >= l.y && y < l.y + l.h);
    }
    function onMove(ev) {
      const si = sceneAt(ev);
      if (si == null) return;
      hoverCol.setAttribute('x', si * w);
      hoverCol.setAttribute('width', w);
      hoverCol.setAttribute('opacity', .07);
      const l = laneAt(ev);
      const t = ev.target.dataset && ev.target.dataset.thread;
      tip.show(ev.clientX, ev.clientY, t != null ? threadTip(D.threads[t]) : sceneTip(si, l));
    }
    function threadTip(t) {
      const a = E[t.start], b = t.end == null ? null : E[t.end];
      return frag(h('div', { class: 'tip-h' }, `「${t.name}」`),
        h('div', { class: 'tip-s' }, `起 ${sceneName(a.s)}`),
        b ? h('div', { class: 'tip-s' }, `结 ${sceneName(b.s)} · 跨 ${S[b.s].c - S[a.s].c} 回`) : null,
        t.result ? h('div', null, t.result) : null);
    }
    function sceneTip(si, l) {
      const sc = S[si], st = sceneEnd[si];
      const head = [h('div', { class: 'tip-h' }, `第${sc.c}回第${sc.k}幕 · ${sc.place}`), h('div', { class: 'tip-s' }, `${sc.ch.title} · ${sc.ev.length} 笔天书`)];
      if (!l || l.group) return frag(head);
      const evs = sc.ev.map(i => E[i]);
      const lines = list => list.length ? list.map(e => h('div', null, code(e))) : [];
      let body = [];
      switch (l.key) {
        case 'trials': {
          const here = evs.filter(e => e.k === '历难');
          body = here.length ? here.map(e => h('div', null, h('span', { class: 'tip-v' }, `第${e.a[0]}难 `), e.a[1])) : [h('div', { class: 'tip-s' }, `本幕不记难，已历 ${st.trials.length} 难`)];
          break;
        }
        case 'person': {
          const p = l.p;
          body = [h('div', { class: 'row' }, h('span', { class: 'tip-v' }, st.people[p]), st.faces[p] ? h('span', null, `（现${st.faces[p][1]}相）`) : null, h('span', { class: 'tip-s' }, `${p}，幕末`))];
          body.push(...lines(evs.filter(e => e.d.some(o => (o[0] === 'people' || o[0] === 'faces') && o[1] === p))));
          break;
        }
        case 'arts': {
          const p = l.p;
          body = [h('div', { class: 'tip-s' }, `${p}已会 ${(st.arts[p] || []).length} 门：${(st.arts[p] || []).join('、') || '无'}`)];
          body.push(...lines(evs.filter(e => { const t = technique(e); return t && t.who === p; })));
          break;
        }
        case 'treasure': {
          const t = l.t, who = st.owners[t];
          body = [h('div', null, h('span', { class: 'tip-v' }, who || (st.hoop && t === '紧箍' ? '已脱落' : '未入册')), h('span', { class: 'tip-s' }, ` · ${t}，幕末`))];
          if (st.trapped[t]) body.push(h('div', null, `内有 ${st.trapped[t]}`));
          body.push(...lines(evs.filter(e => treasureRefs(e).includes(t))));
          break;
        }
        case 'open': case 'threads': {
          body = [h('div', null, h('span', { class: 'tip-v' }, `${st.threads.length}`), h('span', { class: 'tip-s' }, ' 条未了，幕末'))];
          body.push(...lines(evs.filter(e => e.k === '起因' || e.k === '了结')));
          break;
        }
        case 'sutras': body = [h('div', { class: 'tip-v' }, st.sutras), ...lines(evs.filter(e => e.k === '取经'))]; break;
        case 'mountain': body = [h('div', { class: 'tip-v' }, st.mountain[1] == null ? st.mountain[0] : `${st.mountain[0]}(${st.mountain[1]})`), st.crossed ? h('div', { class: 'tip-s' }, '已翻越') : null, ...lines(evs.filter(e => ['炉砖坠地', '挥扇', '翻越火焰山'].includes(e.k)))]; break;
        case 'orchard': body = [h('div', { class: 'num' }, `枝头 ${st.orchard[0]} · 土中 ${st.orchard[1]} · 已摘 ${st.orchard[2]}`), ...lines(evs.filter(e => e.d.some(o => o[0] === 'orchard')))]; break;
        case 'hoop': body = [h('div', null, st.hoop ? '紧箍已脱落' : st.owners['紧箍'] ? `紧箍在${st.owners['紧箍']}头上` : '紧箍未出场', ` · 诵咒 ${st.chants} 次`), ...lines(evs.filter(e => e.k === '念紧箍咒' || e.k === '箍落'))]; break;
        case 'trap': body = [h('div', null, Object.keys(st.trapped).length ? Object.entries(st.trapped).map(([t, v]) => `${t}里有${v}`).join('；') : '宝物里无人'), ...lines(evs.filter(e => e.k === '呼名' || e.k === '出宝'))]; break;
        case 'load': {
          const v = loadByScene[si];
          body = [h('div', null, h('span', { class: 'tip-v' }, `${v.load} / ${v.total}`), h('span', { class: 'tip-s' }, ' 笔抽掉就会崩')),
            ...evs.map(e => h('div', { class: 'row', style: 'gap:6px' }, h('span', { style: `color:${e.o.v === 'conflict' ? 'var(--critical-ink)' : e.o.v === 'unfinished' ? 'var(--warning-ink)' : 'var(--ink-3)'}` }, e.o.v === 'conflict' ? '✕' : e.o.v === 'unfinished' ? '!' : '–'), code(e)))];
          break;
        }
      }
      return frag(head, h('div', { style: 'margin-top:6px;display:flex;flex-direction:column;gap:2px' }, body));
    }

    /* ── 选中与检视 ── */
    function placeSel() {
      selCol.setAttribute('x', SEL.scene * w);
      selCol.setAttribute('width', w);
      body.querySelector('#sel-line').setAttribute('x', SEL.scene * w - .75);
    }
    function ensureVisible() {
      const x0 = SEL.scene * w, view = scroller.clientWidth - LABEL_W;
      if (x0 < scroller.scrollLeft + 20) scroller.scrollLeft = x0 - 40;
      else if (x0 + w > scroller.scrollLeft + view - 20) scroller.scrollLeft = x0 + w - view + 40;
    }
    function choose(si, scroll) {
      select(si);
      placeSel();
      inspect();
      if (scroll) ensureVisible();
    }
    function inspect() {
      const si = SEL.scene, sc = S[si];
      inspector.replaceChildren(
        h('div', { class: 'small muted', style: 'letter-spacing:.08em' }, `卷${cn(sc.ch.vol)} · 第${cn(sc.c)}回 · 第${cn(sc.k)}幕`),
        h('h2', { class: 'serif', style: 'margin:4px 0 2px' }, sc.place),
        h('div', { class: 'small muted' }, sc.ch.title, ' · ', sc.ch.couplet),
        h('div', { class: 'row', style: 'margin-top:10px' },
          h('button', { class: 'btn', type: 'button', onclick: () => choose(si - 1, true), disabled: si === 0 }, '‹ 上一幕'),
          h('button', { class: 'btn', type: 'button', onclick: () => choose(si + 1, true), disabled: si === S.length - 1 }, '下一幕 ›'),
          h('span', { class: 'spacer' }),
          h('a', { class: 'btn primary', href: readHref(si) }, '读这一幕原文')),
        h('p', { class: 'insp-text' }, sc.text[0].length > 90 ? sc.text[0].slice(0, 90) + '……' : sc.text[0]),
        h('section', { class: 'insp-sec' }, h('h3', null, '这一幕发生了什么', h('span', { class: 'num' }, sc.ev.length)),
          h('ol', { class: 'log' }, sc.ev.map(i => h('li', null, h('a', { href: readHref(si, i), title: '读这一笔所在的原文', style: 'text-decoration:none' }, stamp(KIND_GLYPH[E[i].k] || E[i].k[0])),
            h('div', null, say(E[i]), sideEffects(E[i]), h('div', { class: 'foot' }, tianshu(E[i]), omitTag(E[i].o, i))))))),
        h('div', { class: 'small muted', style: 'margin-top:14px' }, '这一幕结束时的局面'),
        stateCard(sceneEnd[si]),
      );
    }
    KEYS = ev => {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        const d = ev.key === 'ArrowRight' ? 1 : -1;
        if (ev.shiftKey) {
          const c = Math.max(1, Math.min(100, S[SEL.scene].c + d));
          choose(chapterStart(c), true);
        } else choose(SEL.scene + d, true);
      } else if (ev.key === 'Enter') openPeek('read', `${S[SEL.scene].c}.${S[SEL.scene].k}`);
    };

    draw();
    inspect();
    requestAnimationFrame(ensureVisible);
  },
};
