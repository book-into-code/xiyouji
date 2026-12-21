/* 侧卷：点任何人名、宝物、伏笔、神通、某一笔，都在右边展开一卷，正页原地不动。
   卷首记着一路翻过的足迹，可以一步步退回，也可以跳回任何一处；Esc 收起。
   另一半是「原文」：每一笔天书都能找回它所在的那一幕，标出大约写在哪一段，再往前往后接着读。 */

/* ───── 这一笔写在原文哪一段 ─────
   一幕通常只有两三段。按这一笔的实参（宝物名、伏笔名、难名……）和动作常用的字眼给每段打分，
   再按这一笔在幕内的先后给一点位置上的偏好。找不到字眼时只按位置估计，侧卷里会写「约在」。 */
const TURN_WORDS = {
  被擒: ['擒', '拿住', '捉', '抓', '掳', '摄', '绑', '吊', '捆', '拖进', '卷'], 受伤: ['伤', '疼', '血', '打中'],
  离队: ['贬', '赶', '回花果山', '走了', '去了', '离开'], 虎身: ['虎'], 正果: ['佛', '封'],
  同行: ['救', '解', '放', '出来', '归', '回来', '同行', '上路', '拜'],
};
const KIND_WORDS = {
  习得: ['学', '授', '传', '教'], 易容: ['变', '模样'], 复貌: ['本相', '现出', '变回'],
  易手: ['给', '交', '递', '夺', '抢', '还', '接过', '收'], 动用: ['祭', '举', '使'],
  套走: ['套', '圈', '琢'], 呼名: ['叫', '应', '答应'], 出宝: ['出来', '跳出', '脱'],
  打果: ['果', '敲'], 落果入土: ['果', '土'], 推倒果树: ['树', '推', '倒'], 甘泉活树: ['甘泉', '净瓶', '活'],
  炉砖坠地: ['砖', '炉'], 挥扇: ['扇'], 翻越火焰山: ['火焰山', '过'], 摇铃: ['铃'], 念紧箍咒: ['咒', '紧箍', '头疼', '头痛'],
  取经: ['经'], 箍落: ['箍'],
};
const ART_WORDS = {
  七十二变: ['变'], 三十六变: ['变'], 筋斗云: ['筋斗', '云'], 火眼金睛: ['认出', '看出', '火眼', '看破'], 定身法: ['定住', '定'],
  身外身: ['毫毛', '分身'], 法天象地: ['高', '大'], 瞌睡虫: ['瞌睡', '睡'], 隐身法: ['隐'], 避水诀: ['水'], 避火诀: ['火'],
  唤神: ['土地', '山神', '叫'], 紧箍咒: ['咒'], 腾云: ['云'], 水战: ['水'], 担山: ['山'], 解锁法: ['锁'], 摄法: ['摄'],
};
function eventTerms(e) {
  const out = [];
  const add = (w, wt) => { if (w && !out.some(t => t.w === w)) out.push({ w, wt }); };
  KIND[e.k].params.forEach(([t], i) => {
    const v = e.a[i];
    if (v == null || t === 'u8' || t === 'BellEffect' || t === 'Sutras' || t === 'Status') return;
    if (t === 'Person') add(v, 1);
    else add(String(v), String(v).length >= 2 ? 3 : 1);
  });
  if (e.k === '转身') for (const w of TURN_WORDS[e.a[2]] || []) add(w, 2);
  if (e.k === '施展' || e.k === '习得') for (const w of ART_WORDS[e.a[1]] || []) add(w, 2);
  for (const w of KIND_WORDS[e.k] || []) add(w, 1.5);
  return out;
}
function paragraphScore(p, list) {
  let sc = 0, best = null;
  for (const t of list) {
    if (p.includes(t.w)) { sc += t.wt; if (!best || t.wt > best.wt) best = t; }
    else if (t.w.length >= 3) {
      let n = 0;
      for (let i = 0; i + 2 <= t.w.length; i++) {
        const c = t.w.slice(i, i + 2);
        if (p.includes(c)) { n++; if (!best) best = { w: c, wt: .1 }; }
      }
      sc += Math.min(2, n) * t.wt * .3;
    }
  }
  return { sc, best };
}
const LOCATED = new Map();
/** { para: 段号, term: 用来定位的字眼或 null }。 */
function locate(e) {
  if (LOCATED.has(e.idx)) return LOCATED.get(e.idx);
  const sc = S[e.s], list = eventTerms(e);
  const expect = (e.i - .5) / sc.ev.length * sc.text.length;
  let out = { para: 0, term: null }, top = -Infinity;
  sc.text.forEach((p, i) => {
    const r = paragraphScore(p, list);
    const v = r.sc - Math.abs(i + .5 - expect) * .5;
    if (v > top) { top = v; out = { para: i, term: r.best ? r.best.w : null }; }
  });
  LOCATED.set(e.idx, out);
  return out;
}
/** 原文里与这一笔最相关的一小段，前后用省略号。 */
function excerpt(e, len = 54) {
  const { para, term } = locate(e);
  const p = S[e.s].text[para];
  if (p.length <= len) return { text: p, term };
  let at = term ? Math.max(0, p.indexOf(term)) : 0;
  let start = Math.max(0, Math.min(p.length - len, at - Math.floor(len / 3)));
  for (let k = start; k > Math.max(0, start - 14); k--) if ('，。！？；：」'.includes(p[k - 1])) { start = k; break; }
  if (start < 6) start = 0;
  const end = Math.min(p.length, start + len);
  return { text: (start > 0 ? '……' : '') + p.slice(start, end) + (end < p.length ? '……' : ''), term };
}
/** 把字眼标成朱色。 */
function markTerm(text, term) {
  if (!term) return text;
  const i = text.indexOf(term);
  if (i < 0) return text;
  return [text.slice(0, i), h('mark', null, term), text.slice(i + term.length)];
}
/** 引一小段原文，点了在侧卷里读整幕。 */
function quote(e, len) {
  const x = excerpt(e, len);
  return h('a', { class: 'quote', href: readHref(e.s, e.idx), title: '读这一幕的原文' }, markTerm(x.text, x.term));
}
/** 一条可回到原文的事件：时间地点、白话、原文引文。 */
function storyItem(e, opts = {}) {
  return h('li', { class: opts.big ? 'big' : '', style: opts.color ? `--c:${opts.color}` : null },
    whenLink(e), say(e), opts.extra || null, opts.quote === false ? null : quote(e, opts.len));
}
/** 提示框里的一段原文。 */
function tipQuote(e, len = 60) {
  const x = excerpt(e, len);
  return h('div', { class: 'tip-q' }, markTerm(x.text, x.term));
}

