import { readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import * as esbuild from "esbuild";
import { linkSymbols } from "./sources.js";

const sha256 = (b) => createHash("sha256").update(b).digest("hex");

export async function pack({
  game,
  out,
  manifest,
  book,
  files,
  edits,
  wasm,
  path,
  repo,
  adapter,
  atlas,
  reader,
}) {
  if (!book.events.length || !files[path])
    throw Error("The event ledger and universe source are required.");
  const ids = new Set();
  for (const e of book.events) {
    const loc = e.loc;
    if (
      !files[loc.file] ||
      !files[loc.file]
        .split("\n")
        [loc.line - 1]?.slice(loc.col - 1)
        .startsWith(loc.code.split("\n")[0])
    )
      throw Error("Unlinked event " + e.at);
    if (ids.has(e.at)) throw Error("Duplicate event " + e.at);
    ids.add(e.at);
  }
  book.rust ??= {};
  book.rust.symbols = linkSymbols(book, files);
  const revision = sha256(
    JSON.stringify([
      manifest.id,
      files[path],
      book.events.map((e) => e.literal),
      ...Object.keys(files)
        .filter((k) => k.endsWith(".rs") && !k.includes("tests/"))
        .sort()
        .map((k) => files[k]),
    ]),
  ).slice(0, 16);
  const data = {
    manifest,
    book,
    files,
    edits,
    wasm: wasm.toString("base64"),
    path,
    revision,
    repo,
    customAtlas: !!atlas,
  };
  mkdirSync(out, { recursive: true });
  const page = {
    format: 1,
    name: manifest.name,
    id: manifest.id,
    version: manifest.version,
    entry: "game.js",
    html: "index.html",
    renderer: manifest.renderer,
    resolution: manifest.resolution,
    input: manifest.input,
    webApp: {
      version: 1,
      revision: data.revision,
      capabilities: ["localHarness", "saveBundle", "exportGit"],
    },
    files: {},
    modules: {},
  };
  function write(name, content) {
    const dest = join(out, name);
    writeFileSync(dest + ".tmp", content);
    renameSync(dest + ".tmp", dest);
    if (name !== "files.json")
      page.files[name] = { bytes: Buffer.byteLength(content), sha256: sha256(content) };
  }
  const built = await esbuild.build({
    entryPoints: [join(game, "main.js")],
    bundle: true,
    format: "iife",
    write: false,
    platform: "browser",
    target: ["es2022", "safari17"],
    legalComments: "inline",
    minify: !process.env.DEBUG_VIEW,
    charset: "utf8",
    inject: [join(game, "tools/buffer.js")],
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "virtual:adapter": adapter },
    plugins: [
      {
        name: "book",
        setup(b) {
          b.onResolve({ filter: /^virtual:book$/ }, () => ({ namespace: "novel", path: "book" }));
          b.onLoad({ filter: /.*/, namespace: "novel" }, () => ({
            contents: JSON.stringify(data),
            loader: "json",
          }));
        },
      },
    ],
  });
  const bundle = built.outputFiles[0].text;
  write("game.js", bundle);
  page.modules["game.js"] = { sha256: page.files["game.js"].sha256, length: bundle.length, edits: [] };
  const css = ["style.css", "panels.css"].map((p) => files["game/" + p] ?? "").join("\n");
  const safe = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const html = files["game/index.html"]
    .replace("/* STYLE */", () => css)
    .replaceAll("万象西行 · 西游记", () => safe(manifest.name))
    .replaceAll("万象西行", () => safe(manifest.novel?.title ?? "万象西行"))
    .replaceAll(">西</", () => ">" + safe(manifest.novel?.seal ?? "西") + "<\/")
    .replace("铺开山河，载入百回因果…", "正在载入场景和故事规则…");
  write("index.html", html);
  if (atlas) write("atlas.html", atlas);
  if (reader) write("reader.html", reader);
  const packages = JSON.parse(readFileSync(join(game, "package-lock.json"))).packages;
  const notices = [];
  for (const [path, info] of Object.entries(packages)) {
    if (!path || info.dev) continue;
    for (const name of ["LICENSE", "LICENSE.md", "LICENSE.txt", "license", "COPYING"]) {
      try {
        const text = readFileSync(join(game, path, name), "utf8");
        notices.push(path + " " + info.version + "\n" + text);
        break;
      } catch {}
    }
  }
  write("NOTICE.txt", notices.join("\n\n"));
  write("files.json", JSON.stringify(page, null, 2) + "\n");
  console.log(
    "ThreeRT",
    manifest.id,
    "·",
    book.chapters.length,
    "回",
    book.scenes.length,
    "幕",
    book.events.length,
    "事件",
    "·",
    Object.keys(files).length,
    "源文件 ·",
    Math.round(page.files["game.js"].bytes / 1024),
    "KiB",
  );
}
