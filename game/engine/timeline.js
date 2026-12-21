// Player time is continuous. Story time is an ordered sequence of validated events.
// Always stop *before* applying an invalid event or a pending intervention, even at 128x.
export class Timeline {
  constructor(book, apply, seconds = 1.3) {
    this.book = book;
    this.apply = apply;
    this.seconds = seconds;
    this.byId = new Map(book.events.map((e, i) => [e.at, i]));
    if (this.byId.size !== book.events.length) throw Error("事件位置必须唯一");
    this.chapters = book.chapters.map((c) => book.events.findIndex((e) => e.s === c.scenes[0]));
    this.paused = true;
    this.speed = 4;
  }
  load(result, start = 0) {
    const limit = result.conflict?.index ?? this.book.events.length;
    if (result.deltas.length !== limit) throw Error("规则引擎与故事的事件数不同");
    this.result = result;
    this.overrides = new Map(result.edits.map(({ at, code }) => [at, code]));
    this.last = Math.min(this.book.events.length - 1, limit);
    this.frames = new Map();
    const st = structuredClone(this.book.initial);
    for (let i = 0; i <= limit; i++) {
      if (i % 32 === 0) this.frames.set(i, structuredClone(st));
      if (i < limit) this.apply(st, result.deltas[i]);
    }
    this.seek(start);
  }
  stateAt(index) {
    const end = Math.max(0, Math.min(this.result.deltas.length, index + 1));
    const offset = end - (end % 32);
    const st = structuredClone(this.frames.get(offset));
    for (let i = offset; i < end; i++) this.apply(st, this.result.deltas[i]);
    return st;
  }
  code(index) {
    const e = this.book.events[index];
    return this.overrides.has(e.at) ? this.overrides.get(e.at) : e.literal;
  }
  seek(index) {
    this.position = Math.min(this.last, Math.max(0, Math.floor(index)));
    this.ended = false;
    this.paused = true;
  }
  get index() {
    return Math.floor(this.position);
  }
  tick(elapsed, stopBefore = Infinity) {
    if (this.paused || this.ended) return;
    this.position += (Math.max(0, elapsed) * this.speed) / this.seconds;
    if (this.position >= stopBefore && stopBefore <= this.last) {
      this.seek(stopBefore - 1);
      return "interrupt";
    }
    const cutoff = this.result.conflict ? this.last : this.last + 1;
    if (this.position >= cutoff) {
      this.seek(this.last);
      this.ended = true;
      return "end";
    }
  }
}

// Draw independent windows, not just a fixed list of alternate endings. The safe route must
// actually finish in the book's rule engine. Each other omission must break that route.
export function challenge(book, replay, seed, rounds = 6, lives = 3) {
  let rand = seed >>> 0;
  const draw = (n) => {
    rand = (Math.imul(1664525, rand) + 1013904223) >>> 0;
    return Math.floor((rand / 4294967296) * n);
  };
  const flags = Array.from({ length: rounds }, (_, i) => i < lives);
  for (let i = flags.length - 1; i > 0; i--) {
    const j = draw(i + 1);
    [flags[i], flags[j]] = [flags[j], flags[i]];
  }
  const pool = book.events
    .map((e, i) => ({ i, e }))
    .filter(({ i, e }) => i > 0 && e.o && e.hazard !== false);
  for (let attempt = 0; attempt < 12; attempt++) {
    const waves = flags.map((danger, j) => {
      const all = pool.filter(
        ({ i, e }) =>
          Math.floor((i * rounds) / book.events.length) === j && (e.o.v !== "consistent") === danger,
      );
      if (!all.length) throw Error("本书缺少可供这一局使用的事件");
      const { e, i } = all[draw(all.length)];
      return { index: i, at: e.at, danger };
    });
    const safe = waves.filter((w) => !w.danger).map((w) => ({ at: w.at, code: null }));
    if (!replay(safe).passed) continue;
    if (waves.filter((w) => w.danger).every((w) => !replay([...safe, { at: w.at, code: null }]).passed))
      return { seed, waves, lives, decisions: [], hints: 1 };
  }
  throw Error("本轮无法构成可解挑战，请再试一次");
}