/* ───── 侧卷 ───── */
const PEEK = { stack: [], el: null, body: null, trail: null, full: null, back: null };
const PEEK_TYPES = {
  read: { crumb: arg => { const si = parseSceneArg(arg); return `第${S[si].c}回第${S[si].k}幕`; }, draw: drawRead },
  people: { crumb: arg => arg, page: arg => href('people', arg), draw: drawPerson },
  treasures: { crumb: arg => arg, page: arg => href('treasures', arg), draw: drawTreasure },
  threads: { crumb: arg => `「${arg}」`, page: arg => href('threads', arg), draw: drawThread },
  art: { crumb: arg => arg, draw: drawArt },
  holder: { crumb: arg => arg, page: arg => href('treasures', '', { holder: arg }), draw: drawHolder },
  kind: { crumb: arg => arg, page: () => href('rust', 'act'), draw: drawKind },
};
function parseSceneArg(arg) {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(arg || '');
  const ch = m && C[Number(m[1]) - 1];
  if (!ch) return 0;
  const k = Math.max(1, Math.min(ch.scenes.length, Number(m[2] || 1)));
  return ch.scenes[k - 1];
}
function parseHash(raw) {
  const [path, q] = raw.slice(1).split('?');
  const [view, ...rest] = path.split('/');
  return { view, arg: rest.length ? decodeURIComponent(rest.join('/')) : '', q: new URLSearchParams(q || '') };
}
function peekShell() {
  if (PEEK.el) return;
  const back = h('button', { class: 'peek-btn', type: 'button', title: '退回上一卷', 'aria-label': '退回上一卷', onclick: popPeek }, '‹');
  const trail = h('nav', { class: 'trail', 'aria-label': '一路翻过的' });
  const full = h('a', { class: 'peek-full', 'data-page': '' }, '整页打开');
  const close = h('button', { class: 'peek-btn', type: 'button', title: '收起侧卷（Esc）', 'aria-label': '收起侧卷', onclick: closePeek }, '✕');
  const body = h('div', { class: 'peek-body', tabindex: -1 });
  const el = h('aside', { class: 'peek', id: 'peek', hidden: true, 'aria-label': '侧卷' },
    h('header', { class: 'peek-top' }, back, trail, full, close), body);
  document.body.append(el);
  Object.assign(PEEK, { el, body, trail, full, back });
}
function openPeek(view, arg, q, opts = {}) {
  peekShell();
  const entry = { view, arg, q: q instanceof URLSearchParams ? q : new URLSearchParams(q || ''), scroll: 0 };
  const top = PEEK.stack.at(-1);
  const open = !PEEK.el.hidden && top;
  if (open && top.view === view && top.arg === arg && top.q.toString() === entry.q.toString()) return;
  if (open) top.scroll = PEEK.body.scrollTop;
  if (open && opts.replace) PEEK.stack[PEEK.stack.length - 1] = entry;
  else if (open) { PEEK.stack.push(entry); if (PEEK.stack.length > 40) PEEK.stack.shift(); }
  else PEEK.stack = [entry];
  drawPeek();
}
function popPeek() {
  if (PEEK.stack.length < 2) return;
  PEEK.stack.pop();
  drawPeek();
}
function closePeek() {
  if (!PEEK.el || PEEK.el.hidden) return;
  PEEK.el.hidden = true;
  PEEK.stack = [];
  document.body.classList.remove('peeking');
}
function drawPeek() {
  const cur = PEEK.stack.at(-1), type = PEEK_TYPES[cur.view];
  tip.hide();
  closePop();
  PEEK.el.hidden = false;
  document.body.classList.add('peeking');
  const n = PEEK.stack.length, from = Math.max(0, n - 5);
  PEEK.trail.replaceChildren();
  append(PEEK.trail, [
    from > 0 ? h('span', { class: 'more', title: `前面还有 ${from} 卷` }, '…') : null,
    PEEK.stack.slice(from).map((st, j) => {
      const i = from + j;
      const label = PEEK_TYPES[st.view].crumb(st.arg);
      return i === n - 1 ? h('b', { 'aria-current': 'true' }, label)
        : h('button', { type: 'button', onclick: () => { PEEK.stack.length = i + 1; drawPeek(); } }, label);
    })]);
  PEEK.back.disabled = n < 2;
  const page = type.page && type.page(cur.arg);
  PEEK.full.hidden = !page;
  if (page) PEEK.full.setAttribute('href', page);
  PEEK.body.replaceChildren();
  type.draw(PEEK.body, cur.arg, cur.q);
  PEEK.body.scrollTop = cur.scroll || 0;
  PEEK.body.focus({ preventScroll: true });
}
/* 站内链接默认在侧卷里打开；篇目、带 data-page 的链接和各篇总览照常翻页。 */
document.addEventListener('click', ev => {
  if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  const a = ev.target.closest && ev.target.closest('a');
  if (!a) return;
  const raw = a.getAttribute('href');
  if (!raw || !raw.startsWith('#') || a.hasAttribute('data-page') || a.closest('#tabs, .brand')) return;
  const { view, arg, q } = parseHash(raw);
  if (!PEEK_TYPES[view] || (!arg && view !== 'read')) return;
  ev.preventDefault();
  openPeek(view, arg, q, { replace: a.hasAttribute('data-replace') });
});

