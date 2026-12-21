'use strict';
/* 核心：数据、状态折叠、路由与共用组件（印、牌、提示、队伍面板）。
   所有规则判定都来自 Rust 导出的增量；这里只按增量折叠，不重新实现状态机。 */

const D = JSON.parse(document.getElementById('data').textContent);
const E = D.events, S = D.scenes, C = D.chapters;
const PILGRIMS = D.enums.Person;
const PIDX = Object.fromEntries(PILGRIMS.map((p, i) => [p, i]));
const KIND = Object.fromEntries(D.kinds.map(k => [k.name, k]));
const GROUP = Object.fromEntries(D.groups);
const ART_IDX = Object.fromEntries(D.enums.Art.map((a, i) => [a, i]));
const TREASURE_IDX = Object.fromEntries(D.enums.Treasure.map((a, i) => [a, i]));
const ORIGIN = new Set(['石猴', '猴王', '学道', '弼马温', '齐天大圣', '下狱', '炉中', '山下', '金蝉子', '江流儿', '法师', '候经']);

S.forEach((s, i) => { s.i = i; s.ev = []; s.ch = C[s.c - 1]; });
E.forEach((e, i) => { e.idx = i; S[e.s].ev.push(i); });
E.forEach(e => { e.n = S[e.s].ev.length; e.pos = e.s + (e.i - 0.5) / e.n; });

/* ───── 数字与文字 ───── */
const CN = '〇一二三四五六七八九';
function cn(n) {
  if (n <= 10) return n === 10 ? '十' : CN[n];
  if (n < 20) return '十' + CN[n - 10];
  if (n < 100) return CN[Math.floor(n / 10)] + '十' + (n % 10 ? CN[n % 10] : '');
  return '一百';
}
const fmt = n => n.toLocaleString('zh-CN');

/* ───── 状态折叠 ───── */
function cloneState(st) { return structuredClone(st); }
function apply(st, ops) {
  for (const [f, k, , a] of ops) {
    switch (f) {
      case 'people': case 'ranks': st[f][k] = a; break;
      case 'faces': case 'owners': case 'trapped':
        if (a === null) delete st[f][k]; else st[f][k] = a; break;
      case 'arts': {
        const list = st.arts[k] || (st.arts[k] = []);
        list.push(a); list.sort((x, y) => ART_IDX[x] - ART_IDX[y]); break;
      }
      case 'threads':
        if (a) st.threads.push(k); else st.threads = st.threads.filter(t => t !== k); break;
      case 'trials': st.trials.push(a); break;
      default: st[f] = a;
    }
  }
  return st;
}
const sceneEnd = [];
{
  let st = cloneState(D.initial);
  for (const s of S) {
    for (const i of s.ev) apply(st, E[i].d);
    sceneEnd.push(st);
    st = cloneState(st);
  }
}
const FOLD_OK = (() => {
  const a = structuredClone(sceneEnd[S.length - 1]), b = structuredClone(D.end);
  a.threads.sort(); b.threads.sort();
  const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => x < y ? -1 : x > y ? 1 : 0)) : v);
  return canon(a) === canon(b);
})();
/** 第 i 条事件执行之后的状态；i = -1 为开卷前。 */
function stateAfter(i) {
  if (i < 0) return cloneState(D.initial);
  const e = E[i];
  const st = cloneState(e.s > 0 ? sceneEnd[e.s - 1] : D.initial);
  for (const j of S[e.s].ev) { apply(st, E[j].d); if (j === i) break; }
  return st;
}
function stateBeforeScene(si) { return si > 0 ? sceneEnd[si - 1] : D.initial; }

