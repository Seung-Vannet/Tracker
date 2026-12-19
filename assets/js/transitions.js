// ============================================================================
// Cross-Document View Transitions (pageswap + pagereveal)
// Add new tracker cards in CARD_MAP to reuse this transition.
// ============================================================================

const CARD_MAP = {
  'half-marathon.html': {
    card: '#card-half-marathon',
    parts: {
      '.lbl': 'hero-eyebrow',
      '.ttl': 'hero-title',
      '[data-run-phase]': 'hero-phase',
      '[data-run-meter]': 'hero-progress',
    },
  },
  'career-roadmap.html': {
    card: '#card-career-roadmap',
    parts: {
      '.lbl': 'hero-eyebrow',
      '.ttl': 'hero-title',
      '[data-career-stage]': 'hero-phase',
      '[data-career-meter]': 'hero-progress',
    },
  },
  'workout.html': {
    card: '#card-workout',
    parts: {
      '.lbl': 'hero-eyebrow',
      '.ttl': 'hero-title',
      '[data-workout-title]': 'hero-phase',
    },
  },
  'subscriptions.html': {
    card: '#card-billing',
    parts: {
      '.lbl': 'hero-eyebrow',
      '.ttl': 'hero-title',
    },
  },
};

(function initCardMorphTransition() {
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pageName(urlLike) {
    if (!urlLike) return '';
    try {
      const u = new URL(urlLike, window.location.href);
      return u.pathname.split('/').pop() || 'index.html';
    } catch (_) {
      return '';
    }
  }

  function applyCardNames(cfg, active) {
    if (!cfg) return;
    const cardEl = document.querySelector(cfg.card);
    if (!cardEl) return;
    cardEl.style.viewTransitionName = active ? 'hero-card' : '';
    Object.entries(cfg.parts || {}).forEach(([sel, name]) => {
      const partEl = cardEl.querySelector(sel);
      if (partEl) partEl.style.viewTransitionName = active ? name : '';
    });
  }

  function clearAllCardNames() {
    Object.values(CARD_MAP).forEach((cfg) => applyCardNames(cfg, false));
    document.documentElement.classList.remove('vt-returning', 'entering');
  }

  // Safety cleanup on bfcache restore
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) clearAllCardNames();
  });

  // ── 1. Outgoing (pageswap) ────────────────────────────────────────────────
  window.addEventListener('pageswap', (e) => {
    if (!e.viewTransition) return;
    const destFile = pageName(e.activation?.entry?.url);
    const curFile = pageName(window.location.href);

    // Leaving index.html -> destination card
    const cfg = CARD_MAP[destFile];
    if (cfg) {
      clearAllCardNames();
      applyCardNames(cfg, true);
      try {
        sessionStorage.setItem('vtDestFile', destFile);
      } catch (_) {}
      return;
    }

    // Leaving destination page -> index.html (back button or Back to Hub link)
    if (CARD_MAP[curFile] && (destFile === 'index.html' || destFile === '')) {
      document.documentElement.classList.add('vt-returning');
      try {
        sessionStorage.setItem('vtDestFile', curFile);
      } catch (_) {}
    }
  });

  // ── 2. Incoming (pagereveal) ──────────────────────────────────────────────
  window.addEventListener('pagereveal', (e) => {
    const curFile = pageName(window.location.href);

    // Case A: Returning to index.html — shrink hero + content back into card
    if (curFile === 'index.html' || curFile === '') {
      let savedDest = '';
      try {
        savedDest = sessionStorage.getItem('vtDestFile') || '';
        sessionStorage.removeItem('vtDestFile');
      } catch (_) {}

      const cfg = savedDest ? CARD_MAP[savedDest] : null;
      if (e.viewTransition && cfg && document.querySelector(cfg.card)) {
        document.documentElement.classList.add('vt-returning');
        applyCardNames(cfg, true);
        e.viewTransition.finished.finally(() => {
          clearAllCardNames();
        });
      }
      return;
    }

    // Case B: Arriving on a tracker page via transition — top-down drop-down
    if (CARD_MAP[curFile] && e.viewTransition) {
      document.documentElement.classList.add('entering');
      const totalMs = prefersReduced ? 250 : 1400;
      const timer = setTimeout(() => {
        document.documentElement.classList.remove('entering');
      }, totalMs);

      e.viewTransition.finished.finally(() => {
        setTimeout(() => {
          clearTimeout(timer);
          document.documentElement.classList.remove('entering');
        }, prefersReduced ? 50 : 750);
      });
    }
  });

  // ── 3. Parallax glow fallback when CSS animation-timeline: scroll() is unsupported ──
  const supportsScrollTimeline =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('animation-timeline: scroll()');

  if (!prefersReduced && !supportsScrollTimeline) {
    const glows = Array.prototype.slice.call(document.querySelectorAll('.bg-glow[data-speed]'));
    if (glows.length) {
      let ticking = false;
      const updateGlows = () => {
        const y = window.scrollY || window.pageYOffset || 0;
        for (let i = 0; i < glows.length; i++) {
          const speed = parseFloat(glows[i].getAttribute('data-speed')) || 0.25;
          glows[i].style.transform = 'translate3d(0, ' + (y * speed).toFixed(1) + 'px, 0)';
        }
        ticking = false;
      };
      window.addEventListener(
        'scroll',
        () => {
          if (!ticking) {
            ticking = true;
            requestAnimationFrame(updateGlows);
          }
        },
        { passive: true }
      );
    }
  }
})();

