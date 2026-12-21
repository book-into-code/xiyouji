import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { UniverseRepo } from "../engine/repository.js";

test("worlds survive reopen and git clone with real parent relationships and file contents", async (t) => {
  const dir = fs.mkdtempSync(join(os.tmpdir(), "novel-git-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const path = "src/story/universe.rs";
  const config = {
    fs,
    dir,
    path,
    title: "初始",
    files: { [path]: "// main", "Cargo.toml": "[package]", "src/lib.rs": "pub mod story;" },
    edits: [],
  };
  const db = new UniverseRepo(config);
  const [base] = await db.init();
  const result = { source: "// 色即是空\n", edits: [{ at: "27.5.3", code: null }] };
  const a = await db.fork({ parent: "main", title: "悟空留下", anchor: 3, result });
  const b = await db.fork({
    parent: a.ref,
    title: "悟空回去",
    anchor: 7,
    result: { source: "// main", edits: [] },
  });
  const c = await db.fork({
    parent: "main",
    title: "别的世界",
    anchor: 9,
    result: { source: "// c", edits: [] },
  });
  const second = new UniverseRepo(config);
  assert.equal((await second.init()).length, 4);
  assert.deepEqual((await second.get(a.ref)).edits, result.edits);
  assert.equal(b.parentOid, a.oid);
  assert.equal(c.parentOid, base.oid);
  const bundle = join(dir, "export.bundle");
  fs.writeFileSync(bundle, await second.bundle(a.ref));
  const run = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  run("bundle", "verify", bundle);
  run("clone", "--quiet", bundle, "clone");
  run("-C", "clone", "fsck", "--full", "--strict");
  assert.equal(run("-C", "clone", "rev-parse", "HEAD"), a.oid);
  assert.equal(run("-C", "clone", "rev-parse", "origin/" + b.ref + "^"), a.oid);
  assert.equal(run("-C", "clone", "show", "HEAD:" + path), result.source.trim());
  assert.equal(run("-C", "clone", "show", "origin/main:" + path), "// main");
  await assert.rejects(() => db.fork({ parent: a.ref, title: "same", anchor: 4, result }), /相同/);
});