/** 实际学习或施展法术的人，取自 Rust 的 Event::technique()：易容、复貌归施法者的七十二变，念咒归唐僧的紧箍咒。 */
function technique(e) {
  return e.t ? { who: e.t[0], art: e.t[1] } : null;
}
/** 事件在规则里查验或改动的宝物，包括没有写在参数里的（如打果查金击子）。 */
const IMPLICIT = {
  打果: ['金击子'], 落果入土: ['金击子'], 推倒果树: ['金箍棒'], 甘泉活树: ['净瓶'],
  念紧箍咒: ['紧箍'], 箍落: ['紧箍'], 套走: ['金刚琢'],
};
function treasureRefs(e) {
  const out = [];
  KIND[e.k].params.forEach(([t], i) => { if (t === 'Treasure') out.push(e.a[i]); });
  for (const t of IMPLICIT[e.k] || []) out.push(t);
  if (e.k === '取经' && e.a[0] === '有字经') out.push('紫金钵盂');
  if (e.k === '取经' && e.a[0] === '传入东土') out.push('通关文牒');
  return [...new Set(out)];
}
/** 事件牵涉的取经人：Person 参数，以及写成名字的持有者。 */
function personRefs(e) {
  const out = new Set();
  KIND[e.k].params.forEach(([t], i) => {
    const v = e.a[i];
    if (t === 'Person' || ((t === '&str' || t === 'Option<&str>') && v in PIDX)) out.add(v);
  });
  if (e.k === '念紧箍咒') { out.add('唐僧'); out.add('悟空'); }
  if (e.k === '箍落') out.add('悟空');
  return out;
}

/* ───── 时间线：按事件位置切段（单位为幕，可落在幕内） ───── */
const END = S.length;
const T = (() => {
  const status = {}, faces = {}, arts = {}, owner = {}, trap = {}, refs = {}, open = [[0, 0]];
  const firstOwn = [];
  const cur = { people: {}, faces: {}, owner: {}, trap: {} };
  for (const p of PILGRIMS) { status[p] = []; faces[p] = []; arts[p] = []; cur.people[p] = { v: '未现', a: 0 }; }
  let openCount = 0, mountain = [], sutras = [], curM = { v: D.initial.mountain, a: 0 }, curS = { v: D.initial.sutras, a: 0 };
  const close = (list, c, b) => { if (c && c.v != null) list.push({ a: c.a, b, v: c.v, e0: c.e, e1: c.e1 }); };
  for (const e of E) {
    for (const [f, k, , a] of e.d) {
      if (f === 'people') { close(status[k], cur.people[k], e.pos); cur.people[k] = { v: a, a: e.pos, e: e.idx }; }
      if (f === 'faces') {
        if (a) cur.faces[k] = { v: a, a: e.pos, e: e.idx };
        else { const c = cur.faces[k]; faces[k].push({ a: c.a, b: e.pos, v: c.v, e0: c.e, e1: e.idx }); delete cur.faces[k]; }
      }
      if (f === 'owners') {
        if (!owner[k]) { owner[k] = []; firstOwn.push(k); }
        const c = cur.owner[k];
        if (c) owner[k].push({ a: c.a, b: e.pos, v: c.v, e0: c.e, e1: e.idx });
        if (a !== null) cur.owner[k] = { v: a, a: e.pos, e: e.idx }; else delete cur.owner[k];
      }
      if (f === 'trapped') {
        if (!trap[k]) trap[k] = [];
        if (a) cur.trap[k] = { v: a, a: e.pos, e: e.idx };
        else { const c = cur.trap[k]; trap[k].push({ a: c.a, b: e.pos, v: c.v, e0: c.e, e1: e.idx }); delete cur.trap[k]; }
      }
      if (f === 'threads') { openCount += a ? 1 : -1; open.push([e.pos, openCount]); }
      if (f === 'mountain') { close(mountain, curM, e.pos); curM = { v: a, a: e.pos, e: e.idx }; }
      if (f === 'sutras') { close(sutras, curS, e.pos); curS = { v: a, a: e.pos, e: e.idx }; }
    }
    for (const t of treasureRefs(e)) (refs[t] || (refs[t] = [])).push(e.idx);
    const tech = technique(e);
    if (tech) arts[tech.who].push({ e: e.idx, art: tech.art, learn: e.k === '习得' });
  }
  for (const p of PILGRIMS) close(status[p], cur.people[p], END);
  for (const [k, c] of Object.entries(cur.owner)) owner[k].push({ a: c.a, b: END, v: c.v, e0: c.e });
  close(mountain, curM, END); close(sutras, curS, END);
  open.push([END, openCount]);
  return { status, faces, arts, owner, trap, refs, open, mountain, sutras, order: firstOwn };
})();

