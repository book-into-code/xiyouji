(() => {
  "use strict";
  const $ = (s, parent = document) => parent.querySelector(s);
  const all = (s, parent = document) => Array.from(parent.querySelectorAll(s));
  const root = document.documentElement;
  const chapters = all("article");
  const shelf = $("#shelf");
  const options = $("#options");
  const field = $("#register input");
  const note = $(".note");
  const list = $(".listings");
  const search = $("#search");
  const comparison = $("#rust");
  let current, view, activeLink;
  if (!chapters.length || !shelf.showModal) return;

  // 在禁止本地存储的 file: 浏览器中仍可完整阅读。
  const key = "xiyouji.bookshelf.v1";
  let prefs;
  try { prefs = JSON.parse(localStorage.getItem(key)); } catch {}
  if (!prefs || typeof prefs !== "object") prefs = {};
  function save(patch) {
    Object.assign(prefs, patch);
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch {}
  }

  function appearance(skin, face, size) {
    root.dataset.skin = ["dusk","night"].includes(skin) ? skin : "day";
    root.dataset.type = ["hei","kai"].includes(face) ? face : "song";
    $("#typeface").value = root.dataset.type;
    $("#font").value = Number(size) || 20;
    $("output").value = $("#font").value;
    root.style.setProperty("--size", $("#font").value + "px");
    for (const b of all("#options [data-skin]")) {
      b.setAttribute("aria-pressed", b.dataset.skin === root.dataset.skin);
    }
  }
  function setComparison(on) {
    root.classList.toggle("compare", on);
    comparison.setAttribute("aria-pressed", on);
    save({ compare: on });
  }
  function rowAtTop() {
    const ceiling = $(".top").offsetHeight + 28;
    const linked = resolve(location.hash.slice(1));
    if (linked && linked !== current && current.contains(linked)) {
      const top = linked.getBoundingClientRect().top;
      if (top >= 0 && top < innerHeight * .6) return linked;
    }
    if (scrollY > 0 && scrollY + innerHeight >= root.scrollHeight - 2) {
      return $(".scene:last-of-type", current);
    }
    let row = current;
    for (const s of all(".scene", current)) {
      if (s.getBoundingClientRect().top > ceiling) break;
      row = s;
    }
    return row;
  }
  function holdPosition(change) {
    const target = rowAtTop();
    const before = target.getBoundingClientRect().top;
    change();
    window.scrollBy(0, target.getBoundingClientRect().top - before);
    progress();
  }
  function changeStyle(skin) {
    holdPosition(() => appearance(skin, $("#typeface").value, $("#font").value));
    save({ skin, face: root.dataset.type, size: $("#font").value });
  }
  $("#appearance").onclick = () => options.showModal();
  for (const b of all("#options [data-skin]")) b.onclick = () => changeStyle(b.dataset.skin);
  $("#typeface").onchange = $("#font").oninput = () => changeStyle(root.dataset.skin);
  comparison.onclick = () => holdPosition(() => setComparison(!prefs.compare));
  // 试演的选项、状态和第一次冲突均由 Rust 算出。这里负责把所选的一组结果摆在时间线上。
  const lab = $("#lab");
  const samples = all("[data-step]",lab);
  const values = all(".flow div",lab);
  const why = $(".verdict strong", lab), stop = $(".verdict div", lab);
  const destination = $(".verdict a", lab);
  function timeline(i, value, caption) {
    $("strong", values[i]).textContent = value;
    $("span", values[i]).textContent = caption;
  }
  function revise(data, source) {
    const added = data.expr;
    const revision = $(".revision", lab);
    revision.replaceChildren();
    if (!data.result) revision.textContent = source;
    else {
      const del = document.createElement("del");
      del.textContent = source;
      revision.append(del);
      if (added) {
        const ins = document.createElement("ins");
        ins.textContent = added;
        revision.append(ins);
      }
    }
    timeline(0, data.before, data.name);
    timeline(1, data.after, data.result === "reject" ? "未执行" : data.name);
    lab.toggleAttribute("data-issue", !!data.result && data.result !== "ok");
    destination.hidden = !data.where;
    if (data.where) {
      destination.href = "#" + data.where;
      destination.textContent = "读到冲突处";
    }
    stop.textContent = data.next || "";
    why.textContent = data.why || "";
    const later = data.count === "0" ? "下一条指令" : "又走过 " + data.count + " 条指令";
    switch (data.result) {
      case "reject":
        timeline(2,"当场拒绝","这一条就不成立");
        break;
      case "conflict":
        timeline(2,"后文冲突",data.stop);
        stop.textContent = later + " · " + data.next;
        break;
      case "unfinished":
        timeline(2,"合卷未过","第一百回末");
        break;
      case "ok":
        timeline(2,"通过","到达第一百回末");
        why.textContent = "改动以后，没有触发现有规则中的矛盾。";
        stop.textContent = "后续 " + data.count + " 条指令与合卷检查都已通过。";
        break;
      default:
        timeline(2,"原文","本书的实际路径");
        why.textContent = "这是书里原有的指令。选择另一种写法，查看改动的影响。";
    }
  }
  function rehearse(step, pick) {
    const line = step.closest(".instruction");
    const source = $("code",line).textContent;
    const options = [step,...all(".alternative",line)];
    const origin = $(".origin", lab);
    origin.href = "#" + step.closest(".scene").id;
    origin.textContent = step.dataset.place;
    const sample = samples.find(s => s.dataset.step === step.id);
    for (const s of samples) s.setAttribute("aria-pressed",s === sample);
    $("h3",lab).textContent = sample?.dataset.question || "删掉这条指令，会发生什么？";
    const variants = $(".variants",lab);
    variants.replaceChildren();
    const select = i => {
      for (const [j,b] of all("button",variants).entries()) b.setAttribute("aria-pressed",i === j);
      revise(options[i].dataset, source);
    };
    for (const [i,option] of options.entries()) {
      const b = document.createElement("button");
      b.textContent = option.dataset.caption || "照原文";
      b.onclick = () => select(i);
      variants.append(b);
    }
    select(pick ?? Number(sample?.dataset.pick || 1));
    if (!lab.open) lab.showModal();
    lab.scrollTop = 0;
  }
  for (const s of samples) {
    const step = document.getElementById(s.dataset.step);
    if (step) s.onclick = () => rehearse(step);
    else s.hidden = true;
  }
  const first = samples.find(s => !s.hidden) || $(".try");
  $("#rehearse").hidden = !first;
  $("#rehearse").onclick = () => first?.click();
  $(".close", lab).onclick = () => lab.close();
  $("main").addEventListener("click", e => {
    const step = e.target.closest(".try");
    if (step) rehearse(step,1);
  });
  for (const d of [options, shelf, lab]) {
    d.addEventListener("click", e => {
      if (e.target !== d) return;
      const box = d.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) d.close();
    });
  }

  // hash 是可复制的回、幕地址。只记录停读处，不在滚动时增加浏览历史。
  function progress() {
    const last = root.scrollHeight - window.innerHeight;
    const within = last > 0 ? Math.max(0, Math.min(1, scrollY / last)) : 1;
    $("#progress").style.width = (100 * (+current.dataset.number - 1 + within) / chapters.length) + "%";
  }
  function remember() {
    if (current) save({ last: rowAtTop().id });
  }
  function resolve(id) {
    const element = document.getElementById(id);
    return element && element.matches("article, .scene") ? element : null;
  }
  function read(target, navigate = false) {
    if (shelf.open) shelf.close();
    if (lab.open) lab.close();
    current?.classList.remove("current");
    activeLink?.removeAttribute("aria-current");
    current = target.closest("article");
    current.classList.add("current");
    activeLink = $('#toc [data-ch="' + current.dataset.number + '"]');
    activeLink.setAttribute("aria-current", "page");
    document.title = $(".folio", current).textContent + " · " + $("h1", current).textContent + " — 西游记";
    if (navigate && location.hash !== "#" + target.id) {
      history.pushState(null, "", "#" + target.id);
    }
    if (navigate) (target === current ? $("h1", current) : target).focus({preventScroll:true});
    if (target === current) window.scrollTo(0, 0);
    else target.scrollIntoView({block:"start"});
    progress();
    save({last:target.id});
  }
  let timer;
  window.addEventListener("scroll", () => {
    progress();
    clearTimeout(timer);
    timer = setTimeout(remember, 220);
  }, {passive:true});
  window.addEventListener("pagehide", remember);
  window.addEventListener("resize", progress);
  window.addEventListener("hashchange", () => {
    read(resolve(location.hash.slice(1)) || start);
    if (!location.hash && trial?.matches(".try")) rehearse(trial);
  });

  // 索引从本地正文与实际事件读取，不复制另一套剧情。
  let pages;
  function entries() {
    if (pages) return pages;
    pages = [];
    for (const c of chapters) {
      const prefix = "第" + c.dataset.number + "回 · ";
      pages.push({id:c.id, label:prefix + $("h1", c).textContent,
        texts:all(".folio,h1,.couplet", c).map(el => el.textContent), code:[]});
      for (const s of all(".scene", c)) {
        const place = $("h2 a",s).lastChild.textContent;
        pages.push({id:s.id, label:prefix + place,
          texts:[place, ...all("p",s).map(el => el.textContent)],
          code:all("code",s).map(el => el.textContent)});
      }
    }
    return pages;
  }
  function excerpt(line, query) {
    const text = document.createElement("small");
    const at = line.indexOf(query), end = at + query.length;
    const mark = document.createElement("mark");
    mark.textContent = query;
    text.append((at > 12 ? "…" : "") + line.slice(Math.max(0,at - 12), at), mark,
      line.slice(end, end + 23) + (line.length > end + 23 ? "…" : ""));
    return text;
  }
  function find(query) {
    search.replaceChildren();
    if (!query) {
      note.textContent = "搜索回目、场景、正文与 Rust 事件";
      for (const word of ["花果山", "火眼金睛", "三根柳叶", "芭蕉扇", "通天河", "易容"]) {
        const b = document.createElement("button");
        b.textContent = word;
        b.onclick = () => { field.value = word; filter(); };
        search.append(b);
      }
      return;
    }
    let count = 0;
    for (const page of entries()) {
      const body = page.texts.find(s => s.includes(query));
      const match = body || page.code.find(s => s.includes(query));
      if (!match) continue;
      const link = document.createElement("a");
      link.className = "entry";
      link.href = "#" + page.id;
      if (!body) link.dataset.event = "true";
      link.append(page.label + (body ? "" : " · Rust"), excerpt(match, query));
      search.append(link);
      count++;
    }
    note.textContent = count ? "找到 " + count + " 处，每幕至多一条" : "没有找到，试试更短的词";
  }

  const labels = {
    toc:["按回次或篇名查找", "回"], cast:["人物、身份或处境", "人"],
    arts:["法术名或使用者", "项"], items:["宝物名或持有人", "件"],
    threads:["查找伏笔和交代", "条"], trials:["难名或地点", "难"],
    search:["搜索全书", ""]
  };
  function filter() {
    list.scrollTop = 0;
    const query = field.value.trim();
    if (view === "search") return find(query);
    const section = document.getElementById(view);
    let count = 0;
    for (const item of all(".entry",section)) {
      const numeric = view === "toc" && /^\d+$/.test(query);
      item.hidden = numeric ? +item.dataset.ch !== Number(query) : !item.textContent.includes(query);
      if (!item.hidden) count++;
      if (item.tagName === "DETAILS") item.open = !!query && !item.hidden;
    }
    for (const vol of all(".volume",section)) vol.hidden = !$(".entry:not([hidden])",vol);
    note.textContent = !count ? "没有找到匹配的条目" : count + " " + labels[view][1] +
      (view === "toc" ? " · 正读第 " + current.dataset.number + " 回" : " · 点击回次可跳到原文");
  }
  function tab(name) {
    view = name;
    for (const b of all("[data-tab]")) b.setAttribute("aria-pressed",b.dataset.tab === view);
    for (const section of all("section",list)) section.hidden = section.id !== view;
    for (const group of all("details[open]", list)) group.open = false;
    field.placeholder = labels[view][0];
    field.value = "";
    filter();
    if (view === "toc") {
      list.scrollTop = activeLink.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 3;
    }
    if (view === "search") field.focus();
  }
  function show(viewName) {
    if (!shelf.open) shelf.showModal();
    tab(viewName);
  }
  shelf.append($("#register"));
  $(".close",shelf).onclick = () => shelf.close();
  field.oninput = filter;
  field.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === "Escape") { e.preventDefault(); shelf.close(); return; }
    if (e.key !== "Enter") return;
    const first = $(".entry:not([hidden])",document.getElementById(view));
    if (first) (first.matches("a") ? first : $("a",first))?.click();
  };
  for (const b of all("[data-tab]")) b.onclick = () => tab(b.dataset.tab);
  document.addEventListener("click", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    const action = e.target.closest("[data-view],a[href^='#']");
    if (!action) return;
    if (action.dataset.view) { e.preventDefault(); show(action.dataset.view); return; }
    const target = resolve(action.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    if (action.dataset.event || lab.contains(action)) setComparison(true);
    read(target, true);
  });
  document.addEventListener("keydown", e => {
    if (shelf.open || options.open || lab.open || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (e.key === "/") { e.preventDefault(); show("search"); }
    const direction = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!direction) return;
    e.preventDefault();
    const next = chapters[Number(current.dataset.number) - 1 + direction];
    if (next) read(next, true);
  });
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  appearance(prefs.skin, prefs.face, prefs.size);
  const query = new URLSearchParams(location.search);
  const demo = resolve(query.get("trace"));
  const trial = document.getElementById(query.get("lab"));
  setComparison(!!demo || prefs.compare !== false);
  root.classList.add("js");
  if (demo && demo.matches(".scene")) $("details",demo).open = true;
  const start = demo || trial?.closest(".scene") || resolve(prefs.last) || chapters[0];
  read(resolve(location.hash.slice(1)) || start);
  if (!location.hash && trial?.matches(".try")) rehearse(trial);
})();
