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
const fillEl = document.getElementById('fill');
let weekEls = [];
let openWeekNum = null;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function renderChart(weeks) {
  const bars = document.getElementById('hm-bars');
  const labels = document.getElementById('hm-bar-labels');
  const targetLine = bars.querySelector('.hm-target-line');
  bars.innerHTML = '';
  if (targetLine) bars.appendChild(targetLine);

  const maxKm = 21.1;
  bars.insertAdjacentHTML('beforeend', weeks.map(w => {
    const pct = Math.min(100, Math.round((w.long_km / maxKm) * 100));
    const cls = [
      'hm-bar-col',
      w.is_completed ? 'done' : '',
      w.week_number === 20 ? 'race' : ''
    ].filter(Boolean).join(' ');
    return `
      <div class="${cls}" title="Week ${escapeHtml(w.week_number)}: ${escapeHtml(w.long_km)} km">
        <span class="hm-bar-val">${escapeHtml(w.long_km)}</span>
        <div class="hm-bar-fill" data-height="${pct}"></div>
      </div>`;
  }).join(''));
  bars.querySelectorAll('[data-height]').forEach(fill => { fill.style.height = fill.dataset.height + '%'; });

  labels.innerHTML = weeks.map(w => `<span>${escapeHtml(w.week_number)}</span>`).join('');
}

function renderWeeks(data) {
  R.querySelectorAll('details.ph').forEach(el => el.remove());

  const phaseByNum = {};
  data.phases.forEach(p => { phaseByNum[p.phase_number] = p; });

  const activeWeekNum = data.current_week ? data.current_week.week_number : 1;
  if (openWeekNum === null) openWeekNum = activeWeekNum;

  data.weeks.forEach(w => {
    const p = phaseByNum[w.phase_number];
    const isNow = w.week_number === activeWeekNum && !w.is_completed;
    let badges = '';
    if (w.is_cutback) badges += '<span class="hm-badge">Cut-back week</span>';
    if (w.is_taper)  badges += '<span class="hm-badge taper">Taper</span>';

    const runsHtml = w.runs.map(r => `
      <label class="hm-run-label ${r.is_completed ? 'is-done' : ''}">
        <span class="hm-run-left">
          <input type="checkbox" data-run-id="${escapeHtml(r.id)}" ${r.is_completed ? 'checked' : ''}>
          <span class="hm-run-day">${escapeHtml(r.day_label)}</span>
          <span class="hm-run-text">${escapeHtml(r.label)}</span>
        </span>
        <span class="hm-run-km">${escapeHtml(r.distance_km)} km</span>
      </label>
    `).join('');

    const html = `
      <details class="ph ${w.is_completed ? 'done' : ''} ${isNow ? 'now' : ''}" data-n="${w.week_number}" id="w${w.week_number}" ${openWeekNum === w.week_number ? 'open' : ''}>
        <summary>
          <h3>Week ${w.week_number}${badges}</h3>
          <span class="info"><em>${escapeHtml(p ? p.name : 'Phase ' + w.phase_number)}</em> · ${escapeHtml(w.total_km)} km total · ${escapeHtml(w.done_runs)}/${escapeHtml(w.total_runs)} runs done</span>
        </summary>
        <div class="body">
          <h4>Runs</h4>
          <div class="chk">${runsHtml}</div>
        </div>
      </details>`;
    R.insertAdjacentHTML('beforeend', html);
  });

  weekEls = [].slice.call(R.querySelectorAll('details.ph'));
  weekEls.forEach(d => {
    d.addEventListener('toggle', () => {
      if (d.open) openWeekNum = Number(d.getAttribute('data-n'));
      updateTimelineFill();
    });
  });

  updateTimelineFill();
}

