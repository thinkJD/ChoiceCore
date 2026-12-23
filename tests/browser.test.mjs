import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.yaml': 'text/yaml', '.webmanifest': 'application/manifest+json' };
const VIEWPORTS = { phone: [390, 844], smallPhone: [320, 568], landscape: [740, 360], desktop: [1280, 800] };
const root = new URL('../', import.meta.url);

describe('browser', { concurrency: 4 }, () => {
  let browser, server, url;

  before(async () => {
    server = createServer(serveFile);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${server.address().port}/`;
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  });

  after(async () => {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  });

  for (const [name, [width, height]] of Object.entries(VIEWPORTS)) {
    test(`${name}: plays to an ending and restarts without errors or overflow`, async () => {
      const { page, errors } = await openGame({ viewport: { width, height } });
      while (!await page.isVisible('#ending')) {
        const overflowing = await page.evaluate(() => [...document.querySelectorAll('.choice, .choice .label, #app, #card-title')]
          .filter(node => node.scrollWidth > node.clientWidth + 1).map(node => `${node.id || node.className}: ${node.textContent.trim()}`));
        assert.deepEqual(overflowing, []);
        await choose(page, 'ArrowLeft');
      }
      assert.equal(await page.evaluate(() => JSON.parse(localStorage['choicecore:eltern_simulator']).run), null);
      const [button, footer] = await Promise.all(['#play-again', 'footer'].map(selector => page.locator(selector).boundingBox()));
      assert.ok(button.y + button.height <= footer.y, 'end screen covers the footer');
      await page.click('#play-again');
      assert.equal(await page.textContent('#counter'), 'Karte 1');
      assert.match(await page.textContent('#best'), /Rekord \d+/);
      assert.deepEqual(errors, []);
      await page.context().close();
    });
  }

  test('swiping previews, cancels when short and commits when long', async () => {
    const { page } = await openGame();
    const box = await page.locator('#card').boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + 80];
    const drag = async distance => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + distance, y, { steps: 6 });
      await page.waitForTimeout(150);
    };
    await drag(60);
    assert.equal(await page.getAttribute('#card', 'data-preview'), 'right');
    assert.ok(await page.locator('.meter[data-change=gain], .meter[data-change=loss]').count() > 0);
    await page.mouse.up();
    assert.equal(await page.textContent('#counter'), 'Karte 1');
    await drag(160);
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('#counter').textContent === 'Karte 2');
    await page.context().close();
  });

  test('a run resumes after reload and can be restarted', async () => {
    const { page } = await openGame();
    for (let i = 0; i < 2; i++) await choose(page, 'ArrowRight');
    const text = await page.textContent('#card-text');
    await page.reload();
    await page.waitForSelector('#card');
    assert.equal(await page.textContent('#counter'), 'Karte 3');
    assert.equal(await page.textContent('#card-text'), text);
    await page.click('#restart');
    await page.click('#restart-confirm');
    await page.waitForFunction(() => document.querySelector('#counter').textContent === 'Karte 1');
    await page.context().close();
  });

  test('a corrupt or outdated save starts a fresh run', async () => {
    const { page, errors } = await openGame();
    await page.evaluate(() => { localStorage['choicecore:eltern_simulator'] = JSON.stringify({ run: { deck: ['gone'], stories: {}, powers: {} } }); });
    await page.reload();
    await page.waitForSelector('#card');
    assert.equal(await page.textContent('#counter'), 'Karte 1');
    assert.deepEqual(errors, []);
    await page.context().close();
  });

  test('works offline after the first visit and talks to no other host', async () => {
    const { page, requests } = await openGame();
    await page.waitForFunction(async () => (await (await caches.open('choicecore-v1')).keys()).length > 75, null, { polling: 200 });
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('#card');
    await choose(page, 'ArrowLeft');
    assert.ok(await page.evaluate(async () => { const image = document.querySelector('#card-image'); await image.decode(); return image.naturalWidth > 0; }));
    assert.deepEqual(requests.filter(request => !request.startsWith(url)), []);
    await page.context().close();
  });

  async function openGame(options = {}) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    const requests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('request', request => requests.push(request.url()));
    await page.goto(url);
    await page.waitForSelector('#card');
    return { page, errors, requests };
  }
});

async function choose(page, key) {
  const before = await page.textContent('#counter');
  await page.keyboard.press(key);
  await page.keyboard.press(key);
  await page.waitForFunction(previous => document.querySelector('#counter').textContent !== previous || !document.querySelector('#ending').hidden, before);
}

async function serveFile(request, response) {
  const path = new URL(request.url, 'http://localhost').pathname.replace(/\/$/, '/index.html').slice(1);
  try {
    const body = await readFile(new URL(path, root));
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}
