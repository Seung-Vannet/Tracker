(() => {
  const navs = [...document.querySelectorAll('body.cr-page nav, body.hm-page nav, body.sub-page nav, body.wo-page nav')];
  const cardByPage = {
    'cr-page': 'card-career-roadmap',
    'hm-page': 'card-half-marathon',
    'wo-page': 'card-workout',
    'sub-page': 'card-billing',
  };

  navs.forEach((nav, index) => {
    const links = nav.querySelector(':scope > ul');
    if (!links) return;

    const id = links.id || `mobile-nav-links-${index + 1}`;
    links.id = id;
    nav.classList.add('mobile-menu-ready');

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'mobile-nav-toggle';
    toggle.textContent = 'Menu';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', id);
    toggle.setAttribute('aria-label', 'Toggle page navigation');
    nav.querySelector(':scope > .logo')?.after(toggle);

    const backLink = nav.querySelector(':scope > .nav-back');
    const pageClass = Object.keys(cardByPage).find(name => document.body.classList.contains(name));
    const updateBackLink = () => {
      if (!backLink || !pageClass) return;
      const target = window.matchMedia('(max-width: 720px)').matches ? `#${cardByPage[pageClass]}` : '';
      backLink.href = `index.html${target}`;
    };
    updateBackLink();

    const close = () => {
      nav.classList.remove('mobile-menu-open');
      toggle.setAttribute('aria-expanded', 'false');
    };

    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      nav.classList.toggle('mobile-menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });

    links.addEventListener('click', (event) => {
      if (event.target.closest('a')) close();
    });

    document.addEventListener('click', (event) => {
      if (!nav.contains(event.target)) close();
    });

    nav.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        close();
        toggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      updateBackLink();
      if (window.matchMedia('(min-width: 721px)').matches) close();
    }, { passive: true });
  });
})();
