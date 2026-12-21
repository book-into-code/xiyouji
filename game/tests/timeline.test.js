import test from "node:test";
import assert from "node:assert/strict";
import { Timeline } from "../engine/timeline.js";
import { mergeEdits, changesBetween } from "../engine/rules.js";
import { deepLink, handoff, proposal } from "../engine/bridge.js";

const events = Array.from({ length: 96 }, (_, i) => ({ at: "1.1." + (i + 1), s: 0, literal: "step" }));
const book = { initial: { n: 0 }, chapters: [{ scenes: [0] }], events };
function timer() {
  const t = new Timeline(book, (st, [n = 0]) => (st.n += n), 1);
  t.load({ deltas: events.map(() => [1]), edits: [] });
  return t;
}
test("128x cannot overrun an intervention or apply a conflicting event", () => {
  const t = timer();
  t.paused = false;
  t.speed = 128;
  t.tick(-0.15);
  assert.equal(t.index, 0);
  assert.equal(t.tick(1, 17), "interrupt");
  assert.equal(t.index, 16);
  assert.equal(t.stateAt(t.index).n, 17);
  t.load({ conflict: { index: 70 }, deltas: events.slice(0, 70).map(() => [1]), edits: [] }, 17);
  t.paused = false;
  assert.equal(t.tick(2), "end");
  assert.equal(t.index, 70);
  assert.equal(t.stateAt(t.index).n, 70);
  assert.equal(t.stateAt(31).n, 32);
  assert.equal(t.stateAt(0).n, 1);
  assert.equal(t.stateAt(-1).n, 0);
  assert.equal(t.stateAt(62).n, 63);
  t.seek(95);
  assert.equal(t.index, 70);
});
test("remove an override, skip an event or replace it without mutating the parent", () => {
  const start = [
    { at: "1", code: "foo" },
    { at: "2", code: null },
  ];
  const next = mergeEdits(start, [{ at: "1", code: null }, { at: "2" }, { at: "3", code: "bar" }]);
  assert.deepEqual(next, [
    { at: "1", code: null },
    { at: "3", code: "bar" },
  ]);
  assert.equal(changesBetween(start, next).length, 3);
  assert.equal(start[0].code, "foo");
});
test("web handoff binds the book and carries only position and edits", () => {
  const data = { revision: "v1", repo: "author/book", book };
  const edits = [{ at: "1.1.5", code: "点灯(阿禾)" }];
  const url = new URL(deepLink(data, 4, edits));
  const value = url.searchParams.get("remix");
  assert.deepEqual(handoff(data, value), { revision: "v1", index: 4, edits });
  assert.throws(() => handoff({ ...data, revision: "v2" }, value));
  assert.throws(() => handoff(data, new URL(deepLink(data, 100, [])).searchParams.get("remix")));
  assert.deepEqual(proposal(JSON.stringify(edits)), edits);
  assert.throws(() => proposal("[]"));
  assert.throws(() => proposal('{"command":"ls"}'));
  assert.throws(() => proposal(JSON.stringify([...edits, ...edits])));
});