function updateWeeks(data) {
  const phaseByNum = {};
  data.phases.forEach(p => { phaseByNum[p.phase_number] = p; });
  const activeWeekNum = data.current_week ? data.current_week.week_number : 1;

  data.weeks.forEach(w => {
    const card = R.querySelector(`#w${w.week_number}`);
    if (!card) return;
    const phase = phaseByNum[w.phase_number];
    const isNow = w.week_number === activeWeekNum && !w.is_completed;
    card.classList.toggle('done', w.is_completed);
    card.classList.toggle('now', isNow);

    const info = card.querySelector('.info');
    info.innerHTML = `<em>${escapeHtml(phase ? phase.name : 'Phase ' + w.phase_number)}</em> · ${escapeHtml(w.total_km)} km total · ${escapeHtml(w.done_runs)}/${escapeHtml(w.total_runs)} runs done`;

    w.runs.forEach(run => {
      const checkbox = card.querySelector(`[data-run-id="${run.id}"]`);
      if (!checkbox) return;
      checkbox.checked = run.is_completed;
      checkbox.closest('.hm-run-label')?.classList.toggle('is-done', run.is_completed);
    });
  });

  updateTimelineFill();
}

function updateTimelineFill() {
  if (!weekEls.length) return;
  const ys = weekEls.map(d => d.offsetTop + 24);
  const end = R.offsetHeight - 20;
  let lastDoneIdx = -1;
  weekEls.forEach((d, i) => {
    if (d.classList.contains('done')) lastDoneIdx = i;
  });
  const activeIdx = weekEls.findIndex(d => d.classList.contains('now'));
  let h = ys[0];
  if (activeIdx >= 0) {
    h = ys[activeIdx];
  } else if (lastDoneIdx >= 0) {
    h = lastDoneIdx === weekEls.length - 1 ? end : ys[lastDoneIdx];
  }
  fillEl.style.height = h + 'px';
}

function renderRunTypes(runTypes) {
  const el = document.getElementById('types-list');
  el.innerHTML = runTypes.map(rt => `
    <article class="hm-type-card">
      <div class="hm-type-heading">
        <h3>${escapeHtml(rt.title)}</h3>
      </div>
      <div class="body"><p>${escapeHtml(rt.description)}</p></div>
    </article>
  `).join('');
}

function updateHeaderStats(data) {
  if (window.crUpdate) {
    window.crUpdate({
      weeksDone: data.completed_weeks,
      totalWeeks: data.total_weeks,
      runs: data.done_runs,
      totalRuns: data.total_runs
    });
  }
}

function renderAll(data) {
  updateHeaderStats(data);
  renderChart(data.weeks);
  renderWeeks(data);
  renderRunTypes(data.run_types);
}

R.addEventListener('change', async function(e) {
  const t = e.target;
  const runId = t.getAttribute('data-run-id');
  if (!runId) return;

  const weekEl = t.closest('details.ph');
  if (weekEl) openWeekNum = Number(weekEl.getAttribute('data-n'));

  if (t.checked) {
    t.closest('label')?.classList.add('pop');
    setTimeout(() => t.closest('label')?.classList.remove('pop'), 450);
  }

  try {
    const data = await toggleHmRun(runId, t.checked);
    updateHeaderStats(data);
    renderChart(data.weeks);
    updateWeeks(data);
  } catch (err) {
    t.checked = !t.checked;
    console.error(err);
  }
});

async function loadHalfMarathon() {
  try {
    const data = await fetchHalfMarathonData();
    renderAll(data);
  } catch (e) {
    const msg = e.message === 'SUPABASE_NOT_CONFIGURED'
      ? 'Setup needed: add your Supabase URL & key in supabase-config.js.'
      : 'Could not load Half Marathon roadmap. Make sure you ran database/supabase-hm.sql in Supabase.';
    R.insertAdjacentHTML('beforeend', `<p class="hm-error-message">${msg}</p>`);
  }
}

loadHalfMarathon();
window.addEventListener('resize', updateTimelineFill);
window.addEventListener('load', updateTimelineFill);
