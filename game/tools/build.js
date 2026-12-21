import { template } from "./new-book.js";
import { readFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { collectSources, linkEvents } from "./sources.js";
import { pack } from "./pack.js";

const game = resolve(dirname(fileURLToPath(import.meta.url)), ".."),
  root = dirname(game);
const out = join(game, "dist");
const manifest = JSON.parse(readFileSync(join(root, "threert.json")));
const cargo = (...args) =>
  execFileSync("cargo", args, { cwd: root, maxBuffer: 32 * 1024 * 1024, encoding: "utf8" });

const files = collectSources(root);
const opts = ["--release", "--quiet", "--offline"];
const compile = (folder, crate) => {
  const rules = ["--locked", "--manifest-path", folder + "/Cargo.toml"];
  const native = JSON.parse(cargo("run", "--release", "--quiet", ...rules));
  cargo("build", "--release", "--quiet", ...rules, "--target", "wasm32-unknown-unknown", "--lib");
  const wasm = readFileSync(
    join(root, folder, "target/wasm32-unknown-unknown/release/" + crate + ".wasm"),
  );
  return { edits: native.edits, wasm };
};
async function novel(config, dest) {
  const { folder, crate, repo } = config.novel;
  const book = JSON.parse(
    cargo(
      "run",
      "--quiet",
      "--release",
      "--locked",
      "--manifest-path",
      folder + "/Cargo.toml",
      "--",
      "data",
    ),
  );
  await pack({
    game,
    out: dest,
    manifest: config,
    book,
    files: dest === out ? files : template(files),
    ...compile(folder, crate),
    path: folder + "/story/universe.rs",
    repo,
    adapter: join(root, folder, "adapter.js"),
  });
}
if (manifest.novel?.folder) {
  await novel(manifest, out);
} else {
  mkdirSync(out, { recursive: true });
  const cli = ["run", ...opts, "--bin", "atlas", "--"];
  const book = linkEvents(JSON.parse(cargo(...cli, "data")), files);
  const tmp = join(out, ".atlas.tmp.html");
  cargo(...cli, "export", tmp);
  const atlas = readFileSync(tmp);
  rmSync(tmp);
  await pack({
    game,
    out,
    manifest,
    book,
    files,
    ...compile("game/rules", "xiyouji_world"),
    path: "game/story/universe.rs",
    repo: "books-into-code/xiyouji",
    adapter: join(game, "story/journey.js"),
    atlas,
    reader: cargo("run", ...opts, "--", "html"),
  });
  if (existsSync(join(game, "kit/lantern/threert.json"))) {
    await novel(JSON.parse(files["game/kit/lantern/threert.json"]), join(out, "lantern"));
  }
}