// Smoothly expand/collapse native disclosure content across tracker pages.
(function initDisclosureMotion() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !Element.prototype.animate) return;

  const handledToggle = new WeakSet();
  function contentFor(details) {
    return details.querySelector(':scope > .body') ||
      details.querySelector(':scope > .hm-body') ||
      Array.from(details.children).find((child) => child.tagName !== 'SUMMARY');
  }

  function animateContent(details, opening) {
    const content = contentFor(details);
    if (!content) return;
    const duration = details.matches('.hm-type-card') ? 520 : 320;
    content.getAnimations().forEach((animation) => animation.cancel());
    const targetHeight = content.scrollHeight;
    const fromHeight = opening ? 0 : content.getBoundingClientRect().height;
    content.style.overflow = 'hidden';
    if (!opening) {
      content.style.height = fromHeight + 'px';
      content.offsetHeight;
    }
    content.animate(
      [
        { height: fromHeight + 'px', opacity: opening ? 0 : 1 },
        { height: (opening ? targetHeight : 0) + 'px', opacity: opening ? 1 : 0 },
      ],
      { duration, easing: opening ? 'cubic-bezier(.22,1,.36,1)' : 'cubic-bezier(.4,0,.2,1)' }
    ).onfinish = () => {
      content.style.height = '';
      content.style.overflow = '';
      content.style.opacity = '';
      if (!opening) {
        handledToggle.add(details);
        details.open = false;
      }
    };
  }

  document.addEventListener('click', (event) => {
    const summary = event.target.closest('summary');
    const details = summary && summary.parentElement;
    if (!details || details.tagName !== 'DETAILS') return;
    event.preventDefault();
    if (details.open) animateContent(details, false);
    else {
      handledToggle.add(details);
      details.open = true;
      animateContent(details, true);
    }
  }, true);

  document.addEventListener('toggle', (event) => {
    const details = event.target;
    if (details.tagName !== 'DETAILS' || handledToggle.has(details)) {
      handledToggle.delete(details);
      return;
    }
    if (details.open) animateContent(details, true);
  }, true);
})();

// ── Universal Expand-from-Card Fallback (for browsers without pageswap) ──────
(function initExpandFallback() {
  if ('onpageswap' in window) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target === '_blank') return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('http')) return;

    const card = link.closest('.dx-card, .sub-card, [id^="card-"]') || link;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    e.preventDefault();
    const overlay = document.createElement('div');
    overlay.className = 'vt-expand-overlay';
    overlay.style.top = rect.top + 'px';
    overlay.style.left = rect.left + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';
    overlay.style.borderRadius = getComputedStyle(card).borderRadius || '24px';
    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlay.style.top = '0px';
        overlay.style.left = '0px';
        overlay.style.width = '100vw';
        overlay.style.height = '100vh';
        overlay.style.borderRadius = '0px';
      });
    });

    setTimeout(() => {
      window.location.href = link.href;
    }, 340);
  });
})();
