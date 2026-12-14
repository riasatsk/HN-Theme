(() => {
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  let prefs, earlyChanges = {};
  const render = () => {
    if (!prefs) return;
    HNT.apply(document, prefs, scheme.matches);
    if (document.readyState !== 'loading') HNT.mark(document, prefs);
  };
  HNT.watch(patch => {
    if (!prefs) Object.assign(earlyChanges, patch);
    else {
      prefs = HNT.validate({...prefs, ...patch});
      render();
    }
  });
  HNT.read().then(saved => {
    prefs = HNT.validate({...saved, ...earlyChanges});
    render();
  }).catch(() => {
    // Never force a theme on if we could not read the user's off switch.
    prefs = HNT.validate({enabled:false, ...earlyChanges});
    render();
  });
  document.addEventListener('DOMContentLoaded', render, {once:true});
  scheme.addEventListener('change', render);
  window.addEventListener('pageshow', event => {
    if (event.persisted && chrome.runtime.id) {
      HNT.read().then(saved => {prefs = saved; render();}).catch(() => {});
    }
  });

  document.addEventListener('keydown', event => {
    if (!prefs?.enabled || !prefs.shortcuts || event.defaultPrevented || event.isComposing ||
        event.ctrlKey || event.altKey || event.metaKey || event.shiftKey ||
        !['j','k'].includes(event.key) || event.target.isContentEditable ||
        event.target.closest('input, textarea, select, button, [role="textbox"]')) return;
    const links = [...document.querySelectorAll('tr.athing .titleline > a:first-child')]
      .filter(a => !a.closest('.fatitem') && a.getClientRects().length);
    if (!links.length) return;
    const current = links.indexOf(document.activeElement);
    let next = current === -1
      ? links.findIndex(link => link.getBoundingClientRect().top >= 0)
      : current + (event.key === 'j' ? 1 : -1);
    if (current === -1 && next < 0) next = links.length - 1;
    const target = links[Math.min(links.length - 1, Math.max(0, next))];
    event.preventDefault();
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest'});
  });
})();
