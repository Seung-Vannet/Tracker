(() => {
  const by = (selector) => document.querySelector(selector);
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const setText = (selector, value) => { const el = by(selector); if (el) el.textContent = value; };
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dateParts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()).replace(',', ' ·');
  setText('[data-hub-date]', dateParts);

  function renderCareer(career = {}) {
    const done = Math.max(0, Number(career.done_checkpoints ?? 0));
    const total = Math.max(1, Number(career.total_checkpoints ?? 23));
    const pct = Math.min(100, Math.round(done / total * 100));
    setText('[data-career-percent]', `${pct}%`);
    setText('[data-career-count]', `${done} / ${total}`);
    setText('[data-career-stage]', `Stage ${Number(career.current_stage?.order ?? 0) + 1}: ${career.current_stage?.title || 'Learn by hand and apply'}`);
    const bar = by('[data-career-fill]');
    if (bar) bar.style.width = `${Math.max(pct, 100 / total)}%`;
    const visualStage = pct >= 85 ? 4 : pct >= 50 ? 3 : pct >= 25 ? 2 : 1;
    all('[data-tree-stage]').forEach((plant) => {
      const n = Number(plant.dataset.treeStage);
      plant.classList.toggle('is-reached', n < visualStage);
      plant.classList.toggle('is-current', n === visualStage);
      plant.classList.toggle('is-locked', n > visualStage);
    });
  }

  function renderWorkout(workout = {}) {
    const today = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Phnom_Penh', weekday: 'long' }).format(new Date());
    const dayIndex = dayNames.indexOf(today);
    all('[data-workout-days] .day').forEach((dot, i) => dot.classList.toggle('on', (i + 1) % 7 === dayIndex));
    const day = workout.today_day;
    if (!day) {
      setText('[data-workout-title]', `${today} — Recovery`);
      setText('[data-workout-meta]', 'Rest day');
      setText('[data-workout-count]', '0/0');
      setText('[data-workout-done]', '0/0');
      setText('[data-workout-exercises]', '0');
      const list = by('[data-exercise-list]');
      if (list) list.innerHTML = '<div class="row row-compact"><u></u>Rest day<em>Recovery</em></div>';
      const ring = by('[data-workout-ring]');
      if (ring) ring.setAttribute('stroke-dasharray', '0 176');
      return;
    }
    const exercises = Array.isArray(day.exercises) ? day.exercises : [];
    const done = Number(workout.done_count) || 0;
    const total = Number(workout.total_count) || exercises.length;
    const title = day.title || `${today} — Workout`;
    const time = day.time_label || day.meta || '';
    const summary = total ? `${time}${time ? ' · ' : ''}${done}/${total} done` : (time || 'Rest day');
    setText('[data-workout-title]', title);
    setText('[data-workout-meta]', summary);
    setText('[data-workout-count]', `${done}/${total}`);
    setText('[data-workout-done]', `${done}/${total}`);
    setText('[data-workout-exercises]', String(exercises.length));
    const ring = by('[data-workout-ring]');
    if (ring) ring.setAttribute('stroke-dasharray', `${total ? 176 * done / total : 0} 176`);
    const list = by('[data-exercise-list]');
    if (list) {
      list.replaceChildren();
      if (!exercises.length) {
        const rest = document.createElement('div'); rest.className = 'row row-compact';
        rest.innerHTML = '<u></u>Run day<em>Half Marathon</em>'; list.append(rest);
      } else exercises.slice(0, 5).forEach((exercise) => {
        const row = document.createElement('div'); row.className = 'row row-compact';
        if (exercise.is_done) row.classList.add('done');
        const marker = document.createElement('u');
        const name = document.createElement('span'); name.textContent = exercise.name || 'Exercise';
        const target = document.createElement('em'); target.textContent = exercise.sets_reps || '';
        row.append(marker, name, target); list.append(row);
      });
    }
    const sub = workout.subscription;
    const gym = by('[data-gym-sub]');
    if (gym) {
      gym.replaceChildren();
      if (sub?.days_left > 0) gym.textContent = `Gym subscription · ${sub.days_left} days left`;
      else {
        gym.textContent = 'No gym subscription';
      }
    }
  }

  const routePath = 'M14 128 C 60 50, 120 52, 168 100 S 250 124, 300 48';
  function renderRunning(running = {}) {
    const total = Math.max(1, Number(running.total_weeks) || 20);
    const week = Math.max(1, Math.min(Number(running.current_week?.week_number) || 1, total));
    const progress = week / total;
    setText('[data-run-percent]', `${Math.round(progress * 100)}%`);
    setText('[data-run-weeks]', `${week} / ${total}`);
    setText('[data-run-phase]', running.current_phase?.name || 'Phase 1: Habit Mode');
    const fill = by('[data-run-fill]');
    if (fill) fill.style.width = `${Math.max(progress * 100, 100 / total)}%`;
    setText('[data-run-week-start]', `wk ${week}`);
    setText('[data-run-week-mid]', `wk ${Math.ceil(total / 2)}`);
    setText('[data-run-week-end]', `wk ${total}`);
    const runner = by('[data-route-runner]');
    const done = by('[data-route-done]');
    if (runner && done) {
      const length = done.getTotalLength();
      done.style.strokeDasharray = `${length * progress} ${length}`;
      const point = done.getPointAtLength(length * progress);
      runner.setAttribute('cx', point.x);
      runner.setAttribute('cy', point.y);
      done.ownerSVGElement.querySelectorAll('[data-route-mile]').forEach((marker) => {
        const milestone = Number(marker.getAttribute('data-route-mile'));
        const milestonePoint = done.getPointAtLength(length * Math.min(milestone / total, 1));
        marker.setAttribute('cx', milestonePoint.x);
        marker.setAttribute('cy', milestonePoint.y);
        const label = done.ownerSVGElement.querySelector(`[data-route-label="${milestone}"]`);
        if (label) {
          label.setAttribute('x', milestonePoint.x);
          label.setAttribute('y', milestonePoint.y + (milestone === 10 ? -16 : 24));
        }
      });
    }
  }

  async function renderBilling() {
    let saved = { subs: [], accts: [] };
    if (typeof fetchSubsState === 'function') {
      try { saved = await fetchSubsState(); } catch (_) {}
    }
    const subscriptions = Array.isArray(saved.subs) ? saved.subs : [];
    const accounts = Array.isArray(saved.accts) ? saved.accts : [];
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const active = subscriptions.filter((item) => {
      const renew = item.renewDate || item.end;
      if (!renew) return true;
      const date = new Date(`${renew}T00:00:00`);
      return !Number.isNaN(date.getTime()) && date >= now;
    });
    const waiting = accounts.filter((item) => Number(item.end) > Date.now()).length;
    const monthly = active.reduce((sum, item) => {
      const price = Number(item.price) || 0;
      return sum + (item.cycle === 'annual' ? price / 12 : item.cycle === 'weekly' ? price * 52 / 12 : price);
    }, 0);
    setText('[data-sub-active]', String(active.length));
    setText('[data-sub-waiting]', String(waiting));
    setText('[data-token-count]', String(waiting));
    setText('[data-sub-total]', `$${monthly.toFixed(2)}`);
    const arc = by('[data-token-arc]');
    if (arc) arc.setAttribute('stroke-dasharray', `${Math.min(waiting / 10, 1) * 346} 346`);
    const cta = by('[data-sub-cta]');
    if (cta) cta.textContent = active.length ? '+ Add subscription' : '+ Add first subscription';
    const rows = by('[data-sub-list]');
    if (rows) {
      rows.replaceChildren();
      const upcoming = active.slice(0, 2);
      if (!upcoming.length) {
        const row = document.createElement('div'); row.className = 'row';
        row.innerHTML = '<u></u>No subscriptions yet<em>—</em>'; rows.append(row);
      } else upcoming.forEach((item) => {
        const row = document.createElement('div'); row.className = 'row';
        const dot = document.createElement('u');
        const name = document.createElement('span'); name.textContent = item.name || item.title || 'Subscription';
        const renew = document.createElement('em'); renew.textContent = item.renewDate || item.end || 'No date';
        row.append(dot, name, renew); rows.append(row);
      });
    }
    const renewDays = new Set(active.map((item) => item.renewDate || item.end).filter(Boolean)
      .filter((date) => date.slice(0, 7) === new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit' }).format(new Date()))
      .map((date) => Number(date.slice(8, 10))));
    const monthDays = by('[data-calendar-dots]');
    if (monthDays) {
      monthDays.replaceChildren();
      for (let day = 1; day <= 30; day++) {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', String(26 + ((day - 1) % 10) * 26));
        circle.setAttribute('cy', String(148 + Math.floor((day - 1) / 10) * 22));
        circle.setAttribute('r', renewDays.has(day) ? '5' : '4');
        if (renewDays.has(day)) { circle.setAttribute('fill', '#F5C451'); circle.setAttribute('stroke', '#F5C451'); }
        else circle.setAttribute('fill', 'none');
        monthDays.append(circle);
      }
    }
    setText('[data-renewal-note]', renewDays.size ? `${renewDays.size} renewal${renewDays.size === 1 ? '' : 's'} this month` : 'Nothing renews this month');
  }

  renderCareer();
  renderWorkout();
  renderRunning();
  renderBilling();
  window.addEventListener('pageshow', renderBilling);
  window.addEventListener('storage', (event) => {
    if (event.key === 'tracker-subs-tokens' || event.key === null) renderBilling();
  });

  if (typeof fetchDashboardData === 'function') {
    fetchDashboardData().then((data) => {
      renderCareer(data.career_roadmap || {});
      renderWorkout(data.workout || {});
      renderRunning(data.half_marathon || {});
    }).catch(() => {});
  }
})();
