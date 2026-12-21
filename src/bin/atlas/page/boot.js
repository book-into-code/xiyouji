/* 启动：篇目、日夜。 */
(function boot() {
  const tabs = document.getElementById('tabs');
  for (const t of TABS) {
    if (t === '|') tabs.append(h('span', { class: 'sep', 'aria-hidden': 'true' }));
    else tabs.append(h('a', { href: href(t[0]), 'data-view': t[0], title: t[2] }, t[1]));
  }

  if (window.parent === window) {
    tabs.append(h('a', { href: gameHref(), class: 'game-link', title: '进入三维西行与平行世界' }, '三维西行'));
  }

  const root = document.documentElement;
  const saved = localStorage.getItem('atlas.theme');
  if (saved) root.dataset.theme = saved;
  const themeBtn = document.getElementById('theme');
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const label = () => { themeBtn.textContent = isDark() ? '日' : '夜'; };
  label();
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    localStorage.setItem('atlas.theme', root.dataset.theme);
    label();
    render();
  });
  window.addEventListener('hashchange', render);
  if (!FOLD_OK) console.error('页面折叠出的终局状态与 Rust 导出的不一致');
  render();
})();
