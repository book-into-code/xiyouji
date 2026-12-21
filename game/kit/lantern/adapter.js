// A second book, with no pilgrimage-specific fields or rendering code.
export const view = async (ctx) => (await import("../../engine/islands.js")).islands(ctx);
export function adapt(book, manifest) {
  const cast = book.enums.Person;
  const milestones = [];
  for (const [index, e] of book.events.entries()) {
    if (e.k === "抵岸") {
      milestones.push({ index, name: e.a[0], n: milestones.length + 1 });
      e.hazard = false;
    }
  }
  const explain = {
    抵岸: "依照既定航路依次登岛。",
    得物: "每件物品只能出现一次。",
    动用: "使用者必须持有物品。",
    交付: "移交者必须持有物品，且双方不能是同一人。",
    立约: "一条航路只能立约一次。",
    点灯: "抵达归灯塔后，同一个人必须同时持有火种、灯芯和雁灯。",
    践约: "灯亮后，由立约者亲自践约。",
  };
  const members = (st) =>
    cast.map((name) => ({
      name,
      state:
        st.promise === name
          ? st.kept
            ? "已践约"
            : "立约人"
          : Object.values(st.owners).includes(name)
            ? "携物"
            : "同行",
    }));
  return {
    title: manifest.novel.title,
    name: manifest.novel.title,
    question: manifest.novel.question,
    mapState: (st) => ({ lit: st.light, carrying: !!st.owners["火种"] }),
    cast,
    milestones,
    mark: "站",
    progress: (st) => st.ports.length,
    outcome: (st) => (st.light ? "灯火复燃" : "塔灯未明"),
    members,
    goals: book.finish,
    seconds: 2.05,
    challenge: true,
    atlasGroups: {
      人物: cast,
      物品: book.enums.Gift,
      岛屿: book.enums.Port,
      因果: ["立约", "点灯", "践约"],
    },
    presets: [
      { title: "不带火种", at: "1.1.2", edits: [{ at: "1.1.2", code: null }] },
      { title: "海燕替舟师负盐", at: "1.1.5", edits: [{ at: "1.1.5", code: "得物(海燕, 海盐)" }] },
      {
        title: "换人立约",
        at: "1.1.4",
        edits: [
          { at: "1.1.4", code: "立约(舟师)" },
          { at: "6.1.4", code: "践约(舟师)" },
        ],
      },
    ],
    apply(st, ops) {
      for (const [key, , , value] of ops) st[key] = value;
    },
    explain: (e) => explain[e.k],
    describe(e, code) {
      if (code === null) return "抹去 · " + e.k;
      if (e.literal !== code) return code;
      const [a, b, c] = e.a;
      if (e.k === "交付") return c + " · " + a + " → " + b;
      if (e.k === "抵岸") return "抵达" + a;
      if (e.k === "得物") return a + "收下" + b;
      return a + e.k + (b ?? "");
    },
    rules: [
      "抵岸(Port)",
      "得物(Person, Gift)",
      "交付(Person, Person, Gift)",
      "动用(Person, Gift)",
      "立约(Person)",
      "点灯(Person)",
      "践约(Person)",
    ].map((v) => v + " " + explain[v.split("(")[0]]),
    types: Object.entries(book.enums).map(([type, values]) => type + " = " + values.join(" | ")),
    facts: (st) => [
      ["已抵达", st.ports.join("、")],
      ["约定", st.kept ? "已完成" : (st.promise ?? "未立约")],
      ["灯火", st.light ? "点亮" : "熄灭"],
      ...Object.entries(st.owners),
    ],
  };
}
