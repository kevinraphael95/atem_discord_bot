(function () {
  const pages = [
    { href: 'installation.html',    label: 'Installation' },
    { href: 'commandes.html',  label: 'Commandes' },
    { href: 'decks.html',  label: 'DECKS VAACT' },
    { href: 'minijeux.html',   label: 'Mini-jeux' },
  ];
  const themes = [
    { id: 'shadowrealm', label: 'Shadow Realm', icon: '👤' },
    { id: 'whitedragon', label: 'Dragon Blanc', icon: '🐲' }
  ];

  // ── CALCUL DU PRÉFIXE ─────────────────────────────────
  const parts = location.pathname.split('/').filter(Boolean);
  const SUB_DIRS = ['minijeux']; // ajoute ici d'autres sous-dossiers si besoin
  const inSub = parts.length >= 2 && SUB_DIRS.includes(parts[parts.length - 2]);
  const prefix = inSub ? '../' : '';

  const current = parts[parts.length - 1] || 'index.html';

  // ── THÈME ─────────────────────────────────────────────
  // (le script inline du <head> l'a déjà posé avant le rendu ; on le relit ici)
  const validThemes = themes.map(t => t.id);
  let saved = null;
  try { saved = localStorage.getItem('atem-theme'); } catch (e) {}
  const savedTheme = validThemes.includes(saved) ? saved : 'shadowrealm';
  document.documentElement.setAttribute('data-theme', savedTheme);

  function isActive(href) {
    const hrefFile = href.split('/').pop();
    return current === hrefFile || (current === '' && hrefFile === 'index.html');
  }

  const navLinks = pages.map(p => {
    const active = isActive(p.href) ? ' class="active"' : '';
    return `<li><a href="${prefix}${p.href}"${active}>${p.label}</a></li>`;
  }).join('\n    ');

  const drawerLinks = pages.map(p => {
    const active = isActive(p.href) ? ' class="active"' : '';
    return `<a href="${prefix}${p.href}"${active} onclick="closeNav()">${p.label}</a>`;
  }).join('\n  ');

  const themeOptions = themes.map(t =>
    `<button class="theme-opt" data-theme-id="${t.id}" title="${t.label}">${t.icon} ${t.label}</button>`
  ).join('');

  const drawerThemeOptions = themes.map(t =>
    `<button class="drawer-theme-opt" data-theme-id="${t.id}">${t.icon} ${t.label}</button>`
  ).join('');

  const activeTheme = themes.find(t => t.id === savedTheme) || themes[0];

  document.body.insertAdjacentHTML('afterbegin', `
<nav>
  <a class="nav-logo" href="${prefix}index.html">⚡ Atem <span>Bot</span></a>
  <ul class="nav-links">
    ${navLinks}
  </ul>
  <div class="nav-right">
    <div class="theme-switcher" id="themeSwitcher">
      <button class="theme-toggle" id="themeToggle">${activeTheme.icon} ${activeTheme.label}</button>
      <div class="theme-menu" id="themeMenu">
        <div class="theme-menu-title">Thème</div>
        ${themeOptions}
      </div>
    </div>
    <button class="ham" id="ham" aria-label="Menu" onclick="toggleNav()"><span></span><span></span><span></span></button>
  </div>
</nav>
<div class="drawer" id="drawer">
  ${drawerLinks}
  <div class="drawer-theme-section">
    <div class="drawer-theme-label">Thème visuel</div>
    <div class="drawer-theme-btns">
      ${drawerThemeOptions}
    </div>
  </div>
</div>
`);

  const menu = document.getElementById('themeMenu');

  document.getElementById('themeToggle').addEventListener('click', function (e) {
    e.stopPropagation();
    menu.classList.toggle('open');
  });

  function updateThemeButtons(themeId) {
    document.querySelectorAll('.theme-opt, .drawer-theme-opt').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.themeId === themeId);
    });
    const active = themes.find(t => t.id === themeId);
    if (active) {
      document.getElementById('themeToggle').textContent = `${active.icon} ${active.label}`;
    }
  }

  updateThemeButtons(savedTheme);

  document.addEventListener('click', function (e) {
    // Choix d'un thème (boutons seulement, pas <html data-theme>)
    const btn = e.target.closest('.theme-opt, .drawer-theme-opt');
    if (btn) {
      const t = btn.dataset.themeId;
      document.documentElement.setAttribute('data-theme', t);
      try { localStorage.setItem('atem-theme', t); } catch (err) {}
      updateThemeButtons(t);
      menu.classList.remove('open');
      return;
    }
    // Clic ailleurs : ferme le menu
    if (!e.target.closest('#themeSwitcher')) menu.classList.remove('open');
  });

  window.toggleNav = function () {
    document.getElementById('ham').classList.toggle('open');
    document.getElementById('drawer').classList.toggle('open');
  };
  window.closeNav = function () {
    document.getElementById('ham').classList.remove('open');
    document.getElementById('drawer').classList.remove('open');
  };
})();
