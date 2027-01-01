'use strict';
const { chromium } = require('playwright-core');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = 'http://127.0.0.1:8791';

const MQTT_MOCK = `
window.mqtt = {
  connect(url, opts) {
    const ch = new BroadcastChannel('mqtt-mock');
    const subs = new Set();
    const handlers = {};
    const client = {
      on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); if (ev === 'connect') setTimeout(() => fn(), 0); return client; },
      subscribe(topic, cb) { subs.add(topic); if (cb) cb(); },
      publish(topic, payload) { ch.postMessage({ topic, payload: String(payload) }); },
      end() { ch.close(); }
    };
    ch.onmessage = e => {
      const { topic, payload } = e.data;
      for (const s of subs) if (topic === s) (handlers.message || []).forEach(fn => fn(topic, payload));
    };
    return client;
  }
};
`;

async function mockRoute(page) {
  await page.route('**/mqtt.min.js', route =>
    route.fulfill({ contentType: 'application/javascript', body: MQTT_MOCK }));
}

async function status(page) { return page.textContent('#status'); }
async function evalBoard(page, expr) { return page.evaluate(expr); }

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('OK   ' + name); }
  else { failed++; console.log('FAIL ' + name); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext();
  const host = await ctx.newPage();
  const guest = await ctx.newPage();
  await mockRoute(host);
  await mockRoute(guest);

  await host.goto(BASE + '/index.html');
  await host.click('text=Играть с другом по сети');
  await host.click('text=Создать игру и получить ссылку');
  await host.waitForFunction(() => document.getElementById('inviteLink').value.includes('#r='), null, { timeout: 10000 });
  const link = await host.inputValue('#inviteLink');
  console.log('invite link:', link);

  await guest.goto(link);
  await host.waitForFunction(() => online === true, null, { timeout: 20000 });
  await guest.waitForFunction(() => online === true, null, { timeout: 20000 });
  check('both connected', true);
  check('host is white', (await status(host)).includes('Белые'));
  check('guest is black', (await status(guest)).includes('Чёрные'));

  const sq = (page, r, c) => page.locator('#board .sq').nth(r * 8 + c);

  await sq(host, 5, 0).click();
  await sq(host, 4, 1).click();
  await guest.waitForFunction(() => board[4][1] === 1 && board[5][0] === 0, null, { timeout: 5000 });
  check('host move synced to guest', true);

  await sq(guest, 2, 1).click();
  await sq(guest, 3, 2).click();
  await host.waitForFunction(() => board[3][2] === -1 && board[2][1] === 0, null, { timeout: 5000 });
  check('guest move synced to host', true);

  const setup = `
    board = emptyBoard();
    board[5][2] = 1; board[4][3] = -1;
    turn = 1; selected = null; targets = []; chainPiece = null; gameOver = false;
    render(); setStatus();
  `;
  await host.evaluate(setup);
  await guest.evaluate(setup);

  const caps = await host.evaluate(() => movesFor(board, 5, 2).caps);
  check('man has exactly one capture landing (immediately behind)', caps.length === 1 && caps[0].r === 3 && caps[0].c === 4);

  await sq(host, 5, 2).click();
  const capTargets = await host.locator('#board .sq.cap').count();
  check('only one capture target shown on board', capTargets === 1);
  await sq(host, 3, 4).click();
  await guest.waitForFunction(() => board[3][4] === 1 && board[4][3] === 0 && board[5][2] === 0, null, { timeout: 5000 });
  check('capture synced to guest, man landed adjacent', true);

  const setup2 = `
    board = emptyBoard();
    board[5][2] = 1; board[4][3] = -1; board[2][3] = -1;
    turn = 1; selected = null; targets = []; chainPiece = null; gameOver = false;
    render(); setStatus();
  `;
  await host.evaluate(setup2);
  await guest.evaluate(setup2);
  await sq(host, 5, 2).click();
  await sq(host, 3, 4).click();
  await host.waitForFunction(() => chainPiece !== null, null, { timeout: 5000 });
  await sq(host, 1, 2).click();
  await guest.waitForFunction(() => board[1][2] === 1 && board[2][3] === 0 && board[4][3] === 0, null, { timeout: 5000 });
  check('multi-capture chain synced', true);

  console.log(`\n${passed} passed, ${failed} failed`);

  const mob = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
  const mp = await mob.newPage();
  await mockRoute(mp);
  await mp.goto(BASE + '/index.html');
  const bw = (await mp.locator('#board').boundingBox()).width;
  check('board fits 375px viewport', bw <= 375);
  const btnH = (await mp.locator('#controls button').first().boundingBox()).height;
  check('touch buttons >= 44px', btnH >= 44);
  await mob.close();

  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });