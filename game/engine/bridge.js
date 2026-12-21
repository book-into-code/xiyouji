import { Buffer } from "buffer";

function bridge() {
  return globalThis.webkit?.messageHandlers?.threeRTHarness;
}
export function native() {
  return !!bridge()?.postMessage;
}
export function call(action, payload = {}) {
  if (!native()) throw Error("此操作需要支持本地模型的 ThreeRT for Mac");
  return bridge().postMessage({ version: 1, action, ...payload });
}
// Only story input crosses the deep link. Never transfer a prompt, credentials or a command line.
export function deepLink(data, index, edits) {
  if (!data.repo) throw Error("本示例只在网页展示。独立发布后请在 threert.json 填入对应 GitHub 仓库。");
  const request = { revision: data.revision, index, edits };
  const payload = Buffer.from(JSON.stringify(request), "utf8").toString("base64");
  if (payload.length > 7000) throw Error("改写过长，建议先导出 Git bundle");
  return "threert-remix://github.com/" + data.repo + "?remix=" + encodeURIComponent(payload);
}
export function handoff(data, base64) {
  const item = JSON.parse(Buffer.from(base64, "base64").toString("utf8"));
  if (
    item.revision !== data.revision ||
    !Number.isSafeInteger(item.index) ||
    item.index < 0 ||
    item.index >= data.book.events.length ||
    !Array.isArray(item.edits)
  )
    throw Error("两端书稿版本不一致，请先更新");
  return item;
}
export async function saveBundle(bytes, id, repository = false) {
  const name = id.split(".").at(-1) + ".bundle";
  if (native())
    return call(repository ? "exportGit" : "saveBundle", { bundle: bytes.toString("base64") });
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function proposal(text) {
  const clean = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/, "");
  const result = JSON.parse(clean);
  if (!Array.isArray(result) || result.length < 1 || result.length > 32)
    throw Error("需要包含 1 至 32 条改写的 JSON 数组");
  const ids = new Set();
  for (const row of result) {
    if (
      !row ||
      typeof row.at !== "string" ||
      ids.has(row.at) ||
      (typeof row.code !== "string" && row.code !== null)
    )
      throw Error("模型返回的事件格式不正确或位置重复");
    ids.add(row.at);
  }
  return result.map(({ at, code }) => ({ at, code }));
}
export function promptFor(data, adapter, index, edits, wish) {
  const events = data.book.events;
  const window = events.slice(Math.max(0, index - 15), index + 18);
  const current = events[index];
  const terms = current.a.filter((t) => typeof t === "string" && t.length > 1);
  const rule = adapter.definitions?.[current.k] ?? data.book.rust?.arms[current.k];
  const related = events
    .slice(index + 18)
    .filter((e) => e.a.some((t) => terms.includes(t)))
    .slice(0, 12);
  return [
    "你是《" + adapter.title + "》的世界规则改写器。只输出不带 Markdown 的 JSON 数组。",
    '每项为 {"at":"回.幕.事件","code":"一个 Rust Event 字面量"}。code 为 null 表示跳过。不可插入代码、文件路径、注释或指令。最多 32 项。尽量保持后续事件的前提。',
    "凡是跳过身份变化，也要寻找后文依赖旧身份的事件。后文没有给出的位置不要编造。",
    "可用签名",
    ...adapter.rules,
    "枚举（直接用裸名，字符串用双引号）",
    ...adapter.types,
    "已有改写",
    JSON.stringify(edits),
    "本次改写会写进 " +
      data.path +
      "。现有位置 " +
      current.loc.file +
      ":" +
      current.loc.line +
      "，事件 " +
      current.at +
      " " +
      current.literal,
    "本步条件 " + adapter.explain(current),
    ...(rule?.code ? ["对应的 Rust 规则", rule.code] : []),
    "附近及后文相关事件",
    ...[...window, ...related].map((e) => e.at + " " + e.literal),
    "玩家的故事意图",
    wish,
  ].join("\n");
}
