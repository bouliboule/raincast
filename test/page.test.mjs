// The page in a real browser, with made-up weather: nothing here asks Météo-France or Open-Meteo.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { open } from './browser.mjs';

let site;
before(async () => { site = await open({ root: new URL('../', import.meta.url) }); });
after(() => site?.close());

// 14:00 in Paris on 24 December 2026, then a slot every five minutes and two of ten.
const START = Date.UTC(2026, 11, 24, 13) / 1000, STEPS = [0, 5, 10, 15, 20, 25, 30, 40, 50];
const rain = (levels, name = 'Paris') => ({ position: { name, dept: '75', timezone: 'Europe/Paris', rain_product_available: 1 }, updated_on: START - 300, forecast: STEPS.map((m, i) => ({ dt: START + m * 60, rain: levels[i] ?? 1 })) });
// Three days of mild cloud, from today at midnight: the outlook goes by the real clock.
const outlook = () => {
  const day = Date.parse(new Date().toISOString().slice(0, 10)), hours = [...Array(72).keys()];
  return { utc_offset_seconds: 0, hourly: { time: hours.map((h) => new Date(day + h * 3600e3).toISOString().slice(0, 16)), temperature_2m: hours.map(() => 11), weather_code: hours.map(() => 3), precipitation: hours.map(() => 0), is_day: hours.map((h) => +(h % 24 > 7 && h % 24 < 18)) } };
};
const PLACES = [{ name: 'Brest', country: 'FR', postCode: '29200', admin: 'Bretagne', lat: 48.39, lon: -4.49 }, { name: 'Brest', country: 'BY', admin: 'Brest', lat: 52.1, lon: 23.7 }];

// `net.up = false` cuts the weather services; `net.asked` keeps the addresses the page asked for.
const visit = async (levels = [], options = {}) => {
  const net = { up: true, asked: [] };
  const page = await site.page({ width: 390, height: 844, touch: true, ...options, stub: (url) => {
    net.asked.push(url);
    if (!net.up) return null;
    if (url.host == 'api.open-meteo.com') return outlook();
    if (url.pathname == '/places') return PLACES;
    if (url.pathname == '/rain') return rain(levels, url.searchParams.get('lat') == '48.39' ? 'Brest' : 'Paris');
    return null;
  } });
  await page.until(() => !document.body.classList.contains('loading') && document.getElementById('t-start').textContent != '--:--', 'the forecast');
  return { page, net };
};

test('a dry hour, and what is coming up', async () => {
  const { page } = await visit();
  await page.click('[data-lang=fr]');
  assert.match(await page.text('#headline'), /pas de pluie/i);
  assert.equal(await page.text('#t-start'), '14:00');
  assert.equal(await page.text('#t-end'), '15:00');
  assert.equal(await page.run(() => document.querySelectorAll('.slot.lv1').length), STEPS.length);
  await page.until(() => document.querySelectorAll('.period').length == 3, 'the three periods');
  assert.match(await page.text('.period .temp'), /11°/);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('rain on its way, in French and in English', async () => {
  const { page } = await visit([1, 1, 1, 2, 3, 4, 2]);
  await page.click('[data-lang=fr]');
  assert.match(await page.text('#headline'), /14:15/);
  assert.equal(await page.text('#summary'), 'Pluie forte');
  assert.deepEqual(await page.run(() => [...document.querySelectorAll('.slot')].map((e) => +/lv(\d)/.exec(e.className)[1])), [1, 1, 1, 2, 3, 4, 2, 1, 1]);
  const french = await page.text('#headline');
  await page.click('[data-lang=en]');
  assert.notEqual(await page.text('#headline'), french);
  assert.match(await page.text('#headline'), /rain/i);
  await page.reload();
  await page.until(() => /rain/i.test(document.getElementById('headline').textContent), 'English again after a reload');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('another place is found, kept, and asked for', async () => {
  const { page, net } = await visit();
  await page.click('#place');
  await page.type('#q', 'Bre', null);
  await page.until(() => document.querySelector('#results button'), 'a result');
  assert.equal(await page.run(() => document.querySelectorAll('#results button').length), 1, 'only places in France');
  await page.click('#results button');
  await page.until(() => /Brest/.test(document.getElementById('meta').textContent), 'the rain in Brest');
  await page.reload();
  await page.until(() => /Brest/.test(document.getElementById('meta').textContent), 'Brest after a reload');
  assert.equal(net.asked.findLast((u) => u.pathname == '/rain').searchParams.get('lon'), '-4.49');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('every theme and language fits a phone', async () => {
  const { page } = await visit([2, 3, 4]);
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    for (const lang of ['fr', 'en']) { await page.click(`[data-lang=${lang}]`); assert.deepEqual(await page.tooWide(), []); }
    seen.add(await page.run(() => document.documentElement.dataset.theme ?? 'auto'));
    await page.click('#theme');
  }
  assert.deepEqual([...seen].sort(), ['auto', 'dark', 'eink', 'light']);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('without a network, the app opens with the last forecast and says so', async () => {
  const { page, net } = await visit([2]);
  await page.click('[data-lang=en]');
  await page.run(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload(); // the page is now the service worker's
  await page.until(() => navigator.serviceWorker.controller, 'the service worker');
  net.up = false;
  site.offline = true;
  try {
    await page.reload();
    await page.until(() => /offline/i.test(document.getElementById('meta').textContent), 'the last forecast');
    assert.match(await page.text('#headline'), /14:05/);
    assert.equal(await page.run(() => document.querySelectorAll('.period').length), 3);
  } finally { site.offline = false; }
  await page.close();
});

test('nothing answers on a first visit: the page says so', async () => {
  const page = await site.page({ stub: () => null });
  await page.click('[data-lang=en]');
  await page.until(() => !/loading|chargement/i.test(document.getElementById('headline').textContent), 'a message');
  assert.equal(await page.run(() => document.getElementById('outlook').hidden), true);
  assert.equal(await page.text('#t-start'), '--:--');
  await page.close();
});
