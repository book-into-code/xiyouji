import { $, el } from "./dom.js";

// Token offsets use UTF-16, the same units as the source ranges emitted by the book packer.
// Never parse source as HTML. Links only target known locations in this book's snapshot.
const token =
  /"(?:[^"\\]|\\.)*"|\/\/.*|[\p{Letter}_][\p{Letter}\p{Number}_]*!?|\b\d+(?:\.\d+)?\b|=>|->|::/gu;
const keywords = new Set(
  "as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while".split(
    " ",
  ),
);

function link(label, hint, go) {
  return el(
    "a",
    {
      href: "#",
      title: hint,
      onclick: (e) => {
        e.preventDefault();
        go();
      },
    },
    label,
  );
}

function paint(str, jump, plain) {
  if (plain) return [str];
  const spans = [];
  let prev = 0;
  for (const match of str.matchAll(token)) {
    const [t] = match,
      i = match.index;
    if (i > prev) spans.push(str.slice(prev, i));
    const comment = t.startsWith("//"),
      quote = t.startsWith('"');
    const type = comment
      ? "comment"
      : quote
        ? "string"
        : keywords.has(t)
          ? "keyword"
          : t.endsWith("!")
            ? "macro"
            : /^\d/.test(t)
              ? "number"
              : /^([A-Z]|\p{Script=Han})/u.test(t)
                ? "variant"
                : str[i + t.length] === "("
                  ? "function"
                  : "";
    const def = jump(t);
    let node = t;
    if (def) node = link(t, def.title, def.open);
    else if (type) node = el("span", {}, t);
    if (type) node.className = type;
    spans.push(node);
    prev = i + t.length;
  }
  spans.push(str.slice(prev));
  return spans;
}

