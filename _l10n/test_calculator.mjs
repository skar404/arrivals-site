// The Schengen calculator: node --test _l10n/test_calculator.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../schengen-90-180-calculator/calculator.js', import.meta.url));
const { dayNumber, dayText, calculate } = createRequire(import.meta.url)(file);
const run = (trips, on) => {
  const r = calculate(trips.map((t) => t.map(dayNumber)), dayNumber(on));
  const text = (day) => day === null ? null : dayText(day);
  return { used: r.used, left: r.left, until: text(r.until), next: text(r.next), over: r.over && [text(r.over.first), r.over.days] };
};

test('no trips: 90 days, the first one included', () => {
  assert.deepEqual(run([], '2027-01-01'), { used: 0, left: 90, until: '2027-03-31', next: null, over: null });
});
test('overlapping trips count each day once', () => {
  assert.equal(run([['2027-01-01', '2027-01-10'], ['2027-01-05', '2027-01-20']], '2027-02-01').used, 20);
  assert.equal(run([['2027-01-01', '2027-01-05'], ['2027-01-05', '2027-01-05']], '2027-02-01').used, 5);
});
test('exactly 90 days are allowed, the 91st is over', () => {
  assert.deepEqual(run([['2027-01-01', '2027-03-31']], '2027-03-31'), { used: 90, left: 0, until: '2027-03-31', next: null, over: null });
  assert.deepEqual(run([['2027-01-01', '2027-03-31']], '2027-04-01'), { used: 90, left: 0, until: null, next: '2027-06-30', over: null });
  assert.deepEqual(run([['2027-01-01', '2027-04-01']], '2027-04-01'), { used: 91, left: 0, until: null, next: '2027-07-01', over: ['2027-04-01', 1] });
});
test('a day leaves the window after 180 days', () => {
  assert.equal(run([['2027-01-01', '2027-01-01']], '2027-06-29').used, 1);
  assert.equal(run([['2027-01-01', '2027-01-01']], '2027-06-30').used, 0);
  assert.equal(run([['2026-12-20', '2027-01-05']], '2027-06-30').used, 4);
});
test('days that leave the window make the stay longer than the days left', () => {
  const r = run([['2027-01-01', '2027-02-19']], '2027-05-26');
  assert.deepEqual([r.used, r.left, r.until], [50, 40, '2027-08-23']);
});
test('leap year', () => {
  assert.equal(run([['2028-02-28', '2028-03-01']], '2028-03-01').used, 3);
  assert.equal(run([['2027-02-28', '2027-03-01']], '2027-03-01').used, 2);
  assert.equal(run([['2028-01-01', '2028-03-30']], '2028-03-30').left, 0);
  assert.equal(dayNumber('2027-02-29'), null);
  assert.equal(dayNumber('2028-02-29') + 1, dayNumber('2028-03-01'));
});
test('the time zone and the clock change do not matter', () => {
  const code = `const c=require(${JSON.stringify(file)}),d=c.dayNumber;console.log(JSON.stringify([c.calculate([[d('2027-03-01'),d('2027-04-10')],[d('2026-10-20'),d('2026-11-05')]],d('2027-04-10')),c.dayText(d('2027-03-28'))]))`;
  const results = ['UTC', 'Europe/Berlin', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'].map((TZ) => execFileSync(process.execPath, ['-e', code], { env: { ...process.env, TZ }, encoding: 'utf8' }));
  assert.equal(new Set(results).size, 1);
  assert.match(results[0], /"used":58,.*"2027-03-28"/s);
});
test('later trips are checked too', () => {
  assert.deepEqual(run([['2027-01-01', '2027-02-28'], ['2027-04-01', '2027-05-10']], '2027-03-10').over, ['2027-05-02', 9]);
});
test('the rule holds day by day on random trips', () => {
  let seed = 7;
  const random = (n) => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % n;
  for (let i = 0; i < 60; i++) {
    const on = dayNumber('2027-06-01') + random(200);
    const trips = Array.from({ length: 1 + random(5) }, () => { const a = on - random(400); return [a, Math.min(on, a + random(70))]; });
    const inside = (day, end) => (day >= on && day <= end) || trips.some(([a, b]) => day >= a && day <= b);
    const sum = (day, end) => Array.from({ length: 180 }, (_, n) => inside(day - n, end)).filter(Boolean).length;
    const r = calculate(trips, on);
    if (r.until !== null) {
      for (let day = on; day <= r.until; day++) assert.ok(sum(day, r.until) <= 90);
      assert.ok(sum(r.until + 1, r.until + 1) > 90);
    } else assert.ok(sum(on, on) > 90);
  }
});
test('the page sends and stores nothing', () => {
  assert.doesNotMatch(readFileSync(file, 'utf8'), /fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|import\(|new Image|localStorage|sessionStorage|indexedDB|cookie/);
});
