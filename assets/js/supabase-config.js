// ============================================================================
// Supabase Configuration & Client Helpers (100% static, GitHub Pages ready)
// ============================================================================
// 1. Create a free project at https://supabase.com
// 2. Run database/supabase.sql in the Supabase SQL Editor
// 3. Paste your Project URL and anon public key below:

const SUPABASE_URL = 'https://eddaprevjzykrbjhfcua.supabase.co';      // e.g. https://abcdefgh.supabase.co
const SUPABASE_ANON_KEY = 'sb_publishable_Bu8yY3dBzV94zT3xpxjHVA_jfs4TJQL'; // Project Settings -> API -> anon public

function isSupabaseConfigured() {
  return (
    SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes('YOUR_SUPABASE_URL') &&
    !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY')
  );
}

async function sbFetch(path, options = {}) {
  if (!isSupabaseConfigured()) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }
  const baseUrl = SUPABASE_URL.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const url = `${baseUrl}/rest/v1/${path}`;
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase ${res.status}: ${errText}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

// ── Career Roadmap ──────────────────────────────────────────────────────────

async function fetchRoadmapData() {
  const [stages, items] = await Promise.all([
    sbFetch('roadmap_stages?order=stage_order.asc'),
    sbFetch('roadmap_items?order=stage_id.asc,sort_order.asc'),
  ]);

  const byStage = {};
  for (const s of stages) {
    byStage[s.id] = { ...s, learn: [], build: [], checkpoints: [] };
  }
  const kindMap = { learn: 'learn', build: 'build', checkpoint: 'checkpoints' };
  for (const it of items) {
    if (byStage[it.stage_id]) {
      byStage[it.stage_id][kindMap[it.kind]].push(it);
    }
  }

  const stageList = Object.values(byStage).sort((a, b) => a.stage_order - b.stage_order);

  let prevDone = true;
  let curIdx = -1;
  stageList.forEach((s, i) => {
    const chk = s.checkpoints;
    const done = chk.length > 0 && chk.every(c => Boolean(c.is_done));
    const locked = !prevDone;
    s.locked = locked;
    s.done = done && !locked;
    s.now = !locked && !done && curIdx < 0;
    if (s.now) curIdx = i;
    prevDone = prevDone && done;
  });

  const allChk = stageList.flatMap(s => s.checkpoints);
  const total = allChk.length;
  const doneCnt = allChk.filter(c => Boolean(c.is_done)).length;
  const current = stageList.find(s => s.now) || stageList[stageList.length - 1];
  const chkInStage = current ? current.checkpoints : [];

  return {
    stages: stageList,
    total_checkpoints: total,
    done_checkpoints: doneCnt,
    percent: total ? Math.round((doneCnt / total) * 100) : 0,
    current_stage: current
      ? {
        order: current.stage_order,
        title: current.title,
        subtitle: current.subtitle,
        stage_done: chkInStage.filter(c => Boolean(c.is_done)).length,
        stage_total: chkInStage.length,
      }
      : { order: 0, title: '', subtitle: '', stage_done: 0, stage_total: 0 },
  };
}

