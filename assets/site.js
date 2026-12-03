/**
 * OPUS Ecosystem — Core Site Navigation, Bentley-Style Floating Bar & UI
 */
(function () {
  'use strict';

  const header = document.getElementById('site-header');
  const prodToggle = document.getElementById('nav-products-toggle');
  const prodMenu = document.getElementById('nav-products-menu');
  const langToggle = document.getElementById('lang-toggle');
  const langMenu = document.getElementById('lang-menu');
  const mobileToggle = document.getElementById('mobile-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const copyBtn = document.getElementById('copy-email');

  /* 1. Sticky Floating Pill Header Scroll State */
  const syncHeaderState = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 18);
  };
  syncHeaderState();
  window.addEventListener('scroll', syncHeaderState, { passive: true });

  /* 2. Bentley-Style Products Dropdown & Language Popover */
  const closeProductsMenu = () => {
    if (!prodToggle || !prodMenu) return;
    prodToggle.setAttribute('aria-expanded', 'false');
    prodMenu.classList.remove('is-open');
  };

  const closeLangMenu = () => {
    if (!langToggle || !langMenu) return;
    langToggle.setAttribute('aria-expanded', 'false');
    langMenu.classList.remove('is-open');
  };

  if (prodToggle && prodMenu) {
    prodToggle.addEventListener('click', (event) => {
      event.stopPropagation();
      const isOpen = prodToggle.getAttribute('aria-expanded') === 'true';
      closeLangMenu();
      prodToggle.setAttribute('aria-expanded', String(!isOpen));
      prodMenu.classList.toggle('is-open', !isOpen);
    });

    prodMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeProductsMenu());
    });
  }

  if (langToggle && langMenu) {
    langToggle.addEventListener('click', (event) => {
      event.stopPropagation();
      const isOpen = langToggle.getAttribute('aria-expanded') === 'true';
      closeProductsMenu();
      langToggle.setAttribute('aria-expanded', String(!isOpen));
      langMenu.classList.toggle('is-open', !isOpen);
    });
  }

  document.addEventListener('click', (event) => {
    if (prodMenu && prodToggle && !prodMenu.contains(event.target) && !prodToggle.contains(event.target)) {
      closeProductsMenu();
    }
    if (langMenu && langToggle && !langMenu.contains(event.target) && !langToggle.contains(event.target)) {
      closeLangMenu();
    }
  });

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
      closeProductsMenu();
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
      { rootMargin: '-24% 0px -60% 0px', threshold: 0.04 }
    );

    observedSections.forEach(({ section }) => sectionObserver.observe(section));
  }

  /* 5. Scroll Reveal */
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
      { rootMargin: '0px 0px -5% 0px', threshold: 0.04 }
    );

    revealNodes.forEach((node) => revealObserver.observe(node));
  }

  /* 6. Copy Email with Feedback */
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

  /* 7. Hero SyncBuild 4D Video Subtle Progress Sync */
  const heroVideo = document.getElementById('hero-syncbuild-video');
  const heroBar = document.getElementById('hero-video-progress');
  if (heroVideo && heroBar) {
    heroVideo.addEventListener('timeupdate', () => {
      if (heroVideo.duration > 0) {
        const pct = Math.min(100, (heroVideo.currentTime / heroVideo.duration) * 100);
        heroBar.style.width = `${pct.toFixed(1)}%`;
      }
    });
  }
})();
