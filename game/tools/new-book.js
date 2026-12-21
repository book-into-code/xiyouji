// Copy a minimal independent authoring project. The template and all tools run locally.
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { collectSources } from "./sources.js";

const base = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export function template(files, repo = null, displayName = null) {
  const prefix = "game/kit/lantern/";
  const output = {};
  for (const [path, source] of Object.entries(files)) {
    if (
      path.startsWith("game/engine/") ||
      path.startsWith("game/tools/") ||
      path.startsWith("game/macos/") ||
      path.startsWith(prefix) ||
      [
        "LICENSE",
        "game/package-lock.json",
        "game/package.json",
        "game/main.js",
        "game/style.css",
        "game/panels.css",
        "game/index.html",
        "game/tests/git.test.js",
        "game/tests/template.test.js",
        "game/tests/timeline.test.js",
      ].includes(path)
    ) {
      output[path] = source;
    }
  }
  const m = JSON.parse(files[prefix + "threert.json"]);
  if (displayName) {
    // A newly authored book can share an origin, title and initial Rust sources
    // with its template. Persist the new identity in both manifests exactly once.
    m.novel.repo = null;
    m.id = "local.threert.book" + randomUUID().replaceAll("-", "");
    m.name = m.novel.title = displayName;
    m.novel.seal = Array.from(displayName)[0];
    m.description = displayName + " · 使用 ThreeRT 推演的 Rust 故事";
    m.web = m.package = "";
  }
  if (repo) {
    if (!/^[a-zA-Z0-9][\w.-]*\/[a-zA-Z0-9][\w.-]*$/.test(repo)) throw Error("仓库需要是 owner/repo");
    m.novel.repo = repo;
    const [owner, name] = repo.split("/");
    m.id = "io.github." + owner.toLowerCase() + "." + name.toLowerCase();
    m.web = m.package = "https://" + owner.toLowerCase() + ".github.io/" + name + "/";
  }
  output["threert.json"] = JSON.stringify(m, null, 2) + "\n";
  output[prefix + "threert.json"] = output["threert.json"];
  output["README.md"] = files[prefix + "README.md"] ?? "# " + m.name + "\n";
  output[".gitignore"] = "target/\nnode_modules/\n/game/dist/\n.DS_Store\n";
  const pkg = JSON.parse(output["game/package.json"]);
  const lock = JSON.parse(output["game/package-lock.json"]);
  pkg.name = lock.name = lock.packages[""].name = "threert-story";
  pkg.scripts = { build: "node tools/build.js", test: "node --test tests/*.test.js" };
  output["game/package.json"] = JSON.stringify(pkg, null, 2) + "\n";
  output["game/package-lock.json"] = JSON.stringify(lock, null, 2) + "\n";
  return output;
}

if (resolve(process.argv[1] ?? ".") === fileURLToPath(import.meta.url)) {
  const [path, title, repo] = process.argv.slice(2);
  if (!path || !title) throw Error("用法为 node tools/new-book.js 新目录 书名 [owner/repo]");
  const dir = resolve(path);
  if (existsSync(dir)) throw Error("新目录已经存在，不覆盖现有文件");
  const files = template(collectSources(base), repo, title);
  mkdirSync(dir, { recursive: true });
  for (const [path, text] of Object.entries(files)) {
    const file = join(dir, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text, { flag: "wx" });
  }
  console.log("已生成", Object.keys(files).length, "个文件。请先读", join(dir, "README.md"));
}
