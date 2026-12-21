// Only the novel adapter knows what a trial, rank, spell or treasure means.
export const view = async (ctx) => (await import("../view/camera.js")).expedition(ctx);
export function adapt(book) {
  const art = book.enums.Art;
  const cast = Object.keys(book.initial.people);
  const apply = (st, ops) => {
    for (const [field, key, , value] of ops) {
      switch (field) {
        case "people":
        case "ranks":
          st[field][key] = value;
          break;
        case "owners":
        case "faces":
        case "trapped":
          if (value === null) delete st[field][key];
          else st[field][key] = value;
          break;
        case "arts":
          (st.arts[key] ??= []).push(value);
          st.arts[key].sort((a, b) => art.indexOf(a) - art.indexOf(b));
          break;
        case "threads":
          if (value) st.threads.push(key);
          else st.threads = st.threads.filter((t) => t !== key);
          st.threads.sort();
          break;
        case "trials":
          st.trials.push(value);
          break;
        default:
          st[field] = value;
      }
    }
  };
  const skills = book.rust?.items?.["Abilities::apply"];
  const milestones = [];
  for (const [index, event] of book.events.entries()) {
    if (event.k === "历难") milestones.push({ index, name: event.a[1], n: event.a[0] });
    // Hiding a numbered ledger entry always breaks the next one. Prefer meaningful disruptions.
    event.hazard = !["历难", "起因", "了结", "授职", "箍落"].includes(event.k);
  }
  return {
    definitions: skills ? { 习得: skills, 施展: skills, apply: skills } : {},
    question: "还能取得真经吗？",
    title: "西游记",
    name: "万象西行",
    short: "西行",
    cast,
    apply,
    milestones,
    mark: "难",
    progress: (st) => st.trials.length,
    outcome: (st) => st.sutras,
    members: (st) =>
      cast.map((w) => ({
        name: w,
        state: st.ranks[w] || st.people[w],
        dim: ["离队", "未现", "被擒", "山下"].includes(st.people[w]),
      })),
    goals: book.finish,
    presets: [
      { title: "悟空不离队", at: "27.5.3", edits: [{ at: "27.5.3", code: null }] },
      {
        title: "火焰山只求过路",
        at: "61.5.1",
        edits: [
          { at: "61.5.1", code: null },
          { at: "61.5.2", code: null },
        ],
      },
      { title: "先不拜猴王", at: "1.3.2", edits: [{ at: "1.3.2", code: null }] },
    ],
    describe(e, code) {
      if (code === null) return "抹去 · " + e.k;
      if (e.literal !== code) return code;
      const [a, b, c] = e.a;
      switch (e.k) {
        case "转身":
          return a + " · " + b + " → " + c;
        case "得宝":
          return b + " 取得 " + a;
        case "易手":
          return a + " · " + b + " → " + c;
        case "习得":
        case "施展":
        case "授职":
          return a + " " + e.k + " " + b;
        case "动用":
          return b + " 动用 " + a;
        case "起因":
          return a;
        case "了结":
          return b;
        case "历难":
          return "第 " + a + " 难 · " + b;
        case "取经":
          return a;
        case "挥扇":
          return a + " · 扇动 " + b + " 次";
        default:
          return e.k + (e.a.length ? " · " + e.a.filter((v) => v != null).join(" ") : "");
      }
    },
    explain(e) {
      return book.kinds.find((x) => x.name === e.k)?.checks.join("，") || "";
    },
    rules: book.kinds.map(
      (k) =>
        k.name +
        (k.params.length ? "(" + k.params.map(([ty]) => ty).join(", ") + ")" : "") +
        " " +
        k.gloss,
    ),
    types: Object.entries(book.enums).map(([k, v]) => k + " = " + v.join(" | ")),
    facts: (st) => [
      ["难簿", st.trials.length + " / " + milestones.length],
      ["经书", st.sutras],
      ["火焰山", st.mountain.join(" ")],
      ["未了因果", st.threads.length + " 桩"],
      ["宝物在册", Object.keys(st.owners).length + " 件"],
    ],
  };
}
