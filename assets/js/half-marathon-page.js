/* ================= CINEMATIC ROADMAP: data binding ================= */
(function () {
  var root = document.querySelector('.cr-root');
  if (!root) return;
  var PHASES = [
    { name: 'Habit Mode',     to: 4  },
    { name: 'Base Building',  to: 8  },
    { name: 'Build',          to: 16 },
    { name: 'Peak and Taper', to: 20 }
  ];
  // "you are here" label anchor (x, y) per checkpoint, in road-group coordinates: 3 crystals + finish arch
  var HERE = [[205, 223], [285, 215], [385, 200], [520, 182]];
  var $ = function (k) { return root.querySelector('[data-cr="' + k + '"]'); };

  function read() {
    var d = root.dataset;
    return {
      weeksDone: +d.weeksDone || 0, totalWeeks: +d.totalWeeks || 20,
      runs: +d.runs || 0, totalRuns: +d.totalRuns || 60
    };
  }

  function render(s) {
    var pct = Math.round((s.weeksDone / s.totalWeeks) * 100);
    var week = Math.min(s.totalWeeks, s.weeksDone + 1);
    var idx = PHASES.findIndex(function (p) { return week <= p.to; });
    if (idx < 0) idx = PHASES.length - 1;

    $('pct').textContent = pct + '%';
    $('bar').style.width = Math.max(5.5, pct) + '%';
    $('bar').parentNode.setAttribute('aria-valuenow', pct);
    $('caption').textContent = s.weeksDone + ' of ' + s.totalWeeks + ' weeks completed';
    $('phase').textContent = 'P' + (idx + 1) + ': ' + PHASES[idx].name;
    $('runs').textContent = s.runs + ' / ' + s.totalRuns + ' runs';

    root.querySelectorAll('.cr-crystal').forEach(function (c) {
      var i = +c.dataset.i;
      c.classList.toggle('is-active', i === idx);
      c.classList.toggle('is-done', i < idx);
      c.classList.toggle('is-lit', i <= idx);
    });
    root.querySelectorAll('.cr-card').forEach(function (c) {
      var i = +c.dataset.i;
      c.classList.toggle('is-active', i === idx);
      c.classList.toggle('is-done', i < idx);
      c.querySelector('.cr-ctag').textContent = i === idx ? 'NOW' : (i < idx ? 'DONE' : 'PHASE ' + (i + 1));
      c.querySelector('.cr-badge').textContent = i < idx ? '✓' : String(i + 1);
    });
    var here = $('here');
    here.setAttribute('x', HERE[idx][0]);
    here.setAttribute('y', HERE[idx][1]);
  }

  render(read());
  // Call from the app whenever real data changes, e.g. crUpdate({ weeksDone: 3, runs: 9 })
  window.crUpdate = function (patch) { render(Object.assign(read(), patch)); };

  // pause the animations while the section is off-screen
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      root.classList.toggle('cr-paused', !e[0].isIntersecting);
    }).observe(root);
  }
})();

const R = document.getElementById('routebox');
const climb = document.getElementById('climb');
let hm = null;
let selected = null;

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const currentNum = () => hm.current_week ? hm.current_week.week_number : 1;
const motionEnabled = () => !document.documentElement.classList.contains('motion-effects-off');

let cv, ctx, strip, hits = [], yaw = 0.35, born = 0, drag = null, seen = false, raf = 0;

function renderClimb() {
  if (!cv) initClimb();
  strip.innerHTML = hm.weeks.map(w => `<button type="button" data-week="${w.week_number}" class="${w.is_completed ? 'done' : ''}" aria-pressed="${w.week_number === selected}" aria-label="Week ${w.week_number}, ${esc(w.total_km)} km">${w.week_number}</button>`).join('');
  draw(performance.now());
}

