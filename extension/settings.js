// Shared by the two extension pages and the isolated content script.
globalThis.HNT = (() => {
  const themes = {
    classic: ['Classic+', '#f6f6ef', '#25251e', '#626254', '#bc4700', '#8e3905', '#746554'],
    github: ['GitHub Light', '#ffffff', '#1f2328', '#59636e', '#2463ba', '#0969da', '#714e9a'],
    solar: ['Solarized Light', '#fdf6e3', '#405760', '#586d74', '#007971', '#156b9c', '#795797'],
    tokyo: ['Tokyo Night', '#1a1b26', '#c0caf5', '#959fc4', '#7aa2f7', '#73daca', '#a297c7'],
    dracula: ['Dracula', '#282a36', '#f8f8f2', '#babbd2', '#bd93f9', '#ff79c6', '#aea3c9'],
    gruvbox: ['Gruvbox Dark', '#282828', '#ebdbb2', '#bdae93', '#feab48', '#b8bb26', '#c19782'],
    nord: ['Nord', '#2e3440', '#eceff4', '#b1bfd3', '#88c0d0', '#a3be8c', '#b29bc2'],
    mocha: ['Catppuccin Mocha', '#1e1e2e', '#cdd6f4', '#a6adc8', '#cba6f7', '#fab387', '#a590bd']
  };
  const mono = 'ui-monospace, Consolas, "Liberation Mono", monospace';
  const fonts = {
    system: ['System sans', 'system-ui, sans-serif'],
    inter: ['Inter', '"HNT Inter", system-ui, sans-serif'],
    verdana: ['Verdana', 'Verdana, sans-serif'],
    georgia: ['Georgia', 'Georgia, serif'],
    mono: ['System mono', mono],
    jetbrains: ['JetBrains Mono', '"HNT JetBrains", ' + mono],
    fira: ['Fira Code (local)', '"Fira Code", "HNT JetBrains", ' + mono]
  };
  const codeFonts = ['mono', 'jetbrains', 'fira'];
  const colorKeys = ['paper', 'ink', 'muted', 'accent', 'link', 'visited'];
  const colorLabels = ['Background', 'Text', 'Metadata', 'Accent', 'Links', 'Visited'];
  const colorsOf = row => Object.fromEntries(colorKeys.map((k, i) => [k, row[i + 1]]));
  const isColor = value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value);

  function luminance(hex) {
    return hex.slice(1).match(/../g).reduce((sum, pair, i) => {
      const x = parseInt(pair, 16) / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    }, 0);
  }
  function contrast(a, b) {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  const dark = paper => luminance(paper) < 0.18;
  const failing = colors => colorKeys.slice(1).filter(k => contrast(colors.paper, colors[k]) < 4.5);
  function validTheme(value) {
    return value && typeof value.name === 'string' && value.name.trim() &&
      value.name.length <= 32 && colorKeys.every(k => isColor(value[k])) && !failing(value).length;
  }
  const defaults = {
    enabled: true, theme: 'classic', auto: false, day: 'github', night: 'tokyo',
    accent: '', custom: null,
    titleFont: 'system', titleSize: 15, medium: false, density: 'standard',
    width: 1120, ranks: true, scores: true, rules: true, visited: true,
    commentFont: 'system', commentSize: 16, codeFont: 'jetbrains',
    leading: 1.6, measure: 76, guides: true, author: true, focus: false,
    shortcuts: false, highlight: '', mute: '', reveal: false
  };
  const ranges = {titleSize: [13,22,1], commentSize: [13,22,1], width: [720,1600,20],
    leading: [1.2,2,0.1], measure: [48,100,2]};
  const localKeys = ['highlight', 'mute', 'reveal'];
  function validate(raw = {}) {
    const result = {...defaults};
    for (const [key, def] of Object.entries(defaults)) {
      const value = raw?.[key];
      if (typeof def === 'boolean' && typeof value === 'boolean') result[key] = value;
      if (Object.hasOwn(ranges, key) && Number.isFinite(value)) {
        const [min, max, step] = ranges[key];
        result[key] = Number(Math.max(min, Math.min(max, Math.round(value / step) * step)).toFixed(1));
      }
    }
    for (const key of ['titleFont','commentFont']) {
      if (typeof raw?.[key] === 'string' && Object.hasOwn(fonts, raw[key])) result[key] = raw[key];
    }
    if (codeFonts.includes(raw?.codeFont)) result.codeFont = raw.codeFont;
    if (['compact','standard','roomy'].includes(raw?.density)) result.density = raw.density;
    for (const key of ['highlight','mute']) {
      if (typeof raw?.[key] === 'string') result[key] = raw[key].slice(0, 500);
    }
    if (validTheme(raw?.custom)) {
      result.custom = {name: raw.custom.name.trim()};
      for (const k of colorKeys) result.custom[k] = raw.custom[k];
    }
    if (isColor(raw?.accent)) result.accent = raw.accent;
    if (typeof raw?.theme === 'string' && (Object.hasOwn(themes, raw.theme) ||
        (raw.theme === 'custom' && result.custom))) result.theme = raw.theme;
    for (const key of ['day', 'night']) {
      const id = raw?.[key];
      if (typeof id === 'string' && Object.hasOwn(themes, id) &&
          dark(themes[id][1]) === (key === 'night')) result[key] = id;
    }
    return result;
  }

  function palette(prefs, night) {
    const id = prefs.auto ? (night ? prefs.night : prefs.day) : prefs.theme;
    const colors = id === 'custom' ? {...prefs.custom} : {name: themes[id][0], ...colorsOf(themes[id])};
    if (prefs.accent && contrast(colors.paper, prefs.accent) >= 4.5) colors.accent = prefs.accent;
    return colors;
  }

  // Store each field independently so a popup and settings tab can change
  // different controls at once. Personal feed terms stay on this device.
  const prefix = 'hnt.1.';
  const storeFor = key => localKeys.includes(key) ? 'local' : 'sync';
  const unpack = obj => Object.fromEntries(Object.entries(obj)
    .filter(([k]) => k.startsWith(prefix)).map(([k,v]) => [k.slice(prefix.length), v]));
  async function read() {
    const parts = await Promise.all(['sync','local'].map(async area => {
      const keys = Object.keys(defaults).filter(k => storeFor(k) === area);
      return unpack(await chrome.storage[area].get(keys.map(k => prefix + k)));
    }));
    return validate(Object.assign({}, ...parts));
  }
  async function write(patch) {
    const clean = validate(patch);
    await Promise.all(['sync','local'].map(area => {
      const entries = Object.keys(patch).filter(k => Object.hasOwn(defaults,k) && storeFor(k) === area);
      if (!entries.length) return;
      // A reference to an existing custom theme is valid without rewriting its colors.
      const value = k => k === 'theme' && patch.theme === 'custom' ? 'custom' : clean[k];
      return chrome.storage[area].set(Object.fromEntries(entries.map(k => [prefix + k, value(k)])));
    }));
  }
  function watch(callback) {
    chrome.storage.onChanged.addListener((changes, area) => {
      const patch = {};
      for (const [key, change] of Object.entries(unpack(changes))) {
        if (Object.hasOwn(defaults, key) && storeFor(key) === area) patch[key] = change.newValue ?? defaults[key];
      }
      if (Object.keys(patch).length) callback(patch);
    });
  }
  return {themes, fonts, codeFonts, colorKeys, colorLabels, colorsOf, dark, contrast, failing,
    validTheme, defaults, ranges, validate, palette, read, write, watch};
})();
