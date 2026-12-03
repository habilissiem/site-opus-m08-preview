/**
 * OPUS Ecosystem — Central Render Lifecycle Coordinator (Marco 07)
 *
 * Orchestrates Hero Digital Twin (WebGL #1), SyncBuild 4D Map (WebGL #2), and secondary demos:
 * - Prevents simultaneous off-screen WebGL contention via IntersectionObserver + Page Visibility API
 * - Prioritizes Hero above-the-fold and cleanly suspends Hero rAF when user scrolls to Map 4D
 * - Resumes paused visualizers instantaneously with preserved state when scrolling back
 * - Tracks WebGL context lifecycles and provides clean diagnostics
 */

(function initOpusRenderCoordinator() {
  if (window.__OPUS_COORDINATOR__) return;

  const entries = new Map();
  let pageVisible = !document.hidden;

  function recomputeActiveStates() {
    if (!pageVisible) {
      for (const item of entries.values()) {
        if (item.active) {
          item.active = false;
          try { item.onActiveChange(false); } catch { /* ignore */ }
        }
      }
      return;
    }

    // Determine visible heavy WebGL entries; if multiple overlap briefly during scroll,
    // allow the highest-intersection ratio (or priority tie-breaker) to dominate smoothly.
    let winnerId = null;
    let bestScore = -1;
    for (const [id, item] of entries.entries()) {
      if (!item.inViewport) continue;
      const score = item.ratio * 10 - (item.priority || 5) * 0.15;
      if (score > bestScore) {
        bestScore = score;
        winnerId = id;
      }
    }

    for (const [id, item] of entries.entries()) {
      // Non-exclusive items (priority >= 3) can run whenever in viewport;
      // Heavy WebGL contexts (priority 1 & 2: Hero & Map 4D) run exclusively when visible!
      const shouldBeActive = item.inViewport && (item.priority >= 3 || id === winnerId);
      if (item.active !== shouldBeActive) {
        item.active = shouldBeActive;
        try { item.onActiveChange(shouldBeActive); } catch { /* ignore */ }
      }
    }
  }

  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    recomputeActiveStates();
  });

  let tornDown = false;
  function teardownAll() {
    if (tornDown) return;
    tornDown = true;
    pageVisible = false;
    for (const item of entries.values()) {
      item.active = false;
      try { item.onActiveChange(false); } catch { /* ignore */ }
      try { item.dispose?.(); } catch { /* ignore */ }
      item.observer?.disconnect?.();
    }
    entries.clear();
  }

  window.addEventListener('beforeunload', teardownAll);
  window.addEventListener('pagehide', teardownAll);

  const coordinator = {
    register(id, { element, priority = 2, onActiveChange, dispose } = {}) {
      if (!id || typeof onActiveChange !== 'function') return;
      if (entries.has(id)) {
        const old = entries.get(id);
        old.observer?.disconnect?.();
      }
      const rec = {
        id,
        element,
        priority,
        onActiveChange,
        dispose,
        inViewport: true,
        ratio: 1,
        active: false,
        observer: null
      };

      if (element && 'IntersectionObserver' in window) {
        const rect = element.getBoundingClientRect();
        rec.inViewport = rect.bottom > -80 && rect.top < window.innerHeight + 80;
        rec.ratio = rec.inViewport ? 1 : 0;

        const io = new IntersectionObserver(
          (ioEntries) => {
            const e = ioEntries[ioEntries.length - 1];
            rec.inViewport = e.isIntersecting;
            rec.ratio = e.intersectionRatio;
            recomputeActiveStates();
          },
          { rootMargin: '80px 0px', threshold: [0, 0.05, 0.25, 0.5, 0.75] }
        );
        io.observe(element);
        rec.observer = io;
      }

      entries.set(id, rec);
      recomputeActiveStates();
    },

    unregister(id) {
      const rec = entries.get(id);
      if (!rec) return;
      rec.observer?.disconnect?.();
      entries.delete(id);
      recomputeActiveStates();
    },

    getDiagnostics() {
      const summary = {};
      for (const [id, rec] of entries.entries()) {
        summary[id] = {
          priority: rec.priority,
          inViewport: rec.inViewport,
          active: rec.active,
          ratio: +rec.ratio.toFixed(2)
        };
      }
      return { pageVisible, modules: summary };
    }
  };

  window.__OPUS_COORDINATOR__ = coordinator;

  // Capture script URL synchronously (document.currentScript is null inside async load callbacks)
  const coordinatorScriptUrl = document.currentScript?.src || '';

  // Register lightweight versioned Service Worker for instant warm-cache reloads (graceful no-op if unsupported)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      const swUrl = coordinatorScriptUrl
        ? new URL('../sw.js', coordinatorScriptUrl).href
        : new URL('./sw.js', location.href).href;
      navigator.serviceWorker.register(swUrl).catch(() => { /* fallback silently to HTTP cache */ });
    }, { once: true });
  }
})();