/* ───── 各种卷 ───── */
function peekHead(icon, title, sub, extra) {
  return h('div', { class: 'pk-head' }, icon, h('div', null, h('h2', null, title), sub ? h('div', { class: 'pk-sub' }, sub) : null), extra || null);
}
function pkSec(title, ...kids) { return h('section', { class: 'pk-sec' }, h('h3', null, title), ...kids); }

/** 原文：本回各幕、正文、朱批；可以往前往后接着读。 */
function drawRead(body, arg, q) {
  const si = parseSceneArg(arg);
  const focusEv = q.has('e') ? Number(q.get('e')) : null;
  const sc = S[si], ch = sc.ch;
  body.append(h('div', { class: 'rd-head' },
    h('div', { class: 'crumb' }, `卷${cn(ch.vol)} · 第${cn(ch.n)}回`),
    h('h2', null, ch.title),
    h('div', { class: 'couplet' }, ch.couplet),
    h('nav', { class: 'rd-scenes', 'aria-label': '本回各幕' }, ch.scenes.map((id, k) =>
      h('a', { href: readHref(id), 'data-replace': '', 'aria-current': String(id === si) }, h('b', null, `第${cn(k + 1)}幕`), h('small', null, S[id].place))))));
  let lo = si, hi = si;
  const flow = h('div', { class: 'rd-flow' });
  const up = h('button', { class: 'rd-more', type: 'button', onclick: () => {
    if (lo === 0) return;
    lo--;
    const before = body.scrollHeight;
    flow.prepend(sceneBlock(lo, null, false));
    body.scrollTop += body.scrollHeight - before;
    sync();
  } });
  const down = h('button', { class: 'rd-more', type: 'button', onclick: () => { if (hi < S.length - 1) { hi++; flow.append(sceneBlock(hi, null, false)); sync(); } } });
  function sync() {
    up.hidden = lo === 0;
    down.hidden = hi === S.length - 1;
    up.textContent = lo > 0 ? `↑ 往前读一幕 · ${sceneTag(lo - 1)} ${S[lo - 1].place}` : '';
    down.textContent = hi < S.length - 1 ? `↓ 接着读下一幕 · ${sceneTag(hi + 1)} ${S[hi + 1].place}` : '';
  }
  flow.append(sceneBlock(si, focusEv, true));
  sync();
  body.append(up, flow, down,
    h('details', { class: 'pk-sec rd-state' }, h('summary', null, `第${sc.c}回第${sc.k}幕结束时的局面`), stateCard(sceneEnd[si])));
  if (focusEv != null) requestAnimationFrame(() => {
    const hit = flow.querySelector('p.hit');
    if (hit && hit.offsetTop > body.clientHeight * .6) body.scrollTop = hit.offsetTop - 120;
  });
}
function sceneBlock(id, focusEv, main) {
  const sc = S[id];
  const textBox = h('div', { class: 'rd-text' });
  const log = h('ol', { class: 'log rd-log' });
  function focus(ev) {
    const hit = ev != null && E[ev] && E[ev].s === id ? locate(E[ev]) : null;
    textBox.replaceChildren(...sc.text.map((p, i) => h('p', { class: hit && hit.para === i ? 'hit' : null, 'data-note': hit && hit.para === i ? (hit.term ? '朱批所指' : '约在此段') : null },
      hit && hit.para === i ? markTerm(p, hit.term) : p)));
    for (const li of log.children) li.classList.toggle('on', Number(li.dataset.ev) === ev);
  }
  log.append(...sc.ev.map(i => {
    const e = E[i];
    return h('li', { 'data-ev': i, title: '点一下，在正文里标出这一笔' }, stamp(KIND_GLYPH[e.k]),
      h('div', null, say(e), sideEffects(e), h('div', { class: 'foot' }, tianshu(e), omitTag(e.o, i), playEvent(i))));
  }));
  log.addEventListener('click', ev => {
    if (ev.target.closest('a, button, summary')) return;
    const li = ev.target.closest('li[data-ev]');
    if (li) focus(Number(li.dataset.ev));
  });
  focus(focusEv);
  const firstOfChapter = sc.k === 1 && !main;
  return h('section', { class: 'rd-scene' + (main ? ' main' : '') },
    firstOfChapter ? h('div', { class: 'rd-chapter' }, `第${cn(sc.c)}回 · ${sc.ch.title}`) : null,
    h('div', { class: 'rd-scene-h' }, h('b', null, sc.place), h('span', null, `第${sc.c}回第${sc.k}幕`)),
    textBox,
    h('details', { class: 'rd-notes', open: main ? true : null },
      h('summary', null, `朱批 · 这一幕写了 ${sc.ev.length} 笔天书`, h('small', null, '点一笔，正文里标出它')), log));
}

