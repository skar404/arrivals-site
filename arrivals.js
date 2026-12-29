// Arrivals page: the screen switcher and the map video. No libraries and no network calls
// besides the page's own images. Without scripts the page shows the first screen.
(() => {
  'use strict';
  // The words of the page's language, from _l10n/words.
  const words = JSON.parse(document.getElementById('words').textContent);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Screens ---------------------------------------------------------------
  const screens = {
    days: words.days_alt, calendar: words.calendar_alt, reminders: words.reminders_alt, map: words.map_alt, share: words.share_alt
  };
  const phoneImage = document.querySelector('[data-screen-image]');
  const tabs = [...document.querySelectorAll('[data-screen]')];
  const stage = document.querySelector('.screen-stage');
  // Fetch the other screens once the section is near, so switching is instant.
  if (phoneImage && 'IntersectionObserver' in window) {
    const warm = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      warm.disconnect();
      Object.keys(screens).forEach((name) => { new Image().src = `/img/screens/${name}.webp`; });
    }, { rootMargin: '400px' });
    warm.observe(phoneImage);
  }
  tabs.forEach((tab) => tab.addEventListener('click', () => {
    const name = tab.dataset.screen;
    tabs.forEach((t) => t.setAttribute('aria-pressed', String(t === tab)));
    phoneImage.classList.add('is-loading');
    phoneImage.onload = () => phoneImage.classList.remove('is-loading');
    phoneImage.src = `/img/screens/${name}.webp`;
    phoneImage.alt = screens[name];
    const caption = document.querySelector('.screen-caption');
    const text = tab.querySelector('.tab-text');
    if (caption && text) caption.textContent = text.textContent;
    // If the phone has scrolled away, bring it back into view.
    const box = stage.getBoundingClientRect();
    if (box.bottom < 60 || box.top > innerHeight - 60) {
      stage.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    }
  }));

  // ---- Hero map -------------------------------------------------------------
  // The app's map tour (a pixel video) plays muted while in view: crisp in the card, blurred behind
  // the whole hero through a tiny canvas. An arrivals board flips at each landing (video/tour.json).
  const band = document.querySelector('.hero-band');
  const video = document.querySelector('.map-video');
  const win = document.querySelector('.map-window');
  const card = document.querySelector('.map-card-body');
  const toggle = document.querySelector('.map-toggle');
  const label = document.querySelector('.arrival');
  const spoken = document.querySelector('.arrival-spoken');
  const blur = document.querySelector('.hero-blur');
  if (!video || !win || !card || !band) return;

  const ART = 540;   // the video's size, for the blurred backdrop before it loads

  // Board tiles: one per letter, upper case.
  const place = label && label.querySelector('.arrival-place');
  const country = label && label.querySelector('.arrival-country');
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function tiles(text) {
    place.textContent = '';
    return [...text.toUpperCase()].map((ch) => {
      const span = document.createElement('span');
      span.className = ch === ' ' ? 'flap is-space' : 'flap';
      span.textContent = ch === ' ' ? '\u00a0' : ch;
      place.append(span);
      return [span, ch];
    });
  }
  if (place) tiles(place.textContent.trim());

  if (reduceMotion || !('IntersectionObserver' in window) || !toggle || !label) return;

  // Letters spin through the alphabet and settle one after another, as on an arrivals board.
  function flap(text) {
    tiles(text).forEach(([span, ch], i) => {
      if (ch === ' ') return;
      const until = performance.now() + 220 + i * 55;
      const spin = () => {
        if (performance.now() >= until) { span.textContent = ch; span.classList.add('is-set'); return; }
        span.textContent = ABC[(Math.random() * 26) | 0];
        setTimeout(spin, 50);
      };
      span.textContent = ABC[(Math.random() * 26) | 0];
      setTimeout(spin, 50);
    });
  }
  // Board states from the render's timings: at a place (name, country, days stayed counting up
  // while the camera circles) or in flight (from, the plane moving along a dashed line, to).
  const kicker = label.querySelector('.arrival-kicker');
  const route = label.querySelector('.arrival-route');
  const stay = label.querySelector('.arrival-stay');
  const stayDays = stay && stay.querySelector('b');
  const plane = label.querySelector('.route-plane');
  let stops = [], duration = 0, shown = '';
  fetch('/video/tour.json?v=2965df0b').then((r) => r.json()).then((plan) => {
    stops = plan.stops || [];
    duration = plan.duration || video.duration || 0;
  }).catch(() => {});
  const note = document.querySelector('.stay-note');
  const noteTitle = note && note.querySelector('.note-title');
  const noteBody = note && note.querySelector('.note-body');
  const stayRest = stay && stay.querySelector('.stay-rest');
  const stayBefore = stay && stay.querySelector('.stay-before');
  // Days run up fast, one by one, easing out; where the app would send a reminder by then, its
  // notification drops in, in the app's own words (a made-up trip on the app's rules).
  // A shared limit (Schengen) goes on from the days already counted there.
  const before = (x) => (x.limit ? words.stay_before : words.stay_only);
  const where = (x, n) => (x.limit ? (x.zone ? words.stay_zone : words.stay_limit).replace('{limit}', x.limit)
    : n === 1 ? words.stay_day : words.stay_days);
  function showStop() {
    if (!stops.length) return;
    const t = video.currentTime;
    const total = duration || video.duration || 1;
    const at = stops.find((x) => t >= x.arrive && t < x.leave);
    if (at) {
      const p = Math.min(1, (t - at.arrive) / Math.max(0.1, (at.leave - at.arrive) * 0.6));
      const from = at.counted || 0;
      const days = from + Math.max(1, Math.round((1 - (1 - p) * (1 - p)) * at.days));
      if (shown !== at.id) {
        shown = at.id;
        label.classList.add('is-here');
        kicker.textContent = words.arrival;
        route.hidden = true;
        place.hidden = false;
        country.hidden = false;
        stay.hidden = false;
        flap(at.place);
        const name = words[at.words], title = words[`${at.words}_title`], body = words[`${at.words}_body`];
        country.textContent = name;
        if (stayBefore) stayBefore.textContent = before(at);
        if (stayRest) stayRest.textContent = where(at, days);
        if (note) note.classList.remove('is-on', 'is-past');
        if (title && noteTitle) { noteTitle.textContent = title; noteBody.textContent = body; }
        if (spoken) spoken.textContent = `${words.arrival}: ${at.place}, ${name}. ${[before(at), from + at.days, where(at, from + at.days)].filter(Boolean).join(' ')}.`
          + (title ? ` ${words.notification}: ${title}. ${body}` : '');
      }
      if (stayDays && stayDays.textContent !== String(days)) {
        stayDays.textContent = String(days);
        if (!at.limit && stayRest) stayRest.textContent = where(at, days);
        if (note) note.classList.toggle('is-on', !!words[`${at.words}_title`] && days === from + at.days);
      }
      return;
    }
    // In flight: from the last place left to the next one, across the loop at the end.
    let from = null, to = null;
    for (const x of stops) { if (x.leave <= t) from = x; if (!to && x.arrive > t) to = x; }
    from = from || stops[stops.length - 1];
    to = to || stops[0];
    const gone = (t - from.leave + total) % total, span = (to.arrive - from.leave + total) % total || 1;
    const p = Math.min(1, Math.max(0, gone / span));
    plane.parentElement.style.setProperty('--p', `${(p * 100).toFixed(1)}%`);
    const key = `${from.id}>${to.id}`;
    if (shown !== key) {
      shown = key;
      label.classList.add('is-here');
      kicker.textContent = words.flight;
      place.hidden = true;
      country.hidden = true;
      stay.hidden = true;
      // After take-off the notification greys out and slowly fades.
      if (note && note.classList.contains('is-on')) note.classList.add('is-past');
      route.hidden = false;
      route.querySelector('.route-from').textContent = from.place;
      route.querySelector('.route-to').textContent = to.place;
      if (spoken) spoken.textContent = words.spoken_flight.replace('{from}', from.place).replace('{to}', to.place);
    }
  }

  // The blurred backdrop: the video drawn small (it is blurred anyway), a dozen times a second.
  const g = blur && blur.getContext('2d');
  let lastDraw = 0;
  function paint(now) {
    if (!g || now - lastDraw < 80 || video.readyState < 2) return;
    lastDraw = now;
    const w = blur.width, h = blur.height, vw = video.videoWidth || ART, vh = video.videoHeight || ART;
    const k = Math.max(w / vw, h / vh), dw = vw * k, dh = vh * k;
    g.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
    blur.classList.add('is-live');
  }
  const sizeBlur = () => {
    if (!blur) return;
    const box = band.getBoundingClientRect();
    blur.width = 64;
    blur.height = Math.max(16, Math.round(64 * (box.height + 96) / (innerWidth + 96)));
  };
  sizeBlur();
  addEventListener('resize', sizeBlur);

  const loop = (now) => {
    showStop();
    paint(now || performance.now());
    if (!video.paused) requestAnimationFrame(loop);
  };

  toggle.hidden = false;
  let stopped = false;
  const show = (playing) => {
    toggle.textContent = playing ? words.pause : words.play;
    toggle.setAttribute('aria-pressed', String(!playing));
  };
  toggle.addEventListener('click', () => {
    stopped = !video.paused;
    if (stopped) video.pause(); else video.play().catch(() => {});
  });
  video.addEventListener('play', () => { show(true); requestAnimationFrame(loop); });
  video.addEventListener('pause', () => show(false));
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !stopped) {
      video.preload = 'auto';
      video.play().catch(() => { video.controls = true; label.classList.add('is-here'); });
    } else if (!e.isIntersecting) {
      video.pause();
    }
  }, { threshold: 0.1 }).observe(band);

  // The card leans toward a mouse pointer; on touch screens it keeps its resting tilt.
  if (matchMedia('(pointer: fine)').matches) {
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    band.addEventListener('pointermove', (e) => {
      const box = card.getBoundingClientRect();
      const dx = clamp01((e.clientX - box.left) / box.width) - 0.5;
      const dy = clamp01((e.clientY - box.top) / box.height) - 0.5;
      card.classList.add('is-following');
      card.style.setProperty('--tilt-y', `${(-7 + dx * 14).toFixed(2)}deg`);
      card.style.setProperty('--tilt-x', `${(4 - dy * 10).toFixed(2)}deg`);
    });
    band.addEventListener('pointerleave', () => {
      card.classList.remove('is-following');
      card.style.removeProperty('--tilt-y');
      card.style.removeProperty('--tilt-x');
    });
  }
})();
