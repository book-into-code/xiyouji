import { el, btn, row, txt, sub, code } from "./dom.js";

// Smaller novels can derive an explorable index directly from their typed arguments and deltas.
// Large projects may additionally ship their own verified atlas and reader documents.
export function atlasFor(ctx, index) {
  const { panel, sim, mutable, book, a, sceneFor, chapter, desk, seek } = ctx;
  const body = panel.open("故事图谱 · " + a.title, "worlds");
  const tabs = row(),
    content = el("div", { class: "inspector generic" });
  const groups = {
    章回: book.chapters.map((ch) => ch.title),
    ...a.atlasGroups,
    规则: a.goals.map((g) => g.name),
  };
  let picked = "章回";
  body.append(tabs, content);
  function show(mode, selected) {
    picked = mode;
    const values = groups[mode];
    selected ??= values[0];
    tabs.replaceChildren(
      ...Object.keys(groups).map((k) =>
        btn(k, () => show(k), "switch" + (k === picked ? " selected" : "")),
      ),
    );
    content.replaceChildren(
      row(...values.map((v) => btn(v, () => show(picked, v), "small" + (v === selected ? " on" : "")))),
    );
    if (mode === "规则") {
      const i = values.indexOf(selected);
      content.append(
        sub(selected),
        txt(
          sim.result.checks[i] ? "此世界满足该条件" : "此世界未满足该条件",
          sim.result.checks[i] ? "ok-text" : "bad",
        ),
        txt("事件约束", "eyebrow"),
        ...a.rules.map((s) => el("pre", {}, code(s))),
      );
      return;
    }
    const chapterIndex = values.indexOf(selected);
    const events = book.events
      .map((e, i) => ({ e, i }))
      .filter(({ i, e }) => {
        if (mode === "章回") return sceneFor(i).c === chapterIndex + 1;
        const literal = sim.code(i);
        return (
          literal !== null &&
          (literal === e.literal
            ? e.a.includes(selected) || e.k === selected
            : literal.includes(selected))
        );
      });
    if (mode === "章回") {
      const ch = book.chapters[chapterIndex];
      content.append(
        sub(ch.title),
        ...ch.scenes.flatMap((s) => book.scenes[s].text.map((t) => txt(t, "passage"))),
      );
    } else content.append(sub(selected), txt(events.length + " 次出现", "muted"));
    for (const { e, i } of events) {
      const reached = i < sim.result.deltas.length;
      content.append(
        el(
          "section",
          { class: "entry-block" },
          txt(chapter(i) + " · " + sceneFor(i).place + (reached ? "" : " · 未执行"), "eyebrow"),
          code(sim.code(i) ?? "∅ " + e.literal),
          txt(a.explain(e), "muted"),
          row(
            btn("定位", () => seek(i), "small", { disabled: !!mutable.run || !reached }),
            btn("源码", () => desk.source(i), "link"),
          ),
        ),
      );
    }
  }
  show("章回", book.chapters[sceneFor(index).c - 1].title);
}
