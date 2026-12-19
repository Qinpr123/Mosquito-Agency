// Run with Playwright and local Chrome. Only project files and inline data are allowed.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

(async () => {
  const root = pathToFileURL(path.resolve(__dirname, '..') + path.sep).href;
  const browser = await chromium.launch({channel:'chrome', headless:true,
    args:['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message.slice(0,180)));
    page.on('requestfailed', req => {
      if (!req.url().startsWith('data:') && !req.failure()?.errorText.includes('ERR_ABORTED'))
        errors.push(req.url().slice(0,180));
    });
    await page.route(/^https?:/, route => {
      errors.push(route.request().url().slice(0,180));
      return route.abort();
    });
    await page.goto(root + 'tools/smoke.html');
    await page.waitForFunction(() => /失败|全部通过/.test(document.querySelector('#log').innerText),
                               null, {timeout:90000});
    const log = await page.locator('#log').innerText();
    console.log(log);
    assert.ok(log.includes('全部通过'), log);

    const offline = page.frames().find(f => f.url().startsWith(root + 'dist/'));
    assert.ok(offline, 'Offline demo frame missing');
    const counts = await offline.evaluate(async () => {
      const files = new Set();
      for (const tag of document.querySelectorAll('script,style')) {
        for (const match of tag.textContent.matchAll(/data:[\w.+/-]+;base64,[a-zA-Z0-9+/=]+/g))
          files.add(match[0]);
      }
      const count = {image:0, font:0, audio:0};
      const ctx = new OfflineAudioContext(1, 1, 44100);
      // Decode one at a time so the five full songs never need to be kept in memory.
      for (const url of files) {
        const kind = url.slice(5, url.indexOf('/'));
        if (kind === 'image') {
          const img = new Image();
          img.src = url;
          await img.decode();
          if (!img.naturalWidth) throw Error('Invalid image');
        } else if (kind === 'font') {
          await new FontFace('HandoffCheck', 'url(' + url + ')').load();
        } else if (kind === 'audio') {
          const audio = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
          if (!audio.duration) throw Error('Empty audio');
        } else throw Error('Unexpected embedded type ' + kind);
        count[kind]++;
      }
      for (const key of ['livingroom','river','music']) {
        if (!window.__skin) throw Error('Missing skin module');
        window.__skinSetMode(key);
        const point = window.__skin.sample();
        if (window.__skin.mode !== key || !point || !window.__skin.hit(point.x,point.y))
          throw Error('Missing scene mask: ' + key);
      }
      return count;
    });
    console.log('Decoded', counts);
    assert.ok(counts.image >= 201 && counts.font >= 7 && counts.audio >= 64);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