/* ───── DOM ───── */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  setProps(el, props);
  append(el, kids);
  return el;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function s(tag, props, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  setProps(el, props);
  append(el, kids);
  return el;
}
function setProps(el, props) {
  if (!props) return;
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
}
function append(el, kids) {
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
function frag(...kids) { const f = document.createDocumentFragment(); append(f, kids); return f; }

/* ───── 路由 ───── */
const VIEWS = {};
const TABS = [
  ['people', '人物', '五圣列传：身份、遭遇、神通、行囊'],
  ['treasures', '法宝', '法宝图鉴：六十七件宝贝的来去'],
  ['trials', '八十一难', '九九八十一难，各在哪一回'],
  ['threads', '因果', '一百七十五条伏笔，从埋下到收束'],
  ['score', '总谱', '全书全景：每一行一条线索'],
  '|',
  ['rust', '天书', '这部书底下的 Rust：枚举、事件、状态与检查'],
];
const HOME = 'people';
const SEL = { scene: Number(sessionStorage.getItem('atlas.scene') || 0) };
function select(si) {
  SEL.scene = Math.max(0, Math.min(S.length - 1, si));
  sessionStorage.setItem('atlas.scene', SEL.scene);
}
function href(view, arg, q) {
  let x = '#' + view;
  if (arg != null && arg !== '') x += '/' + encodeURIComponent(arg);
  if (q) { const p = new URLSearchParams(q).toString(); if (p) x += '?' + p; }
  return x;
}
function route() {
  const raw = location.hash.slice(1);
  const [path, q] = raw.split('?');
  const [view, ...rest] = path.split('/');
  return { view, arg: rest.length ? decodeURIComponent(rest.join('/')) : '', q: new URLSearchParams(q || '') };
}
function go(view, arg, q) { location.hash = href(view, arg, q); }
function replace(view, arg, q) { history.replaceState(null, '', href(view, arg, q)); }
let KEYS = null;
let CLEANUP = [];
/* 每个页面离开时的滚动位置。用浏览器后退回来时回到原处，不必从头找。 */
const SCROLL = new Map();
let LAST_HASH = null;
function render() {
  let r = route();
  const root = document.getElementById('view');
  if (LAST_HASH != null) SCROLL.set(LAST_HASH, scrollY);
  // 只能在侧卷里看的地址（某一幕原文、某种指令……）直接打开时，正页落在首页，侧卷随即展开
  let peekAfter = null;
  if (!VIEWS[r.view]) {
    if (typeof PEEK_TYPES !== 'undefined' && PEEK_TYPES[r.view]) peekAfter = r;
    r = { view: HOME, arg: '', q: new URLSearchParams() };
  }
  KEYS = null;
  for (const f of CLEANUP) f();
  CLEANUP = [];
  tip.hide();
  closePop();
  if (typeof closePeek === 'function') closePeek();
  root.replaceChildren();
  for (const a of document.querySelectorAll('#tabs a')) {
    if (a.dataset.view === r.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  VIEWS[r.view].render(root, r.arg, r.q);
  document.title = (VIEWS[r.view].label || '') + ' · 西游演算';
  LAST_HASH = location.hash;
  const back = SCROLL.get(location.hash);
  if (back != null && !r.arg) requestAnimationFrame(() => scrollTo(0, back));
  if (peekAfter) openPeek(peekAfter.view, peekAfter.arg, peekAfter.q);
}
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { if (POP) closePop(); else if (typeof closePeek === 'function') closePeek(); }
  if (ev.target.closest('input, textarea, select, [contenteditable]')) return;
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (KEYS) KEYS(ev);
});

/* ───── 提示框 ───── */
const tip = {
  el: null,
  show(x, y, content) {
    const el = this.el || (this.el = document.getElementById('tip'));
    el.replaceChildren(content);
    el.hidden = false;
    const r = el.getBoundingClientRect();
    let left = x + 14, top = y + 14;
    if (left + r.width > innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > innerHeight - 8) top = y - r.height - 14;
    el.style.left = Math.max(8, left) + 'px';
    el.style.top = Math.max(8, top) + 'px';
  },
  hide() { const el = this.el || document.getElementById('tip'); if (el) el.hidden = true; },
};
/** 给元素挂提示框。build 每次悬停时调用；键盘聚焦时也显示。 */
function hover(el, build) {
  el.addEventListener('pointermove', ev => tip.show(ev.clientX, ev.clientY, build(ev)));
  el.addEventListener('pointerleave', () => tip.hide());
  el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); tip.show(r.right, r.top, build(null)); });
  el.addEventListener('blur', () => tip.hide());
  return el;
}

