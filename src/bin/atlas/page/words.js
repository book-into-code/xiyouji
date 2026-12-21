/* 白话：把每一笔天书念成一句故事话。只换说法，不改含义；原文永远放在旁边可查。 */

const W = {
  who: p => p in PIDX ? h('a', { class: 'who', href: href('people', p), style: `text-decoration-color:${pc(p)}` }, p) : h('span', { class: 'who' }, p),
  item: t => h('a', { href: href('treasures', t) }, t),
  art: a => h('a', { href: href('art', a) }, a),
  thread: t => h('a', { class: 'q', href: href('threads', t) }, `「${t}」`),
};

/** 处境变化的说法。 */
function turnWords(p, from, to) {
  const P = W.who(p);
  if (to === '被擒') return [P, ' 被妖魔擒去'];
  if (from === '被擒' && to === '同行') return [P, ' 脱险归队'];
  if (to === '受伤') return [P, ' 负了伤'];
  if (from === '受伤' && to === '同行') return [P, ' 伤愈，照旧赶路'];
  if (to === '虎身') return [P, ' 被妖法变作一只猛虎'];
  if (from === '虎身') return [P, ' 恢复人身'];
  if (to === '离队') return [P, ' 离队而去'];
  if (from === '离队' && to === '同行') return [P, ' 重回队中'];
  if (to === '同行') return [P, ' 加入取经的队伍'];
  if (to === '正果') return [P, ' 修成正果'];
  const first = from === '未现' ? '登场，' : '';
  const words = {
    石猴: '是石中迸出的一只猴', 猴王: '当上了美猴王', 学道: '拜师学道', 弼马温: '上天做了弼马温', 齐天大圣: '自称齐天大圣',
    下狱: '获罪下狱', 炉中: '被投进八卦炉', 山下: '被压在五行山下', 金蝉子: '本是如来座下的金蝉子', 江流儿: '成了江上漂来的江流儿',
    法师: '出家做了法师', 候经: '在此等候取经人',
  };
  return [P, ' ', first, words[to] || `成为「${to}」`];
}

const SUTRA_WORDS = { 无字经: '先领到一部无字的白纸经', 有字经: '换回有字真经', 经卷落水: '经卷落进了通天河', 晒经留痕: '石上晒经，留下残痕', 传入东土: '真经传入东土' };

/** 一笔天书的白话。返回带链接的句子。 */
function say(e) {
  const a = e.a, w = W;
  let kids;
  switch (e.k) {
    case '转身': kids = turnWords(a[0], a[1], a[2]); break;
    case '易容': kids = a[0] === a[1] ? [w.who(a[0]), ` 摇身一变，化作${a[2]}的模样`] : [w.who(a[0]), ' 施法把 ', w.who(a[1]), ` 变成${a[2]}的模样`]; break;
    case '复貌': kids = a[0] === a[1] ? [w.who(a[0]), ' 现出本相'] : [w.who(a[0]), ' 让 ', w.who(a[1]), ' 现出本相']; break;
    case '习得': kids = [w.who(a[0]), ' 学会了 ', w.art(a[1])]; break;
    case '施展': kids = [w.who(a[0]), ' 使出 ', w.art(a[1])]; break;
    case '得宝': kids = [w.item(a[0]), ' 现世，归 ', w.who(a[1]), ' 所有']; break;
    case '易手': kids = [w.item(a[0]), ' 从 ', w.who(a[1]), ' 手里到了 ', w.who(a[2]), ' 手里']; break;
    case '动用': kids = [w.who(a[1]), ' 祭起 ', w.item(a[0])]; break;
    case '起因': kids = ['埋下伏笔 ', w.thread(a[0])]; break;
    case '了结': kids = ['伏笔 ', w.thread(a[0]), ' 有了下文：', h('span', { class: 'em' }, a[1])]; break;
    case '历难': kids = [`历第${cn(a[0])}难：`, h('b', null, a[1])]; break;
    case '套走': kids = ['金刚琢一套，收走了 ', w.who(a[1]), ' 的 ', w.item(a[0])]; break;
    case '呼名': kids = [w.who(a[1]), ' 举起 ', w.item(a[0]), ` 叫一声「${a[2]}」`, a[3] ? ['，', w.who(a[3]), ' 应声被收了进去'] : '，没有人应声']; break;
    case '出宝': kids = [w.who(a[1]), ' 从 ', w.item(a[0]), ' 里脱身']; break;
    case '打果': kids = [w.who(a[0]), ` 用金击子打下 ${a[1]} 个人参果，稳稳接住`]; break;
    case '落果入土': kids = [w.who(a[0]), ' 打落一个人参果，没接住，钻进土里不见了']; break;
    case '推倒果树': kids = [w.who('悟空'), ' 一怒推倒了人参果树']; break;
    case '甘泉活树': kids = ['观音用净瓶甘泉救活了果树']; break;
    case '炉砖坠地': kids = ['八卦炉的砖落到人间，化作火焰山']; break;
    case '挥扇': kids = [w.who('悟空'), ' 举起 ', w.item(a[0]), ` 扇了 ${a[1]} 下`]; break;
    case '翻越火焰山': kids = ['师徒越过了火焰山']; break;
    case '摇铃': kids = [w.who(a[1]), ' 摇动 ', w.item(a[0]), a[2] === '烟火飞沙' ? '，烟火飞沙一齐涌出' : '，却只是空响']; break;
    case '念紧箍咒': kids = [w.who('唐僧'), ' 念起紧箍咒，', w.who('悟空'), ' 头疼难忍']; break;
    case '取经': kids = [SUTRA_WORDS[a[0]] || `经书：${a[0]}`]; break;
    case '授职': kids = [w.who(a[0]), ' 受封 ', h('b', null, a[1])]; break;
    case '箍落': kids = [w.who('悟空'), ' 头上的紧箍自己落了']; break;
    default: kids = [e.k];
  }
  return h('span', { class: 'say' }, kids);
}
const sayText = e => say(e).textContent;

/** 判词的白话。 */
const VERDICT_WORDS = {
  conflict: { cls: 'critical', seal: '断', title: '天命崩坏', short: '后文崩坏' },
  unfinished: { cls: 'warning', seal: '缺', title: '功亏一篑', short: '难以圆满' },
  consistent: { cls: 'good', seal: '成', title: '无伤大局', short: '无妨' },
  rejected: { cls: 'critical', seal: '拒', title: '此笔不成', short: '当场不成' },
};
