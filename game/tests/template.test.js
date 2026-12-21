import test from "node:test";
import assert from "node:assert/strict";
import { template } from "../tools/new-book.js";
import { collectSources } from "../tools/sources.js";

const files = collectSources("..");
const manifest = (output) => JSON.parse(output["threert.json"]);

test("books created without a repository have independent, persistent identities", () => {
  const first = template(files, null, "小舟");
  const second = template(files, null, "小舟");
  const a = manifest(first),
    b = manifest(second);
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.id, manifest(files).id);
  assert.equal(a.novel.repo, null);
  assert.equal(a.web, "");
  assert.equal(a.package, "");
  assert.equal(first["game/kit/lantern/threert.json"], first["threert.json"]);
  assert.equal(a.novel.title, "小舟");
  assert.equal(a.novel.seal, "小");
  assert.equal(manifest(template(first)).id, a.id);
});

test("a new project cannot inherit the parent's handoff and publish targets", () => {
  const remote = template(files, "Author/FirstBook", "初航");
  const project = manifest(remote);
  assert.equal(project.novel.repo, "Author/FirstBook");
  assert.equal(project.package, "https://author.github.io/FirstBook/");
  assert.equal(project.web, project.package);
  const local = manifest(template(remote, null, "二航"));
  assert.notEqual(local.id, project.id);
  assert.equal(local.novel.repo, null);
  assert.equal(local.web, "");
  assert.equal(local.package, "");
  assert.ok(!("game/view/world.js" in remote));
  assert.ok(!("src/book/v01.rs" in remote));
  assert.ok("game/engine/rust/src/lib.rs" in remote);
  assert.ok("game/tests/template.test.js" in remote);
  assert.throws(() => template(files, "../test", "壹"));
  assert.throws(() => template(files, "user/other/path", "壹"));
});
