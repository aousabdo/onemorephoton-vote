'use strict';
(() => {
  const API = 'https://hzfuigwtdslpkhihzvsf.supabase.co/rest/v1/rpc/';
  const KEY = 'sb_publishable_yI-e5Ktevm5cxGK4_scQEA_Y-3cuKo1'; // public by design: it can only call the two voting functions
  const NAMES = { 1: 'The Last O', 2: 'Vela', 3: 'The Orbit', 4: 'The Signature', 5: 'The Setting Circle', 6: 'The Margin Line' };
  const LOOKS = {
    1: 'Wide capitals reading Dr. Aous Abdo with a glowing dot in the last O, onemorephoton.com below',
    2: 'A line with two sharp peaks above Dr. Aous Abdo and onemorephoton.com',
    3: 'Dr. Aous Abdo and onemorephoton.com inside a wide oval',
    4: 'A handwritten Aous Abdo with Dr. Aous Abdo and onemorephoton.com in small capitals below',
    5: 'A round dial with Dr. Aous Abdo and onemorephoton.com around the rim',
    6: 'One thin line reading Dr. Aous Abdo, onemorephoton.com'
  };
  const PHOTOS = ['andromeda', 'rho', 'horsehead'];
  const SOURCES = ['family', 'friends', 'facebook', 'instagram', 'x', 'astro'];
  const $ = (id) => document.getElementById(id);

  // Remembered on this device only; if storage is blocked the page still works for one visit.
  const memory = {};
  const load = (k) => { try { return localStorage.getItem('omp-' + k) ?? memory[k] ?? null; } catch { return memory[k] ?? null; } };
  const save = (k, v) => { memory[k] = v; try { localStorage.setItem('omp-' + k, v); } catch { /* private mode */ } };

  const uuid = () => {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  let voter = load('voter');
  if (!/^[0-9a-f-]{36}$/.test(voter || '')) { voter = uuid(); save('voter', voter); }

  // Each visitor gets their own order, and it stays put when they come back.
  let order = (load('order') || '').split('').map(Number);
  if ([...order].sort().join('') !== '123456') { order = shuffle([1, 2, 3, 4, 5, 6]); save('order', order.join('')); }

  let photo = load('photo');
  if (!PHOTOS.includes(photo)) { photo = PHOTOS[Math.floor(Math.random() * PHOTOS.length)]; save('photo', photo); }

  const params = new URLSearchParams(location.search);
  const asked = (params.get('from') || '').toLowerCase();
  if (SOURCES.includes(asked)) save('from', asked);
  const source = load('from') || 'link';

  // Two ways to look: 'photos', or 'marks' on their own. A link ending in ?show=marks opens on the marks.
  let how = params.get('show') === 'marks' ? 'marks' : 'photos', ground = 'black';
  const behind = () => (how === 'marks' ? ground : photo); // what the voter was looking at, saved with the vote

  let mine = null, busy = false, viewing = 0, open = true, timer = 0, shown = -1, landed = {};

  async function call(fn, body) {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 15000);
    try {
      const r = await fetch(API + fn, {
        method: 'POST', signal: stop.signal,
        headers: { apikey: KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await r.json().catch(() => null);
      if (!r.ok) throw Object.assign(new Error(data?.message || 'failed'), { told: data?.code === 'P0001' });
      return data;
    } finally { clearTimeout(t); }
  }

  /* ---- choosing ---- */
  const src = (n, kind) => `img/${photo}-${n}-${kind}.webp`;
  const mark = (n, on) => `img/mark-${n}${on === 'white' ? '-dark' : ''}.svg`;
  const ringed = (label) => `<svg class="ring" aria-hidden="true"><use href="#ring"/></svg><span>${label}</span>`;

  $('grid').innerHTML = order.map((n, i) => `
    <li class="card" data-n="${n}">
      <button type="button" class="look">
        <img class="placed" src="${src(n, 'close')}" width="960" height="640" alt="${LOOKS[n]}"${i > 2 || how === 'marks' ? ' loading="lazy"' : ''}>
        <img class="alone black" src="${mark(n, 'black')}" alt="${LOOKS[n]}" loading="lazy">
        <img class="alone white" src="${mark(n, 'white')}" alt="${LOOKS[n]}" loading="lazy">
        <span>Whole photo</span>
      </button>
      <div class="row"><h2>${NAMES[n]}</h2><button type="button" class="button" aria-label="Vote for ${NAMES[n]}">${ringed('Vote for this one')}</button></div>
    </li>`).join('');
  const cards = [...document.querySelectorAll('.card')];
  cards.forEach((c, i) => {
    c.querySelector('.look').onclick = () => show(i);
    c.querySelector('.button').onclick = (e) => vote(Number(c.dataset.n), e.currentTarget);
  });

  const choice = (name, now, then) => document.querySelectorAll(`input[name=${name}]`).forEach((r) => {
    r.checked = r.value === now;
    r.onchange = () => then(r.value);
  });
  choice('photo', photo, (v) => {
    photo = v; save('photo', photo);
    cards.forEach((c) => { c.querySelector('.placed').src = src(c.dataset.n, 'close'); });
  });
  choice('how', how, (v) => { how = v; dress(); });
  choice('ground', ground, (v) => { ground = v; dress(); });

  const warm = {};
  const fetchMarks = (on) => { if (!warm[on]) warm[on] = order.map((n) => Object.assign(new Image(), { src: mark(n, on) })); };
  function dress() {
    Object.assign($('vote').dataset, { how, ground });
    cards.forEach((c) => {
      c.querySelector('.look').setAttribute('aria-label', `See ${NAMES[c.dataset.n]} ${how === 'marks' ? 'larger' : 'on the whole photo'}`);
    });
    if (how === 'marks') { fetchMarks('black'); fetchMarks('white'); }
  }
  dress();
  addEventListener('load', () => setTimeout(fetchMarks, 1000, 'black')); // so the switch is instant

  function show(i) {
    viewing = (i + order.length) % order.length;
    const n = order[viewing];
    const alone = how === 'marks';
    $('viewer').querySelector('.frame').className = alone ? `frame ${ground}` : 'frame';
    $('viewer-img').src = alone ? mark(n, ground) : src(n, 'full');
    $('viewer-img').alt = LOOKS[n] + (alone ? '' : ', in the corner of the whole photo');
    $('viewer-name').textContent = NAMES[n];
    if (!$('viewer').open) $('viewer').showModal();
  }
  $('prev').onclick = () => show(viewing - 1);
  $('next').onclick = () => show(viewing + 1);
  $('close').onclick = () => $('viewer').close();
  $('viewer').onclose = () => $('viewer-img').removeAttribute('src');
  $('viewer').onkeydown = (e) => {
    if (e.key === 'ArrowLeft') show(viewing - 1);
    if (e.key === 'ArrowRight') show(viewing + 1);
  };
  $('viewer-vote').onclick = (e) => vote(order[viewing], e.currentTarget);

  async function vote(n, button) {
    if (busy) return;
    busy = true;
    $('problem').hidden = true;
    const label = button.querySelector('span'), was = label.textContent;
    label.textContent = 'Saving…';
    button.setAttribute('aria-busy', 'true');
    const settle = () => { label.textContent = was; button.removeAttribute('aria-busy'); };
    try {
      const s = await call('cast_vote', { p_voter: voter, p_choice: n, p_source: source, p_slot: order.indexOf(n) + 1, p_photo: behind() });
      if ($('viewer').open) $('viewer').close();
      settle();
      results(s, true);
    } catch (err) {
      settle();
      if ($('viewer').open) $('viewer').close();
      $('problem').textContent = err.told ? err.message : 'Your vote didn’t go through. Check your connection and tap the button again.';
      $('problem').hidden = false;
      $('problem').scrollIntoView({ block: 'center' });
    } finally { busy = false; }
  }

  /* ---- results: one dot per vote ---- */
  function results(s, fresh) {
    mine = s.mine; open = s.open;
    const { total, counts } = s.results;
    shown = total;
    const title = $('results-title');
    if (mine) {
      title.innerHTML = open ? 'You picked <em></em>' : 'You picked <em></em> Voting has closed.';
      title.querySelector('em').textContent = NAMES[mine] + '.';
    } else title.textContent = 'Voting has closed.';

    const rows = order.map((n) => ({ n, c: Number(counts[n] || 0) })).sort((a, b) => b.c - a.c);
    const per = Math.max(1, Math.ceil(rows[0].c / 120)); // keep the rows readable if this gets popular
    const people = total === 1 ? '1 vote so far' : `${total.toLocaleString()} votes so far`;
    $('tally').textContent = (open ? people : people.replace(' so far', ' in all')) + (per > 1 ? `. Each dot is ${per} votes.` : '. Each dot is one vote.');

    $('bars').innerHTML = rows.map(({ n, c }) => {
      const dots = Math.ceil(c / per);
      return `<li class="${n === mine ? 'mine' : ''}">
        <span class="name">${NAMES[n]}${n === mine ? '<small>your vote</small>' : ''}</span>
        <span class="n">${c.toLocaleString()}</span>
        <span class="dots" aria-hidden="true">${Array.from({ length: dots }, (_, i) =>
          `<i class="${i < (landed[n] || 0) ? 'here' : ''}${n === mine && i === dots - 1 ? ' you' : ''}" style="--d:${Math.min(i - (landed[n] || 0), 40)}"></i>`).join('')}</span>
      </li>`;
    }).join('');
    landed = Object.fromEntries(rows.map(({ n, c }) => [n, Math.ceil(c / per)])); // only new votes fly in on the next refresh

    cards.forEach((c) => {
      const is = Number(c.dataset.n) === mine;
      c.classList.toggle('mine', is);
      c.querySelector('.button span').textContent = is ? 'Your vote' : 'Vote for this one';
      c.querySelector('.button').setAttribute('aria-label', (is ? 'Your vote: ' : 'Vote for ') + NAMES[c.dataset.n]);
    });
    $('change').hidden = !open || !mine;
    $('before').hidden = !!mine;
    $('voted').hidden = !mine;
    $('vote').hidden = true;
    $('results').hidden = false;
    if (fresh) { scrollTo(0, 0); title.focus({ preventScroll: true }); }
    clearInterval(timer);
    timer = setInterval(refresh, 30000);
  }

  async function refresh() {
    if (document.hidden || $('results').hidden) return;
    try {
      const s = await call('poll_state', { p_voter: voter });
      if (s.results && (s.results.total !== shown || s.open !== open)) results(s, false);
    } catch { /* the next refresh will catch up */ }
  }

  function backToSix() {
    clearInterval(timer);
    $('results').hidden = true;
    $('vote').hidden = false;
    scrollTo(0, 0);
  }
  $('change').onclick = backToSix;
  $('back').onclick = () => {
    $('vote').hidden = true;
    $('results').hidden = false;
    scrollTo(0, 0);
    $('results-title').focus({ preventScroll: true });
    timer = setInterval(refresh, 30000);
    refresh();
  };

  $('share').onclick = async (e) => {
    const label = e.currentTarget.querySelector('span');
    const link = location.href.split(/[?#]/)[0] + '?from=friends';
    const what = { title: 'Which one should sign my photos?', text: 'Dr. Aous Abdo is choosing how to sign his photos of the night sky. Which one would you pick?', url: link };
    if (navigator.share) { try { await navigator.share(what); return; } catch (err) { if (err.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(link); label.textContent = 'Link copied'; }
    catch { label.textContent = link; }
    setTimeout(() => { label.textContent = 'Send it to a friend'; }, 4000);
  };

  // Returning voters go straight to the results, unless they are looking at the marks on their own.
  call('poll_state', { p_voter: voter }).then((s) => {
    if (!s.results) return;
    results(s, false);
    if (how === 'marks' && s.open) backToSix();
  }).catch(() => { /* they can still vote; a failed vote says so */ });
})();
