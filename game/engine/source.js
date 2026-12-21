import { reader } from "./reader.js";
import { el, btn, txt, sub, row, code } from "./dom.js";
import { call, native, deepLink, promptFor, proposal } from "./bridge.js";
import { mergeEdits, changesBetween } from "./rules.js";

export function diffRows(ctx, parent, edits) {
  const diff = changesBetween(parent, edits);
  const list = el("div", { class: "diff" });
  const print = (val, i) => (val === null ? "∅ 跳过" : (val ?? ctx.book.events[i].literal));
  for (const { at, before, after } of diff) {
    const i = ctx.sim.byId.get(at);
    list.append(
      el("div", { class: "loc" }, at + "  ·  " + ctx.sceneFor(i).place),
      el("div", { class: "removed" }, "− " + print(before, i)),
      el("div", { class: "added" }, "+ " + print(after, i)),
    );
  }
  return list;
}

function agentPane(ctx, index, onPatch, cleanup) {
  const { sim, data, a } = ctx;
  const body = el("div", { class: "agent-panel" });
  const status = txt("", "muted");
  if (!native()) {
    body.append(
      sub("用本机的 Codex 或 Claude 改写"),
      txt(
        "网页可以免费手动改写、推演和导出 Git 分支。调用本机模型需要支持此功能的 ThreeRT macOS 客户端。",
      ),
      txt("打开客户端只带入当前书稿位置和改动。发送给模型前，会先展示完整请求并请你确认用量。", "muted"),
      data.repo
        ? btn(
            "在 ThreeRT 中打开",
            () => {
              try {
                location.href = deepLink(data, index, sim.result.edits);
                status.textContent = "若没有唤起，请确认安装了支持 localHarness 的 ThreeRT Mac 构建。";
              } catch (e) {
                status.textContent = e.message;
              }
            },
            "dark",
            { id: "client" },
          )
        : txt("这本样书可在网页改写。独立发布到 GitHub 后可跳转客户端。", "muted"),
      status,
    );
    if (data.repo)
      body.append(
        el(
          "a",
          {
            class: "link",
            href: "https://github.com/books-into-code/xiyouji/tree/main/game/macos",
            target: "_blank",
            rel: "noopener noreferrer",
          },
          "获取支持本机模型的 Mac 构建",
        ),
      );
    const manual = el("textarea", {
      placeholder: '[{"at":"' + ctx.book.events[index].at + '","code":null}]',
      rows: 3,
      spellcheck: false,
      "aria-label": "导入模型返回的 JSON",
    });
    body.append(
      el(
        "details",
        {},
        el("summary", {}, "已经有改写结果？粘贴 JSON"),
        manual,
        btn("校验改写", () => {
          try {
            onPatch(proposal(manual.value), "导入改写");
          } catch (err) {
            status.textContent = err.message;
          }
        }),
      ),
    );
    return body;
  }
  const select = el("select", { "aria-label": "本机模型" });
  const wish = el("textarea", {
    placeholder: "希望这个世界发生什么变化？",
    rows: 3,
    maxLength: 1600,
    "aria-label": "改写意图",
  });
  const run = btn("审阅并调用", () => {}, "dark", { id: "generate", disabled: true });
  let waiting = false,
    alive = true;
  const cancel = btn(
    "停止",
    () => {
      call("cancel").catch(() => {});
    },
    "paper",
    { hidden: true },
  );
  run.onclick = async () => {
    if (!wish.value.trim() || waiting) {
      status.textContent = "先写一句希望发生的变化。";
      return;
    }
    waiting = true;
    run.disabled = true;
    cancel.hidden = false;
    status.textContent = "等待本机确认和模型返回…";
    try {
      const answer = await call("generate", {
        provider: select.value,
        prompt: promptFor(data, a, index, sim.result.edits, wish.value.trim()),
      });
      if (!alive) return;
      onPatch(proposal(answer.text), wish.value.slice(0, 30));
      status.textContent = "已生成建议，检查差异并确认后才会写入分支。";
    } catch (error) {
      status.textContent = (error.message || String(error)).slice(0, 300);
    } finally {
      waiting = false;
      run.disabled = false;
      cancel.hidden = true;
    }
  };
  cleanup(() => {
    alive = false;
    if (waiting) call("cancel").catch(() => {});
  });
  body.append(
    sub("本机模型改写"),
    txt("使用本机 CLI 的登录状态和额度。只接收事件改写，返回内容需经过 Rust 校验。", "muted"),
    select,
    wish,
    row(run, cancel),
    status,
  );
  call("info")
    .then(({ providers }) => {
      for (const item of providers)
        select.append(
          el(
            "option",
            { value: item.id, disabled: !item.available },
            item.name + (item.available ? "" : " · 未安装"),
          ),
        );
      const first = providers.find((p) => p.available);
      if (first) {
        select.value = first.id;
        run.disabled = false;
      } else status.textContent = "没有找到 Codex 或 Claude 命令行工具。仍可手动改写。";
    })
    .catch((e) => (status.textContent = e.message));
  return body;
}