async function toggleRoadmapItem(itemId, isDone) {
  await sbFetch(`roadmap_items?id=eq.${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      is_done: isDone ? 1 : 0,
      done_at: isDone ? new Date().toISOString() : null,
    }),
  });
  return fetchRoadmapData();
}

// ── Workout ─────────────────────────────────────────────────────────────────

function localDateISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeSubscription(settingsMap) {
  const paidStr = (settingsMap.gym_sub_paid_date || '').trim();
  const months = parseInt(settingsMap.gym_sub_months || '0', 10);
  if (!paidStr || !months || months <= 0) {
    return null;
  }
  const paid = new Date(`${paidStr}T00:00:00`);
  const expires = new Date(paid);
  expires.setMonth(expires.getMonth() + months);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dayMs = 1000 * 60 * 60 * 24;
  const daysPassed = Math.max(0, Math.floor((today - paid) / dayMs));
  const daysLeft = Math.max(0, Math.ceil((expires - today) / dayMs));

  return {
    paid_date: paidStr,
    expires_at: localDateISO(expires),
    days_passed: daysPassed,
    days_left: daysLeft,
  };
}

async function fetchWorkoutData(forDate = localDateISO()) {
  const dt = new Date(`${forDate}T00:00:00`);
  const dowSun0 = dt.getDay(); // 0=Sun..6=Sat
  const weekStart = new Date(dt);
  weekStart.setDate(dt.getDate() - dowSun0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const [days, exercises, logs, sessions, settingsRows] = await Promise.all([
    sbFetch('workout_days?order=day_of_week.asc'),
    sbFetch('workout_exercises?order=day_id.asc,sort_order.asc'),
    sbFetch(`workout_exercise_logs?log_date=eq.${forDate}`),
    sbFetch(
      `workout_sessions?session_date=gte.${localDateISO(weekStart)}&session_date=lte.${localDateISO(weekEnd)}&order=session_date.asc`
    ),
    sbFetch('workout_settings'),
  ]);

  const logMap = {};
  for (const lg of logs) logMap[lg.exercise_id] = lg;

  const schedule = days.map(wd => {
    const dayExs = exercises
      .filter(e => e.day_id === wd.id)
      .map(e => {
        const lg = logMap[e.id];
        return {
          ...e,
          is_done: lg ? lg.is_done : 0,
          done_at: lg ? lg.done_at : null,
        };
      });
    return { ...wd, exercises: dayExs };
  });

  const todayCard = schedule.find(s => s.day_of_week === dowSun0) || null;
  const todayExs = todayCard ? todayCard.exercises : [];
  const doneCount = todayExs.filter(e => Boolean(e.is_done)).length;
  const totalCount = todayExs.length;

  const settings = {};
  for (const r of settingsRows) settings[r.key] = r.value;

  const weekTotalMs = sessions.reduce((sum, s) => sum + (s.duration_ms || 0), 0);

  return {
    date: forDate,
    schedule,
    today_day: todayCard,
    done_count: doneCount,
    total_count: totalCount,
    sessions,
    week_total_ms: weekTotalMs,
    subscription: computeSubscription(settings),
    settings,
  };
}

async function logWorkoutExercise(exerciseId, logDate, isDone) {
  await sbFetch('workout_exercise_logs?on_conflict=exercise_id,log_date', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      exercise_id: Number(exerciseId),
      log_date: logDate,
      is_done: isDone ? 1 : 0,
      done_at: isDone ? new Date().toISOString() : null,
    }),
  });
}

async function createWorkoutSession(session) {
  return sbFetch('workout_sessions', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(session),
  });
}

// ── Half Marathon Roadmap ───────────────────────────────────────────────────

async function fetchHalfMarathonData() {
  const [phases, weeks, runs, runTypes, rules] = await Promise.all([
    sbFetch('hm_phases?order=phase_number.asc'),
    sbFetch('hm_weeks?order=week_number.asc'),
    sbFetch('hm_runs?order=week_id.asc,sort_order.asc'),
    sbFetch('hm_run_types?order=sort_order.asc'),
    sbFetch('hm_rules?order=sort_order.asc'),
  ]);

  const runsByWeek = {};
  for (const r of runs) {
    if (!runsByWeek[r.week_id]) runsByWeek[r.week_id] = [];
    runsByWeek[r.week_id].push(r);
  }

  const enrichedWeeks = weeks.map(w => {
    const wRuns = runsByWeek[w.id] || [];
    const doneRuns = wRuns.filter(r => Boolean(r.is_completed)).length;
    const isCompleted = wRuns.length > 0 && doneRuns === wRuns.length;
    const longRun = wRuns.find(r => r.run_type === 'long' || r.run_type === 'race');
    return {
      ...w,
      runs: wRuns,
      done_runs: doneRuns,
      total_runs: wRuns.length,
      is_completed: isCompleted,
      long_km: longRun ? Number(longRun.distance_km) : 0,
    };
  });

  const totalWeeks = enrichedWeeks.length;
  const completedWeeks = enrichedWeeks.filter(w => w.is_completed).length;
  const percent = totalWeeks ? Math.round((completedWeeks / totalWeeks) * 100) : 0;

  const totalRuns = runs.length;
  const doneRuns = runs.filter(r => Boolean(r.is_completed)).length;

  const currentWeek = enrichedWeeks.find(w => !w.is_completed) || enrichedWeeks[enrichedWeeks.length - 1] || null;
  const currentPhaseNum = currentWeek ? currentWeek.phase_number : 1;
  const currentPhase = phases.find(p => p.phase_number === currentPhaseNum) || phases[0] || null;

  return {
    goal: 'Half Marathon (21.1km)',
    total_weeks: totalWeeks,
    completed_weeks: completedWeeks,
    percent,
    total_runs: totalRuns,
    done_runs: doneRuns,
    current_phase: currentPhase,
    current_week: currentWeek,
    phases,
    weeks: enrichedWeeks,
    run_types: runTypes,
    rules,
  };
}

async function toggleHmRun(runId, isCompleted) {
  await sbFetch(`hm_runs?id=eq.${runId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      is_completed: isCompleted ? 1 : 0,
      completed_at: isCompleted ? new Date().toISOString() : null,
    }),
  });
  return fetchHalfMarathonData();
}

// ── Dashboard ───────────────────────────────────────────────────────────────

async function fetchDashboardData() {
  const [trackers, rm, wo, hm] = await Promise.all([
    sbFetch('trackers?is_active=eq.1&order=sort_order.asc'),
    fetchRoadmapData(),
    fetchWorkoutData(),
    fetchHalfMarathonData().catch(() => null),
  ]);

  return {
    trackers,
    career_roadmap: {
      total_checkpoints: rm.total_checkpoints,
      done_checkpoints: rm.done_checkpoints,
      percent: rm.percent,
      current_stage: rm.current_stage,
    },
    workout: {
      today_date: wo.date,
      today_day: wo.today_day,
      done_count: wo.done_count,
      total_count: wo.total_count,
      week_total_ms: wo.week_total_ms,
      subscription: wo.subscription,
    },
    half_marathon: hm
      ? {
          percent: hm.percent,
          completed_weeks: hm.completed_weeks,
          total_weeks: hm.total_weeks,
          done_runs: hm.done_runs,
          total_runs: hm.total_runs,
          current_phase: hm.current_phase,
          current_week: hm.current_week,
        }
      : null,
  };
}

// ── Subscriptions & Token Timers ─────────────────────────────────────────────

async function fetchSubsState() {
  const rows = await sbFetch('subs_state?id=eq.default');
  if (!rows || !rows.length) return { subs: [], accts: [] };
  return {
    subs: Array.isArray(rows[0].subs) ? rows[0].subs : [],
    accts: Array.isArray(rows[0].accts) ? rows[0].accts : [],
  };
}

async function saveSubsState(subs, accts) {
  await sbFetch('subs_state?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: 'default',
      subs: subs || [],
      accts: accts || [],
      updated_at: new Date().toISOString(),
    }),
  });
}
