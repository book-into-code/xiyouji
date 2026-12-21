import data from "virtual:book";
import { loadRules } from "./engine/rules.js";
import { adapt, view } from "virtual:adapter";
import { play } from "./engine/player.js";
import { $ } from "./engine/dom.js";

async function main() {
  const replay = await loadRules(data.wasm);
  const adapter = adapt(data.book, data.manifest);
  await play({ data, replay, view, adapter });
}
main().catch((error) => {
  console.error(error);
  $("#loading").lastElementChild.textContent = "启动失败 · " + error.message;
});
