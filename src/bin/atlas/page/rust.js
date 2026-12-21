/* 天书 · Rust 对照：这部书的每个概念在 Rust 里是什么。代码全部是库里的原样源码——
   编译 atlas 时读入，按括号配平切成片段，附文件与行号——旁边是它在书里管着的东西。
   代码里的人名、宝物、法术和指令都能点，在侧卷里展开。 */

const RS = D.rust;
const REPO = 'https://github.com/book-into-code/xiyouji/blob/main/';
const ENUM_OF = {};
for (const [en, vals] of Object.entries(D.enums)) for (const v of vals) if (!(v in ENUM_OF)) ENUM_OF[v] = en;

/* ───── 着色 ───── */
const RS_KW = new Set('as break const continue crate else enum false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type use where while macro_rules'.split(' '));
const TYPE_PAGES = {
  Person: 'names', Treasure: 'names', Art: 'names', Rank: 'names', Status: 'permits',
  Event: 'event', Scene: 'scene', Chapter: 'scene', State: 'state', Abilities: 'const',
  Sutras: 'machines', Mountain: 'machines', Orchard: 'machines', Journey: 'rehearse',
};
const RS_LIT = new Set(['Some', 'None', 'Ok', 'Err']);
const RS_TOKEN = /(\/\/.*$)|("(?:\\.|[^"\\])*")|('[a-z_]+)(?!')|(\b\d[\d_]*\b)|(\$[a-z_]+)|([A-Za-z_][A-Za-z0-9_]*!?)|([\u3400-\u9fff]+!?)/g;
function rsCjk(w) {
  if (w.endsWith('!')) return h('span', { class: 'r-mac' }, w);
  if (KIND[w]) return h('a', { class: 'r-ev', href: href('kind', w) }, w);
  const en = ENUM_OF[w];
  if (en === 'Person') return h('a', { class: 'r-Person', href: href('people', w) }, w);
  if (en === 'Treasure') return h('a', { class: 'r-Treasure', href: href('treasures', w) }, w);
  if (en === 'Art') return h('a', { class: 'r-Art', href: href('art', w) }, w);
  if (en) return h('span', { class: 'r-' + en }, w);
  return w;
}
function rsLine(line) {
  const out = [];
  let last = 0, m;
  RS_TOKEN.lastIndex = 0;
  while ((m = RS_TOKEN.exec(line))) {
    if (m.index > last) out.push(line.slice(last, m.index));
    const [, com, str, life, num, mvar, id, cjk] = m;
    if (com) out.push(h('span', { class: com.startsWith('///') ? 'r-doc' : 'r-com' }, com));
    else if (str) out.push(h('span', { class: 'r-str' }, str));
    else if (life) out.push(h('span', { class: 'r-life' }, life));
    else if (num) out.push(h('span', { class: 'r-num' }, num));
    else if (mvar) out.push(h('span', { class: 'r-var' }, mvar));
    else if (Object.hasOwn(TYPE_PAGES, id)) out.push(h('a', { class: 'r-ty', 'data-page': '', href: href('rust', TYPE_PAGES[id]), title: '在天书中查阅 ' + id }, id));
    else if (id) out.push(id.endsWith('!') ? h('span', { class: 'r-mac' }, id) : RS_KW.has(id) ? h('span', { class: 'r-kw' }, id)
      : RS_LIT.has(id) ? h('span', { class: 'r-lit' }, id) : /^[A-Z]/.test(id) ? h('span', { class: 'r-ty' }, id) : id);
    else if (cjk) out.push(rsCjk(cjk));
    last = RS_TOKEN.lastIndex;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}
/** 一段源码：行号、着色、可选的逐行旁注。opts.note(行文本, 序号) 返回旁注；opts.fold 超过几行先折起。 */
function rsBlock(snip, opts = {}) {
  const lines = snip.code.split('\n');
  const gh = `${REPO}${snip.file}#L${snip.line}-L${snip.line + lines.length - 1}`;
  const notes = [];
  const rows = lines.map((ln, i) => {
    const note = opts.note ? opts.note(ln, i) : null;
    const slot = h('span', { class: 'ra' }, note);
    notes.push(slot);
    const row = h('div', { class: 'rl' + (opts.mark && opts.mark(ln, i) ? ' mark' : '') }, h('span', { class: 'rn' }, snip.line + i), h('code', null, rsLine(ln)), opts.note ? slot : null);
    if (opts.onRow) opts.onRow(row, ln, i);
    return row;
  });
  const fold = opts.fold && lines.length > opts.fold + 2;
  const box = h('div', { class: 'rs' + (opts.note ? ' with-notes' : '') + (fold ? ' folded' : ''), style: fold ? `--fold:${opts.fold}` : null },
    h('div', { class: 'rs-h' }, h('span', { class: 'rs-title' }, opts.title || ''), h('a', { href: gh, target: '_blank', rel: 'noopener', class: 'rs-file', title: '在 GitHub 上看这几行' }, `${snip.file}:${snip.line}`)),
    h('div', { class: 'rs-body' }, rows),
    fold ? h('button', { class: 'rs-more', type: 'button', onclick: ev => { box.classList.remove('folded'); ev.currentTarget.remove(); } }, `展开全部 ${lines.length} 行`) : null);
  box.notes = notes;
  return box;
}
/** 不在库里的几行代码（书里的一幕、编译器的报错），同样着色。 */
function rsLoose(text, title, cls = '') {
  return h('div', { class: 'rs loose ' + cls }, title ? h('div', { class: 'rs-h' }, h('span', { class: 'rs-title' }, title)) : null,
    h('div', { class: 'rs-body' }, text.split('\n').map(ln => h('div', { class: 'rl' }, h('code', null, rsLine(ln))))));
}
const lead = (...kids) => h('p', { class: 'rs-lead' }, kids);
const ic = text => h('code', { class: 'ic' }, text);

/* ───── 指令在侧卷里：签名、在 act 里怎么执行、调用了谁、书里怎么用 ───── */
const HELPERS = [['self.holds(', 'holds', '核对宝物在谁手里'], ['.permits(', 'permits', '处境转变表'], ['.knock(', 'knock', '人参果：敲果'], ['.topple(', 'topple', '人参果：推倒'],
  ['.revive(', 'revive', '人参果：救活'], ['.fan(', 'fan', '火焰山：扇'], ['can_cross', 'can_cross', '火焰山：能否通过'], ['sutra_step', 'sutra_step', '经书：下一步'], ['bell_effect', 'bell_effect', '铃铛：响声'], ['.rank()', 'rank', '果位']];
function drawKind(body, k) {
  const kind = KIND[k];
  if (!kind) { body.append(peekHead(stamp('?'), k, '没有这种指令。')); return; }
  const uses = E.filter(e => e.k === k);
  body.append(peekHead(stamp(KIND_GLYPH[k], 'big'), [h('code', { class: 'pk-path' }, 'Event::'), k], [kind.gloss, ' · ', h('span', { class: 'muted' }, GROUP_WORD[kind.group])]));
  const sig = RS.items.Event.code.split('\n').map(l => l.trim()).find(l => l.startsWith(k + '(') || l === k + ',');
  body.append(pkSec('写法', rsLoose(sig.replace(/,$/, '')),
    kind.params.length ? h('div', { class: 'pk-params' }, kind.params.map(([t, label], i) => h('span', null, h('b', null, label), h('code', { class: 'ic' }, t), i < kind.params.length - 1 ? '' : null))) : h('p', { class: 'small muted' }, '没有参数：要查验的东西都在局面里。')));
  body.append(pkSec('它要查什么、改什么',
    h('ul', { class: 'rules' }, kind.checks.map(c => h('li', null, stamp('查', 'hollow'), c)), kind.effects.map(c => h('li', null, stamp('改'), c)))));
  const arm = RS.arms[k];
  body.append(pkSec('在 State::act 里的那一支', rsBlock(arm, { title: `match event { ${k} … }` })));
  const helpers = HELPERS.filter(([needle]) => arm.code.includes(needle));
  const technical = uses.some(e => e.t);
  if (technical) helpers.unshift(['', 'actHead', '进入 match 之前：查法术表']);
  for (const [, key, word] of helpers) {
    const snip = key === 'actHead' ? RS.actHead : RS.items[key];
    body.append(h('details', { class: 'pk-sec rs-helper' }, h('summary', null, `它还会经过 `, ic(key === 'actHead' ? 'act 的开头' : key), ` · ${word}`), rsBlock(snip, { fold: 18 })));
  }
  if (technical) body.append(h('details', { class: 'pk-sec rs-helper' }, h('summary', null, '谁算施法：', ic('Event::technique')), rsBlock(RS.items.technique)));
  const tally = { conflict: 0, unfinished: 0, consistent: 0 };
  for (const e of uses) tally[e.o.v]++;
  body.append(pkSec(`书里用了 ${uses.length} 笔`,
    h('div', { class: 'small muted' }, `逐一抽掉：${tally.conflict} 笔会让后文崩坏，${tally.unfinished} 笔让合卷不圆满，${tally.consistent} 笔抽掉也无妨。`),
    h('ol', { class: 'life one', style: 'margin-top:10px' }, uses.slice(0, 8).map(e => storyItem(e, { extra: h('div', null, tianshu(e)) }))),
    uses.length > 8 ? h('p', { class: 'small faint' }, `其余 ${uses.length - 8} 笔可在总谱里找到。`) : null));
}

/* ───── 局面里各个字段此刻的值 ───── */
const STATE_FIELD = { people: 'people', faces: 'faces', arts: 'arts', owners: 'owners', trapped: 'trapped', threads: 'threads', trials: 'trials', ranks: 'ranks', sutras: 'sutras', mountain: 'mountain', orchard: 'orchard', crossed: 'crossed', hoop_released: 'hoop', chants: 'chants' };
/** 每个字段被哪些指令改过、各几笔。 */
const WRITERS = (() => {
  const m = {};
  for (const e of E) for (const [f] of e.d) {
    const w = m[f] || (m[f] = new Map());
    w.set(e.k, (w.get(e.k) || 0) + 1);
  }
  return m;
})();
function fieldValue(f, st) {
  const v = h('span', { class: 'fv' });
  switch (f) {
    case 'people': {
      const shown = PILGRIMS.filter(p => st.people[p] !== '未现');
      v.append(...(shown.length ? shown.map(p => h('span', { class: 'fv-p' }, face(p, 'sm'), statusPill(st.people[p]))) : ['五人都还未现']));
      break;
    }
    case 'faces': v.append(Object.keys(st.faces).length ? Object.entries(st.faces).map(([p, [by, as]]) => `${p}化作${as}（${by}施法）`).join('；') : '{}'); break;
    case 'arts': v.append(PILGRIMS.filter(p => (st.arts[p] || []).length).map(p => `${p} ${st.arts[p].length}`).join(' · ') || '一门都没学'); break;
    case 'owners': {
      const n = Object.keys(st.owners).length;
      const mine = PILGRIMS.reduce((a, p) => a + Object.values(st.owners).filter(x => x === p).length, 0);
      v.append(`${n} 件在册，取经人手里 ${mine} 件`);
      break;
    }
    case 'trapped': v.append(Object.keys(st.trapped).length ? Object.entries(st.trapped).map(([t, who]) => `${who}在${t}里`).join('；') : '{}'); break;
    case 'threads': v.append(`${st.threads.length} 条悬着`); break;
    case 'trials': v.append(`${st.trials.length} / 81`); break;
    case 'ranks': v.append(Object.keys(st.ranks).length ? Object.entries(st.ranks).map(([p, r]) => `${p}=${r}`).join(' ') : '{}'); break;
    case 'sutras': v.append(st.sutras); break;
    case 'mountain': v.append(M(st.mountain)); break;
    case 'orchard': v.append(`枝头 ${st.orchard[0]} · 土中 ${st.orchard[1]} · 已摘 ${st.orchard[2]}${st.orchard[3] ? '' : ' · 树倒了'}`); break;
    case 'crossed': case 'hoop': v.append(String(st[f])); break;
    case 'chants': v.append(String(st.chants)); break;
  }
  return v;
}
const lastSceneOf = c => C[c - 1].scenes.at(-1);

/* ───── 法术表：Abilities 里的 [[bool; 25]; 5] ───── */
function abilityMatrix() {
  const ARTS = D.enums.Art;
  const learned = {}, uses = {};
  for (const p of PILGRIMS) for (const m of T.arts[p]) {
    const key = p + '|' + m.art;
    if (m.learn) learned[key] = E[m.e]; else uses[key] = (uses[key] || 0) + 1;
  }
  return h('table', { class: 't matrix' },
    h('thead', null, h('tr', null, h('th', null, ''), ARTS.map(a => h('th', { class: 'art' }, h('a', { href: href('art', a), style: 'text-decoration:none' }, a))))),
    h('tbody', null, PILGRIMS.map(p => h('tr', null,
      h('th', { style: 'white-space:nowrap' }, personChip(p)),
      ARTS.map(a => {
        const l = learned[p + '|' + a], u = uses[p + '|' + a] || 0;
        if (!l) return h('td', { class: 'cell', title: `${p} 不会 ${a}：false` }, h('span', { class: 'f' }, '·'));
        const cell = h('td', { class: 'cell', style: `background:color-mix(in srgb, ${pc(p)} 28%, transparent)` },
          h('a', { href: href('art', a) }, h('span', { class: 'num' }, u || '◆')));
        hover(cell, () => frag(h('div', { class: 'tip-h' }, `${p} · ${a}：true`), h('div', { class: 'tip-s' }, `学会于${sceneName(l.s)}`), h('div', null, h('span', { class: 'tip-v' }, `${u} 次`), ' 施展'), tipQuote(l)));
        return cell;
      })))));
}

/* ───── 天书页 ───── */
let stateChapter = 27;
VIEWS.rust = {
  label: '天书',
  render(root, arg) {
    const page = h('div', { class: 'page rust-page' });
    root.append(page);
    const SECTIONS = [
      ['scene', '一幕书', '幕! → Scene', secScene], ['names', '名字', 'names! 生成的枚举', secNames], ['event', '剧情', 'enum Event', secEvent],
      ['state', '局面', 'struct State', secState], ['act', '规则', 'State::act', secAct], ['permits', '身份', 'Status::permits', secPermits],
      ['const', '编译期', 'const fn assert_abilities', secConst], ['machines', '机关', 'Mountain · Orchard · Sutras', secMachines],
      ['finish', '合卷', 'State::finish', secFinish], ['rehearse', '试演', 'Journey::rehearse', secRehearse],
    ];
    const active = SECTIONS.find(([id]) => id === arg) || SECTIONS.find(([id]) => id === 'state');
    const [id, title, sub, build] = active;
    const toc = h('nav', { class: 'toc', 'aria-label': '天书目录' });
    const menu = h('select', { 'aria-label': '天书目录', onchange: e => go('rust', e.target.value) });
    SECTIONS.forEach(([key, name, item], i) => {
      const here = key === id;
      toc.append(h('a', { href: href('rust', key), 'data-page': '', class: here ? 'on' : '', 'aria-current': here ? 'page' : null, title: item },
        h('span', { class: 'n' }, cn(i + 1)), h('b', null, name), h('small', null, item)));
      menu.append(h('option', { value: key, selected: here }, `${cn(i + 1)}　${name} · ${item}`));
    });
    const index = SECTIONS.indexOf(active);
    const sec = h('section', { class: 'rs-sec', id: 'rs-' + id, 'data-id': id },
      h('div', { class: 'rs-sec-h' }, h('span', { class: 'rs-no' }, cn(index + 1)), h('h1', null, title), h('code', null, sub),
        h('label', { class: 'rs-menu' }, '目录 ⌄', menu)));
    page.append(h('div', { class: 'rust-layout' }, toc, sec));
    build(sec);
    const neighbours = h('nav', { class: 'rs-next', 'aria-label': '相邻章节' });
    for (const delta of [-1, 1]) {
      const next = SECTIONS[index + delta];
      if (next) neighbours.append(h('a', { href: href('rust', next[0]), 'data-page': '', rel: delta < 0 ? 'prev' : 'next' },
        (delta < 0 ? '‹ ' : '') + next[1], h('code', null, next[2]), delta > 0 ? ' ›' : ''));
    }
    sec.append(neighbours);
  },
};

function secScene(sec) {
  sec.append(lead('作者写一幕，就是调用一次 ', ic('幕!'), ' 宏：地点、至少一条事件、至少一段正文。宏用 ', ic('stringify!'), ' 把每条事件的源码文字一并存进 ', ic('Scene'), '，所以报错和这个页面都能原样引用作者写下的那一行。'));
  let si = parseSceneArg('27.5');
  const view = h('div');
  const label = h('b');
  const nav = h('div', { class: 'row' },
    h('button', { class: 'btn', type: 'button', onclick: () => { si = Math.max(0, si - 1); draw(); } }, '‹ 上一幕'), label,
    h('button', { class: 'btn', type: 'button', onclick: () => { si = Math.min(S.length - 1, si + 1); draw(); } }, '下一幕 ›'),
    h('button', { class: 'btn ghost', type: 'button', onclick: () => { si = Math.floor(Math.random() * S.length); draw(); } }, '随手翻一幕'));
  function draw() {
    const sc = S[si];
    label.textContent = `第${sc.c}回第${sc.k}幕`;
    const src = `幕!(${JSON.stringify(sc.place)}, [\n${sc.ev.map(i => '    ' + E[i].src).join(',\n')},\n],\n${sc.text.map(p => '    ' + JSON.stringify(p.length > 26 ? p.slice(0, 26) + '……' : p)).join(',\n')}\n)`;
    view.replaceChildren(rsLoose(src, `src/book/v${String(sc.ch.vol).padStart(2, '0')}.rs · 〈${sc.ch.title}〉`),
      h('div', { class: 'row', style: 'margin-top:8px' }, h('a', { class: 'btn primary', href: readHref(si) }, '读这一幕原文'), h('span', { class: 'small muted' }, `正文 ${sc.text.join('').length} 字，天书 ${sc.ev.length} 笔`)));
  }
  draw();
  const c = D.counts;
  sec.append(h('div', { class: 'grid2' },
    h('div', { class: 'stack' }, rsBlock(RS.items['幕'], { title: '宏：幕!' }), rsBlock(RS.items.Scene, { title: '它展开成的结构' })),
    h('div', { class: 'card' }, h('h3', null, '书里的一幕'), nav, h('div', { style: 'margin-top:10px' }, view))));
  sec.append(h('div', { class: 'bones' },
    tile2(ic('装订!(v01 … v20)'), '20', '卷 · static BOOK'), h('span', { class: 'bone-arrow' }, '›'),
    tile2(ic('回!'), String(c.chapters), '回 · Chapter'), h('span', { class: 'bone-arrow' }, '›'),
    tile2(ic('幕!'), String(c.scenes), '幕 · Scene'), h('span', { class: 'bone-arrow' }, '›'),
    tile2(ic('(Event, &str)'), fmt(c.events), '笔 · 事件与源码')));
  sec.append(h('div', { class: 'grid2' }, rsBlock(RS.items['回'], { title: '宏：回!' }), h('div', { class: 'stack' }, rsBlock(RS.items['装订'], { title: '宏：装订!——每卷一个模块，最后编译期检查一遍' }), rsBlock(RS.items.BOOK, { title: '全书就这一行' }))));
}
function tile2(code, n, label) { return h('div', { class: 'tile' }, h('div', null, code), h('b', { class: 'num' }, n), h('span', null, label)); }

function secNames(sec) {
  sec.append(lead('书里所有固定的名字都写成枚举：五位取经人、十九种处境、六十七件宝物、二十五门法术……它们由一个小宏 ', ic('names!'), ' 生成，顺带得到 ', ic('ALL'), '、', ic('FromStr'), '、', ic('Display'), '。名字写错一个字、把宝物填进法术的位置，编译就不通过。'));
  sec.append(rsBlock(RS.items.names, { title: '宏：names!', fold: 9 }));
  const card = (en, values, render) => h('div', { class: 'card enum-card' },
    h('div', { class: 'card-h' }, h('h3', null, ic(`enum ${en}`)), h('span', { class: 'small muted' }, `${values.length} 个`),
      RS.items[en] ? h('a', { class: 'rs-file', href: `${REPO}${RS.items[en].file}#L${RS.items[en].line}`, target: '_blank', rel: 'noopener' }, `${RS.items[en].file}:${RS.items[en].line}`) : null),
    h('div', { class: 'vals' }, values.map(render)));
  const holders = [...HOLDERS.keys()].filter(n => !(n in PIDX));
  sec.append(h('div', { class: 'enum-grid' },
    card('Person', D.enums.Person, p => personChip(p)),
    card('Status', D.enums.Status, v => statusPill(v)),
    card('Art', D.enums.Art, a => artChip(a)),
    card('Sutras', D.enums.Sutras, v => h('span', { class: 'chip plain' }, v)),
    card('Rank', D.enums.Rank, v => h('span', { class: 'chip plain' }, v)),
    card('BellEffect', D.enums.BellEffect, v => h('span', { class: 'chip plain' }, v)),
    h('div', { class: 'card enum-card wide' }, h('div', { class: 'card-h' }, h('h3', null, ic('enum Treasure')), h('span', { class: 'small muted' }, `${D.enums.Treasure.length} 个`),
      h('a', { class: 'rs-file', href: `${REPO}${RS.items.Treasure.file}#L${RS.items.Treasure.line}`, target: '_blank', rel: 'noopener' }, `${RS.items.Treasure.file}:${RS.items.Treasure.line}`)),
      h('div', { class: 'vals' }, D.enums.Treasure.map(t => T.owner[t] ? treasureChip(t) : h('span', { class: 'chip faint' }, itemGlyph(t), t)))),
    h('div', { class: 'card enum-card wide' }, h('div', { class: 'card-h' }, h('h3', null, ic("&'static str")), h('span', { class: 'small muted' }, '不必登记的名字')),
      h('p', { class: 'small', style: 'margin:4px 0 8px' }, `妖怪与神仙（${holders.length} 位持宝人）、伏笔（${D.threads.length} 条）、难名（81 个）都是字符串：书里随写随用，由规则核对前后是否一致——比如交出宝贝的人，必须正是此刻拿着它的人。`),
      h('div', { class: 'vals' }, holders.slice(0, 26).map(n => holderChip(n)), h('span', { class: 'small faint' }, ` …共 ${holders.length} 位`)))));
  sec.append(h('div', { class: 'grid2' },
    h('div', null, h('h3', null, '类型不对，编译器当场拦下'),
      h('p', { class: 'small muted' }, '这一段写在 ', ic('enum Event'), ' 的文档里。', ic('cargo test'), ' 会真的去编译它，并确认它编译失败。'),
      rsLoose('use xiyouji::{Event::施展, Person::悟空, Treasure::金箍棒};\nlet _ = 施展(悟空, 金箍棒);', '文档测试 · compile_fail,E0308')),
    h('div', null, h('h3', null, h('span', { style: 'visibility:hidden' }, '.')),
      rsLoose('error[E0308]: mismatched types\n --> main.rs:3:20\n  |\n3 |     let _ = 施展(悟空, 金箍棒);\n  |             ----       ^^^^^^ expected `Art`, found `Treasure`\n  |             |\n  |             arguments to this enum variant are incorrect', 'rustc 的回答（实际输出，节选）', 'err'),
      h('p', { class: 'small muted' }, '金箍棒是一件 ', ic('Treasure'), '，施展要的是一门 ', ic('Art'), '。'))));
}

function secEvent(sec) {
  const max = Math.max(...D.kinds.map(k => k.count));
  sec.append(lead('剧情的每一步是 ', ic('enum Event'), ` 的一个变体。全书 ${fmt(E.length)} 笔，用的就是这 26 种。右边的条是它在书里出现的次数；点一行，在侧卷里看这个变体在 `, ic('State::act'), ' 里怎么执行、书里怎么用。'));
  sec.append(rsBlock(RS.items.Event, {
    title: '全部指令',
    note(ln) {
      const m = /^\s+([\u3400-\u9fff]+)[,(]/.exec(ln);
      if (!m || !KIND[m[1]]) return null;
      const k = KIND[m[1]];
      return h('a', { class: 'rs-bar', href: href('kind', k.name), title: `${k.name}：${k.gloss}` },
        h('span', { class: 'g' }, GROUP_WORD[k.group]), h('i', null, h('i', { style: `width:${k.count / max * 100}%` })), h('span', { class: 'num' }, k.count));
    },
    onRow(row, ln) {
      const m = /^\s+([\u3400-\u9fff]+)[,(]/.exec(ln);
      if (m && KIND[m[1]]) { row.classList.add('pick'); row.addEventListener('click', ev => { if (!ev.target.closest('a')) openPeek('kind', m[1]); }); }
    },
  }));
}

function secState(sec) {
  sec.append(lead('第二十七回，', ic('转身(悟空, 同行, 离队)'), ' 改写了 ', ic('people'), '。拖到第三十一回，看悟空归队。点类型名查定义，点朱印读指令。'));
  let c = stateChapter;
  const label = h('b', { class: 'num' });
  const slider = h('input', { type: 'range', min: 0, max: C.length, value: c, 'aria-label': '第几回结束时', style: 'flex:1' });
  const sub = h('span', { class: 'small muted' });
  const readLink = h('a', { class: 'small' }, '读这一回原文');
  const fields = [];
  const box = rsBlock(RS.items.State, {
    title: 'struct State',
    note(ln) {
      const m = /^\s+([a-z_]+):/.exec(ln);
      if (!m || !STATE_FIELD[m[1]]) return null;
      const f = STATE_FIELD[m[1]];
      const val = h('span', { class: 'fv-wrap' });
      const ws = [...(WRITERS[f] || new Map()).entries()].sort((a, b) => b[1] - a[1]);
      fields.push({ f, val });
      return [val, h('span', { class: 'writers' }, ws.slice(0, 6).map(([k, n]) => h('a', { href: href('kind', k), 'aria-label': k, title: `${k} · ${n} 笔改过它` }, stamp(KIND_GLYPH[k]))), ws.length > 6 ? h('small', null, `+${ws.length - 6}`) : null)];
    },
  });
  box.classList.add('state-box');
  let prev = null;
  function draw() {
    stateChapter = c;
    const st = c === 0 ? D.initial : sceneEnd[lastSceneOf(c)];
    label.textContent = c === 0 ? '开卷之前' : `第${c}回结束时`;
    slider.setAttribute('aria-valuetext', label.textContent);
    earlier.disabled = c === 0;
    later.disabled = c === C.length;
    sub.textContent = c === 0 ? 'State::default()' : `〈${C[c - 1].title}〉`;
    readLink.textContent = c === 0 ? '读第一回原文' : '读这一回原文';
    readLink.setAttribute('href', readHref(c === 0 ? 0 : lastSceneOf(c)));
    for (const { f, val } of fields) {
      val.replaceChildren(fieldValue(f, st));
      const changed = prev && JSON.stringify(prev[f]) !== JSON.stringify(st[f]);
      val.classList.remove('flash');
      if (changed) { void val.offsetWidth; val.classList.add('flash'); }
    }
    prev = st;
  }
  slider.addEventListener('input', () => { c = Number(slider.value); draw(); });
  const step = d => { c = Math.max(0, Math.min(C.length, c + d)); slider.value = c; draw(); };
  const earlier = h('button', { class: 'btn', type: 'button', 'aria-label': '上一回', onclick: () => step(-1) }, '‹');
  const later = h('button', { class: 'btn', type: 'button', 'aria-label': '下一回', onclick: () => step(1) }, '›');
  sec.append(h('div', { class: 'card scrub' }, h('div', { class: 'row' }, earlier, slider, later, label, sub, readLink)), box);
  draw();
  sec.append(rsBlock(RS.items['State::default'], { title: '开卷时的局面：impl Default', fold: 6 }));
}

function secAct(sec) {
  sec.append(lead(ic('State::act(event)'), ' 先检查、再改动。检查不过就返回 ', ic('Err(理由)'), '，局面保持原样。', ic('Journey::replay'), ` 从第一回第一幕起，把全书 ${fmt(E.length)} 笔依次交给 `, ic('act'), '；任何一笔出错，整部书就停在那里，报出 ', ic('TraceError'), '。'));
  const turn = KIND['转身'];
  sec.append(h('div', { class: 'stack' },
    rsBlock(RS.actHead, { title: 'act 的开头：先查法术表', fold: 8 }),
    rsBlock(RS.arms['转身'], {
      title: 'match 的一支：转身',
      note(ln) {
        if (ln.includes('if current != old')) return h('span', { class: 'rs-say' }, stamp('查', 'hollow'), turn.checks[0]);
        if (ln.includes('permits(')) return h('span', { class: 'rs-say' }, stamp('查', 'hollow'), turn.checks[1]);
        if (ln.includes('self.people.insert')) return h('span', { class: 'rs-say' }, stamp('改'), `${turn.effects[0]} · 书里 ${turn.count} 次`);
        return null;
      },
    })));
  sec.append(h('h3', { style: 'margin-top:22px' }, `match event 的 26 支`, h('span', { class: 'small muted', style: 'margin-left:10px;font-weight:400' }, '点一支，在侧卷里看源码和书里的用法')));
  sec.append(h('div', { class: 'arm-grid' }, D.kinds.map(k => h('a', { class: 'arm', href: href('kind', k.name) },
    stamp(KIND_GLYPH[k.name]), h('b', null, k.name), h('small', null, `${k.count} 笔 · L${RS.arms[k.name].line}`)))));
  // 真实的一次重放报错：抽掉第二十七回悟空离队那一笔
  const cut = E.find(e => S[e.s].c === 27 && S[e.s].k === 5 && e.i === 3);
  const o = cut.o, at = E[o.at];
  sec.append(h('div', { class: 'grid2', style: 'margin-top:22px' },
    h('div', { class: 'stack' }, rsBlock(RS.items.replay, { title: 'Journey::replay：全书依次重放', fold: 14 }), rsBlock(RS.items.TraceError, { title: '出错时报的位置' })),
    h('div', null, h('h3', null, '一次真实的报错'),
      h('p', { class: 'small muted', style: 'margin-top:0' }, '抽掉第二十七回「', say(cut), '」这一笔，再从那里重放。后文又走了 ', o.followed, ' 笔，到第', o.chapter, '回卡住：'),
      rsLoose(`Err(TraceError {\n    chapter: ${o.chapter},\n    scene: ${o.scene},\n    code: ${JSON.stringify(o.code)},\n    reason: ${JSON.stringify(o.why)},\n})`, '', 'err'),
      h('div', { class: 'row', style: 'margin-top:10px' }, h('a', { class: 'btn', href: readHref(cut.s, cut.idx) }, '读被抽掉的那一段'), h('a', { class: 'btn primary', href: readHref(at.s, at.idx) }, `读第${o.chapter}回卡住的地方`)))));
}

/** permits 表里一行的模式：三段，每段可以是几个名字的「或」，或通配 _。 */
function permitsRow(ln) {
  const m = /^\s*\|?\s*\((.*)\)\s*$/.exec(ln);
  if (!m) return null;
  const parts = m[1].split(',').map(x => x.split('|').map(y => y.trim()));
  return parts.length === 3 ? parts : null;
}
function secPermits(sec) {
  sec.append(lead('处境能不能变，由 ', ic('Status::permits'), ' 里一张 ', ic('matches!'), ' 表说了算。每一行是一条允许的转变；右边是书里真走过几次、谁走的。表里没有的转变——比如被擒的人直接离队——', ic('转身'), ' 一律拒绝。'));
  const walked = [];
  for (const p of PILGRIMS) {
    const segs = T.status[p];
    for (let i = 1; i < segs.length; i++) if (segs[i].v !== '正果') walked.push([p, segs[i - 1].v, segs[i].v]);
  }
  sec.append(rsBlock(RS.items.permits, {
    title: 'impl Status',
    note(ln) {
      const pat = permitsRow(ln);
      if (!pat) return null;
      const ok = (alts, v) => alts.includes('_') || alts.includes(v);
      const hits = walked.filter(([p, a, b]) => ok(pat[0], p) && ok(pat[1], a) && ok(pat[2], b));
      if (!hits.length) return h('span', { class: 'faint small' }, '书里没走过');
      const who = [...new Set(hits.map(x => x[0]))];
      return h('span', { class: 'rs-say' }, h('b', { class: 'num' }, `×${hits.length}`), who.map(p => h('a', { href: href('people', p), title: p, style: 'text-decoration:none' }, face(p, 'sm'))));
    },
    mark: ln => !!permitsRow(ln),
  }));
  sec.append(h('p', { class: 'small muted' }, '每个人的这张表画成图，在人物页的「修行之路」：', PILGRIMS.map(p => h('a', { href: href('people', p), 'data-page': '', style: 'margin-right:10px' }, p))));
}

function secConst(sec) {
  sec.append(lead('法术「先学后用」不等到运行时：', ic('装订!'), ' 在定义 ', ic('BOOK'), ' 的同时写下 ', ic('const _: () = crate::assert_abilities(BOOK);'), '，让编译器在常量求值时把全书走一遍。哪一幕有人没学会就施展，', ic('cargo build'), ' 直接报错（E0080）。下面这张表就是 ', ic('Abilities'), ' 里那块 ', ic('[[bool; 25]; 5]'), ' 合卷时的样子，格子里是施展次数。'));
  sec.append(h('div', { class: 'card', style: 'overflow-x:auto' }, h('div', { class: 'card-h' }, h('h3', null, ic('Abilities.0[who][art]')), h('span', { class: 'small muted' }, '有底色＝true（学会了），点 · 的格子＝false')), abilityMatrix()));
  sec.append(h('div', { class: 'grid2', style: 'margin-top:18px' },
    h('div', { class: 'stack' }, rsBlock(RS.items.Abilities, { title: '五人 × 二十五门的布尔表' }), rsBlock(RS.items['Abilities::apply'], { title: '只在学会时写入；没学会就用，报「尚未学会」' }), rsBlock(RS.items.technique, { title: '谁算施法：易容算施法者的七十二变，念咒算唐僧的紧箍咒' })),
    rsBlock(RS.items.assert_abilities, { title: 'const fn：编译期把全书走一遍', fold: 22 })));
}

function secMachines(sec) {
  sec.append(lead('有几处情节各有自己的小状态机：火焰山怎么扇、人参果有几个、经书走到哪一步、哪只铃会响、紧箍何时脱落、谁该封什么果位。它们都是 ', ic('State'), ' 里的字段，由对应的指令推进。'));
  const evs = ks => E.filter(e => ks.includes(e.k));
  const seq = segs => h('div', { class: 'seq' }, segs.map((sg, i) => [i ? h('span', { class: 'arrow' }, '→') : null,
    sg.e0 != null ? h('a', { class: 'chip plain', href: readHref(E[sg.e0].s, sg.e0) }, Array.isArray(sg.v) ? M(sg.v) : sg.v, h('small', null, ` 第${S[E[sg.e0].s].c}回`)) : h('span', { class: 'chip plain' }, Array.isArray(sg.v) ? M(sg.v) : sg.v, h('small', null, ' 开卷'))]));
  const TABS2 = [
    ['火焰山', () => [rsBlock(RS.items.Mountain), rsBlock(RS.items.fan, { title: 'Mountain::fan' }), rsBlock(RS.items.can_cross)], () => [h('h3', null, '书里走过的值'), seq(T.mountain), h('ol', { class: 'life one', style: 'margin-top:12px' }, evs(['炉砖坠地', '挥扇', '翻越火焰山']).map(e => storyItem(e)))]],
    ['人参果', () => [rsBlock(RS.items.Orchard), rsBlock(RS.items['Orchard::default'], { title: '开卷时枝头三十个' }), rsBlock(RS.items.knock), rsBlock(RS.items.topple), rsBlock(RS.items.revive)], () => [h('h3', null, '书里的每一下'), h('ol', { class: 'life one' }, evs(['打果', '落果入土', '推倒果树', '甘泉活树']).map(e => storyItem(e, { extra: deltaList(e.d.filter(d => d[0] === 'orchard')) })))]],
    ['经书', () => [rsBlock(RS.items.Sutras), rsBlock(RS.items.sutra_step, { title: '每一步的前提' }), rsBlock(RS.items.scrolls)], () => [h('h3', null, '书里走过的值'), seq(T.sutras), h('ol', { class: 'life one', style: 'margin-top:12px' }, evs(['取经']).map(e => storyItem(e)))]],
    ['铃铛', () => [rsBlock(RS.items.BellEffect), rsBlock(RS.items.bell_effect), rsBlock(RS.arms['摇铃'], { title: 'act 里的摇铃' })], () => [h('h3', null, '书里每一次摇铃'), h('ol', { class: 'life one' }, evs(['摇铃']).map(e => storyItem(e)))]],
    ['紧箍', () => [rsBlock(RS.arms['念紧箍咒'], { title: 'act 里的念紧箍咒' }), rsBlock(RS.arms['箍落'], { title: 'act 里的箍落' })], () => [h('h3', null, `念过 ${D.end.chants} 回，最后自己落了`), h('ol', { class: 'life one' }, evs(['念紧箍咒', '箍落']).map(e => storyItem(e)))]],
    ['果位', () => [rsBlock(RS.items.Rank), rsBlock(RS.items.rank), rsBlock(RS.arms['授职'], { title: 'act 里的授职' })], () => [h('h3', null, '五圣受封'), h('ol', { class: 'life one' }, evs(['授职']).map(e => storyItem(e)))]],
  ];
  const seg = h('div', { class: 'seg' });
  const body = h('div', { class: 'grid2', style: 'margin-top:14px' });
  function show(i) {
    for (const [j, b] of [...seg.children].entries()) b.setAttribute('aria-pressed', String(i === j));
    const [, code, book] = TABS2[i];
    body.replaceChildren(h('div', { class: 'stack' }, code()), h('div', { class: 'card' }, book()));
  }
  TABS2.forEach(([name], i) => seg.append(h('button', { type: 'button', onclick: () => show(i) }, name)));
  sec.append(seg, body);
  show(0);
}

function secFinish(sec) {
  sec.append(lead('读到最后一幕，还要过 ', ic('State::finish'), ' 这一关：十项条件缺一不可。右边是每一项在书里从第几回起成立，点一下读那一段。'));
  const LINES = [['self.trials.len() != 81', 0], ['self.sutras != Sutras::传入东土', 1], ['self.ranks.len() != PILGRIMS.len()', 2], ['!self.crossed', 3], ['self.mountain != Mountain::断根', 4],
    ['!self.hoop_released', 5], ['in crate::CLOSING_OWNERS', 6], ['!self.faces.is_empty()', 7], ['!self.trapped.is_empty()', 8], ['!self.threads.is_empty()', 9]];
  sec.append(rsBlock(RS.items.finish, {
    title: 'impl State',
    note(ln) {
      const hit = LINES.find(([needle]) => ln.includes(needle));
      if (!hit) return null;
      const f = D.finish[hit[1]];
      const e = f.at != null ? E[f.at] : null;
      return h('span', { class: 'rs-say' }, h('span', { class: 'lamp' + (f.ok ? ' on' : '') }, f.ok ? '✓' : '✗'), f.name,
        e ? h('a', { href: readHref(e.s, e.idx), class: 'small' }, ` 第${S[e.s].c}回起`) : h('span', { class: 'small faint' }, ' 开卷即成立'));
    },
    mark: ln => LINES.some(([needle]) => ln.includes(needle)),
  }));
  sec.append(rsBlock(RS.items.CLOSING_OWNERS, { title: '合卷时各有归处的二十四件宝物', fold: 8 }));
}

function secRehearse(sec) {
  const tally = { conflict: 0, unfinished: 0, consistent: 0 };
  for (const e of E) tally[e.o.v]++;
  sec.append(lead(ic('Journey::rehearse'), ' 把某一笔换掉或删去，从那里接着重放后文，交回一个 ', ic('Verdict'), `。页面上每一笔旁边的「抽掉此笔……」，就是它对全书 ${fmt(E.length)} 笔逐一删去的结果。`));
  const COUNT = { Rejected: null, Conflict: tally.conflict, Unfinished: tally.unfinished, Consistent: tally.consistent };
  const WORD = { Rejected: '删去不会当场被拒；改写成别的指令才可能', Conflict: '笔抽掉后，后文某一笔过不去', Unfinished: '笔抽掉后后文都过得去，合卷不圆满', Consistent: '笔抽掉也无妨' };
  sec.append(h('div', { class: 'stack' },
    rsBlock(RS.items.Verdict, {
      title: 'enum Verdict',
      note(ln) {
        const m = /^\s+(Rejected|Conflict|Unfinished|Consistent)\b/.exec(ln);
        if (!m) return null;
        const n = COUNT[m[1]];
        return h('span', { class: 'rs-say' }, n == null ? h('span', { class: 'faint' }, WORD[m[1]]) : [h('b', { class: 'num' }, fmt(n)), ' ', WORD[m[1]]]);
      },
    }),
    h('div', { style: 'margin-top:18px' }, h('h3', null, '全书逐笔删去'), verdictStrip(tally),
      h('h3', { style: 'margin-top:18px' }, '牵得最远的几笔'),
      h('ol', { class: 'life' }, E.filter(e => e.o.v === 'conflict').sort((a, b) => (E[b.o.at].pos - b.pos) - (E[a.o.at].pos - a.pos)).slice(0, 6).map(e =>
        storyItem(e, { quote: false, extra: h('div', { class: 'small' }, omitTag(e.o, e.idx), h('span', { class: 'muted' }, ` 隔了 ${S[E[e.o.at].s].c - S[e.s].c} 回：${e.o.why}`)) })).slice(0, 6)))));
  sec.append(rsBlock(RS.items.rehearse, { title: 'Journey::rehearse', fold: 12 }));
}
function verdictStrip(t) {
  const total = t.conflict + t.unfinished + t.consistent;
  const parts = [['conflict', 'var(--critical)', '崩坏'], ['unfinished', 'var(--warning)', '不圆满'], ['consistent', 'var(--rule-2)', '无妨']];
  return h('div', null,
    h('div', { class: 'vstrip' }, parts.map(([k, c, w]) => hover(h('i', { style: `flex:${t[k]};background:${c}`, tabindex: 0 }), () => frag(h('div', { class: 'tip-h' }, w), h('div', null, h('span', { class: 'tip-v' }, t[k]), ` 笔 · ${Math.round(t[k] / total * 100)}%`))))),
    legend(parts.map(([k, c, w]) => [sw(c), `${w} ${t[k]}`])));
}