export function editorPanel(ctx) {
  return function edit(index, mode = "manual", preset = null) {
    const { a, book, sim, mutable, panel, sceneFor, chapter, replay, history } = ctx;
    const event = book.events[index],
      scene = sceneFor(index);
    if (mutable.run) return ctx.desk.source(index);
    const saved = sim.result.edits;
    let dispose = () => {};
    const root = panel.open("改写世界", "workbench", () => {
      closeReader();
      dispose();
    });
    const left = el("div", { class: "left" });
    const right = el("div", { class: "inspector" });
    root.append(left, right);
    const closeReader = reader(ctx, index, left, { inline: true });
    right.append(txt(chapter(index) + " · " + scene.place + "　" + event.at, "eyebrow"));
    function presets() {
      return a.presets.map((p) => btn(p.title, () => edit(sim.byId.get(p.at), "manual", p), "small"));
    }
    const bar = row(
      btn("手动改写", () => edit(index), "switch" + (mode === "manual" ? " selected" : "")),
      btn("本机 Agent", () => edit(index, "agent"), "switch" + (mode === "agent" ? " selected" : "")),
    );
    right.append(bar);
    const title = el("input", {
      placeholder: "新世界的名字",
      value: "另一个" + scene.place,
      maxLength: 60,
      "aria-label": "分支标题",
    });
    const out = el("div", { class: "preview", "aria-live": "polite" });
    const input = el("textarea", {
      value: sim.code(index) ?? "",
      rows: 2,
      spellcheck: false,
      "aria-label": "Rust 事件",
      id: "literal",
    });
    const save = btn("保存为 Git 分支", commit, "dark", { id: "save", disabled: true });
    let trial = null;
    const baseline = mutable.branch.ref;
    async function commit() {
      if (!trial || save.disabled) return;
      save.disabled = true;
      save.textContent = "写入 Git…";
      try {
        const branch = await history.fork({
          parent: baseline,
          title: title.value,
          result: trial,
          anchor: index,
        });
        if (!root.contains(save)) return;
        panel.close(false);
        ctx.load(branch, trial, Math.min(index, trial.deltas.length));
        ctx.desk.worlds();
      } catch (err) {
        save.disabled = false;
        save.textContent = "保存为 Git 分支";
        out.append(txt(err.message, "bad"));
      }
    }
    function preview(patch, label) {
      trial = null;
      save.disabled = true;
      out.replaceChildren();
      try {
        trial = replay(mergeEdits(saved, patch));
        const diff = changesBetween(saved, trial.edits);
        if (!diff.length) {
          out.append(txt("和当前世界相同。请改写事件或跳过这一步。", "muted"));
          return;
        }
        if (label) title.value = label;
        const conflict = trial.conflict;
        out.append(
          diffRows(ctx, saved, trial.edits),
          txt(
            conflict
              ? "在 " + chapter(conflict.index) + " · " + conflict.at + " 停下"
              : trial.passed
                ? "可以通关 · " + a.outcome(trial.end)
                : "可以走完全书，未满足全部条件",
            trial.passed ? "ok-text" : "bad",
          ),
        );
        if (conflict) out.append(el("pre", {}, code(conflict.code)), txt(conflict.reason));
        else if (!trial.passed) out.append(txt(trial.reason));
        out.append(
          txt(
            "执行 " +
              trial.steps +
              " 步　·　合卷 " +
              trial.checks.filter(Boolean).length +
              "/" +
              a.goals.length,
            "muted",
          ),
        );
        save.disabled = false;
      } catch (err) {
        out.append(txt(err.message, "bad"));
      }
    }
    if (mode === "agent") {
      right.append(agentPane(ctx, index, preview, (fn) => (dispose = fn)));
    } else {
      right.append(
        txt("每次覆盖一条有类型的 Rust 事件。留空或点「跳过」会抹去它。", "muted"),
        input,
        row(
          btn("预演", () => preview([{ at: event.at, code: input.value.trim() || null }]), "paper", {
            id: "preview",
          }),
          btn(
            "跳过",
            () => {
              input.value = "";
              preview([{ at: event.at, code: null }]);
            },
            "paper",
            { id: "skip" },
          ),
          btn(
            "恢复原著",
            () => {
              input.value = event.literal;
              preview([{ at: event.at, code: undefined }]);
            },
            "link",
          ),
        ),
        el(
          "details",
          {},
          el("summary", {}, "事件签名与可用参数"),
          el("pre", {}, [...a.rules, "", ...a.types].join("\n")),
        ),
      );
      input.oninput = () => {
        out.replaceChildren();
        trial = null;
        save.disabled = true;
      };
    }
    right.append(
      out,
      title,
      save,
      txt("从 " + baseline + " 分出。保存在本机 Git 库，可在「世界」导出。", "muted"),
    );
    if (mode === "manual") right.append(sub("从示例开始"), ...presets());
    if (preset) {
      input.value = preset.edits[0].code ?? "";
      preview(preset.edits, preset.title);
    }
  };
}
