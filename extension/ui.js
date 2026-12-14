(() => {
  const $ = id => document.getElementById(id);
  const popup = document.body.classList.contains('popup');
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const sections = popup ? ['stories','discussion'] : ['themes','stories','discussion','extras'];
  const views = ['stories','discussion','jobs'];
  const fields = {
    themes: ['theme','auto','day','night','accent'],
    stories: ['titleFont','titleSize','density','medium','width','rules','ranks','scores','visited'],
    discussion: ['commentFont','commentSize','leading','codeFont','measure','guides','author','focus'],
    extras: ['shortcuts','highlight','mute','reveal']
  };
  const names = {titleFont:'Title font', titleSize:'Title size', medium:'Bolder story titles',
    density:'Row spacing', width:'Page width', ranks:'Show ranks', scores:'Show points',
    rules:'Row separators', visited:'Distinguish visited links', commentFont:'Comment font',
    commentSize:'Comment size', codeFont:'Code font', leading:'Line height', measure:'Reading width',
    guides:'Thread guides', author:'Highlight the submitter', focus:'Focus mode',
    shortcuts:'Navigate stories with J and K', highlight:'Highlight stories', mute:'Dim stories',
    reveal:'Show dimmed stories normally', auto:'Follow system appearance',
    day:'Light theme', night:'Dark theme'};
  const fontChoices = keys => Object.fromEntries(keys.map(k => [k, HNT.fonts[k][0]]));
  const themeChoices = dark => Object.fromEntries(Object.entries(HNT.themes)
    .filter(([,row]) => HNT.dark(row[1]) === dark).map(([id,row]) => [id,row[0]]));
  const selects = {
    titleFont: fontChoices(Object.keys(HNT.fonts)), commentFont: fontChoices(Object.keys(HNT.fonts)),
    codeFont: fontChoices(HNT.codeFonts), density:{compact:'Compact', standard:'Standard', roomy:'Roomy'},
    day:themeChoices(false), night:themeChoices(true)
  };
  let prefs = {...HNT.defaults}, section = sections[0], view = 'stories';
  let pending = {}, inFlight = {}, timer, saving = false, ready = false, incoming = {};
  let customButton, sample, draft = null;
  const node = (name, cls, text) => {
    const el = document.createElement(name);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  function action(parent, label, handler, cls) {
    const btn = node('button', cls, label);
    btn.type = 'button';
    btn.onclick = handler;
    parent.append(btn);
    return btn;
  }
  function tabs(id, items, change) {
    for (const item of items) {
      const button = action($(id), item[0].toUpperCase() + item.slice(1), () => change(item));
      button.dataset.tab = item;
    }
  }
  function setTab(id, active) {
    for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.tab === active);
  }
  function showError(msg, retry) {
    $('saveError').textContent = msg;
    if (retry) action($('saveError'), 'Retry', retry);
    $('saveError').hidden = false;
    $('status').textContent = 'Not saved';
    $('status').className = '';
  }
  function status() {
    const busy = saving || Object.keys(pending).length;
    const editing = draft && section === 'themes';
    $('status').textContent = busy ? 'Saving…' : editing ? 'Editing custom theme' : 'Settings saved';
    $('status').className = busy || editing ? '' : 'good';
  }
  async function flush() {
    clearTimeout(timer);
    if (saving || !Object.keys(pending).length) return;
    saving = true;
    inFlight = pending;
    pending = {};
    try {
      await HNT.write(inFlight);
      $('saveError').hidden = true;
    } catch {
      pending = {...inFlight, ...pending};
      showError('Could not save settings.', flush);
    } finally {
      inFlight = {};
      saving = false;
      if ($('saveError').hidden) {
        status();
        if (Object.keys(pending).length) flush();
      }
    }
  }
  function update(patch, wait = false) {
    prefs = HNT.validate({...prefs,...patch});
    for (const key of Object.keys(patch)) pending[key] = prefs[key];
    render();
    status();
    clearTimeout(timer);
    if (wait) timer = setTimeout(flush, 260);
    else flush();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });

  function addField(parent, key) {
    let input;
    const label = node('label','setting',names[key]);
    if (selects[key]) {
      input = node('select');
      for (const [value,name] of Object.entries(selects[key])) input.add(new Option(name,value));
    } else if (HNT.ranges[key]) {
      label.className = 'range';
      const top = node('span','range-head', names[key]);
      const output = node('output');
      output.id = 'value-' + key;
      output.setAttribute('for', key);
      top.append(output);
      label.replaceChildren(top);
      input = node('input');
      input.type = 'range';
      [input.min,input.max,input.step] = HNT.ranges[key];
      input.setAttribute('aria-label', names[key]);
    } else if (key === 'highlight' || key === 'mute') {
      label.className = 'terms';
      input = node('textarea');
      input.rows = 2;
      input.maxLength = 500;
      input.placeholder = key === 'highlight' ? 'Rust, SQLite, github.com' : 'Hiring, example.com';
    } else {
      input = node('input');
      input.type = 'checkbox';
      input.setAttribute('role','switch');
    }
    input.id = key;
    input.dataset.key = key;
    label.append(input);
    parent.append(label);
  }
  function fillSwatch(button, colors) {
    const strip = node('span','swatch');
    strip.setAttribute('aria-hidden','true');
    strip.style.background = colors.paper;
    strip.style.color = colors.ink;
    for (const key of ['muted','accent','link']) {
      const dot = node('i');
      dot.style.background = colors[key];
      strip.append(dot);
    }
    const label = node('span','swatch-label');
    label.append(node('span','',colors.name));
    button.replaceChildren(strip,label);
    button.setAttribute('aria-label',colors.name);
  }
  function reset(keys) {
    draft = null;
    $('editor').open = false;
    update(Object.fromEntries(keys.map(k => [k,HNT.defaults[k]])));
  }
  function build() {
    const palettes = $('palettes');
    addField(palettes,'auto');
    const grid = node('div','theme-grid');
    grid.id = 'grid';
    grid.setAttribute('role','group');
    grid.setAttribute('aria-label','Theme');
    palettes.append(grid);
    for (const id of [...Object.keys(HNT.themes),'custom']) {
      const btn = action(grid,'',() => {
        if (!popup) $('editor').open = false;
        draft = null;
        update({theme:id});
      },'theme');
      btn.dataset.theme = id;
      if (id === 'custom') customButton = btn;
      else fillSwatch(btn,{name:HNT.themes[id][0],...HNT.colorsOf(HNT.themes[id])});
    }
    const pair = node('div','auto-pair');
    pair.id = 'pair';
    addField(pair,'day');
    addField(pair,'night');
    palettes.append(pair);
    tabs('sections',sections, key => {
      section = key;
      if (key === 'discussion') view = 'discussion';
      if (key === 'stories' || key === 'extras') view = 'stories';
      render();
    });
    for (const key of sections.filter(k => k !== 'themes')) {
      const group = $(key);
      group.className = 'option-group';
      for (const field of popup ? fields[key].slice(0,3) : fields[key]) {
        addField(group,field);
        if (field === 'focus') group.append(node('p','hint','Simplifies discussion metadata and adds space between replies.'));
        if (field === 'shortcuts') group.append(node('p','hint','Match titles and domains using comma-separated words. These lists stay on this device.'));
      }
    }
    if (popup) $('settings').onclick = () => chrome.runtime.openOptionsPage();
    else {
      tabs('views',views, key => {view = key; renderSample();});
      $('reset').onclick = () => reset(fields[section]);
      $('resetAll').onclick = () => $('confirm').showModal();
      $('confirm').onclose = () => {
        if ($('confirm').returnValue === 'reset') reset(Object.keys(HNT.defaults));
        $('confirm').returnValue = '';
      };
      setupEditor();
      $('sample').onload = connectSample;
      connectSample();
    }
    for (const input of document.querySelectorAll('[data-key]')) {
      const key = input.dataset.key;
      const continuous = input.type === 'range' || input.type === 'textarea';
      const change = () => {
        const value = input.type === 'checkbox' ? input.checked :
          input.type === 'range' ? input.valueAsNumber : input.value;
        update({[key]:value}, continuous);
      };
      if (continuous) {
        input.oninput = change;
        input.onchange = flush;
      } else input.onchange = change;
    }
  }

  function connectSample() {
    const doc = $('sample').contentDocument;
    if (!doc?.getElementById('hnmain') || doc === sample) return;
    sample = doc;
    sample.addEventListener('click', e => {
      const link = e.target.closest('a');
      if (!link) return;
      e.preventDefault();
      if (link.dataset.show) {view = link.dataset.show; renderSample();}
    });
    renderSample();
  }
  function renderSample() {
    if (popup) return;
    setTab('views',view);
    if (!sample) return;
    for (const panel of sample.querySelectorAll('[data-page]')) panel.hidden = panel.dataset.page !== view;
    const editing = section === 'themes' && $('editor').open && draft;
    const config = editing ? {...prefs,theme:'custom',auto:false,custom:draft,accent:''} : prefs;
    HNT.apply(sample,config,scheme.matches);
    HNT.mark(sample,config);
    const paletteName = editing ? 'Custom preview' : HNT.palette(prefs,scheme.matches).name;
    $('description').textContent = prefs.enabled ? paletteName + ' · Sample data' : 'Original appearance · Sample data';
  }
  function render() {
    setTab('sections',section);
    for (const id of sections) $(id).hidden = id !== section;
    $('power').textContent = prefs.enabled ? 'Enabled' : 'Off';
    $('grid').hidden = prefs.auto;
    $('pair').hidden = !prefs.auto;
    customButton.hidden = !prefs.custom;
    if (prefs.custom) fillSwatch(customButton,prefs.custom);
    for (const b of $('grid').children) b.setAttribute('aria-pressed',b.dataset.theme === prefs.theme);
    for (const input of document.querySelectorAll('[data-key]')) {
      const key = input.dataset.key, val = prefs[key];
      if (input.type === 'checkbox') input.checked = val;
      else if (input.value !== String(val)) input.value = val;
      if (input.type === 'range') {
        const unit = key === 'leading' ? '' : key === 'measure' ? ' ch' : ' px';
        $('value-' + key).value = val + unit;
      }
    }
    if (ready && $('saveError').hidden) status();
    if (!popup) {
      const colors = HNT.palette(prefs,scheme.matches);
      $('accent').value = prefs.accent || colors.accent;
      $('clearAccent').hidden = !prefs.accent;
      $('contrast').hidden = !prefs.accent || prefs.accent === colors.accent;
      $('contrast').textContent = 'Using the preset accent here. Your chosen color needs 4.5:1 contrast on this background.';
      renderSample();
    }
  }
  function setupEditor() {
    $('accent').onchange = () => update({accent:$('accent').value});
    $('clearAccent').onclick = () => update({accent:''});
    for (const [i,key] of HNT.colorKeys.entries()) {
      const label = node('label','setting',HNT.colorLabels[i]);
      const input = node('input');
      input.type = 'color';
      input.id = 'custom-' + key;
      input.oninput = () => {
        draft[key] = input.value;
        checkDraft();
        renderSample();
      };
      label.append(input);
      $('colors').append(label);
    }
    function checkDraft(message) {
      const invalid = HNT.failing(draft).map(k => HNT.colorLabels[HNT.colorKeys.indexOf(k)]);
      const warning = message || (!draft.name.trim() ? 'Enter a theme name.' : invalid.length ?
        'Increase contrast to 4.5:1 for ' + invalid.join(', ') + '.' : '');
      $('colorWarning').textContent = warning;
      $('colorWarning').hidden = !warning;
      $('saveTheme').disabled = $('export').disabled = !HNT.validTheme(draft);
    }
    function loadDraft(source) {
      draft = {name:source.name};
      $('customName').value = draft.name;
      for (const key of HNT.colorKeys) {
        draft[key] = source[key];
        $('custom-' + key).value = source[key];
      }
      checkDraft();
      renderSample();
    }
    $('editor').ontoggle = () => {
      if ($('editor').open) {
        const colors = HNT.palette(prefs,scheme.matches);
        if (prefs.auto || prefs.theme !== 'custom') colors.name += ' copy';
        loadDraft(colors);
      } else {draft = null; renderSample();}
      if ($('saveError').hidden) status();
    };
    $('customName').oninput = () => {draft.name = $('customName').value; checkDraft();};
    $('saveTheme').onclick = () => {
      if (!HNT.validTheme(draft)) return;
      const custom = {...draft};
      $('editor').open = false;
      draft = null;
      update({custom, theme:'custom', auto:false, accent:''});
    };
    $('import').onclick = () => $('themeFile').click();
    $('themeFile').onchange = async () => {
      const file = $('themeFile').files[0];
      if (!file) return;
      try {
        if (file.size > 8192) throw Error();
        const raw = JSON.parse(await file.text());
        if (!HNT.validTheme(raw)) throw Error();
        loadDraft(raw);
      } catch {
        if (draft) checkDraft('Choose a valid HN Theme JSON file with readable colors (8 KB max).');
      } finally { $('themeFile').value = ''; }
    };
    $('export').onclick = () => {
      if (!HNT.validTheme(draft)) return;
      const a = node('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)], {type:'application/json'}));
      a.download = 'hn-theme.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href),1000);
    };
  }

  build();
  $('controls').inert = true;
  document.querySelector('.switch').inert = true;
  HNT.watch(patch => {
    if (!ready) Object.assign(incoming, patch);
    else {
      prefs = HNT.validate({...prefs,...patch,...inFlight,...pending});
      render();
    }
  });
  scheme.addEventListener('change',render);
  async function init() {
    try {
      const stored = await HNT.read();
      prefs = HNT.validate({...stored,...incoming});
      ready = true;
      $('saveError').hidden = true;
      $('controls').inert = false;
      document.querySelector('.switch').inert = false;
      render();
      status();
    } catch {
      $('controls').inert = false;
      for (const el of $('controls').children) if (el.id !== 'saveError') el.inert = true;
      showError('Could not load your settings.', () => location.reload());
    }
  }
  init();
})();
