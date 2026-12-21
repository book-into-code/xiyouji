import { atlasFor } from "./atlas.js";
import { WEB_SAVE_NOTE } from "./archive.js";
import { el, btn, txt, sub, row } from "./dom.js";
import { showSource } from "./reader.js";
import { editorPanel, diffRows } from "./source.js";
import { native, call, saveBundle } from "./bridge.js";

export function workbench(ctx) {
  const { data, sim, mutable, panel, history, replay, chapter, load } = ctx;
  const source = (i) => showSource(ctx, i),
    edit = editorPanel(ctx);
  function atlas(index) {
    if (!data.customAtlas) return atlasFor(ctx, index);
    const { c, k } = ctx.sceneFor(index);
    const jump = (e) => {
      if (
        e.source !== frame.contentWindow ||
        e.data?.type !== "atlas.seek" ||
        !Number.isInteger(e.data.index) ||
        !ctx.book.events[e.data.index]
      )
        return;
      if (mutable.run) return ctx.game.startScreen();
      ctx.seek(e.data.index);
    };
    const body = panel.open("结构化图谱 · 原著", "atlas", () =>
      window.removeEventListener("message", jump),
    );
    window.addEventListener("message", jump);
    const frame = el("iframe", {
      title: "原著图谱",
      src: "./atlas.html#read/" + c + "." + k + "?e=" + index,
    });
    body.append(
      row(
        btn("图谱首页", () => (frame.src = "./atlas.html#people"), "small"),
        btn("本幕", () => (frame.src = "./atlas.html#read/" + c + "." + k), "small"),
        btn("原著阅读器", () => (frame.src = "./reader.html#c" + c + "-s" + k), "small"),
        btn("本步 Rust", () => source(index), "small"),
      ),
      frame,
    );
  }
  async function worlds() {
    if (mutable.run) return ctx.game.startScreen();
    const body = panel.open("平行世界", "worlds");
    const status = txt("读取本机 Git 仓库…", "muted");
    body.append(status);
    try {
      const items = await history.list();
      if (!body.contains(status)) return;
      const selected = items.find((e) => e.ref === mutable.branch.ref);
      async function exportWorlds(repository) {
        save.disabled = git.disabled = true;
        status.textContent = "正在收集分支、提交和源码…";
        try {
          const result = await saveBundle(
            await history.bundle(selected.ref),
            data.manifest.id,
            repository,
          );
          status.textContent = result?.cancelled
            ? "已取消"
            : repository
              ? "已在 Finder 中选中独立裸仓库"
              : items.length + " 条分支 · git clone " + data.manifest.id.split(".").at(-1) + ".bundle";
        } catch (error) {
          status.textContent = error.message;
        } finally {
          save.disabled = git.disabled = false;
        }
      }
      const save = btn(
        native() ? "存储 Git bundle" : "下载 Git bundle",
        () => exportWorlds(false),
        "dark",
        { id: "bundle" },
      );
      const git = btn("导出 Git 裸库", () => exportWorlds(true), "paper", {
        id: "exportGit",
        hidden: true,
      });
      if (native())
        call("info")
          .then((v) => (git.hidden = !v.capabilities?.includes("exportGit")))
          .catch(() => {});
      status.textContent = "当前 " + selected.ref + " · " + selected.oid.slice(0, 10);
      body.append(
        row(
          save,
          git,
          btn("改写当前事件", () => edit(sim.index)),
        ),
        txt("此设备的独立 Git 仓库。导出包含全部分支和重建源码，清理站点数据前请先备份。", "muted"),
      );
      if (!native()) body.append(txt(WEB_SAVE_NOTE, "rule"));
      for (const branch of items) {
        const active = selected.ref === branch.ref;
        const parent = items.find((b) => b.ref === branch.parent);
        const result = active ? sim.result : replay(branch.edits);
        const stamp = result.conflict
          ? chapter(result.conflict.index) + "中断"
          : result.passed
            ? "圆满"
            : "未圆满";
        const open = (index, play = false) => {
          panel.close(false);
          load(branch, result, index, play);
        };
        const item = el(
          "section",
          { class: "branch" + (active ? " current" : "") },
          row(sub(branch.title), el("span", { class: result.passed ? "ok" : "miss" }, stamp)),
          el("code", {}, branch.ref + " · " + branch.oid.slice(0, 10)),
          txt(
            (parent ? "分自 " + parent.title + " · " : "") +
              result.steps +
              " 步 / " +
              result.checks.filter(Boolean).length +
              " 项达成",
            "muted",
          ),
        );
        if (parent) item.append(diffRows(ctx, parent.edits, branch.edits));
        if (result.conflict || result.reason)
          item.append(txt(result.conflict?.reason ?? result.reason, "bad"));
        item.append(
          row(
            btn(active ? "从分岔处播放" : "切换并播放", () => open(branch.anchor, true), "dark"),
            btn("停在分岔处", () => open(branch.anchor)),
            btn(result.conflict ? "看冲突" : "看结局", () => {
              open(result.deltas.length);
              sim.ended = true;
              ctx.game.end();
            }),
            btn(
              "源码",
              () => {
                open(branch.anchor);
                source(branch.anchor);
              },
              "link",
            ),
          ),
        );
        body.append(item);
      }
    } catch (error) {
      status.textContent = "无法使用 IndexedDB 保存 Git 分支。" + error.message;
      body.append(btn("继续观看", () => panel.close()));
    }
  }
  return { source, edit, worlds, atlas };
}
