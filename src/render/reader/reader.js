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
  for (const d of [options, shelf]) {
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
  window.addEventListener("hashchange", () => read(resolve(location.hash.slice(1)) || chapters[0]));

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
    if (action.dataset.event) setComparison(true);
    read(target, true);
  });
  document.addEventListener("keydown", e => {
    if (shelf.open || options.open || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (e.key === "/") { e.preventDefault(); show("search"); }
    const direction = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!direction) return;
    e.preventDefault();
    const next = chapters[Number(current.dataset.number) - 1 + direction];
    if (next) read(next, true);
  });
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  appearance(prefs.skin, prefs.face, prefs.size);
  const demo = resolve(new URLSearchParams(location.search).get("trace"));
  setComparison(!!demo || !!prefs.compare);
  root.classList.add("js");
  if (demo && demo.matches(".scene")) $("details",demo).open = true;
  read(resolve(location.hash.slice(1)) || demo || resolve(prefs.last) || chapters[0]);
})();
