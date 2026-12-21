import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { loadRules } from "../engine/rules.js";
import { Timeline, challenge } from "../engine/timeline.js";
import { collectSources, linkEvents, linkSymbols } from "../tools/sources.js";
import { adapt } from "../story/journey.js";
import { adapt as lantern } from "../kit/lantern/adapter.js";

const cargo = (...args) =>
  JSON.parse(
    execFileSync("cargo", ["run", "--release", "--quiet", "--locked", "--offline", ...args], {
      cwd: "..",
      maxBuffer: 16 * 1024 * 1024,
    }),
  );
const read = (p) => readFileSync(p, "utf8");
const artifact = (folder, crate) =>
  join(folder, "target/wasm32-unknown-unknown/release", crate + ".wasm");
const games = [
  {
    name: "西游记",
    folder: "rules",
    crate: "xiyouji_world",
    adapter: adapt,
    dist: "dist",
    path: "game/story/universe.rs",
  },
  {
    name: "潮灯",
    folder: "kit/lantern",
    crate: "lantern",
    adapter: lantern,
    dist: "dist/lantern",
    path: "game/kit/lantern/story/universe.rs",
  },
];
for (const g of games) {
  test(g.name + " packages bind every asset and the JavaScript entry", () => {
    const data = JSON.parse(read(g.dist + "/files.json"));
    assert.equal(data.format, 1);
    assert.equal(data.webApp.version, 1);
    assert.equal(data.modules[data.entry].sha256, data.files[data.entry].sha256);
    for (const [name, meta] of Object.entries(data.files)) {
      const bytes = readFileSync(join(g.dist, name));
      assert.equal(createHash("sha256").update(bytes).digest("hex"), meta.sha256);
      assert.equal(bytes.length, meta.bytes);
    }
  });
  test(g.name + " engine replay, scene navigation, Rust CLI and seeded challenges", async () => {
    const wasm = artifact(g.folder, g.crate);
    assert.ok(existsSync(wasm), "run npm run build first");
    const replay = await loadRules(readFileSync(wasm).toString("base64"));
    const args = ["--manifest-path", "game/" + g.folder + "/Cargo.toml"];
    const files = collectSources("..");
    const book =
      g.adapter === adapt
        ? linkEvents(cargo("--bin", "atlas", "--", "data"), files)
        : cargo(...args, "--", "data");
    const adapter = g.adapter(
      book,
      g.adapter === adapt ? {} : JSON.parse(read(g.folder + "/threert.json")),
    );
    const symbols = linkSymbols(book, files);
    for (const name of Object.values(book.enums).flat()) {
      const loc = symbols[name];
      assert.ok(loc, "Missing declaration of " + name);
      assert.equal(
        files[loc.file].split("\n")[loc.line - 1].slice(loc.col - 1, loc.col - 1 + name.length),
        name,
      );
    }
    const canon = replay([]);
    const branch = cargo(...args);
    assert.deepEqual(replay(branch.edits), branch);
    assert.equal(branch.source, files[g.path]);
    assert.ok(canon.passed);
    assert.ok(canon.checks.every(Boolean));
    assert.equal(canon.deltas.length, book.events.length);
    const sim = new Timeline(book, adapter.apply);
    sim.load(canon);
    assert.deepEqual(sim.stateAt(book.events.length - 1), canon.end);
    if (g.adapter === adapt) {
      assert.equal(canon.steps, 1331);
      assert.deepEqual(canon.end, book.end);
      assert.deepEqual(
        canon.deltas,
        book.events.map((e) => e.d),
      );
      assert.equal(replay([{ at: "27.5.3", code: null }]).conflict?.at, "31.5.4");
      assert.equal(
        replay([
          { at: "27.5.3", code: null },
          { at: "31.5.4", code: null },
        ]).passed,
        true,
      );
      assert.throws(() => replay([{ at: "1.1.1", code: "施展(悟空, 金箍棒)" }]));
      const partial = replay([
        { at: "61.5.1", code: null },
        { at: "61.5.2", code: null },
      ]);
      assert.equal(partial.conflict, null);
      assert.equal(partial.passed, false);
      assert.equal(partial.end.sutras, "传入东土");
    }
    for (let i = 0; i < book.events.length; i += 100) {
      const edits = book.events.slice(i, i + 100).map(({ at, literal: code }) => ({ at, code }));
      const r = replay(edits);
      assert.deepEqual(r.edits, edits);
      assert.equal(r.passed, true);
    }
    assert.throws(() => replay([{ at: "missing", code: null }]));
    assert.throws(() => replay([{ at: book.events[0].at, code: "unsafe { panic!() }" }]));
    for (const p of adapter.presets) assert.ok(replay(p.edits).source.includes(p.at));
    for (let seed = 1; seed <= 12; seed++) {
      const run = challenge(book, replay, seed);
      assert.deepEqual(run, challenge(book, replay, seed));
      assert.equal(run.waves.filter((w) => w.danger).length, run.lives);
      const omissions = run.waves.filter((w) => !w.danger).map(({ at }) => ({ at, code: null }));
      assert.ok(replay(omissions).passed);
    }
  });
}
