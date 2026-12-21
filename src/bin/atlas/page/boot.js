/* 启动：篇目、日夜。 */
(function boot() {
  const tabs = document.getElementById('tabs');
  for (const t of TABS) {
    if (t === '|') tabs.append(h('span', { class: 'sep', 'aria-hidden': 'true' }));
    else tabs.append(h('a', { href: href(t[0], t[0] === HOME ? 'state' : null), 'data-view': t[0], title: t[2] }, t[1]));
  }

  const rustTab = tabs.querySelector('[data-view=rust]');
  rustTab.prepend(h('code', { class: 'rust-word' }, 'Rust'));
  if (window.parent === window) {
    tabs.append(h('a', { href: 'https://github.com/book-into-code/xiyouji', class: 'repo', target: '_blank', rel: 'noopener', title: '在 GitHub 阅读源码' }, 'GitHub ↗'));
  }

  const root = document.documentElement;
  const saved = loadSetting('localStorage', 'atlas.theme');
  if (saved) root.dataset.theme = saved;
  const themeBtn = document.getElementById('theme');
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const label = () => { themeBtn.textContent = isDark() ? '日' : '夜'; };
  label();
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    saveSetting('localStorage', 'atlas.theme', root.dataset.theme);
    label();
    if (!document.querySelector('.rust-page')) render();
  });
  window.addEventListener('hashchange', render);
  if (!FOLD_OK) console.error('页面折叠出的终局状态与 Rust 导出的不一致');
  render();
})();