function initClimb() {
  climb.innerHTML = '<canvas aria-hidden="true"></canvas><div class="x-strip"></div>';
  cv = climb.firstChild; strip = climb.lastChild; ctx = cv.getContext('2d');
  cv.onpointerdown = e => { drag = { x: e.clientX, yaw, moved: false }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 5) drag.moved = true;
    yaw = Math.max(-1, Math.min(1, drag.yaw + dx / 250));
    draw(performance.now());
  };
  cv.onpointerup = e => {
    if (drag && !drag.moved) {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const hit = hits.filter(h => x >= h.l && x <= h.r && y >= h.t && y <= h.b).pop();
      if (hit) strip.children[hit.i].click();
    }
    drag = null;
  };
  cv.onpointercancel = () => { drag = null; };
  const loop = t => { draw(t); if (seen && !calm.matches && motionEnabled()) raf = requestAnimationFrame(loop); };
  const startMotion = () => {
    cancelAnimationFrame(raf);
    if (seen && !calm.matches && motionEnabled()) {
      born = born || performance.now();
      raf = requestAnimationFrame(loop);
    }
  };
  new IntersectionObserver(([en]) => {
    seen = en.isIntersecting;
    if (seen) startMotion(); else cancelAnimationFrame(raf);
  }).observe(cv);
  document.addEventListener('tracker-motion-change', event => {
    if (event.detail.enabled) startMotion();
    else { cancelAnimationFrame(raf); draw(performance.now()); }
  });
  window.addEventListener('resize', () => draw(performance.now()));
}

