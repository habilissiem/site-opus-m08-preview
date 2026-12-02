/**
 * OPUS Ecosystem — Core Site Navigation & Progressive Enhancement UI
 */
(function () {
  'use strict';

  const header = document.getElementById('site-header');
  const langToggle = document.getElementById('lang-toggle');
  const langMenu = document.getElementById('lang-menu');
  const mobileToggle = document.getElementById('mobile-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const copyBtn = document.getElementById('copy-email');

  /* 1. Sticky Header Scroll State */
  const syncHeaderState = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 16);
  };
  syncHeaderState();
  window.addEventListener('scroll', syncHeaderState, { passive: true });

  /* 2. Language Switcher Popover */
  const closeLangMenu = () => {
    if (!langToggle || !langMenu) return;
    langToggle.setAttribute('aria-expanded', 'false');
    langMenu.classList.remove('is-open');
  };

  if (langToggle && langMenu) {
    langToggle.addEventListener('click', (event) => {
      event.stopPropagation();
      const isOpen = langToggle.getAttribute('aria-expanded') === 'true';
      langToggle.setAttribute('aria-expanded', String(!isOpen));
      langMenu.classList.toggle('is-open', !isOpen);
    });

    document.addEventListener('click', (event) => {
      if (!langMenu.contains(event.target) && !langToggle.contains(event.target)) {
        closeLangMenu();
      }
    });
  }

  /* 3. Mobile Drawer Navigation */
  const setMobileOpen = (open) => {
    if (!mobileToggle || !mobileDrawer) return;
    mobileToggle.setAttribute('aria-expanded', String(open));
    mobileDrawer.classList.toggle('is-open', open);
    mobileDrawer.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  };

  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = mobileToggle.getAttribute('aria-expanded') === 'true';
      setMobileOpen(!isOpen);
    });

    mobileDrawer.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', () => setMobileOpen(false));
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeLangMenu();
      setMobileOpen(false);
    }
  });

  /* 4. Active Nav Section Highlighting */
  const navLinks = Array.from(document.querySelectorAll('.nav-desktop .nav-link[href^="#"]'));
  const observedSections = navLinks
    .map((link) => {
      const id = link.getAttribute('href')?.slice(1);
      const section = id ? document.getElementById(id) : null;
      return section ? { link, section } : null;
    })
    .filter(Boolean);

  if ('IntersectionObserver' in window && observedSections.length > 0) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            navLinks.forEach((l) => l.classList.remove('is-active'));
            const match = observedSections.find((item) => item.section === entry.target);
            if (match) match.link.classList.add('is-active');
          }
        });
      },
      { rootMargin: '-28% 0px -56% 0px', threshold: 0.05 }
    );

    observedSections.forEach(({ section }) => sectionObserver.observe(section));
  }

  /* 5. Demo Quick Filter Pills */
  const demoPills = Array.from(document.querySelectorAll('[data-demo-filter]'));
  const demoDmbim = document.getElementById('demo-dmbim');
  const demoSync = document.getElementById('demo-syncbuild');

  if (demoPills.length > 0 && demoDmbim && demoSync) {
    const applyDemoFilter = (filter) => {
      demoPills.forEach((p) => p.classList.toggle('is-active', p.dataset.demoFilter === filter));
      demoDmbim.hidden = filter === 'syncbuild';
      demoSync.hidden = filter === 'dmbim';
      window.dispatchEvent(new Event('resize'));
    };

    demoPills.forEach((pill) => {
      pill.addEventListener('click', () => applyDemoFilter(pill.dataset.demoFilter));
    });

    document.querySelectorAll('[data-jump-demo]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        applyDemoFilter('all');
      });
    });
  }

  /* 6. Scroll Reveal */
  const revealNodes = document.querySelectorAll('.reveal');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealNodes.forEach((node) => node.classList.add('is-visible'));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.05 }
    );

    revealNodes.forEach((node) => revealObserver.observe(node));
  }

  /* 7. Copy Email with Feedback */
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const email = copyBtn.dataset.email || 'comercial@opusecosystem.com.br';
      const defaultLabel = copyBtn.dataset.labelDefault || 'Copiar e-mail';
      const copiedLabel = copyBtn.dataset.labelCopied || 'Copiado!';
      const labelNode = copyBtn.querySelector('.copy-label');

      try {
        await navigator.clipboard.writeText(email);
      } catch {
        const helper = document.createElement('textarea');
        helper.value = email;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }

      if (labelNode) {
        labelNode.textContent = copiedLabel;
        window.setTimeout(() => {
          labelNode.textContent = defaultLabel;
        }, 2000);
      }
    });
  }
})();