/* ───── 弹出选单（推演里选人、选宝贝） ───── */
let POP = null;
function closePop() { if (POP) { POP.remove(); POP = null; } }
function openPop(anchor, content) {
  closePop();
  const el = h('div', { class: 'pop', role: 'dialog' }, content);
  document.body.append(el);
  const r = anchor.getBoundingClientRect(), p = el.getBoundingClientRect();
  let left = r.left, top = r.bottom + 6;
  if (left + p.width > innerWidth - 8) left = innerWidth - p.width - 8;
  if (top + p.height > innerHeight - 8) top = Math.max(8, r.top - p.height - 6);
  el.style.left = Math.max(8, left) + 'px';
  el.style.top = top + 'px';
  POP = el;
  const off = ev => { if (POP && !POP.contains(ev.target) && ev.target !== anchor && !anchor.contains(ev.target)) { closePop(); document.removeEventListener('pointerdown', off, true); } };
  setTimeout(() => document.addEventListener('pointerdown', off, true));
  const first = el.querySelector('input, button');
  if (first) first.focus();
  return el;
}

/* ───── 颜色与字印 ───── */
const pc = p => p in PIDX ? `var(--p${PIDX[p]})` : null;
const pcInk = p => p in PIDX ? `var(--p${PIDX[p]}-ink)` : '#fff';
/** 持有者颜色：取经人用本色，其余按名字在两档淡墨之间交替。 */
function holderFill(name, alt) { return pc(name) || (alt ? 'var(--n1)' : 'var(--n0)'); }
const PGLYPH = { 唐僧: '唐', 悟空: '悟', 八戒: '八', 沙僧: '沙', 白龙马: '龙' };
const ITEM_GLYPH = { 锦襕袈裟: '袈', 行李: '囊', 紫金钵盂: '钵', 金击子: '击', 紫金红葫芦: '葫', 九个骷髅: '骷', 救命毫毛: '毫', 通关文牒: '牒', 百花羞家书: '函' };
const itemCh = t => ITEM_GLYPH[t] || t.at(-1);
const ART_GLYPH = {
  长生诀: '寿', 三十六变: '卅', 七十二变: '变', 筋斗云: '云', 身外身: '分', 法天象地: '巨', 三头六臂: '臂', 定身法: '定',
  火眼金睛: '睛', 紧箍咒: '咒', 心经: '心', 水战: '水', 腾云: '腾', 瞌睡虫: '睡', 唤神: '唤', 避水诀: '潜', 隐身法: '隐',
  解锁法: '锁', 悬丝诊脉: '脉', 摄法: '摄', 避火诀: '火', 担山: '山', 龙族变化: '龙', 画地为牢: '牢', 元神出窍: '魂',
};
const KIND_GLYPH = {
  转身: '身', 易容: '变', 复貌: '复', 习得: '学', 施展: '施', 得宝: '得', 易手: '易', 动用: '用', 起因: '因', 了结: '结',
  历难: '难', 套走: '套', 呼名: '呼', 出宝: '出', 打果: '打', 落果入土: '落', 推倒果树: '倒', 甘泉活树: '活', 炉砖坠地: '火',
  挥扇: '扇', 翻越火焰山: '越', 摇铃: '铃', 念紧箍咒: '咒', 取经: '经', 授职: '封', 箍落: '脱',
};
const GROUP_WORD = { 身: '身份变化', 法: '神通法术', 宝: '法宝来去', 缘: '伏笔因果', 难: '劫难', 机: '奇局机关', 终: '取经正果' };
function statusLook(st) {
  if (st === '同行') return { fill: 'var(--journey)', ink: 'var(--ink)' };
  if (st === '被擒') return { fill: 'var(--capture)', ink: 'var(--capture-ink)', icon: '擒', cls: 'critical' };
  if (st === '受伤') return { fill: 'var(--hurt)', ink: 'var(--hurt-ink)', icon: '伤', cls: 'serious' };
  if (st === '虎身') return { fill: 'var(--tiger)', ink: 'var(--tiger-ink)', icon: '虎', cls: 'warning', stripes: true };
  if (st === '正果') return { fill: 'var(--fruit)', ink: 'var(--fruit-ink)', icon: '佛', cls: 'good' };
  if (st === '离队') return { fill: 'none', ink: 'var(--ink-2)', dashed: true, icon: '离' };
  if (st === '未现') return { fill: 'none', ink: 'var(--ink-3)' };
  return { fill: 'var(--origin)', ink: 'var(--origin-ink)' };
}

