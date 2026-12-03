(function () {
  'use strict';
  const button = document.getElementById('ceZuzuTestBtn');
  if (!button) return;
  const modules = [
    './app/features/zuzu-test-console-gd.js?v=20260911-V5.0-EXP-SINGLE-SOVEREIGN-TURN',
    './app/features/zuzu-interpreter-lab-gd.js?v=20260911-V5.0-EXP-SINGLE-SOVEREIGN-TURN',
    './app/features/zuzu-execution-lab-gd.js?v=20260911-V5.0-EXP-SINGLE-SOVEREIGN-TURN'
  ];
  const loaded = new Set();
  let pending;

  function canOpen() {
    const actor = window.ControlEventApp?.authUser || window.authUser || window.__CONTROL_EVENT_USER__;
    const role = actor?.nivel || actor?.Nivel || actor?.rol ||
      document.getElementById('currentUserLevel')?.textContent ||
      document.getElementById('brandCurrentUserMeta')?.textContent;
    return /(^|[^A-Z])GD([^A-Z]|$)/.test(String(role || '').toUpperCase());
  }

  function refresh() {
    const enabled = canOpen();
    button.classList.toggle('hidden', !enabled);
    button.style.setProperty('display', enabled ? 'flex' : 'none', 'important');
    button.setAttribute('aria-hidden', enabled ? 'false' : 'true');
    button.disabled = !enabled;
  }

  async function loadModule(src) {
    if (loaded.has(src)) return;
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error('No se pudo cargar ITV de Zuzu.'));
      };
      document.head.appendChild(script);
    });
    loaded.add(src);
  }

  async function open(event) {
    if (!event.target?.closest?.('#ceZuzuTestBtn')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!canOpen() || pending) return;
    button.setAttribute('aria-busy', 'true');
    try {
      pending = (async () => {
        for (const src of modules) await loadModule(src);
      })();
      await pending;
      if (canOpen()) window.ceOpenZuzuTest?.();
    } catch (error) {
      window.alert(error.message);
    } finally {
      pending = null;
      button.removeAttribute('aria-busy');
    }
  }

  window.ceRefreshZuzuTestButton = refresh;
  document.addEventListener('click', open, true);
  window.addEventListener('controlevent:auth-changed', refresh);
  window.addEventListener('controlevent:app-ready', refresh);
  document.addEventListener('DOMContentLoaded', () => {
    refresh();
    const observer = new MutationObserver(refresh);
    for (const id of ['currentUserLevel', 'brandCurrentUserMeta']) {
      const node = document.getElementById(id);
      if (node) observer.observe(node, { childList: true, subtree: true, characterData: true });
    }
  }, { once: true });
  refresh();
})();
