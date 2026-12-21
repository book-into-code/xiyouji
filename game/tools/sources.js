import { readdirSync, readFileSync, lstatSync, existsSync } from "node:fs";
import { join } from "node:path";

// Include only distributable source. No secrets, generated output, user data or Git configuration.
export function collectSources(root) {
  const files = {};
  const visit = (file) => {
    const path = join(root, file);
    if (!existsSync(path) || lstatSync(path).isSymbolicLink()) return;
    if (lstatSync(path).isDirectory()) {
      for (const name of readdirSync(path).sort()) {
        if (/^\.|^(target|node_modules|dist)$/.test(name)) continue;
        visit(file + "/" + name);
      }
    } else if (
      /\.(rs|js|css|html|svg|md|toml|lock|json|swift|patch|sh)$|^(LICENSE|\.gitignore)$/.test(file)
    ) {
      files[file] = readFileSync(path, "utf8");
    }
  };
  for (const path of [
    "src",
    "game",
    "tests",
    "examples",
    "Cargo.toml",
    "Cargo.lock",
    "LICENSE",
    "README.md",
    ".gitignore",
    "threert.json",
  ])
    visit(path);
  return files;
}

const compact = (s) => s.replace(/"(?:[^"\\]|\\.)*"|\s+/gu, (m) => (m.startsWith('"') ? m : ""));
// Match the macro input as tokens. Quoted strings may themselves contain brackets and spaces.
export function linkEvents(atlas, files) {
  const ledger = [];
  for (const chapter of atlas.chapters) {
    const file = "src/book/v" + String(chapter.vol).padStart(2, "0") + ".rs";
    if (ledger.at(-1)?.file === file) continue;
    const source = files[file];
    if (source == null) throw Error("Missing source " + file);
    const tokens = /"(?:[^"\\]|\\.)*"|\/\/[^\n]*|幕\s*!\s*\(|[\[\](),]/gu;
    let inScene = false,
      start = null,
      depth = 0;
    for (const { 0: t, index } of source.matchAll(tokens)) {
      if (t.startsWith("幕")) inScene = true;
      if (t === "[" && inScene) {
        start = index + 1;
        inScene = false;
        continue;
      }
      if (start == null) continue;
      if (t === "(") depth++;
      if (t === ")") depth--;
      if (depth !== 0 || (t !== "," && t !== "]")) continue;
      const raw = source.slice(start, index),
        code = raw.trim();
      if (code) {
        const pos = start + raw.indexOf(code);
        const line = source.slice(0, pos).split("\n").length;
        ledger.push({ file, line, col: pos - source.lastIndexOf("\n", pos - 1), code });
      }
      start = t === "]" ? null : index + 1;
    }
  }
  if (ledger.length !== atlas.events.length) throw Error("Source/event count disagrees " + ledger.length);
  for (const [i, event] of atlas.events.entries()) {
    const loc = ledger[i],
      scene = atlas.scenes[event.s];
    if (compact(loc.code) !== compact(event.src))
      throw Error(loc.file + ":" + loc.line + " " + loc.code + " ≠ " + event.src);
    event.at = [scene.c, scene.k, event.i].join(".");
    event.loc = loc;
  }
  return atlas;
}
// Project the typed names onto their literal declaration in source. Never jump to a
// substring (e.g. 金箍 inside 金箍棒), a use site or text in a narrative string.
export function linkSymbols(book, files) {
  const symbols = Object.create(null);
  const ambiguous = new Set();
  const rules = [...new Set(Object.values(book.rust?.arms ?? {}).map((rule) => rule.file))];
  for (const [type, variants] of Object.entries(book.enums ?? {})) {
    const snippet = book.rust?.items?.[type];
    const candidates = snippet ? [snippet.file] : rules;
    for (const file of candidates) {
      const text = files[file];
      if (!text || !/^[\p{Letter}_][\p{Letter}\p{Number}_]*$/u.test(type)) continue;
      const section = new RegExp(
        "(?:enum\\s+|names!\\s*\\(\\s*)(" + type + ")\\s*\\{([^{}]+)\\}",
        "u",
      ).exec(text);
      if (!section) continue;
      const locate = (name, offset) => {
        const line = text.slice(0, offset).split("\n").length;
        const col = offset - text.lastIndexOf("\n", offset - 1);
        if (Object.hasOwn(symbols, name)) ambiguous.add(name);
        symbols[name] = { file, line, col, code: name };
      };
      if (!snippet) locate(type, section.index + section[0].indexOf(type));
      const start = section.index + section[0].indexOf("{") + 1;
      const names = new Set(variants);
      for (const token of section[2].matchAll(
        /\/\/.*|"(?:[^"\\]|\\.)*"|[\p{Letter}_][\p{Letter}\p{Number}_]*/gu,
      )) {
        if (names.has(token[0])) locate(token[0], start + token.index);
      }
      break;
    }
  }
  for (const name of ambiguous) delete symbols[name];
  return symbols;
}