/** 人物小传：遭遇、神通、行囊。 */
function drawPerson(body, p) {
  const segs = T.status[p];
  const path = [];
  for (const sg of segs) if (!['未现', '被擒', '受伤', '虎身', '离队'].includes(sg.v) && !path.includes(sg.v)) path.push(sg.v);
  body.append(peekHead(face(p, 'lg'), p, [h('span', { class: 'rank' }, D.end.ranks[p] || ''), ' ', path.join(' → ')]));
  const kinds = TROUBLES.filter(([v]) => episodes(p, v).length);
  body.append(h('div', { class: 'pk-stats' }, kinds.map(([v, word]) => h('span', null, h('b', null, episodes(p, v).length), `次${word}`)),
    h('span', null, h('b', null, (D.end.arts[p] || []).length), '门神通')));
  for (const [v, word] of kinds) {
    body.append(pkSec(`${word} · ${episodes(p, v).length} 次`, h('ol', { class: 'ep-list compact' }, episodes(p, v).map((ep, i) => episodeCard(p, v, ep, i, true)))));
  }
  const arts = (D.end.arts[p] || []);
  if (arts.length) body.append(pkSec('神通', h('div', { class: 'row', style: 'gap:6px' }, arts.map(a => artChip(a)))));
  const held = D.enums.Treasure.filter(t => (T.owner[t] || []).some(sg => sg.v === p));
  if (held.length) body.append(pkSec('经手的宝贝', h('div', { class: 'row', style: 'gap:6px' }, held.map(t => treasureChip(t)))));
}