/* ───── 共用组件 ───── */
function gameHref(i) {
  const base = location.protocol.startsWith('http') && location.pathname.startsWith('/xiyouji/')
    ? '/xiyouji/play/' : 'https://books-into-code.github.io/xiyouji/play/';
  if (i == null) return base;
  const e = E[i], sc = S[e.s];
  return base + '?pause&event=' + [sc.c, sc.k, e.i].join('.');
}
function playEvent(i) {
  if (window.parent !== window) {
    return h('button', { class: 'game-link', type: 'button', onclick: () => {
      window.parent.postMessage({ type: 'atlas.seek', index: i }, '*');
    } }, '定位到山河');
  }
  return h('a', { class: 'game-link', href: gameHref(i) }, '在此处分岔');
}
function sceneTag(si) { const sc = S[si]; return `${sc.c}·${sc.k}`; }
function sceneName(si) { const sc = S[si]; return `第${sc.c}回第${sc.k}幕 · ${sc.place}`; }
/** 读某一幕原文的地址；带上事件序号时，侧卷会标出这一笔大约写在哪一段。 */
function readHref(si, ev) {
  const sc = S[si];
  return href('read', `${sc.c}.${sc.k}`, ev != null ? { e: ev } : null);
}
function sceneLink(si, short) {
  const sc = S[si];
  return h('a', { href: readHref(si), class: 'scene-link', title: `读${sceneName(si)}的原文` },
    short ? `第${sc.c}回` : `第${sc.c}回 ${sc.place}`);
}
/** 「第N回 · 地点」，点开读这一笔所在的原文。 */
function whenLink(e, cls = 'when') {
  const sc = S[e.s];
  return h('a', { class: cls, href: readHref(e.s, e.idx), title: '读这一段原文' }, `第${sc.c}回 · ${sc.place}`);
}
function eventAt(i) { const e = E[i]; return `${S[e.s].c}.${S[e.s].k}.${e.i}`; }
function stamp(text, cls = '') { return h('span', { class: 'stamp ' + cls, 'aria-hidden': 'true' }, text); }
/** 圆形肖像印：取经人一字，配本色。 */
function face(p, cls = '', extra) {
  const style = p in PIDX ? `--c:${pc(p)};--ci:${pcInk(p)}` : '--c:var(--n0);--ci:var(--ink)';
  return h('span', { class: 'face ' + cls, style, 'aria-hidden': 'true' }, PGLYPH[p] || p[0], extra);
}
function itemGlyph(t, cls = '') { return h('span', { class: 'item-glyph ' + cls, 'aria-hidden': 'true' }, itemCh(t)); }
function personChip(p, extra) {
  return h('a', { class: 'chip', href: href('people', p) }, face(p), p, extra);
}
function holderChip(name) {
  if (name in PIDX) return personChip(name);
  return h('a', { class: 'chip plain', href: href('holder', name), title: `${name}经手的法宝` }, name);
}
function treasureChip(t, extra) { return h('a', { class: 'chip', href: href('treasures', t) }, itemGlyph(t), t, extra); }
function artChip(a, extra) { return h('a', { class: 'chip plain', href: href('art', a) }, a, extra); }
function threadChip(t) { return h('a', { class: 'chip thread-chip', href: href('threads', t) }, t); }
function statusPill(st) {
  const L = statusLook(st);
  const style = L.dashed ? 'border:1px dashed var(--ink-3);color:var(--ink-2)'
    : L.fill === 'none' ? 'color:var(--ink-3)'
      : `background:${L.stripes ? `repeating-linear-gradient(135deg, ${L.fill} 0 6px, color-mix(in srgb, ${L.fill} 70%, #000) 6px 8px)` : L.fill};color:${L.ink}`;
  return h('span', { class: 'pill', style }, st);
}
function stTag(cls, icon, text) { return h('span', { class: 'st ' + cls }, h('i', { 'aria-hidden': 'true' }, icon), text); }
function pageHead(title, sub, seal, right) {
  return h('div', { class: 'page-head' },
    h('div', null, h('h1', null, title, seal ? stamp(seal, 'two') : null), sub ? h('p', null, sub) : null),
    right || null);
}

/** 带类型着色的天书原文。实参可点：人物、宝物、法术、因缘各有去处。 */
function codeOf(k, a, opts = {}) {
  const kind = KIND[k];
  const kids = [h('a', { class: 'k', href: href('kind', k), title: `Event::${k}：看它在 Rust 里怎么执行` }, k)];
  if (kind.params.length) {
    kids.push(h('span', { class: 'p' }, '('));
    kind.params.forEach(([t, label], i) => {
      if (i) kids.push(h('span', { class: 'p' }, ', '));
      const v = a[i];
      let node;
      if (t === '&str') {
        const target = k === '起因' || (k === '了结' && i === 0) ? href('threads', v) : v in PIDX ? href('people', v) : null;
        node = target ? h('a', { href: target, class: 't-str', title: label }, `"${v}"`) : h('span', { class: 't-str', title: label }, `"${v}"`);
      } else if (t === 'Option<&str>') node = h('span', { class: 't-optstr', title: label }, v == null ? 'None' : `Some("${v}")`);
      else if (t === 'u8') node = h('span', { class: 't-u8', title: label }, String(v));
      else {
        const target = t === 'Person' ? href('people', v) : t === 'Treasure' ? href('treasures', v) : t === 'Art' ? href('art', v) : null;
        node = target ? h('a', { href: target, class: 't-' + t, title: `${label} · ${t}` }, v) : h('span', { class: 't-' + t, title: `${label} · ${t}` }, v);
      }
      kids.push(node);
    });
    kids.push(h('span', { class: 'p' }, ')'));
  }
  return h(opts.block ? 'div' : 'span', { class: 'code' }, kids);
}
const code = e => codeOf(e.k, e.a);
const tianshu = e => h('span', { class: 'tianshu' }, code(e));

const M = m => m[1] == null ? m[0] : `${m[0]}（${m[1]}）`;
/** 一处状态变化，写成游戏里的提示。 */
function opNode([f, k, b, a]) {
  const tag = (ch, dir) => h('span', { class: 'f' + (dir ? ' ' + dir : '') }, ch);
  const arrow = h('span', { class: 'arrow' }, '→');
  const who = p => p in PIDX ? h('b', null, p) : h('b', null, p);
  switch (f) {
    case 'people': {
      const dir = a === '被擒' || a === '受伤' || a === '虎身' || a === '离队' ? 'down' : a === '正果' || (a === '同行' && b !== '候经') ? 'up' : '';
      return [tag('身', dir), who(k), statusPill(b), arrow, statusPill(a)];
    }
    case 'faces': return a ? [tag('貌'), who(k), `化作${a[1]}模样（${a[0]}施法）`] : [tag('貌', 'up'), who(k), '现出本相'];
    case 'arts': return [tag('术', 'up'), who(k), '习得新神通', artChip(a)];
    case 'owners':
      if (b == null) return [tag('得', 'up'), treasureChip(k), '现世，归', holderChip(a)];
      if (a == null) return [tag('失', 'down'), treasureChip(k), '离开', holderChip(b), '，从此不再记账'];
      return [tag('易'), treasureChip(k), holderChip(b), arrow, holderChip(a)];
    case 'trapped': return a ? [tag('收', 'down'), who(a), '被收进', treasureChip(k)] : [tag('出', 'up'), who(b), '从', treasureChip(k), '脱身'];
    case 'threads': return a ? [tag('因'), '埋下伏笔', threadChip(k)] : [tag('果', 'up'), '伏笔收束', threadChip(k)];
    case 'trials': return [tag('难'), `难簿记下第${cn(k)}难`, h('b', null, a)];
    case 'ranks': return [tag('封', 'up'), who(k), '受封', h('b', null, a)];
    case 'sutras': return [tag('经'), '经书', b, arrow, h('b', null, a)];
    case 'mountain': return [tag('火'), '火焰山', M(b), arrow, h('b', null, M(a))];
    case 'orchard': return [tag('果'), `人参果：枝头 ${a[0]} · 土中 ${a[1]} · 已摘 ${a[2]}`, a[3] === b[3] ? null : h('b', null, a[3] ? '果树复活' : '果树倒了')];
    case 'crossed': return [tag('越', 'up'), h('b', null, '越过火焰山')];
    case 'hoop': return [tag('箍', 'up'), h('b', null, '紧箍脱落')];
    case 'chants': return [tag('咒'), `紧箍咒已念 ${a} 遍`];
  }
  return [f, String(k)];
}
function deltaList(ops, empty = '只是核对一下，局面没有变化') {
  if (!ops.length) return h('ul', { class: 'delta empty' }, h('li', null, empty));
  return h('ul', { class: 'delta' }, ops.map(o => h('li', null, opNode(o))));
}
/** 白话句已经说清的变化不再重复，只列连带的变化；什么都没变的核对笔注明一句。 */
const IMPLIED = { 转身: ['people'], 得宝: ['owners'], 易手: ['owners'], 习得: ['arts'], 起因: ['threads'], 了结: ['threads'], 历难: ['trials'], 授职: ['ranks'], 易容: ['faces'], 复貌: ['faces'], 箍落: ['hoop'], 翻越火焰山: ['crossed'] };
function sideEffects(e) {
  const skip = IMPLIED[e.k] || [];
  const rest = e.d.filter(([f, k]) => !(skip.includes(f) && (f !== 'owners' || k === e.a[0])));
  if (!e.d.length) return h('div', { class: 'small faint' }, '只核对一下，局面没有变化');
  return rest.length ? deltaList(rest) : null;
}
/** 抽掉这一笔会怎样（Rust 用 Journey::rehearse 预先逐条试演的结果）。崩在哪里就能点过去读那里的原文。 */
function omitTag(o, idx) {
  if (o.v === 'conflict') {
    const at = E[o.at];
    return hover(h('a', { class: 'st critical', href: readHref(at.s, at.idx) },
      h('i', { 'aria-hidden': 'true' }, '断'), `抽掉此笔，第${S[at.s].c}回处崩坏`),
    () => frag(h('div', { class: 'tip-h' }, `后文又顺利走了 ${o.followed} 笔，到这里卡住`), h('div', { class: 'tip-s' }, sceneName(at.s)), h('div', { class: 'say' }, say(at)), h('div', { class: 'zhu' }, o.why), h('div', { class: 'tip-s' }, '点一下读那里的原文')));
  }
  if (o.v === 'unfinished') return hover(h('span', { class: 'st warning', tabindex: 0 },
    h('i', { 'aria-hidden': 'true' }, '缺'), '抽掉此笔，难以圆满'), () => frag(h('div', { class: 'tip-h' }, `后文 ${o.followed} 笔都走得通，可合卷时不圆满`), h('div', null, o.why)));
  return h('span', { class: 'st neutral', title: '抽掉之后，已写进天书的规矩都没有异议' }, h('i', { 'aria-hidden': 'true' }, '无'), '抽掉也无妨');
}
function groupBadge(g) { return h('span', { class: 'badge', title: GROUP_WORD[g] }, g); }

/** 某一刻的局面：队伍、行囊、难簿、伏笔与几处奇局。 */
function stateCard(st) {
  const wrap = h('div');
  const sec = (title, n, ...kids) => h('section', { class: 'panel-sec' }, h('h3', null, title, n != null ? h('span', { class: 'num' }, n) : null), ...kids);
  const bags = {};
  for (const t of D.enums.Treasure) if (st.owners[t]) (bags[st.owners[t]] || (bags[st.owners[t]] = [])).push(t);
  const team = h('div', { class: 'team' }, PILGRIMS.filter(p => st.people[p] !== '未现').map(p => {
    const facem = st.faces[p];
    const arts = (st.arts[p] || []).length;
    return h('div', { class: 'member' },
      h('a', { href: href('people', p), title: p, style: 'text-decoration:none' }, face(p)),
      h('div', null,
        h('div', { class: 'line1' }, h('b', null, p), statusPill(st.people[p]),
          facem ? h('span', { class: 'small muted' }, `化作${facem[1]}模样`) : null,
          st.ranks[p] ? h('span', { class: 'small', style: 'color:var(--gold)' }, st.ranks[p]) : null,
          arts ? h('span', { class: 'small faint', title: (st.arts[p] || []).join('、') }, `${arts} 门神通`) : null),
        (bags[p] || []).length ? h('div', { class: 'bag' }, bags[p].map(t => hover(h('a', { href: href('treasures', t), class: 'item-glyph', tabindex: 0 }, itemCh(t)), () => frag(h('div', { class: 'tip-h' }, t), h('div', { class: 'tip-s' }, `在${p}的行囊里`, st.trapped[t] ? `，里面收着${st.trapped[t]}` : ''))))) : null));
  }));
  const unseen = PILGRIMS.filter(p => st.people[p] === '未现');
  wrap.append(sec('队伍', null, team, unseen.length ? h('div', { class: 'small faint', style: 'margin-top:6px' }, `${unseen.join('、')} 尚未登场`) : null));

  const done = st.trials.length;
  wrap.append(sec('难簿', `${done} / 81`, h('div', { class: 'beads', title: `已历 ${done} 难` },
    Array.from({ length: 81 }, (_, i) => h('i', { class: (i < done ? 'on' : '') + ((i + 1) % 9 === 0 && i < 80 ? ' nine' : '') })))));
  wrap.append(sec('未收的伏笔', st.threads.length, st.threads.length
    ? h('div', { class: 'row', style: 'gap:5px' }, st.threads.map(threadChip))
    : h('div', { class: 'small faint' }, '此刻没有悬着的伏笔')));
  const others = Object.entries(bags).filter(([who]) => !(who in PIDX)).sort((x, y) => y[1].length - x[1].length);
  if (others.length) wrap.append(h('details', { class: 'panel-sec' }, h('summary', null, `别人手里的宝贝 · ${others.reduce((n, [, l]) => n + l.length, 0)} 件`),
    h('div', { class: 'others', style: 'margin-top:8px' }, others.map(([who, list]) => h('div', { class: 'row', style: 'gap:6px' }, h('span', { class: 'who' }, who), list.map(t => treasureChip(t, st.trapped[t] ? h('span', { class: 'small zhu' }, `收着${st.trapped[t]}`) : null)))))));
  const [on, soil, got, standing] = st.orchard;
  wrap.append(sec('奇局', null, h('dl', { class: 'facts' },
    h('dt', null, '经书'), h('dd', null, st.sutras, D.scrolls[st.sutras] ? h('span', { class: 'small faint' }, ` · ${D.scrolls[st.sutras]} 卷`) : null),
    h('dt', null, '火焰山'), h('dd', null, M(st.mountain), st.crossed ? h('span', { class: 'small faint' }, ' · 已越过') : null),
    h('dt', null, '人参果'), h('dd', { class: 'num' }, `枝头 ${on} · 土中 ${soil} · 已摘 ${got}`, standing ? '' : ' · 树倒了'),
    h('dt', null, '紧箍'), h('dd', null, st.hoop ? '已脱落' : st.owners['紧箍'] ? `在${st.owners['紧箍']}头上` : '还没出现', st.chants ? h('span', { class: 'small faint' }, ` · 念过 ${st.chants} 遍咒`) : null),
  )));
  return wrap;
}

/* ───── 轴与比例 ───── */
function linear(d0, d1, r0, r1) {
  const f = v => r0 + (v - d0) / (d1 - d0 || 1) * (r1 - r0);
  f.inv = x => d0 + (x - r0) / (r1 - r0 || 1) * (d1 - d0);
  return f;
}
/** 以回为刻度的横轴，x(pos) 中 pos 以幕为单位。 */
function chapterAxis(g, x, y, opts = {}) {
  const every = opts.every || 10;
  for (const ch of C) {
    const si = ch.scenes[0];
    const xx = Math.round(x(si)) + .5;
    if (ch.n === 1 || ch.n % every === 0) {
      g.append(s('line', { class: 'axis', x1: xx, x2: xx, y1: y, y2: y + 4 }));
      g.append(s('text', { x: xx, y: y + 15, 'text-anchor': 'middle' }, String(ch.n)));
    }
  }
}
const chapterStart = n => C[n - 1].scenes[0];

/** 卡片内可用宽度：页面内容宽减去卡片内边距。 */
function cardWidth(page) { return Math.max(560, (page.clientWidth || 1320) - 56 - 54); }

function tiles(list) {
  return h('div', { class: 'tiles' }, list.map(([v, label, title]) => h('div', { class: 'tile', title }, h('b', { class: 'num' }, v), h('span', null, label))));
}
function legend(items) {
  return h('div', { class: 'legend' }, items.map(([mark, label]) => h('span', null, mark, label)));
}
const sw = (fill, extra = '') => h('span', { class: 'swatch', style: `background:${fill};${extra}` });
