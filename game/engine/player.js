import { $, all, el, btn, txt, sub, row, panels, toast } from "./dom.js";
import { archive, WEB_SAVE_NOTE } from "./archive.js";
import { Timeline } from "./timeline.js";
import { native, handoff, call } from "./bridge.js";
import { workbench } from "./workbench.js";
import { gameplay } from "./gameplay.js";

const query = new URLSearchParams(location.search);
const parse = (name, fallback) => Number(query.get(name)) || fallback;
const clock = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");

export async function play({ data, replay, view, adapter: a }) {
  const book = data.book,
    len = book.events.length;
  const sim = new Timeline(book, a.apply, a.seconds ?? 1.4);
  const primary = replay(data.edits);
  sim.load(primary);
  if (a.challenge === false) $("#danger").hidden = true;
  const initial = {
    ref: "main",
    edits: data.edits,
    title: data.edits.length ? "当前书稿" : "原著",
    anchor: 0,
  };
  const mutable = { branch: initial, branches: [initial], run: null, jumped: true };
  const history = archive(data, (items) => {
    mutable.branches = items;
    $("#count").textContent = items.length;
    const current = items.find((x) => x.ref === mutable.branch.ref);
    if (current) mutable.branch = current;
  });
  let wasPlaying = false;
  const panel = panels(
    () => {
      wasPlaying = !sim.paused;
      sim.paused = true;
      controls();
    },
    (resume) => {
      if (resume && wasPlaying && !sim.ended && !mutable.run?.pending) sim.paused = false;
      controls();
    },
  );
  const current = () => book.events[sim.index];
  const sceneFor = (i) => book.scenes[book.events[i].s];
  const titleFor = (i) => book.chapters[sceneFor(i).c - 1].title;
  const chapter = (i) => "第 " + sceneFor(i).c + " 回";
  const setCamera = (name) => {
    for (const b of all("[data-mode]"))
      b.setAttribute("aria-pressed", b.dataset.mode === name ? "true" : "false");
    scenery?.mode(name);
  };
  let frame = {},
    scenery = null,
    drawNeeded = true,
    refresh = true;
  const ctx = {
    data,
    book,
    a,
    replay,
    sim,
    history,
    mutable,
    panel,
    current,
    sceneFor,
    titleFor,
    chapter,
    seek,
    load,
    controls,
    setSpeed,
    home,
    playFrom,
    update() {
      refresh = true;
      mutable.jumped = true;
      drawNeeded = true;
      controls();
    },
  };
  const desk = workbench(ctx),
    game = gameplay(ctx, desk);
  Object.assign(ctx, { desk, game });
  $("#brand").textContent = a.name;
  $("#mark").textContent = a.mark === "站" ? "航程" : "历" + a.mark;
  $("#rush span").textContent = len < 400 ? "快速通关" : "一分钟速通";
  $("#quota").textContent = "/ " + a.milestones.length;
  $("#seek").max = len - 1;
  function tickMarks() {
    const ticks = $("#ticks");
    ticks.replaceChildren();
    for (const m of a.milestones) {
      const node = el("i", { class: m.n % 10 === 0 ? "big" : "" });
      node.style.left = (m.index / (len - 1)) * 100 + "%";
      ticks.append(node);
    }
    if (mutable.run)
      for (const w of mutable.run.waves) {
        const node = el("i", { class: "risk" });
        node.style.left = (w.index / (len - 1)) * 100 + "%";
        ticks.append(node);
      }
  }
  function controls() {
    $("#toggle use").setAttribute("href", sim.ended ? "#i-replay" : sim.paused ? "#i-play" : "#i-pause");
    $("#toggle").setAttribute("aria-label", sim.ended ? "重播" : sim.paused ? "播放" : "暂停");
    $("#prev").disabled = !!mutable.run || !sim.index;
    $("#next").disabled = !!mutable.run || sim.index >= sim.last;
    $("#seek").disabled = !!mutable.run;
    const run = mutable.run;
    $("#danger").classList.toggle("live", !!run);
    $("#danger span").textContent = run
      ? "护符 " +
        (run.lives - run.decisions.filter(Boolean).length) +
        " · 劫变 " +
        run.decisions.length +
        "/" +
        run.waves.length
      : "劫变挑战";
    $("#which span").textContent = run ? "挑战 · " + run.seed : mutable.branch.title;
    for (const b of all("[data-speed]")) {
      const on = Number(b.dataset.speed) === sim.speed;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    }
    drawNeeded = true;
  }
  function setSpeed(value) {
    if (![1, 4, 16, 32, 128].includes(value)) return;
    sim.speed = value;
    controls();
  }
  function load(branch, result, start, autoplay = false) {
    mutable.run = null;
    mutable.branch = branch;
    sim.load(result, start);
    sim.paused = !autoplay;
    tickMarks();
    ctx.update();
  }
  function home(autoplay = true) {
    panel.close(false);
    load(mutable.branches.find((x) => x.ref === "main") ?? initial, primary, 0, autoplay);
  }
  function playFrom(index) {
    sim.seek(index);
    sim.paused = false;
    ctx.update();
  }
  function seek(index) {
    if (mutable.run) {
      if (!panel.active) game.startScreen();
      return false;
    }
    panel.close(false);
    sim.seek(index);
    if (index > sim.last) toast("这个世界在 " + sim.result.conflict.at + " 停下了");
    ctx.update();
    return true;
  }
  function toggle() {
    if (mutable.run?.pending) return game.interrupt();
    if (sim.ended) {
      if (mutable.run) return game.startScreen();
      playFrom(0);
    } else sim.paused = !sim.paused;
    controls();
  }
  function catalog() {
    const content = panel.open(book.chapters.length + " 回 · 行程", "catalog");
    const search = el("input", {
      type: "search",
      placeholder: "搜索回数、地名、事件或人物",
      "aria-label": "搜索回目",
    });
    const list = el("div", { class: "catalog-list" });
    const mode = el("select", { "aria-label": "按回目或历难浏览" });
    mode.append(
      el("option", { value: "chapters" }, "按回目"),
      el("option", { value: "trials" }, "按" + a.mark),
    );
    const items = book.chapters.map((ch, i) => {
      const index = sim.chapters[i];
      return {
        index,
        number: ch.n,
        label: ch.title,
        detail: ch.couplet,
        search: [
          ch.n,
          ch.title,
          ch.couplet,
          ...ch.scenes.map((k) => book.scenes[k].place),
          ...book.events.slice(index, sim.chapters[i + 1]).map((e) => e.literal),
        ].join(" "),
      };
    });
    const trials = a.milestones.map((m) => ({
      number: m.n,
      index: m.index,
      label: m.name,
      detail: chapter(m.index) + " · " + sceneFor(m.index).place,
      search: m.n + " " + m.name + " " + sceneFor(m.index).place,
    }));
    const render = () => {
      list.replaceChildren();
      const entries = mode.value === "trials" ? trials : items;
      for (const [i, it] of entries.entries()) {
        if (!it.search.includes(search.value.trim())) continue;
        const active = sim.index >= it.index && sim.index < (entries[i + 1]?.index ?? Infinity);
        const button = btn(
          [
            el("span", {}, String(it.number).padStart(2, "0")),
            el("div", {}, el("b", {}, it.label), el("small", {}, it.detail)),
          ],
          () => seek(it.index),
          "entry" + (active ? " selected" : ""),
        );
        if (mutable.run || it.index > sim.last) button.disabled = true;
        list.append(button);
      }
      if (!list.childElementCount) list.append(txt("没有匹配的回目。"));
    };
    search.oninput = mode.onchange = render;
    content.append(row(search, mode));
    if (mutable.run) content.append(txt("挑战中只能顺行，结束后可跳转。", "muted"));
    content.append(list);
    render();
    list.querySelector(".selected")?.scrollIntoView({ block: "center" });
  }
  function statePanel() {
    const st = sim.stateAt(sim.index),
      content = panel.open("行程与状态");
    content.append(
      txt(chapter(sim.index) + " · " + sceneFor(sim.index).place, "eyebrow"),
      sub("同行人物"),
    );
    for (const m of a.members(st)) content.append(row(el("b", {}, m.name), txt(m.state)));
    content.append(sub("当前世界"));
    for (const [name, value] of a.facts(st)) content.append(row(el("b", {}, name), txt(value)));
    if (st.threads?.length) content.append(sub("尚未了结"), txt(st.threads.join(" · ")));
    content.append(
      btn("查看本步源码", () => desk.source(sim.index), "dark"),
      btn("跳转回目", catalog),
    );
  }
  function help() {
    const content = panel.open("怎么玩", "compact");
    content.append(
      txt(
        a.title +
          "  ·  " +
          book.chapters.length +
          " 回 / " +
          book.scenes.length +
          " 幕 / " +
          len +
          " 条事件",
        "eyebrow",
      ),
      sub("俯看自动推演"),
      txt(
        "角色自己行动。拖动画面调整镜头，滚轮或双指缩放。空格暂停，方向键逐事件前进或后退，双击画面复位。",
      ),
      sub("劫变挑战"),
      txt("六次事件将被抹去。用三张护符留下必不可少的事件，守住全部合卷条件。挑战中不能跳过劫变。"),
      sub("分出一个世界"),
      txt(
        "修改或跳过事件，先预演，再保存为 Git 分支。可在「世界」导出整本书与全部分支。清除站点数据前请先备份。",
      ),
      ...(native() ? [] : [txt(WEB_SAVE_NOTE, "rule")]),
      row(
        btn("开始挑战", game.startScreen, "dark"),
        btn("查看源码", () => desk.source(sim.index)),
        btn("继续观看", () => panel.close()),
      ),
    );
  }
  const opening = Number.isInteger(parse("chapter", 1)) ? sim.chapters[parse("chapter", 1) - 1] : 0;
  sim.seek(sim.byId.get(query.get("event")) ?? opening ?? 0);
  sim.paused = query.has("pause") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  setSpeed(parse("speed", 1));
  tickMarks();
  for (const b of all("[data-mode]")) b.onclick = () => setCamera(b.dataset.mode);
  for (const b of all("[data-speed]"))
    b.onclick = () => {
      setSpeed(Number(b.dataset.speed));
      if (sim.paused) toggle();
    };
  $("#toggle").onclick = toggle;
  $("#prev").onclick = () => seek(sim.index - 1);
  $("#next").onclick = () => seek(sim.index + 1);
  $("#rush").onclick = () => {
    setSpeed(len < 400 ? 4 : 32);
    if (sim.paused) toggle();
  };
  $("#danger").onclick = game.startScreen;
  $("#ledger").onclick = statePanel;
  $("#catalog").onclick = $("#chapter").onclick = catalog;
  $("#action").onclick = $("#source").onclick = () => desk.source(sim.index);
  $("#worlds").onclick = $("#which").onclick = desk.worlds;
  $("#edit").onclick = () => desk.edit(sim.index);
  $("#help").onclick = $("#about").onclick = help;
  $("#atlas").onclick = () => desk.atlas(sim.index);
  $("#seek").oninput = (e) => seek(Number(e.target.value));
  $("#seek").onpointermove = (e) => {
    const b = e.target.getBoundingClientRect(),
      x = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
    const i = Math.round(x * (len - 1)),
      t = $("#tooltip");
    t.textContent = chapter(i) + " · " + sceneFor(i).place;
    t.hidden = false;
    t.style.left = Math.min(b.width - t.offsetWidth / 2, Math.max(t.offsetWidth / 2, b.width * x)) + "px";
  };
  $("#seek").onpointerleave = () => ($("#tooltip").hidden = true);
  $("#seek").onpointerup = () => ($("#tooltip").hidden = true);
  window.addEventListener("keydown", (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || panel.active) return;
    if (e.code === "Space" && document.activeElement?.tagName !== "BUTTON") {
      e.preventDefault();
      toggle();
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      seek(sim.index + (e.key === "ArrowLeft" ? -1 : 1));
    }
    if (e.key.toLowerCase() === "g") catalog();
    if (e.key.toLowerCase() === "r") desk.edit(sim.index);
  });
  if (native()) {
    const payload = query.get("remix");
    if (payload)
      try {
        const transfer = handoff(data, payload);
        const preview = replay(transfer.edits);
        if (JSON.stringify(preview.edits) !== JSON.stringify(primary.edits)) {
          const match = (await history.list()).find(
            (b) => JSON.stringify(b.edits) === JSON.stringify(preview.edits),
          );
          const branch =
            match ??
            (await history.fork({
              parent: "main",
              title: "来自网页",
              anchor: transfer.index,
              result: preview,
            }));
          load(branch, preview, transfer.index);
        } else sim.seek(transfer.index);
      } catch (error) {
        toast(error.message);
      }
  }
  function refreshUI() {
    const pending = mutable.run?.pending;
    const index = pending ? mutable.run.waves[mutable.run.decisions.length].index : sim.index;
    const e = book.events[index],
      s = sceneFor(index),
      st = sim.stateAt(sim.index),
      code = sim.code(index);
    frame = { index, state: st, code };
    $("#place").textContent = s.place.split(" · ").at(-1);
    $("#chapter").textContent = chapter(index) + "　" + titleFor(index) + "　·　第 " + s.k + " 幕";
    $("#action").textContent = sim.result.conflict?.index === index ? "因果冲突" : a.describe(e, code);
    $("#result").textContent = a.outcome(st);
    $("#trials").textContent = a.progress(st);
    $("#step").textContent = index + 1 + " / " + len;
    $("#seek").value = index;
    $("#seek").setAttribute("aria-valuetext", chapter(index) + " " + s.place + " " + e.at);
    $("#elapsed").style.width = (100 * index) / (len - 1) + "%";
    const team = $("#team");
    const members = a.members(st).filter((m) => m.state !== "未现");
    const key = members.map((m) => m.name + "-" + m.state).join("/");
    if (team.dataset.key !== key) {
      const dyes = ["#a2311d", "#b76c14", "#55446f", "#33706a", "#6d7463"];
      team.dataset.key = key;
      team.replaceChildren(
        ...members.map((m) => {
          const node = btn(
            [el("b", {}, m.name[0]), m.name.slice(1), el("small", {}, m.state)],
            statePanel,
            m.dim ? "absent" : "",
          );
          node.style.setProperty("--robe", dyes[a.cast.indexOf(m.name) % dyes.length]);
          return node;
        }),
      );
    }
    controls();
  }
  controls();
  refreshUI();
  try {
    scenery = await view({ book, seek, setCamera, adapter: a });
  } catch (error) {
    console.error(error);
    $("#cameras").hidden = true;
    toast("三维场景无法启动，请检查 WebGL 2。仍可推演、改写与导出。", 11000);
  }
  setCamera(["near", "sky"].includes(query.get("view")) ? query.get("view") : "track");
  let last = 0,
    paint = 0;
  function animate(now) {
    requestAnimationFrame(animate);
    if (document.hidden && paint) {
      last = now;
      return;
    }
    const dt = last ? Math.max(0, Math.min((now - last) * 0.001, 0.5)) : 0;
    last = now;
    const wave = mutable.run?.waves[mutable.run.decisions.length];
    const signal = sim.tick(dt, wave?.index);
    if (signal === "interrupt") {
      mutable.run.pending = true;
      refresh = true;
      game.interrupt();
    }
    if (signal === "end") game.end();
    if (frame.index !== (mutable.run?.pending ? wave.index : sim.index) || refresh) {
      refreshUI();
      refresh = false;
    }
    const left = Math.ceil((Math.max(0, sim.last + 1 - sim.position) * sim.seconds) / sim.speed);
    const eta =
      (sim.ended ? "已结束" : sim.paused ? "暂停 · " : "剩余 ") + (sim.ended ? "" : clock(left));
    if ($("#eta").textContent !== eta) $("#eta").textContent = eta;
    const wait = mutable.run?.pending ? 30 : panel.active ? 88 : sim.paused ? 40 : 16;
    if (!drawNeeded && now - paint < wait) return;
    const delta = Math.max(0, Math.min(0.25, (now - paint) / 1000));
    paint = now;
    const pending = !!mutable.run?.pending;
    const ahead = wave ? ((wave.index - sim.position) * sim.seconds) / sim.speed : Infinity;
    const warning = pending ? 1 : Math.max(0, 1 - ahead / 1.32);
    const beat = mutable.run?.feedback;
    const age = beat ? (now - beat.at) / 805 : Infinity;
    const pulse = !pending && age >= 0 && age < 1 ? { age, guard: beat.guard } : null;
    try {
      scenery?.draw(
        {
          ...frame,
          position: pending ? frame.index : sim.position,
          phase: pending ? 0 : sim.position - sim.index,
          paused: sim.paused,
          warning,
          pending,
          pulse,
          speed: sim.speed,
          jumped: mutable.jumped,
        },
        delta,
      );
    } catch (error) {
      console.error(error);
      scenery = null;
      toast("三维场景异常 · " + error.message, 10000);
    }
    drawNeeded = mutable.jumped = false;
  }
  animate(performance.now());
  if (native() && scenery) call("firstFrame").catch(() => {});
  $("#loading").classList.add("done");
  setTimeout(() => $("#loading").remove(), 380);
  document.documentElement.dataset.ready = "yes";
  if (native() && query.get("remix")) desk.edit(sim.index, "agent");
  ctx.markTicks = tickMarks;
  if (query.has("challenge") && a.challenge !== false) game.begin(parse("challenge", 1));
  if (query.get("panel") === "source") desk.source(sim.index);
  if (query.get("panel") === "edit") desk.edit(sim.index);
  // IndexedDB is not required for reading or replay. Initialization errors are surfaced at save time.
  setTimeout(() => history.list().catch(() => {}), 850);
}
