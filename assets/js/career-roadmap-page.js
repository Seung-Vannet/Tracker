var R = document.getElementById('routebox');
    var fillEl = document.getElementById('fill');
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    var ph = [], curI = 0, globalData = null;

    function escapeHtml(value) {
      return String(value ?? '').replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }

    function renderStages(data) {
      globalData = data;
      R.querySelectorAll('details.ph, .loading-state').forEach(el => el.remove());

      data.stages.forEach(function (p, i) {
        var locked = p.locked, done = p.done, now = p.now;
        var badge = done ? 'Complete' : (now ? 'Growing now' : (locked ? 'Not yet' : 'Ready'));
        var stageDescriptions = ['Start with the fundamentals and build confidence one small concept at a time.', 'Turn the first foundations into useful habits and working projects.', 'Grow your range through deeper systems, data, and applied work.', 'Bring the whole tree to life with production impact and a lasting body of work.'];
        var h = '<details class="ph' +
          (locked ? ' locked' : '') + (done ? ' done' : '') + (now ? ' now' : '') + (i === data.stages.length - 1 ? ' final-stage' : '') +
          '" data-n="' + i + '" id="p' + i + '">' +
          '<summary>' +
          '<div class="stage-top"><h3>' + escapeHtml(p.title) + '</h3><span class="stage-badge">' + badge + '</span></div>' +
          '<span class="info"><em>' + escapeHtml(p.subtitle) + '</em> · ' + escapeHtml(stageDescriptions[i] || p.goal) + '</span>' +
          (locked ? '<span class="lockmsg">Locked. Finish "' + escapeHtml(i ? data.stages[i - 1].title : '') + '" to unlock.</span>' : '') +
          '</summary><div class="body">';
        var learnItems = p.learn || [];
        var buildItems = p.build || [];
        var expectedItems = p.checkpoints || [];
        var stepCount = Math.max(learnItems.length, buildItems.length, expectedItems.length);
        var doneCount = expectedItems.filter(function (item) { return Boolean(item.is_done); }).length;

        if (stepCount) {
          h += '<div class="checkpoint-container">';
          h += '<div class="chk-box-head"><h4>Stage steps</h4><span class="chk-count">' + doneCount + ' of ' + expectedItems.length + ' done</span></div>';
          h += '<div class="chk">';
          for (var stepIndex = 0; stepIndex < stepCount; stepIndex++) {
            var learnItem = learnItems[stepIndex];
            var buildItem = buildItems[stepIndex];
            var expectedItem = expectedItems[stepIndex];
            var completionItem = expectedItem || buildItem || learnItem;
            var isChecked = Boolean(completionItem && completionItem.is_done);
            h += '<article class="roadmap-step' + (isChecked ? ' is-done' : '') + '">';
            h += '<label class="roadmap-step-check"><input type="checkbox" data-id="' + escapeHtml(completionItem.id) + '"' + (isChecked ? ' checked' : '') +
              (locked ? ' disabled' : '') + '><span class="roadmap-step-title">Step ' + (stepIndex + 1) + '</span></label>';
            h += '<div class="roadmap-step-flow"><p class="checkpoint-description"><span>' + escapeHtml((expectedItem || buildItem || learnItem).content) + '</span></p>';
            if (learnItem && expectedItem !== learnItem) h += '<p><b>Learn</b><span>' + escapeHtml(learnItem.content) + '</span></p>';
            if (buildItem) h += '<p><b>Do</b><span>' + escapeHtml(buildItem.content) + '</span></p>';
            if (expectedItem) h += '<p><b>Expected</b><span>' + escapeHtml(expectedItem.content) + '</span></p>';
            h += '</div></article>';
          }
          h += '</div>';
          h += '</div>';
        }
        R.insertAdjacentHTML('beforeend', h + '</div></details>');
      });

      ph = [].slice.call(R.querySelectorAll('details.ph'));

      ph.forEach(function (d) {
        d.addEventListener('toggle', function () { fill(); });
        d.querySelector('summary').addEventListener('click', function (e) {
          if (d.classList.contains('locked')) {
            e.preventDefault();
          }
        });
      });

      curI = data.stages.findIndex(s => s.now);
      if (curI < 0) curI = data.stages.length - 1;
      if (ph[curI]) ph[curI].open = true;

      updateMeter(data);
      fill();
    }

    function updateMeter(data) {
      document.getElementById('pct').textContent = data.percent + '%';
      document.getElementById('cnt').textContent = data.done_checkpoints + ' / ' + data.total_checkpoints;
      document.getElementById('hero-stage').textContent = 'Stage ' + (data.current_stage.order + 1) + ': ' + data.current_stage.subtitle;
      var seg = document.getElementById('segments');
      seg.innerHTML = '';
      for (var n = 0; n < data.total_checkpoints; n++) { var block = document.createElement('i'); if (n < data.done_checkpoints) block.className = 'complete'; seg.appendChild(block); }
      document.querySelectorAll('.scene-point').forEach(function (point, i) { point.classList.toggle('active', i === curI); point.classList.toggle('complete', i < curI); });
      var next = data.stages[Math.min(curI + 1, data.stages.length - 1)];
      document.getElementById('next-stage').href = '#p' + Math.min(curI + 1, data.stages.length - 1);
      document.getElementById('next-stage').querySelector('span').textContent = next ? ' ' + next.title + ' ↗' : ' Complete ✓';
      document.getElementById('barfill').style.width = data.percent + '%';
      var cs = data.current_stage;
      document.getElementById('rm-status').textContent = 'Stage ' + (cs.order + 1) + ': ' + cs.subtitle;
    }

    function fill() {
      if (!ph.length) return;
      var ys = ph.map(d => d.offsetTop + 24);
      var end = R.offsetHeight - 24;
      var h;
      if (curI < 0) {
        h = end;
      } else {
        var c = ph[curI].querySelectorAll('.chk input');
        var t = 0;[].forEach.call(c, x => { if (x.checked) t++; });
        var nxt = ph[curI + 1] ? ys[curI + 1] : end;
        h = ys[curI] + (nxt - ys[curI]) * (c.length ? t / c.length : 0);
      }
      fillEl.style.height = Math.max(0, h - 24) + 'px';
    }

    // Checkbox interaction — PATCH Supabase, then re-render
    R.addEventListener('change', async function (e) {
      var t = e.target, id = t.getAttribute('data-id');
      if (!id) return;
      var stageIdx = +t.closest('details.ph').getAttribute('data-n');

      let data;
      try {
        data = await toggleRoadmapItem(id, t.checked);
      } catch (err) {
        t.checked = !t.checked;
        return;
      }

      var wasStageNow = stageIdx === curI;
      renderStages(data);

      if (wasStageNow && data.stages[stageIdx] && data.stages[stageIdx].done && ph[stageIdx + 1]) {
        setTimeout(function () {
          ph[stageIdx].open = false;
          ph[stageIdx + 1].open = true;
          ph[stageIdx + 1].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
        }, 300);
      }
    });

    // Initial load
    async function loadRoadmap() {
      try {
        const data = await fetchRoadmapData();
        renderStages(data);
      } catch (e) {
        const msg = e.message === 'SUPABASE_NOT_CONFIGURED'
          ? 'Setup needed: add your Supabase URL & key in supabase-config.js.'
          : 'Could not load roadmap data.';
        var error = document.createElement('p');
        error.className = 'loading-state';
        error.setAttribute('role', 'status');
        error.textContent = msg;
        document.getElementById('routebox').appendChild(error);
      }
    }

    loadRoadmap();
    window.addEventListener('resize', () => fill());
    window.addEventListener('load', () => fill());
