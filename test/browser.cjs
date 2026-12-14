const {chromium} = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const extension = path.resolve('extension');
async function start() {
  const ctx = await chromium.launchPersistentContext('', {
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension]
  });
  ctx.setDefaultTimeout(4000);
  const manager = await ctx.newPage();
  await manager.goto('chrome://extensions');
  const item = manager.locator('extensions-item').filter({hasText:'HN Theme'}).first();
  const id = await item.getAttribute('id').catch(async err => {await ctx.close(); throw err;});
  await manager.close();
  return {ctx, base:'chrome-extension://' + id + '/'};
}
require('../extension/settings.js');
const origin = 'https://news.ycombinator.com';
const pageShell = fs.readFileSync('extension/sample.html', 'utf8');
const sample = part => pageShell.replaceAll('\r\n','\n').split('<' + (part === 'discussion' ? 'div' : 'table') + ' data-page="' + part + '"')[1]
  .split(part === 'discussion' ? '</div>\n  <table data-page="jobs"' : '</table>')[0];

// Use real extension injection at intercepted URLs. All fixture responses stay local.
function fixture(pathname) {
  const list = (part) => '<table ' + sample(part).replace(' hidden', '') + '</table>';
  const thread = '<div ' + sample('discussion').replace(' hidden', '') + '</div>';
  const form = '<form><textarea name="text" rows="4" cols="80"></textarea><br><input type="submit" value="reply"></form>';
  const pages = {
    '/item': thread + form, '/reply': form, '/jobs': list('jobs'),
    '/newcomments': thread.slice(thread.indexOf('<table class="comment-tree"')),
    '/login': '<form><input name="acct"><input type="password"></form>',
    '/user':'<table><tr><td>user:</td><td>cedar</td></tr></table>',
    '/submit': '<form><input name="title" size="80"><textarea name="text"></textarea></form>'
  };
  const body = pages[pathname] || list('stories') + '<input name="q">';
  return '<!doctype html><html><head><title>HN fixture</title><style>' +
    'body,td,.title,.comment,.comhead,.subtext{font:10pt Verdana;color:#828282}' +
    '.ind img{opacity:0}.subtext{font-size:7pt}.noshow{display:none}.votearrow{width:10px;height:10px}' +
    '.commtext a:link{color:#000}a:link{color:#000;text-decoration:none}' +
    '</style></head><body><center><table id="hnmain" cellspacing="0" width="85%" bgcolor="#f6f6ef">' +
    '<tr><td bgcolor="#ff6600"><table><tr><td style="line-height:12pt"><span class="pagetop">' +
    '<b class="hnname"><a href="/">Hacker News</a></b> <a href="/newest">new</a> | ' +
    '<a href="/ask">ask</a> | <a href="/jobs">jobs</a></span></td></tr></table></td></tr>' +
    '<tr id="pagespace"></tr><tr><td>' + body + '</td></tr></table></center></body></html>';
}
async function run() {
  const {ctx, base} = await start();
  const errors = [];
  try {
    await ctx.route(/^https?:/, route => {
      const url = new URL(route.request().url());
      if (!route.request().isNavigationRequest()) return route.fulfill({status:204});
      return route.fulfill({contentType:'text/html', body:fixture(url.pathname)});
    });
    ctx.on('page', p => p.on('pageerror', error => errors.push(error.message)));
    async function open(url) {
      const p = await ctx.newPage();
      await p.goto(url);
      return p;
    }
    const options = await open(base + 'options.html');
    const popup = await open(base + 'popup.html');
    const front = await open(origin + '/');
    const item = await open(origin + '/item?id=1');
    const other = await open('https://example.com/');
    assert.equal(await other.locator('html').getAttribute('data-hnt'), null);
    const css = (page, sel, prop) => page.locator(sel).first().evaluate((e,k) => getComputedStyle(e).getPropertyValue(k), prop);
    const waitVar = (page,key,val) => page.waitForFunction(([k,v]) =>
      document.documentElement.style.getPropertyValue('--hnt-' + k) === v,[key,val]);
    const press = (p, id) => p.locator(id).click();
    const tab = key => press(options, '#sections [data-tab="' + key + '"]');
    const pick = id => press(popup, '[data-theme="' + id + '"]');
    const matches = async (p,sel,n) => p.waitForFunction(([s,count]) => document.querySelectorAll(s).length === count,[sel,n]);
    await waitVar(front,'paper','#f6f6ef');
    assert.equal(await front.locator('tr.athing').count(),8);
    assert.equal(await item.locator('.comtr').count(),3);
    await matches(item,'[data-hnt-author]',1);
    assert.equal(await css(front,'.titleline > a','font-size'),'15px');
    assert.equal(await css(item,'.commtext','font-size'),'16px');
    assert.equal(await css(front,'.votearrow','width'),'12px');
    const jobs = await open(origin + '/jobs');
    for (const [id, row] of Object.entries(HNT.themes)) {
      await pick(id);
      for (const page of [front,item,jobs]) await waitVar(page,'paper',row[1]);
      await options.waitForFunction(theme => document.querySelector('#description').textContent.includes(theme), row[0]);
      assert.equal(await css(item,'body','background-color'),await css(front,'body','background-color'));
    }
    console.log('Passed: website scope, eight themes across three tabs, options sync');
    await press(popup,'#auto');
    await front.emulateMedia({colorScheme:'dark'});
    await waitVar(front,'paper','#1a1b26');
    await front.emulateMedia({colorScheme:'light'});
    await waitVar(front,'paper','#ffffff');
    await press(popup,'#auto');
    await pick('tokyo');
    await popup.selectOption('#titleFont','inter');
    await popup.locator('#titleSize').fill('19');
    await popup.selectOption('#density','compact');
    await waitVar(front,'size','19px');
    await waitVar(front,'gap','4px');
    await front.reload();
    await waitVar(front,'size','19px');
    await waitVar(front,'paper','#1a1b26');
    for (const [page,font] of [[front,'HNT Inter'],[item,'HNT JetBrains']]) {
      const result = await page.evaluate(async family => {
        const faces = await document.fonts.load('16px "' + family + '"');
        return faces.map(f => f.status);
      },font);
      assert.deepEqual(result,['loaded']);
    }
    await tab('discussion');
    await options.selectOption('#commentFont','georgia');
    await options.locator('#commentSize').fill('21');
    await press(options,'#focus');
    await waitVar(item,'comment-size','21px');
    assert.match(await css(item,'.commtext','font-family'),/Georgia/);
    assert.equal(await css(front,'.titleline > a','font-size'),'19px');
    assert(await item.locator('.reply a').first().isVisible());
    assert(await item.locator('.togg').first().isVisible());
    await item.locator('textarea').fill('A draft that must survive.');
    await press(popup,'[data-key="enabled"]');
    await matches(item,'[data-hnt]',0);
    assert.equal(await item.locator('[data-hnt-author]').count(),0);
    assert.equal(await item.locator('textarea').inputValue(),'A draft that must survive.');
    assert.equal(await css(item,'html','--hnt-paper'),'');
    await press(popup,'[data-key="enabled"]');
    await waitVar(item,'comment-size','21px');
    console.log('Passed: system pairing, bundled fonts, independent sizing, reload, reversible off switch');
    await tab('stories');
    for (const field of ['ranks','scores','rules']) await press(options,'#' + field);
    await front.waitForFunction(() => getComputedStyle(document.querySelector('.score')).display === 'none');
    assert.equal(await css(front,'.rank','display'),'none');
    assert.equal(await css(front,'.subtext','border-bottom-width'),'0px');
    assert(await front.locator('.subline > a[href^=item]').first().isVisible());
    await tab('extras');
    await press(options,'#shortcuts');
    await options.fill('#highlight','github.com, SQLite');
    await options.fill('#mute','text editor');
    await matches(front,'[data-hnt-match=highlight]',3);
    await matches(front,'[data-hnt-match=mute]',1);
    assert.equal(await popup.evaluate(async () => (await chrome.storage.sync.get())['hnt.1.highlight']),undefined);
    await press(options,'#reveal');
    await matches(front,'[data-hnt-match=mute]',0);
    await front.keyboard.press('j');
    await front.keyboard.press('j');
    assert.match(await front.evaluate(()=>document.activeElement.textContent),/Show HN/);
    await front.keyboard.press('k');
    assert.match(await front.evaluate(()=>document.activeElement.textContent),/text editor/);
    await front.focus('input');
    await front.keyboard.type('jk');
    assert.equal(await front.inputValue('input'),'jk');
    console.log('Passed: metadata, personal feed, local-only terms, typing and shortcuts');
    await tab('themes');
    await press(options,'summary');
    await options.waitForFunction(()=>document.querySelector('#customName').value.length > 0);
    await options.fill('#customName','My editor');
    await press(options,'#saveTheme');
    await matches(popup,'[data-theme=custom]:not([hidden])',1);
    await popup.setViewportSize({width:372,height:600});
    assert(await popup.evaluate(() => document.body.scrollHeight <= 600));
    await pick('nord');
    await pick('custom');
    await waitVar(item,'paper','#1a1b26');
    await press(options,'summary');
    await options.waitForFunction(()=>document.querySelector('#customName').value==='My editor');
    const downloading = options.waitForEvent('download');
    await press(options,'#export');
    const file = await downloading;
    const palette = JSON.parse(fs.readFileSync(await file.path(),'utf8'));
    assert.equal(palette.name,'My editor');
    const upload = raw => options.locator('#themeFile').setInputFiles({
      name:'theme.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(raw))
    });
    await upload({...palette,ink:palette.paper});
    await options.waitForSelector('#colorWarning');
    await upload({...palette,name:'Imported'});
    await options.waitForFunction(()=>document.getElementById('customName').value==='Imported');
    await press(options,'#saveTheme');
    await options.waitForFunction(()=>document.getElementById('description').textContent.startsWith('Imported'));
    await press(options,'#resetAll');
    await press(options,'[value=reset]');
    await waitVar(front,'paper','#f6f6ef');
    await waitVar(front,'size','15px');
    console.log('Passed: custom colors, JSON round trip, low-contrast rejection, reset');
    for (const page of [front,item,jobs]) {
      await page.setViewportSize({width:320,height:640});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page.url()+' overflow');
    }
    await item.evaluate(() => {
      const indent = document.querySelector('.ind[indent="1"]');
      indent.querySelector('img').width = 720;
      indent.setAttribute('indent','18');
      const link = document.createElement('a');
      link.href = '#long';
      link.textContent = 'https://example.com/' + 'a'.repeat(300);
      document.querySelectorAll('.commtext')[1].append(link);
      document.querySelector('code').textContent = 'long_identifier'.repeat(35);
    });
    assert(await item.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'deep thread overflow');
    await item.setViewportSize({width:1280,height:900});
    await item.evaluate(()=>{document.documentElement.style.zoom = '200%';});
    assert(await item.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'zoom overflow');
    await item.evaluate(()=>document.querySelector('.comtr').classList.add('noshow'));
    assert(await item.locator('.comtr').first().isHidden());
    await item.evaluate(()=>document.querySelector('.comtr').classList.remove('noshow'));
    assert(await item.locator('.comtr').first().isVisible());
    await front.locator('.pagetop a[href="/ask"]').click();
    await waitVar(front,'paper','#f6f6ef');
    for (const route of ['/newcomments','/reply','/user','/login','/submit']) {
      await front.goto(origin+route);
      await waitVar(front,'paper','#f6f6ef');
      assert(await front.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow');
    }
    await options.evaluate(()=>{chrome.storage.sync.set = async () => {throw Error('test storage failure');};});
    await press(options,'[data-theme=nord]');
    await options.waitForSelector('#saveError');
    assert.match(await options.innerText('#saveError'),/Could not save/);
    assert.deepEqual(errors,[]);
    console.log('Passed: narrow layouts, forms, profiles, navigation and save errors');
  } finally {await ctx.close();}
}
run().catch(err => {console.error(err);process.exitCode=1;});