function draw(t) {
  if (!hm) return;
  const W = climb.clientWidth, H = W < 600 ? 270 : 400, dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const k = Math.min(1.3, W / 800), max = Math.max(...hm.weeks.map(w => Number(w.total_km)));
  const P = (x, y, z) => {
    const rx = x * Math.cos(yaw) - z * Math.sin(yaw), rz = x * Math.sin(yaw) + z * Math.cos(yaw);
    const s = 900 / (900 + rz);
    return [W / 2 + rx * s * k, H * 0.78 - (rz * 0.2 + y) * s * k, rz];
  };
  const poly = (pts, fill, edge) => {
    ctx.beginPath(); pts.forEach((p, n) => n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.stroke();
  };
  for (let n = 0; n < 30; n++) {
    ctx.fillStyle = `rgba(205,191,253,${0.15 + 0.15 * Math.sin(t / 600 + n)})`;
    ctx.fillRect((n * 137.5) % W, (H - ((n * 53 + (calm.matches ? 0 : t / 40)) % H)), 2, 2);
  }
  const cols = hm.weeks.map((w, i) => {
    const x = (i - (hm.weeks.length - 1) / 2) * 37, z = Math.sin(i * 0.55) * 55;
    const grow = calm.matches || !born ? 1 : Math.max(0, Math.min(1, (t - born - i * 60) / 700));
    const ease = 1 - Math.pow(1 - grow, 3), lift = w.week_number === selected ? 14 : 0;
    return { w, i, x, z, lift, h: w.total_km / max * 190 * ease, lh: w.long_km / max * 190 * ease };
  });
  const box = (c, y0, y1, hue, sat, light, alpha) => {
    const q = [[-12, -12], [12, -12], [12, 12], [-12, 12]];
    const lo = q.map(([a, b]) => P(c.x + a, y0, c.z + b)), hi = q.map(([a, b]) => P(c.x + a, y1, c.z + b));
    const col = d => `hsla(${hue},${sat}%,${light + d}%,${alpha})`;
    [0, 1, 2, 3].map(n => ({ n, m: (n + 1) % 4 })).sort((a, b) => (lo[b.n][2] + lo[b.m][2]) - (lo[a.n][2] + lo[a.m][2])).slice(2)
      .forEach(({ n, m }) => poly([lo[n], lo[m], hi[m], hi[n]], col(n % 2 ? -14 : 0), col(12)));
    poly(hi, col(18), col(26));
    return lo.concat(hi);
  };
  hits = [];
  [...cols].sort((a, b) => P(b.x, 0, b.z)[2] - P(a.x, 0, a.z)[2]).forEach(c => {
    const now = c.w.week_number === currentNum(), sel = c.w.week_number === selected;
    const hue = c.w.is_completed ? 42 : 255, sat = c.w.is_completed ? 92 : 55;
    const pulse = now && !calm.matches ? 10 + 8 * Math.sin(t / 250) : 0;
    ctx.shadowColor = sel || now ? `hsl(${hue},90%,70%)` : 'transparent';
    ctx.shadowBlur = sel ? 18 : pulse;
    const low = box(c, c.lift, c.lift + c.lh, hue, sat, sel ? 62 : 52, 1);
    const top = box(c, c.lift + c.lh, c.lift + c.h, hue, sat, sel ? 48 : 34, 0.72);
    ctx.shadowBlur = 0;
    const all = low.concat(top), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    hits.push({ i: c.i, l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) });
    if (sel || now) {
      const p = P(c.x, c.lift + c.h + 34, c.z);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '600 13px "IBM Plex Sans",sans-serif';
      ctx.fillText(sel ? `Week ${c.w.week_number}: ${c.w.total_km} km` : 'You are here', p[0], p[1] - (sel ? 0 : 6));
    }
  });
  const end = cols.findIndex(c => c.w.week_number === currentNum());
  if (end > 0 && !calm.matches) {
    const f = (t / 500) % end, n = Math.floor(f), m = f - n, a = cols[n], b = cols[n + 1];
    const p = P(a.x + (b.x - a.x) * m, a.h + a.lift + (b.h + b.lift - a.h - a.lift) * m + 12 + Math.sin(m * Math.PI) * 30, a.z + (b.z - a.z) * m);
    ctx.shadowColor = '#fcd34d'; ctx.shadowBlur = 20; ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
}

function renderWeek() {
  const i = hm.weeks.findIndex(w => w.week_number === selected);
  const w = hm.weeks[i];
  const phase = hm.phases.find(p => p.phase_number === w.phase_number);
  const tag = w.is_taper ? 'Taper week' : w.is_cutback ? 'Lighter week' : '';
  R.innerHTML = `
    <div class="x-head">
      <button type="button" data-week="${selected - 1}" ${i === 0 ? 'disabled' : ''} aria-label="Previous week">‹</button>
      <div>
        <h2>Week ${w.week_number}${w.week_number === currentNum() ? ' <em>this week</em>' : ''}</h2>
        <p>${esc(phase ? phase.name : '')}. ${esc(w.total_km)} km, ${esc(w.done_runs)} of ${esc(w.total_runs)} done. ${tag}</p>
      </div>
      <button type="button" data-week="${selected + 1}" ${i === hm.weeks.length - 1 ? 'disabled' : ''} aria-label="Next week">›</button>
    </div>
    <div class="x-meter"><i></i></div>
    <p class="x-cheer" role="status">${cheer(w)}</p>
    <div class="x-runs">${w.runs.map(r => `
      <label class="x-run ${r.run_type === 'tempo' || r.run_type === 'race' ? 'hard' : ''} ${r.is_completed ? 'is-done' : ''}">
        <span class="x-day">${esc(r.day_label)}</span>
        <span class="x-dist"><strong>${esc(r.distance_km)}</strong> km</span>
        <span class="x-text">${esc(r.label)}</span>
        <input type="checkbox" data-run-id="${esc(r.id)}" ${r.is_completed ? 'checked' : ''}>
        <span class="x-btn">${r.is_completed ? 'Finished ✓' : 'Mark as done'}</span>
      </label>`).join('')}
    </div>`;
  const bar = R.querySelector('.x-meter i');
  const to = (w.done_runs / w.total_runs * 100) + '%';
  bar.style.width = lastWidth;
  bar.offsetWidth; // force layout so the width change animates
  bar.style.width = lastWidth = to;
  if (calm.matches || !motionEnabled()) return;
  R.querySelectorAll('.x-dist strong').forEach(el => {
    const goal = Number(el.textContent), start = performance.now();
    const step = t => { const f = Math.min(1, (t - start) / 600); el.textContent = f < 1 ? Math.round(goal * f * 10) / 10 : goal; if (f < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}

let lastWidth = '0%';
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

function cheer(w) {
  const km = hm.weeks.flatMap(x => x.runs).filter(r => r.is_completed).reduce((s, r) => s + Number(r.distance_km), 0);
  const left = w.total_runs - w.done_runs;
  const line = left === 0 ? `Week ${w.week_number} conquered.` : left === 1 ? 'One run left. Finish it.' : w.done_runs ? `${left} to go. Keep pushing.` : 'Your move. Start the first one.';
  return `${line} <b>${Math.round(km * 10) / 10} km banked.</b>`;
}

function burst(el, count) {
  if (calm.matches || !motionEnabled() || !el) return;
  const box = el.getBoundingClientRect();
  for (let n = 0; n < count; n++) {
    const bit = document.createElement('span');
    bit.className = 'x-bit';
    bit.style.left = box.left + box.width / 2 + 'px';
    bit.style.top = box.top + box.height / 2 + 'px';
    bit.style.background = ['#A78BFA', '#CDBFFD', '#FCD34D', '#fff'][n % 4];
    document.body.appendChild(bit);
    const angle = Math.random() * Math.PI * 2, far = 50 + Math.random() * (count > 40 ? 320 : 100);
    bit.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${Math.cos(angle) * far}px,${Math.sin(angle) * far + 90}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }
    ], { duration: 700 + Math.random() * 600, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => bit.remove();
  }
}

function celebrate(id) {
  const w = hm.weeks.find(x => x.week_number === selected);
  const card = R.querySelector(`[data-run-id="${id}"]`)?.closest('.x-run');
  card?.classList.add('pop');
  if (w.done_runs < w.total_runs) return burst(card, 24);
  burst(R.querySelector('h2'), 110);
  R.classList.remove('won');
  R.offsetWidth;
  R.classList.add('won');
}

function renderAll(data) {
  hm = data;
  if (selected === null) selected = currentNum();
  if (window.crUpdate) window.crUpdate({ weeksDone: data.completed_weeks, totalWeeks: data.total_weeks, runs: data.done_runs, totalRuns: data.total_runs });
  renderClimb();
  renderWeek();
  document.getElementById('types-list').innerHTML = data.run_types.filter(t => t.slug !== 'rest').map(t => `
    <div class="x-type ${esc(t.slug)}"><h3>${esc(t.title)}</h3><p>${esc(t.description)}</p></div>`).join('');
}

function pick(e) {
  const btn = e.target.closest('button[data-week]');
  if (!btn) return;
  const from = selected;
  selected = Number(btn.dataset.week);
  if (selected === from) return;
  const scroll = climb.scrollLeft;
  lastWidth = '0%';
  R.classList.remove('won');
  renderClimb();
  climb.scrollLeft = scroll;
  renderWeek();
  if (calm.matches || !motionEnabled()) return;
  const dir = selected > from ? 1 : -1;
  R.querySelector('.x-head h2').animate([{ opacity: 0, transform: `translateX(${dir * 40}px)` }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' });
  R.querySelectorAll('.x-run').forEach((c, i) => c.animate([{ opacity: 0, transform: `translateX(${dir * 70}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
}
climb.addEventListener('click', pick);
// cards tilt toward the pointer
R.addEventListener('pointermove', e => {
  const c = e.target.closest('.x-run');
  if (!c || !motionEnabled() || calm.matches || e.pointerType === 'touch') return;
  const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
  c.style.transform = `perspective(600px) rotateY(${x * 18}deg) rotateX(${-y * 18}deg) translateY(-6px)`;
});
R.addEventListener('pointerout', e => { const c = e.target.closest('.x-run'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
// sections rise into view
const rise = new IntersectionObserver(list => list.forEach(en => {
  if (!en.isIntersecting) return;
  rise.unobserve(en.target);
  if (motionEnabled() && !calm.matches) en.target.animate([{ opacity: 0, transform: 'perspective(900px) translateY(70px) rotateX(8deg)' }, { opacity: 1, transform: 'none' }], { duration: 800, easing: 'cubic-bezier(.2,.8,.2,1)' });
}), { threshold: .12 });
document.querySelectorAll('#chart, #weeks, #types').forEach(s => rise.observe(s));
R.addEventListener('click', pick);

R.addEventListener('change', async e => {
  const t = e.target;
  const id = t.getAttribute('data-run-id');
  if (!id) return;
  t.disabled = true;
  try {
    const done = t.checked;
    renderAll(await toggleHmRun(id, done));
    if (done) celebrate(id);
  } catch (err) {
    t.checked = !t.checked;
    t.disabled = false;
    console.error(err);
    alert('Could not save that run. Check your connection and tap it again.');
  }
});

(async () => {
  try {
    renderAll(await fetchHalfMarathonData());
  } catch (e) {
    console.error(e);
    R.innerHTML = '<p class="hm-error-message">Could not load your plan. Check the Supabase settings, then reload.</p>';
  }
})();
