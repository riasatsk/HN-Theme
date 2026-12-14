// The options preview and the real site use the same rendering code and CSS.
(() => {
  const installed = new WeakSet();
  function addFonts(doc) {
    if (installed.has(doc)) return;
    for (const [family, file] of [['Inter','Inter'],['JetBrains','JetBrainsMono']]) {
      for (const weight of [400, 700]) {
        const url = chrome.runtime.getURL('fonts/' + file + '-' + weight + '.woff2');
        doc.fonts.add(new doc.defaultView.FontFace('HNT ' + family, 'url("' + url + '")',
          {weight: String(weight), display:'swap'}));
      }
    }
    installed.add(doc);
  }

  function apply(doc, prefs, night) {
    const root = doc.documentElement;
    if (!root) return;
    if (!prefs.enabled) {
      root.removeAttribute('data-hnt');
      for (const name of Array.from(root.style)) {
        if (name.startsWith('--hnt-')) root.style.removeProperty(name);
      }
      return;
    }
    addFonts(doc);
    const colors = HNT.palette(prefs, night);
    const flags = ['ranks','scores','rules','visited','guides','author','focus'].filter(k => prefs[k]);
    const spacing = {compact: 4, standard: 9, roomy: 15}[prefs.density];
    const vars = {
      scheme: HNT.dark(colors.paper) ? 'dark' : 'light',
      title: HNT.fonts[prefs.titleFont][1], body: HNT.fonts[prefs.commentFont][1],
      code: HNT.fonts[prefs.codeFont][1], size: prefs.titleSize + 'px',
      weight: prefs.medium ? 600 : 400, 'comment-size': prefs.commentSize + 'px',
      gap: spacing + 'px', width: prefs.width + 'px', leading: prefs.leading,
      measure: prefs.measure + 'ch'
    };
    for (const k of HNT.colorKeys) vars[k] = colors[k];
    for (const [k, v] of Object.entries(vars)) root.style.setProperty('--hnt-' + k, v);
    root.setAttribute('data-hnt', flags.join(' '));
  }

  const terms = text => text.toLowerCase().split(/[,\n]/).map(s => s.trim()).filter(Boolean);
  function mark(doc, prefs) {
    doc.querySelectorAll('[data-hnt-author]').forEach(el => el.removeAttribute('data-hnt-author'));
    doc.querySelectorAll('[data-hnt-match]').forEach(el => el.removeAttribute('data-hnt-match'));
    if (!prefs.enabled) return;
    if (prefs.author) {
      const submitter = doc.querySelector('.fatitem .subtext .hnuser')?.textContent.trim();
      if (submitter) {
        for (const user of doc.querySelectorAll('.comhead .hnuser')) {
          if (user.textContent.trim() === submitter) user.setAttribute('data-hnt-author','');
        }
      }
    }
    const bright = terms(prefs.highlight), dim = prefs.reveal ? [] : terms(prefs.mute);
    if (!bright.length && !dim.length) return;
    for (const title of doc.querySelectorAll('tr.athing .titleline')) {
      if (title.closest('.fatitem')) continue;
      const txt = title.textContent.toLowerCase();
      const row = title.closest('tr.athing');
      if (dim.some(term => txt.includes(term))) row.setAttribute('data-hnt-match','mute');
      else if (bright.some(term => txt.includes(term))) row.setAttribute('data-hnt-match','highlight');
    }
  }
  Object.assign(HNT, {apply, mark});
})();
