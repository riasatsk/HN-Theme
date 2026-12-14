const test = require('node:test');
const assert = require('node:assert/strict');
require('../extension/settings.js');

test('all presets have readable text, metadata, links and accents', () => {
  assert.equal(Object.keys(HNT.themes).length,8);
  for (const row of Object.values(HNT.themes)) {
    assert.deepEqual(HNT.failing(HNT.colorsOf(row)),[],row[0]);
  }
  assert.equal(HNT.contrast('#000000','#ffffff'),21);
});

test('reject unknown values and keep sizes on their intended scales', () => {
  for (const data of [null, [], {theme:'__proto__',titleFont:'constructor',enabled:0,
    commentSize:'30', leading:NaN, accent:'url(example)',day:'tokyo',night:'classic',codeFont:'inter'}]) {
    assert.deepEqual(HNT.validate(data),HNT.defaults);
  }
  const prefs = HNT.validate({commentSize:900, titleSize:-2, leading:1.491, width:801, mute:'x'.repeat(990)});
  assert.deepEqual([prefs.titleSize, prefs.commentSize, prefs.leading, prefs.width, prefs.mute.length],
    [13,22,1.5,800,500]);
});

test('system presets use safe accents and retain independent settings', () => {
  const prefs = HNT.validate({auto:true,theme:'nord',day:'solar',night:'mocha',accent:'#ffffff',titleSize:20});
  assert.equal(HNT.palette(prefs,true).accent,'#ffffff');
  assert.equal(HNT.palette(prefs,false).accent,HNT.themes.solar[4]);
  assert.equal(prefs.titleSize,20);
  assert.equal(prefs.theme,'nord');
});

test('custom palettes keep only validated hex colors and a short name', () => {
  const source = {...HNT.colorsOf(HNT.themes.nord),name:'Northern',unrelated:true};
  const prefs = HNT.validate({theme:'custom',custom:source});
  assert.equal(prefs.theme,'custom');
  assert.equal(prefs.custom.unrelated,undefined);
  assert.equal(HNT.palette(prefs,false).name,'Northern');
  for (const bad of [{ink:source.paper},{name:''},{link:'var(--unknown)'},{name:'x'.repeat(33)}]) {
    assert.equal(HNT.validate({theme:'custom',custom:{...source,...bad}}).theme,'classic');
  }
});
