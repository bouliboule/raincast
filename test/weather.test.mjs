import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { codeGroup, getPeriods } from '../weather.js';

// Three days of hours: 10° at midnight, +1° an hour, no rain, clear unless `change` says otherwise.
function forecast(change = () => ({}), offset = 0) {
  const hourly = { time: [], temperature_2m: [], weather_code: [], precipitation: [], is_day: [] };
  for (let d = 24; d < 27; d++) for (let h = 0; h < 24; h++) {
    const x = { temp: 10 + h, code: 0, precip: 0, ...change(d, h) };
    hourly.time.push(`2026-12-${d}T${String(h).padStart(2, '0')}:00`);
    hourly.temperature_2m.push(x.temp); hourly.weather_code.push(x.code); hourly.precipitation.push(x.precip);
    hourly.is_day.push(h >= 8 && h < 17 ? 1 : 0);
  }
  return { utc_offset_seconds: offset, hourly };
}
async function at(utc, data) {
  mock.timers.enable({ apis: ['Date'], now: new Date(utc) });
  mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(data)));
  try { return await getPeriods(48.85, 2.35); } finally { mock.timers.reset(); mock.restoreAll(); }
}
const names = (periods) => periods.map((p) => `${p.tomorrow ? 'tomorrow ' : ''}${p.id}`);

test('three periods, starting with the one we are in', async () => {
  assert.deepEqual(names(await at('2026-12-24T07:30Z', forecast())), ['morning', 'afternoon', 'evening']);
  assert.deepEqual(names(await at('2026-12-24T14:00Z', forecast())), ['afternoon', 'evening', 'tomorrow morning']);
  assert.deepEqual(names(await at('2026-12-24T23:59Z', forecast())), ['evening', 'tomorrow morning', 'tomorrow afternoon']);
});

test('"now" is the time at the place, not UTC', async () => {
  // 23:30 UTC is 00:30 the next day in Paris
  assert.deepEqual(names(await at('2026-12-24T23:30Z', forecast(undefined, 3600))), ['morning', 'afternoon', 'evening']);
});

test('hours already past do not count', async () => {
  const [now] = await at('2026-12-24T15:00Z', forecast((d, h) => (d === 24 && h === 12 ? { temp: -5, code: 65, precip: 9 } : {})));
  assert.deepEqual([now.tMin, now.tMax, now.precip, now.group], [25, 27, 0, 'clear']);
});

test('one wet hour names the period, and rain adds up', async () => {
  const [now] = await at('2026-12-24T07:00Z', forecast((d, h) => (h === 9 ? { code: 61, precip: 0.25 } : h === 10 ? { code: 51, precip: 0.1 } : { code: 3 })));
  assert.equal(now.group, 'rain');
  assert.equal(now.precip, 0.4);
});

test('a missing hour is skipped', async () => {
  const [now] = await at('2026-12-24T07:00Z', forecast((d, h) => (h === 8 ? { temp: null } : {})));
  assert.deepEqual([now.tMin, now.tMax], [17, 21]);
});

test('a failed request is an error, so the page falls back to the last forecast', async () => {
  mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(getPeriods(0, 0), /503/);
  mock.restoreAll();
});

test('weather codes', () => {
  const groups = { 0: 'clear', 1: 'mostlyClear', 2: 'partly', 3: 'overcast', 45: 'fog', 53: 'drizzle', 63: 'rain', 75: 'snow', 81: 'showers', 86: 'snow', 95: 'thunder' };
  for (const [code, group] of Object.entries(groups)) assert.equal(codeGroup(+code), group, code);
});
