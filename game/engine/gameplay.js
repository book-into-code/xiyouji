import { el, btn, sub, row, txt, code, toast } from "./dom.js";
import { challenge } from "./timeline.js";
import { mergeEdits } from "./rules.js";

export function gameplay(ctx, desk) {
  const {
    a,
    book,
    replay,
    sim,
    panel,
    mutable,
    chapter,
    sceneFor,
    home,
    update,
    setSpeed,
    history,
    data,
  } = ctx;
  function startScreen() {
    const run = mutable.run;
    if (run?.pending) return interrupt();
    if (run && sim.ended) return end();
    const root = panel.open("劫变挑战", "compact");
    if (run) {
      root.append(
        txt("第 " + run.seed + " 局 · 已越过 " + run.decisions.length + " 道劫变", "eyebrow"),
        txt(
          "剩余 " + (run.lives - run.decisions.filter(Boolean).length) + " 张护符。退出会放弃本局进度。",
        ),
        row(
          btn(
            "继续推演",
            () => {
              panel.close(false);
              sim.paused = false;
              update();
            },
            "dark",
          ),
          btn("退出本局", () => home(false)),
        ),
      );
      return;
    }
    root.append(
      txt("六次劫变　·　三张护符　·　一次窥因", "eyebrow"),
      sub(a.question),
      txt("六处事件即将被抹去。队伍会自动前进，你可以在劫变前用护符守住原事件，或让它消失。"),
      txt("根据事件涉及的身份、法术和宝物判断后果。只要后文前提成立，且合卷条件全部满足，就能通关。"),
      txt("挑战局从原著开始，保留已有世界。可在结算时将本局存为分支。", "muted"),
      row(
        btn("开始一局", () => begin(), "dark", { id: "begin" }),
        btn("继续当前世界", () => panel.close()),
      ),
    );
  }
  function begin(seed = 1 + Math.floor(Math.random() * 99999)) {
    try {
      const run = challenge(book, replay, seed);
      home(false);
      mutable.run = run;
      sim.load(replay([]), 0);
      setSpeed(book.events.length < 400 ? 4 : 32);
      sim.paused = false;
      ctx.markTicks();
      update();
    } catch (error) {
      toast(error.message);
    }
  }
  function interrupt() {
    const run = mutable.run;
    const j = run.decisions.length,
      wave = run.waves[j],
      e = book.events[wave.index];
    const count = run.lives - run.decisions.filter(Boolean).length;
    const body = panel.open("劫变 " + (j + 1) + " / " + run.waves.length, "hazard");
    const hint = txt(a.explain(e), "rule");
    const peek = btn(
      "窥因 · " + run.hints,
      () => {
        run.hints--;
        peek.disabled = true;
        peek.textContent = "已窥因";
        const r = replay(mergeEdits(sim.result.edits, [{ at: wave.at, code: null }]));
        hint.textContent = r.conflict
          ? "预见冲突 · " + chapter(r.conflict.index) + "，" + r.conflict.reason
          : r.passed
            ? "当前改动仍能满足合卷条件。"
            : "预见遗憾 · " + r.reason;
      },
      "paper",
      { disabled: run.hints === 0, id: "peek" },
    );
    body.append(
      txt(
        chapter(wave.index) +
          " · " +
          sceneFor(wave.index).place +
          "　　护符 " +
          count +
          " / " +
          run.lives,
        "eyebrow",
      ),
      sub(a.describe(e, e.literal)),
      txt("时空断裂，这一步将消失。", "risk-line"),
      el("pre", {}, code(e.literal)),
      hint,

      row(
        btn("保留 · 用一张护符", () => choose(true), "dark", { disabled: !count, id: "protect" }),
        btn("任其消失", () => choose(false), "paper", { id: "release" }),
        peek,
      ),
      btn("放弃本局", () => home(false), "link"),
    );
  }
  function choose(guard) {
    const run = mutable.run,
      wave = run.waves[run.decisions.length];
    if (!run.pending || !wave) return;
    run.pending = false;
    run.feedback = { at: performance.now(), guard };
    run.decisions.push(guard);
    const result = guard
      ? sim.result
      : replay(mergeEdits(sim.result.edits, [{ at: wave.at, code: null }]));
    panel.close(false);
    sim.load(result, wave.index);
    sim.paused = false;
    update();
    toast(guard ? "护符已生效" : "这一事件已抹去", 1200);
  }
  function end() {
    const r = sim.result,
      run = mutable.run;
    const body = panel.open(r.passed ? "功德圆满" : r.conflict ? "因果中断" : "合卷未圆满", "compact");
    body.append(
      txt(
        (run ? "挑战 " + run.seed : mutable.branch.title) +
          " · " +
          r.steps +
          " 条事件 · " +
          a.outcome(r.end),
        "eyebrow",
      ),
    );
    if (run) {
      const score =
        r.checks.filter(Boolean).length * 100 +
        (run.lives - run.decisions.filter(Boolean).length) * 100 +
        (r.passed ? 500 : 0);
      body.append(
        sub("本局 " + score + " 分"),
        txt("已越过 " + run.decisions.length + " / " + run.waves.length + " 道劫变"),
      );
    }
    if (r.conflict)
      body.append(
        el("pre", {}, code(r.conflict.at + "   " + r.conflict.code)),
        txt(r.conflict.reason, "bad"),
      );
    else if (!r.passed) body.append(txt(r.reason, "bad"));
    body.append(
      el(
        "div",
        { class: "checks" },
        a.goals.map((g, i) =>
          el(
            "span",
            { class: r.checks[i] ? "ok" : "miss", title: g.gloss },
            (r.checks[i] ? "✓ " : "× ") + g.name,
          ),
        ),
      ),
    );
    if (run)
      for (const [i, decision] of run.decisions.entries()) {
        const w = run.waves[i];
        body.append(
          txt(
            (decision ? "保留" : "抹去") + " · " + w.at + " · " + book.events[w.index].literal,
            decision === w.danger ? "ok-text" : "bad",
          ),
        );
      }
    const save = btn("存为 Git 分支", async () => {
      save.disabled = true;
      try {
        const branch = await history.fork({
          parent: "main",
          title: "劫变 " + run.seed,
          result: r,
          anchor: run.waves[0].index,
        });
        panel.close(false);
        ctx.load(branch, r, sim.last);
        desk.worlds();
      } catch (error) {
        save.disabled = false;
        body.append(txt(error.message, "bad"));
      }
    });
    body.append(
      row(
        btn(
          run ? "再来一局" : "从头重播",
          () => {
            if (run) begin();
            else {
              panel.close(false);
              ctx.playFrom(0);
            }
          },
          "dark",
          { id: "again" },
        ),
        run ? btn("同局重试", () => begin(run.seed)) : btn("改写此处", () => desk.edit(sim.index)),
        run && JSON.stringify(r.edits) !== JSON.stringify(data.edits) ? save : null,
        run ? btn("返回原著", () => home(false)) : btn("分支与结局", desk.worlds),
      ),
    );
  }
  return { startScreen, begin, interrupt, end };
}
