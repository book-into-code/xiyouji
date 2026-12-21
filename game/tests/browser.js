// npm run smoke. With GAME_URL this tests a deployed build. Otherwise only local artifacts are served.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { loadRules } from "../engine/rules.js";
import { challenge } from "../engine/timeline.js";
import { adapt } from "../story/journey.js";
import { collectSources, linkEvents } from "../tools/sources.js";

const root = process.env.GAME_URL ?? "https://app.test/";
const exe =
  process.env.CHROME ??
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find(existsSync);
const browser = await chromium.launch({
  headless: true,
  executablePath: exe,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
const problems = [];
page.setDefaultTimeout(14000);
page.on("console", (m) => {
  if (m.type() === "error") problems.push(m.text().slice(0, 240));
});
page.on("pageerror", (m) => {
  console.error("PAGE", page.url(), m.stack?.slice(0, 650));
  problems.push(m.message.slice(0, 240));
});
const downloads = mkdtempSync(path.join(tmpdir(), "story-qa-"));
if (!process.env.GAME_URL)
  await page.route("https://app.test/**", async (route) => {
    const url = new URL(route.request().url());
    const asset = "dist" + url.pathname + (url.pathname.endsWith("/") ? "index.html" : "");
    await route.fulfill({ path: path.resolve(asset) });
  });
const snap = async (name) => {
  if (process.env.SHOTS) {
    await page.waitForTimeout(460);
    await page.screenshot({ path: path.join(process.env.SHOTS, name + ".png") });
  }
};
const click = (selector) => page.locator(selector).click();
const text = (selector) => page.locator(selector).innerText();
const ready = async (url) => {
  await page.goto(root + url);
  await page.waitForSelector("html[data-ready=yes]", { state: "attached" });
  await page.waitForSelector("#loading", { state: "detached" });
  assert.equal(await page.locator("#view").evaluate((c) => !!c.getContext("webgl2")), true);
  assert.ok(await page.locator("#cameras").isVisible());
};
const assess = async () => {
  const overflow = await page.evaluate(() =>
    Array.from(document.querySelectorAll("header button,footer button,#console h1,#danger,#ledger,#edit"))
      .filter(
        (n) =>
          n.offsetWidth &&
          (n.getBoundingClientRect().right > innerWidth + 1 ||
            n.getBoundingClientRect().left < -1 ||
            n.getBoundingClientRect().bottom > innerHeight + 1),
      )
      .map((n) => n.id),
  );
  assert.deepEqual(overflow, []);
};
try {
  await ready("?pause");
  assert.match(await text("#place"), /花果山/);
  await assess();
  await snap("beginning");
  await click("#help");
  assert.match(await text("#body"), /新站无法读取旧站的分支/);
  await click("#close");
  await click("#next");
  await page.waitForFunction(() => document.querySelector("#step").textContent === "2 / 1331");
  assert.equal(await text("#step"), "2 / 1331");
  await click("#prev");
  await click('[data-mode="sky"]');
  await page.waitForTimeout(820);
  await snap("map");
  await page.getByRole("button", { name: "火焰山", exact: true }).click();
  await page.waitForTimeout(500);
  assert.match(await text("#chapter"), /59/);
  await snap("volcano");
  await click("#atlas");
  await page.frameLocator("iframe").locator("#tabs").waitFor();
  const push = page.frameLocator("iframe").locator(".foot .game-link").first();
  await push.click();
  await page.waitForSelector("#drawer", { state: "hidden" });
  const chapterLine =
    readFileSync("../src/book/v06.rs", "utf8")
      .split("\n")
      .findIndex((s) => s.includes("转身(悟空, 同行, 离队)")) + 1;
  const ruleLine =
    readFileSync("../src/journey.rs", "utf8")
      .split("\n")
      .findIndex((s) => s.includes("转身(who, old, new) =>")) + 1;
  await ready("?pause&event=27.5.3&panel=source");
  await page.locator("#drawer.reader mark").waitFor();
  assert.equal(await page.locator("#drawer button").count(), 1);
  assert.equal(await page.locator("#drawer select, #drawer textarea, #drawer input").count(), 0);
  assert.equal(await page.locator("#headline").textContent(), "src/book/v06.rs:" + chapterLine);
  assert.match(await text(".lit mark"), /转身\(悟空, 同行, 离队\)/);
  await snap("source");
  for (const name of ["悟空", "离队"]) {
    await page.locator(".lit mark").getByText(name, { exact: true }).click();
    assert.equal(await text(".lit mark"), name);
    assert.equal(await text(".filename"), "src/rules.rs");
    await click(".crumb");
  }
  await page.locator(".lit mark a").first().click();
  assert.ok((await page.locator("#headline").textContent()).endsWith("src/journey.rs:" + ruleLine));
  await snap("rule");
  await click(".crumb");
  assert.equal(await page.locator("#headline").textContent(), "src/book/v06.rs:" + chapterLine);
  await click(".filename");
  await page.locator(".goto input").fill("31.5.4");
  await page.keyboard.press("Enter");
  await page.locator("#drawer.reader mark").waitFor();
  assert.match(await text(".lit mark"), /转身\(悟空, 离队, 同行\)/);
  await page.locator(".lit .lineno").first().click();
  await page.waitForFunction(() => document.querySelector("#chapter").textContent.includes("31 回"));
  await ready("?pause&event=27.5.3&panel=edit");
  await click("#skip");
  assert.match(await text(".preview"), /31.5.4/);
  await snap("editor");
  await page.locator('[aria-label="分支标题"]').fill("留下悟空");
  await click("#save");
  await page.locator(".branch.current").waitFor();
  await page.locator(".branch.current").getByText("看冲突").click();
  await page.locator("#drawer").getByText("改写此处", { exact: true }).click();
  await click("#skip");
  assert.match(await text(".preview"), /10\/10/);
  await page.locator('[aria-label="分支标题"]').fill("免去回归");
  await click("#save");
  await page.locator(".branch.current").waitFor();
  await snap("worlds");
  assert.match(await text("#body"), /旧页点「世界 → 下载 Git bundle」/);
  assert.equal(await page.locator(".branch").count(), 3);
  const [download] = await Promise.all([page.waitForEvent("download"), click("#bundle")]);
  const file = path.join(downloads, "xiyouji.bundle");
  await download.saveAs(file);
  if (process.env.SAVE_BUNDLE) await download.saveAs(process.env.SAVE_BUNDLE);
  const git = (...args) => execFileSync("git", args, { cwd: downloads, encoding: "utf8" }).trim();
  git("clone", "--quiet", file, "clone");
  git("-C", "clone", "fsck", "--full", "--strict");
  assert.equal(git("-C", "clone", "rev-list", "--count", "HEAD"), "3");
  const result = JSON.parse(
    execFileSync(
      "cargo",
      ["run", "--offline", "--locked", "--quiet", "--manifest-path", "game/rules/Cargo.toml"],
      { cwd: path.join(downloads, "clone"), encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
    ),
  );
  assert.equal(result.passed, true);
  assert.equal(result.steps, 1329);
  assert.deepEqual(
    result.edits.map((e) => e.at),
    ["27.5.3", "31.5.4"],
  );
  console.log("Browser forked twice. System Git and Rust reproduced the 1329-step world.");
  await ready("?pause");
  await click("#worlds");
  await page.locator(".branch.current").waitFor();
  assert.equal(await page.locator(".branch").count(), 3);
  await page.getByText("改写当前事件", { exact: true }).click();
  await page.locator("#literal").waitFor();
  await page.getByText("本机 Agent", { exact: true }).click();
  await page.locator("#client").waitFor();
  await click("#close");
  await click("#rush");
  assert.equal(await page.locator("[data-speed='32']").getAttribute("aria-pressed"), "true");
  await click("[data-speed='128']");
  await page.waitForSelector("#again", { timeout: 55000 });
  assert.equal(await text("#headline"), "功德圆满");
  assert.equal(await text("#trials"), "81");
  assert.equal(await text("#step"), "1331 / 1331");
  assert.equal(await page.locator(".checks .ok").count(), 10);
  await snap("ending");
  console.log("Autoplay finished 100 chapters, 81 trials, 1331 events, all ten checks.");
  const book = linkEvents(
    JSON.parse(
      execFileSync(
        "cargo",
        ["run", "--release", "--offline", "--quiet", "--bin", "atlas", "--", "data"],
        { cwd: "..", encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
      ),
    ),
    collectSources(".."),
  );
  adapt(book);
  const replay = await loadRules(
    readFileSync("rules/target/wasm32-unknown-unknown/release/xiyouji_world.wasm").toString("base64"),
  );
  const game = challenge(book, replay, 3);
  await ready("?challenge=3");
  await click("[data-speed='128']");
  for (const [i, wave] of game.waves.entries()) {
    await page.waitForSelector("#protect", { timeout: 22000 });
    assert.equal(await text("#headline"), "劫变 " + (i + 1) + " / 6");
    assert.equal(await text("#body pre code"), book.events[wave.index].literal);
    if (!i) {
      await click("#peek");
      await snap("challenge");
    }
    await click(wave.danger ? "#protect" : "#release");
  }
  await page.waitForSelector("#again", { timeout: 22000 });
  assert.equal(await text("#headline"), "功德圆满");
  await snap("win");
  console.log("Six disruptions resolved with three shields and one preview.");
  await ready("?challenge=3");
  await click("[data-speed='128']");
  for (let i = 0; i < 6; i++) {
    await page.locator("#release,#again").waitFor({ timeout: 22000 });
    if (await page.locator("#again").isVisible()) break;
    await click("#release");
  }
  await page.locator("#again").waitFor({ timeout: 22000 });
  assert.notEqual(await text("#headline"), "功德圆满");
  console.log("A failed challenge also reached the loss screen.");
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 640 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await ready("?event=61.4.1&pause");
    await assess();
    await snap("mobile-" + viewport.width);
    await click("#source");
    await page.locator(".reader .lit").first().waitFor();
    assert.ok(await page.locator(".codeview").evaluate((n) => n.scrollWidth <= n.clientWidth + 1));
    await snap("mobile-source-" + viewport.width);
    await click("#close");
    await click("#edit");
    await click("#skip");
    await page.locator("#save").scrollIntoViewIfNeeded();
    await snap("mobile-editor-" + viewport.width);
    await click("#close");
  }
  await page.setViewportSize({ width: 1250, height: 800 });
  await ready("lantern/?pause");
  await snap("lantern");
  await click("#source");
  await page.locator(".lit mark a").first().click();
  assert.match(await text("#headline"), /lantern\/src\/lib.rs/);
  await click("#close");
  await click("#atlas");
  await page.locator("#body").getByText("物品", { exact: true }).click();
  assert.match(await text("#body"), /火种/);
  await click("#close");
  await click("#edit");
  await click("#skip");
  await page.getByText("海燕替舟师负盐", { exact: true }).click();
  assert.match(await text(".preview"), /3\/3/);
  await click("#save");
  await page.locator(".branch.current").waitFor();
  assert.equal(await page.locator(".branch").count(), 2);
  await click("#close");
  await click("[data-speed='128']");
  await page.locator("#again").waitFor();
  assert.equal(await text("#headline"), "功德圆满");
  console.log("Second book, independent archive, 3D voyage, atlas, source and branch verified.");
  assert.deepEqual(problems, []);
} catch (error) {
  console.error(problems, (await page.locator("body").innerText()).slice(-480));
  await snap("error");
  throw error;
} finally {
  await browser.close();
  rmSync(downloads, { recursive: true, force: true });
}
