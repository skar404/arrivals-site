// The Schengen 90/180-day calculator. No libraries, no network calls, nothing is stored.
// Tests: node --test _l10n/test_calculator.mjs
(() => {
  'use strict';
  const LIMIT = 90, WINDOW = 180;

  // A date is the number of a calendar day, so neither the time zone nor the clock change matters.
  function dayNumber(text) {
    const [, y, m, d] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text) || [];
    const time = Date.UTC(y, m - 1, d);
    if (!(y >= 2000 && y <= 2099) || new Date(time).getUTCDate() !== Number(d)) return null;
    return time / 864e5;
  }
  const dayText = (day) => new Date(day * 864e5).toISOString().slice(0, 10);

  // trips: [[entry, exit], …], day numbers. The entry and the exit are both days of stay, a day in two trips counts once.
  function calculate(trips, on) {
    const stay = new Set();
    for (const [entry, exit] of trips) for (let day = entry; day <= exit; day++) stay.add(day);
    const used = (day, extra) => {   // in the 180 days that end on this day; `extra` is one more stay
      let n = 0;
      for (let d = day - WINDOW + 1; d <= day; d++) if (stay.has(d) || (extra && d >= extra[0] && d <= extra[1])) n++;
      return n;
    };
    // The last day of a stay without a break that starts, or goes on, on the chosen day.
    let last = on - 1;
    while (used(last + 1, [on, last + 1]) <= LIMIT) last++;
    let next = null;
    if (last < on) for (next = on + 1; used(next, [next, next]) > LIMIT;) next++;
    const over = [...stay].filter((day) => used(day) > LIMIT).sort((a, b) => a - b);
    const total = used(on);
    return {
      used: total, left: Math.max(0, LIMIT - total), from: on - WINDOW + 1,
      until: last < on ? null : last, next, over: over.length ? { first: over[0], days: over.length } : null
    };
  }

  if (typeof module !== 'undefined') { module.exports = { dayNumber, dayText, calculate }; return; }

  const form = document.getElementById('calculator'), on = document.getElementById('on');
  const list = form.querySelector('.trips'), result = document.querySelector('.result');
  const show = (day) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(day * 864e5);
  const count = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const put = (id, text) => { const e = document.getElementById(id); e.textContent = text; e.hidden = !text; };

  function add(focus) {
    const row = document.getElementById('trip').content.firstElementChild.cloneNode(true), id = `trip-${Date.now()}-${list.children.length}`;
    row.querySelectorAll('.field').forEach((field, i) => {
      field.firstElementChild.htmlFor = field.lastElementChild.id = `${id}-${i}`;
    });
    row.querySelector('.error').id = `${id}-error`;
    row.querySelector('.exit').setAttribute('aria-describedby', `exit-help ${id}-error`);
    row.querySelector('.remove').addEventListener('click', () => {
      const near = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      if (!list.children.length) add();
      (near || list.firstElementChild).querySelector('.entry').focus();
      update();
    });
    list.append(row);
    if (focus) row.querySelector('.entry').focus();
    number();
  }

  function number() {
    [...list.children].forEach((row, i) => row.querySelector('.remove').setAttribute('aria-label', `Remove trip ${i + 1}`));
  }

  function read(row, today) {
    const entryInput = row.querySelector('.entry'), exitInput = row.querySelector('.exit');
    const entry = dayNumber(entryInput.value), exit = dayNumber(exitInput.value);
    // A half-typed date has an empty value and badInput.
    const broken = [entryInput, exitInput].some((i) => i.validity.badInput || (i.value && dayNumber(i.value) === null));
    let error = '';
    if (broken) error = 'Enter a full date between 2000 and 2099.';
    else if (entry === null && exit !== null) error = 'Add the entry date.';
    else if (entry !== null && exit !== null && exit < entry) error = 'The exit is before the entry.';
    else if (entry !== null && exit === null && entry > today) error = 'This trip starts after the date you count on: add the exit.';
    const trip = !error && entry !== null ? [entry, exit === null ? today : exit] : null;
    row.querySelector('.length').textContent = trip ? count(trip[1] - trip[0] + 1) : '';
    const place = row.querySelector('.error');
    place.textContent = error;
    place.hidden = !error;
    exitInput.setAttribute('aria-invalid', String(Boolean(error)));
    return { error, trip };
  }

  function update() {
    number();
    const day = dayNumber(on.value);
    const rows = day === null ? [] : [...list.children].map((row) => read(row, day));
    result.hidden = day === null || rows.some((r) => r.error);
    if (result.hidden) return;
    const r = calculate(rows.map((row) => row.trip).filter(Boolean), day);
    put('used', `${r.used} of ${LIMIT}`);
    put('left', String(r.left));
    put('until-label', r.until === null ? 'You can enter again on' : 'You can stay until');
    put('until', show(r.until === null ? r.next : r.until));
    put('note', r.until === null
      ? `You have no days left on ${show(day)}. If you are away from then on, ${show(r.next)} is the first day you can be in the Schengen area again.`
      : `If you are in the Schengen area on ${show(day)} and stay without a break. Used days are counted from ${show(r.from)} to ${show(day)}.`);
    put('over', r.over ? `These trips are over the limit by ${count(r.over.days)}, starting on ${show(r.over.first)}.` : '');
  }

  const now = new Date();
  on.value = dayText(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
  add();
  form.hidden = false;
  form.addEventListener('input', update);
  form.addEventListener('submit', (event) => event.preventDefault());
  form.querySelector('.add').addEventListener('click', () => add(true));
  update();
})();
