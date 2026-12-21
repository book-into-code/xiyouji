export const $ = (q) => document.querySelector(q);
export const all = (q) => Array.from(document.querySelectorAll(q));
export function el(tag, props = {}, ...parts) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k.startsWith("aria-")) node.setAttribute(k, v);
    else node[k] = v;
  }
  node.append(...parts.flat().filter((p) => p !== null && p !== undefined));
  return node;
}
export const btn = (text, onclick, cls = "paper", props = {}) =>
  el("button", { class: cls, onclick, ...props }, text);
export const txt = (text, cls = "") => el("p", { class: cls }, text);
export const row = (...parts) => el("div", { class: "row" }, ...parts);
export const sub = (text) => el("h3", {}, text);
export const code = (text) => el("code", {}, text);
export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", "#i-" + name);
  svg.append(use);
  return svg;
}
let timer;
export function toast(message, ms = 3200) {
  const t = $("#toast");
  clearTimeout(timer);
  t.textContent = message;
  t.hidden = false;
  timer = setTimeout(() => (t.hidden = true), ms);
}

export function panels(onEnter, onLeave) {
  const panel = $("#drawer"),
    content = $("#body");
  let returnFocus = null,
    cleanup = () => {};
  function close(resume = true) {
    if (!panel.open) return;
    cleanup();
    cleanup = () => {};
    panel.close();
    content.replaceChildren();
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    onLeave(resume);
  }
  $("#close").onclick = () => close();
  panel.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  panel.addEventListener("click", (e) => {
    if (e.target !== panel) return;
    const b = panel.getBoundingClientRect();
    if (e.clientX < b.left || e.clientY < b.top || e.clientX > b.right || e.clientY > b.bottom) close();
  });
  function open(title, kind = "", dispose = () => {}) {
    if (!panel.open) {
      onEnter();
      returnFocus = document.activeElement;
    } else cleanup();
    cleanup = dispose;
    $("#headline").textContent = title;
    panel.className = kind;
    content.replaceChildren();
    content.scrollTop = 0;
    if (!panel.open) panel.showModal();
    return content;
  }
  return {
    open,
    close,
    get active() {
      return panel.open;
    },
  };
}