/** 法宝小传：来历、经手、相关情节与原文。 */
function drawTreasure(body, t) {
  if (!T.owner[t]) { body.append(peekHead(itemGlyph(t, 'lg'), t, '书里没有写到它。')); return; }
  body.append(peekHead(itemGlyph(t, 'lg'), t, null));
  body.append(h('p', { class: 'pk-story' }, relicStory(t)));
  const notes = relicNotes(t);
  if (notes.length) body.append(h('ul', { class: 'pk-notes' }, notes.map(n => h('li', null, n))));
  body.append(pkSec('一路经过谁的手', chain(t)));
  body.append(pkSec(`相关情节 · ${(T.refs[t] || []).length} 笔`, h('ol', { class: 'life one' }, (T.refs[t] || []).map(i => storyItem(E[i])))));
}

/** 伏笔：埋下与收束两处原文。 */
function drawThread(body, name) {
  const t = D.threads.find(x => x.name === name);
  if (!t) { body.append(peekHead(stamp('因'), `「${name}」`, '书里没有这条伏笔。')); return; }
  const a = E[t.start], b = E[t.end];
  const span = S[b.s].c - S[a.s].c;
  body.append(peekHead(stamp('因'), `「${t.name}」`, span ? `隔了 ${span} 回才收束` : '在同一回里收束'));
  body.append(threadRibbon(a, b));
  body.append(pkSec('埋下', h('ol', { class: 'life one' }, storyItem(a, { len: 90, extra: h('div', { class: 'small' }, '若不埋这一笔：', omitTag(a.o, a.idx)) }))));
  body.append(pkSec('收束', h('ol', { class: 'life one' }, storyItem(b, { len: 90, extra: h('div', { class: 'small' }, '若不收这一笔：', omitTag(b.o, b.idx)) }))));
}
/** 全书一百回的细条，标出伏笔从哪里牵到哪里。 */
function threadRibbon(a, b) {
  const W = 100;
  const x0 = a.pos / END * W, x1 = b.pos / END * W;
  return h('div', { class: 'ribbon', title: `第${S[a.s].c}回 → 第${S[b.s].c}回` },
    h('i', { style: `left:${x0}%;width:${Math.max(.8, x1 - x0)}%` }),
    h('span', { style: `left:${x0}%` }, `${S[a.s].c}`), h('span', { style: `left:${x1}%` }, `${S[b.s].c}`));
}

/** 神通：谁学会、在哪一回，以及每一次施展的原文。 */
function drawArt(body, art) {
  const marks = PILGRIMS.flatMap(p => T.arts[p].filter(m => m.art === art).map(m => ({ ...m, p })));
  body.append(peekHead(h('span', { class: 'rune-sm' }, ART_GLYPH[art] || art[0]), art,
    marks.length ? `${new Set(marks.map(m => m.p)).size} 人会，书中写到 ${marks.length} 处` : '书里没有人学会它'));
  const who = PILGRIMS.filter(p => marks.some(m => m.p === p));
  body.append(h('div', { class: 'pk-who' }, who.map(p => {
    const l = marks.find(m => m.p === p && m.learn);
    const uses = marks.filter(m => m.p === p && !m.learn).length;
    return h('div', null, personChip(p), h('span', { class: 'small muted' }, l ? `第${S[E[l.e].s].c}回学会` : '书中未写何时学会', ` · 施展 ${uses} 次`));
  })));
  if (marks.length) body.append(pkSec('每一处', h('ol', { class: 'life one' }, marks.map(m => storyItem(E[m.e], { color: pc(m.p), big: m.learn })))));
}

/** 书中别的人物：经手过哪些宝贝。 */
function drawHolder(body, name) {
  const items = [...(HOLDERS.get(name) || [])];
  body.append(peekHead(h('span', { class: 'face lg', style: '--c:var(--n0);--ci:var(--ink)' }, name[0]), name, `经手 ${items.length} 件宝贝`));
  body.append(h('ul', { class: 'pk-held' }, items.map(it => {
    const segs = T.owner[it].filter(sg => sg.v === name);
    const span = sg => {
      const a = S[E[sg.e0].s].c;
      if (sg.e1 == null) return `第${a}回起，到合卷还在手里`;
      const b = S[E[sg.e1].s].c;
      return a === b ? `第${a}回` : `第${a}至${b}回`;
    };
    return h('li', null, treasureChip(it), h('span', { class: 'small muted' }, segs.length ? segs.map(span).join('；') : '只是经手'));
  })));
  const moves = D.transfers.filter(x => x.from === name || x.to === name).sort((x, y) => x.e - y.e);
  if (moves.length) body.append(pkSec('每一次交接', h('ol', { class: 'life one' }, moves.map(x => storyItem(E[x.e], { color: 'var(--n0)' })))));
}