// A single file and a location breadcrumb. The file picker exists only while it is being used.
export function reader(ctx, index, mount, { inline = false } = {}) {
  const { data, book, sim, panel } = ctx;
  const event = book.events[index];
  const files = { ...data.files, [data.path]: sim.result.source };
  const defs = { ...book.rust?.symbols, ...book.rust?.items, ...book.rust?.arms, ...ctx.a.definitions };
  const history = [];
  const head = inline ? el("div", { class: "path" }) : $("#headline");
  const view = el("div", { class: "codeview", tabIndex: 0, "aria-label": "带行号的源码" });
  const pane = el("div", { class: "file" }, inline ? head : null, view);
  const origin = event.loc;
  const lineMap = new Map();
  const ids = new Map();
  for (const [i, e] of book.events.entries()) {
    const key = e.loc.file + ":" + e.loc.line;
    if (!lineMap.has(key)) lineMap.set(key, []);
    lineMap.get(key).push(i);
    ids.set(e.at, i);
  }
  let selection, picker;
  mount.append(pane);

  function back() {
    const last = history.pop();
    if (last) draw(last.loc, last.scroll);
  }
  function visit(next) {
    if (picker) picker.remove();
    picker = null;
    if (selection) history.push({ loc: selection, scroll: view.scrollTop });
    draw(next);
  }
  function openPicker(lineOnly = false) {
    if (picker) {
      picker.querySelector("input").focus();
      return;
    }
    const field = el("input", {
      type: "text",
      autocomplete: "off",
      spellcheck: false,
      placeholder: "文件名、行号或回.幕.事件",
      value: lineOnly ? ":" : "",
      "aria-label": "跳转到文件、行号或事件",
    });
    const list = el("div", { class: "matches" });
    picker = el("div", { class: "goto" }, field, list);
    pane.append(picker);
    let selected = 0;
    function filter() {
      const q = field.value.trim(),
        lower = q.toLowerCase();
      const picks = [];
      if (ids.has(q))
        picks.push([q + "  " + book.events[ids.get(q)].literal, book.events[ids.get(q)].loc]);
      if (Object.hasOwn(defs, q)) picks.push([q + "  " + defs[q].file, defs[q]]);
      const parts = /^(.*?)(?::|^L?)(\d+)$/.exec(q);
      if (parts && !parts[1])
        picks.push([selection.file + ":" + parts[2], { file: selection.file, line: Number(parts[2]) }]);
      if (!picks.length)
        for (const file of Object.keys(files).sort()) {
          if (!file.toLowerCase().includes(parts ? parts[1].toLowerCase() : lower)) continue;
          const line = parts ? Number(parts[2]) : 1;
          picks.push([file + (parts ? ":" + line : ""), { file, line }]);
        }
      selected = 0;
      list.replaceChildren(...picks.map(([label, loc]) => link(label, label, () => visit(loc))));
      if (picks.length) list.children[0].classList.add("picked");
      else list.textContent = "没有匹配的文件";
    }
    field.oninput = filter;
    field.onkeydown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        picker.remove();
        picker = null;
        view.focus();
        return;
      }
      if (!list.children.length) return;
      if (e.key === "Enter") {
        e.preventDefault();
        list.children[selected].click();
      }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        list.children[selected].classList.remove("picked");
        selected =
          (selected + list.children.length + (e.key === "ArrowUp" ? -1 : 1)) % list.children.length;
        list.children[selected].classList.add("picked");
        list.children[selected].scrollIntoView({ block: "nearest" });
      }
    };
    filter();
    field.focus();
  }
  function shortcut(e) {
    if (!mount.contains(pane) || !panel.active) return;
    if (
      (e.metaKey || e.ctrlKey) &&
      ["p", "g"].includes(e.key.toLowerCase()) &&
      (!inline || pane.contains(e.target))
    ) {
      e.preventDefault();
      openPicker(e.key.toLowerCase() === "g");
    } else if (
      (e.key === "Backspace" || (e.altKey && e.key === "ArrowLeft")) &&
      history.length &&
      !picker &&
      (!inline || pane.contains(e.target))
    ) {
      e.preventDefault();
      back();
    }
  }
  function away(e) {
    if (picker && !picker.contains(e.target) && !head.contains(e.target)) {
      picker.remove();
      picker = null;
    }
  }
  document.addEventListener("keydown", shortcut);
  document.addEventListener("pointerdown", away);
  function draw(loc, scroll) {
    if (!Object.hasOwn(files, loc.file)) return;
    const { file, code } = loc,
      content = files[file];
    const lines = content.split("\n"),
      line = Math.max(1, Math.min(lines.length, loc.line || 1));
    const col = loc.col ?? lines[line - 1].length - lines[line - 1].trimStart().length + 1;
    selection = { file, line, col, code };
    const active = code?.split("\n") ?? [],
      plain = content.length > 150000 || !/\.(rs|js|swift)$/.test(file);
    const page = document.createDocumentFragment();
    for (const [i, str] of lines.entries()) {
      const n = i + 1,
        offset = n - line,
        on = offset >= 0 && offset < Math.max(1, active.length);
      const jump = (t) => {
        if (file === data.path && t.startsWith('"') && ids.has(t.slice(1, -1))) {
          const loc = book.events[ids.get(t.slice(1, -1))].loc;
          return { title: "原文 " + loc.file + ":" + loc.line, open: () => visit(loc) };
        }
        const target = defs[t.endsWith("!") ? t.slice(0, -1) : t];
        if (
          !target?.file ||
          !Object.hasOwn(files, target.file) ||
          (target.file === file && target.line === n)
        )
          return;
        return { title: "跳到 " + target.file + ":" + target.line, open: () => visit(target) };
      };
      let body;
      if (on && active.length === 1) {
        const left = col - 1,
          end = left + active[0].length;
        body = [
          ...paint(str.slice(0, left), jump, plain),
          el("mark", {}, ...paint(str.slice(left, end), jump, plain)),
          ...paint(str.slice(end), jump, plain),
        ];
      } else body = paint(str, jump, plain);
      // The same source line can hold several events. A position reached via the
      // file picker or the branch ledger must take the user to that exact step.
      const steps = lineMap.get(file + ":" + n);
      const step =
        file === data.path
          ? ids.get(str.match(/\("([0-9.]+)",/)?.[1])
          : (steps?.find((i) => n === line && book.events[i].loc.col === col) ?? steps?.[0]);
      const number =
        !inline && step != null && !ctx.mutable.run && step <= sim.last
          ? link(String(n), "跳回场景 · " + book.events[step].at, () => ctx.seek(step))
          : el("span", {}, String(n));
      number.className = "lineno";
      if (typeof body[0] === "string" && body[0].startsWith(" ")) {
        const size = body[0].length - body[0].trimStart().length;
        const first = body.shift();
        body.unshift(el("span", { class: "indent" }, first.slice(0, size)), first.slice(size));
      }
      const node = el(
        "div",
        { class: "line" + (on ? " lit" : ""), id: "line-" + n },
        number,
        el("span", { class: "source-text" }, ...body),
      );
      page.append(node);
    }
    view.replaceChildren(page);
    head.replaceChildren();
    if (history.length) {
      const prev = history.at(-1).loc;
      const crumb = link("← " + prev.file.split("/").at(-1) + ":" + prev.line, "返回 " + prev.file, back);
      crumb.className = "crumb";
      head.append(crumb);
    }
    const fileLink = link(file, "跳转到文件或事件  ⌘P / Ctrl+P", () => openPicker());
    fileLink.className = "filename";
    const pos = link(":" + line, "跳到行  ⌘G / Ctrl+G", () => openPicker(true));
    pos.className = "linepos";
    head.append(fileLink, pos);
    const activeLine = view.querySelector(".lit");
    function align() {
      if (!view.contains(activeLine)) return;
      view.scrollTop = scroll ?? Math.max(0, activeLine.offsetTop - view.clientHeight * 0.36);
      view.scrollLeft = 0;
      if (!inline) view.focus({ preventScroll: true });
    }
    align();
    requestAnimationFrame(align);
  }
  draw(origin);
  if (!inline && sim.overrides.has(event.at)) {
    const row = files[data.path].split("\n").findIndex((s) => s.includes('"' + event.at + '"'));
    if (row >= 0) visit({ file: data.path, line: row + 1 });
  }
  return () => {
    document.removeEventListener("keydown", shortcut);
    document.removeEventListener("pointerdown", away);
  };
}

export function showSource(ctx, index) {
  let cleanup;
  const body = ctx.panel.open("源码与规则", "reader", () => cleanup?.());
  cleanup = reader(ctx, index, body);
}
