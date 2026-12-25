/* Billing page: Supabase-backed subscriptions and provider timer rows. */
const PROVIDERS = [
  { id: 'claude', name: 'Claude', duration: 5 * 60 * 60 * 1000, label: '5 hours' },
  { id: 'codex', name: 'Codex', duration: 24 * 60 * 60 * 1000, label: '24 hours' },
  { id: 'antigravity', name: 'Antigravity', duration: 7 * 24 * 60 * 60 * 1000, label: '7 days' },
];
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const page = $('#billingPage');
const message = $('#billingMessage');
const state = { subs: [], accts: [], tab: 'claude' };
const ui = { addAccount: false, addSubscription: false, custom: null };
let isSaving = false;
let isAnimatingRemoval = false;
let isLoaded = false;
let isSwitchingProvider = false;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function provider(id) { return PROVIDERS.find(p => p.id === id) || PROVIDERS[0]; }
function accountTime(account) {
  if (!account.end) return 0;
  const n = Number(account.end);
  return Number.isFinite(n) ? n : (Date.parse(account.end) || 0);
}
function isWaiting(account, now = Date.now()) { return accountTime(account) > now; }
function dateAtLocalMidnight(value) {
  if (!value) return new Date(NaN);
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function daysRemaining(sub) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.ceil((dateAtLocalMidnight(sub.end).getTime() - today.getTime()) / 86400000);
}
function formatDate(value) {
  return dateAtLocalMidnight(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
function formatDuration(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds % 86400 / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  const remainder = seconds % 60;
  return `${days ? `${days}d ` : ''}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}
function formatBackAt(timestamp) {
  return new Date(timestamp).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}
function uid() { return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`; }
function say(text, type = 'error') {
  message.textContent = text;
  message.classList.toggle('success', type === 'success');
  message.hidden = !text;
}
function clearMessage() { say(''); }
function cloneState() { return { subs: structuredClone(state.subs), accts: structuredClone(state.accts), tab: state.tab }; }
function updateWithoutReplay(elements, update) {
  elements.forEach(element => { if (element) element.dataset.motionIgnore = 'true'; });
  update();
}
function settleBillingMotion() {
  const hosts = [
    $('#tokenSummary'), $('#accountList'), $('#accountFormHost'),
    $('#subscriptionSummary'), $('#subscriptionList'), $('#subscriptionFormHost'),
  ].filter(Boolean);
  setTimeout(() => hosts.forEach(element => { element.dataset.motionIgnore = 'true'; }), 700);
}
function collapseCustom(key) {
  const shell = $$('.custom-expand').find(el => el.dataset.key === key);
  if (!shell) return;
  shell.classList.remove('open');
  setTimeout(() => { if (!shell.classList.contains('open')) $('.custom-expand-inner', shell).innerHTML = ''; }, 380);
}
async function animateRemoval(element, save) {
  if (!element || isAnimatingRemoval) return false;
  isAnimatingRemoval = true;
  const height = element.scrollHeight;
  element.style.maxHeight = `${height}px`;
  element.style.overflow = 'hidden';
  requestAnimationFrame(() => element.classList.add('is-removing'));
  await new Promise(resolve => setTimeout(resolve, 340));
  const saved = await save();
  if (!saved) {
    element.classList.remove('is-removing');
    element.style.maxHeight = '';
    element.style.overflow = '';
  }
  isAnimatingRemoval = false;
  return saved;
}
function setExpandable(host, content, open) {
  const inner = $('.billing-expand-inner', host);
  const token = String((Number(host.dataset.motionToken) || 0) + 1);
  host.dataset.motionToken = token;
  if (open) {
    inner.innerHTML = content;
    requestAnimationFrame(() => {
      if (host.dataset.motionToken === token) host.classList.add('open');
    });
  } else {
    host.classList.remove('open');
    setTimeout(() => {
      if (host.dataset.motionToken === token) inner.innerHTML = '';
    }, 450);
  }
}

async function commit(next) {
  if (isSaving) return false;
  isSaving = true;
  try {
    await saveSubsState(next.subs, next.accts);
    const accountsChanged = JSON.stringify(state.accts) !== JSON.stringify(next.accts);
    const subscriptionsChanged = JSON.stringify(state.subs) !== JSON.stringify(next.subs);
    state.subs = next.subs;
    state.accts = next.accts;
    state.tab = next.tab;
    if (accountsChanged) {
      updateWithoutReplay([$('#tokenSummary'), $('#providerTabs'), $('#accountList'), $('#accountFormHost')], () => {
        renderTokenSummary();
        updateTabCounts();
        if (ui.addAccount) renderAccountForm();
        renderAccounts();
      });
    }
    if (subscriptionsChanged) {
      updateWithoutReplay([$('#subscriptionSummary'), $('#subscriptionList')], () => {
        renderSubscriptionSummary();
        renderSubscriptions();
      });
    }
    clearMessage();
    return true;
  } catch (error) {
    console.error('Could not save billing data to Supabase:', error);
    say('Could not save to Supabase. Check your connection and try again. Your form entries are still here.');
    return false;
  } finally {
    isSaving = false;
  }
}

function accountsForTab() { return state.accts.filter(a => a.cat === state.tab); }
function allKnownEmails() {
  const seen = new Map();
  state.accts.forEach(a => {
    const key = String(a.email || '').trim().toLowerCase();
    if (key && !seen.has(key)) seen.set(key, String(a.email).trim());
  });
  return [...seen.entries()];
}
function providerCounts(now = Date.now()) {
  return PROVIDERS.map(p => {
    const rows = state.accts.filter(a => a.cat === p.id);
    const waiting = rows.filter(a => isWaiting(a, now)).sort((a, b) => accountTime(a) - accountTime(b));
    return { ...p, rows, waiting, ready: rows.length - waiting.length };
  });
}

function renderTokenSummary() {
  const now = Date.now();
  const counts = providerCounts(now);
  const allRows = counts.flatMap(p => p.rows);
  const waiting = allRows.filter(a => isWaiting(a, now));
  const total = allRows.length;
  const circumference = 2 * Math.PI * 25;
  const ratio = total ? waiting.length / total : 0;
  const rows = counts.map(p => {
    const next = p.waiting[0];
    return `<div class="provider-summary-row"><span>${escapeHtml(p.name)}</span><b>${p.ready} ready · ${p.waiting.length} waiting</b>${next ? `<small data-reset-at="${accountTime(next)}">Next ${formatDuration(accountTime(next) - now)}</small>` : '<small>All ready</small>'}</div>`;
  }).join('');
  $('#tokenSummary').innerHTML = `<div class="token-gauge" role="img" aria-label="${waiting.length} of ${total} token timers waiting for reset"><svg viewBox="0 0 64 64"><circle class="gauge-track" cx="32" cy="32" r="25"></circle><circle class="gauge-value" cx="32" cy="32" r="25" stroke-dasharray="${(circumference * ratio).toFixed(1)} ${circumference.toFixed(1)}"></circle></svg><b>${waiting.length}</b></div><div class="token-summary-copy"><strong>${waiting.length} waiting for reset</strong>${rows}</div>`;
}

function renderTabs() {
  const counts = providerCounts();
  $('#providerTabs').innerHTML = counts.map(p => `<button type="button" class="provider-tab" role="tab" aria-selected="${p.id === state.tab}" data-action="select-provider" data-provider="${p.id}">${escapeHtml(p.name)}<small>${p.ready} ready</small></button>`).join('');
  updateTabIndicator();
}

function updateTabCounts() {
  const counts = providerCounts();
  counts.forEach(item => {
    const button = $(`.provider-tab[data-provider="${item.id}"]`);
    if (!button) return;
    const ready = $('small', button);
    if (ready) ready.textContent = `${item.ready} ready`;
  });
}

function updateTabIndicator() {
  const tabs = $('#providerTabs');
  if (!tabs) return;
  requestAnimationFrame(() => {
    const active = $('.provider-tab[aria-selected="true"]', tabs);
    if (!active) return;
    const tabsRect = tabs.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    tabs.style.setProperty('--tab-indicator-x', `${activeRect.left - tabsRect.left}px`);
    tabs.style.setProperty('--tab-indicator-y', `${activeRect.top - tabsRect.top}px`);
    tabs.style.setProperty('--tab-indicator-width', `${activeRect.width}px`);
    tabs.style.setProperty('--tab-indicator-height', `${activeRect.height}px`);
    tabs.classList.add('has-indicator');
  });
}

async function switchProvider(nextTab) {
  if (nextTab === state.tab || isSwitchingProvider) return;
  isSwitchingProvider = true;

  const tabs = $('#providerTabs');
  const list = $('#accountList');
  const formHost = $('#accountFormHost');
  const currentIndex = PROVIDERS.findIndex(item => item.id === state.tab);
  const nextIndex = PROVIDERS.findIndex(item => item.id === nextTab);
  const direction = nextIndex > currentIndex ? 1 : -1;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    if (!reduceMotion && !document.documentElement.classList.contains('motion-effects-off') && list.animate) {
      const exitAnimation = list.animate(
        [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: `translateX(${-direction * 14}px)` }],
        { duration: 110, easing: 'ease-in', fill: 'forwards' }
      );
      try { await exitAnimation.finished; } catch (_) {}
      // Clear the exit's forwards fill before animating the replacement list in.
      exitAnimation.cancel();
    }

    state.tab = nextTab;
    ui.custom = null;
    $$('.provider-tab', tabs).forEach(button => {
      button.setAttribute('aria-selected', String(button.dataset.provider === nextTab));
    });
    updateTabIndicator();
    updateWithoutReplay([list, formHost], () => {
      if (ui.addAccount) renderAccountForm();
      renderAccounts();
    });

    if (!reduceMotion && !document.documentElement.classList.contains('motion-effects-off') && list.animate) {
      try {
        await list.animate(
          [{ opacity: 0, transform: `translateX(${direction * 18}px)` }, { opacity: 1, transform: 'translateX(0)' }],
          { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' }
        ).finished;
      } catch (_) {}
    }
  } finally {
    isSwitchingProvider = false;
  }
}

function renderAccountForm() {
  const host = $('#accountFormHost');
  const btn = $('[data-action="toggle-add-account"]');
  const expanded = String(ui.addAccount);
  if (btn?.getAttribute('aria-expanded') !== expanded) btn?.setAttribute('aria-expanded', expanded);
  if (!ui.addAccount) { setExpandable(host, '', false); return; }
  const used = new Set(accountsForTab().map(a => String(a.email).trim().toLowerCase()));
  const missing = allKnownEmails().filter(([email]) => !used.has(email));
  setExpandable(host, `<form class="billing-form" id="accountAddForm" novalidate>
    <div class="billing-form-head"><span>Add Gmail to ${escapeHtml(provider(state.tab).name)}</span><button class="billing-button" type="button" data-action="close-account-form">Close</button></div>
    ${missing.length ? `<p class="picker-title">Already in another provider</p><div class="gmail-picker">${missing.map(([key, email]) => `<button type="button" class="gmail-choice" data-action="add-existing-email" data-email="${escapeHtml(key)}">＋ ${escapeHtml(email)}</button>`).join('')}</div><button class="billing-button" type="button" data-action="add-all-emails">Add all ${missing.length}</button>` : '<p class="picker-title">All saved Gmail accounts are already in this provider.</p>'}
    <label>Or add a new Gmail<input name="email" type="email" autocomplete="email" placeholder="name@gmail.com" required></label>
    <div class="billing-form-actions"><button class="billing-button billing-button-primary" type="submit">Add to ${escapeHtml(provider(state.tab).name)}</button></div>
  </form>`, true);
}

function renderAccounts() {
  const host = $('#accountList');
  const now = Date.now();
  const list = accountsForTab().slice().sort((a, b) => Number(isWaiting(b, now)) - Number(isWaiting(a, now)) || String(a.email).localeCompare(String(b.email)));
  if (!list.length) {
    host.innerHTML = `<div class="billing-empty">No Gmail accounts in ${escapeHtml(provider(state.tab).name)} yet. Use <strong>＋ Add Gmail</strong> to add one.</div>`;
    return;
  }
  host.innerHTML = list.map(account => {
    const waiting = isWaiting(account, now);
    const resetAt = accountTime(account);
    const email = escapeHtml(account.email);
    const category = escapeHtml(account.cat);
    const startedAt = Number(account.started) || (resetAt - provider(account.cat).duration);
    const customKey = `${account.cat}|${String(account.email).toLowerCase()}`;
    const customOpen = ui.custom === customKey;
    const customForm = customOpen ? `<form class="custom-timer-form" data-custom-form="${escapeHtml(customKey)}"><label>Days<input name="days" type="number" min="0" step="1" inputmode="numeric" placeholder="Days"></label><label>Hours<input name="hours" type="number" min="0" step="1" inputmode="numeric" placeholder="Hours"></label><label>Minutes<input name="minutes" type="number" min="0" max="59" step="1" inputmode="numeric" placeholder="Minutes"></label><button class="billing-button billing-button-primary" type="submit">Set timer</button><button class="billing-button" type="button" data-action="close-custom">Cancel</button></form>` : '';
    const timerAction = waiting
      ? `<button class="billing-button" type="button" data-action="start-timer" data-email="${email}" data-provider="${category}">Reset timer</button><button class="billing-button billing-button-stop" type="button" data-action="stop-timer" data-email="${email}" data-provider="${category}">Stop timer</button>`
      : `<button class="billing-button billing-button-primary" type="button" data-action="start-timer" data-email="${email}" data-provider="${category}">Start countdown</button>`;
    return `<article class="account-entry" id="account-${escapeHtml(account.id)}"><div class="account-row ${waiting ? 'waiting' : ''}"><div><div class="account-email" title="${email}">${email}</div><span class="status-pill ${waiting ? 'wait' : ''}">${waiting ? 'Waiting for reset' : 'Ready'}</span></div><div class="account-timer">${waiting ? `<div class="account-clock" data-countdown="${resetAt}">${formatDuration(resetAt - now)}</div><div class="account-meta">Back at ${formatBackAt(resetAt)}</div><div class="account-progress"><i data-progress-from="${startedAt}" data-progress-to="${resetAt}"></i></div>` : '<div class="account-clock ready">--:--:--</div>'}</div><div class="row-actions">${timerAction}<button class="billing-button" type="button" data-action="toggle-custom" data-key="${escapeHtml(customKey)}">Custom</button><button class="billing-button billing-button-danger" type="button" data-action="remove-timer" data-email="${email}" data-provider="${category}">Remove</button></div></div><div class="custom-expand ${customOpen ? 'open' : ''}" data-custom-open="${customOpen}" data-key="${escapeHtml(customKey)}"><div class="custom-expand-inner">${customForm}</div></div></article>`;
  }).join('');
  $$('[data-custom-open="true"]', host).forEach(el => {
    el.classList.remove('open');
    requestAnimationFrame(() => el.classList.add('open'));
  });
  updateCountdowns();
}

function renderSubscriptionSummary() {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const active = state.subs.filter(s => dateAtLocalMidnight(s.end) >= now);
  const soon = active.filter(s => daysRemaining(s) <= 7).length;
  const total = active.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  $('#subscriptionSummary').innerHTML = `<div class="summary-metric"><div class="summary-label">Active</div><div class="summary-value gold">${active.length}</div></div><div class="summary-metric"><div class="summary-label">Ending soon</div><div class="summary-value">${soon}</div></div><div class="summary-metric"><div class="summary-label">Monthly total</div><div class="summary-value gold">$${total.toFixed(2)}</div></div>`;
}

function renderSubscriptionForm() {
  const host = $('#subscriptionFormHost');
  const btn = $('[data-action="toggle-sub-form"]');
  const expanded = String(ui.addSubscription);
  if (btn?.getAttribute('aria-expanded') !== expanded) btn?.setAttribute('aria-expanded', expanded);
  if (!ui.addSubscription) { setExpandable(host, '', false); return; }
  const today = new Date();
  const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  setExpandable(host, `<form class="billing-form" id="subscriptionAddForm" novalidate><div class="billing-form-head"><span>New subscription</span><button class="billing-button" type="button" data-action="close-sub-form">Close</button></div><div class="billing-form-grid"><label>Title<input name="title" maxlength="60" required></label><label>Price ($/mo)<input name="price" type="number" min="0" step="0.01" required></label><label>Start date<input name="start" type="date" value="${localToday}" required></label><label>End date<input name="end" type="date" required></label><label class="full">Description (optional)<textarea name="description" maxlength="160"></textarea></label></div><div class="form-error" role="alert"></div><div class="billing-form-actions"><button class="billing-button billing-button-primary" type="submit">Add subscription</button></div></form>`, true);
}

function renderSubscriptions() {
  const list = $('#subscriptionList');
  const rows = state.subs.slice().sort((a, b) => String(a.end).localeCompare(String(b.end)));
  if (!rows.length) {
    list.innerHTML = '<div class="billing-empty">No subscriptions yet. Add one to track its renewal date.</div>';
    return;
  }
  const circumference = 2 * Math.PI * 22;
  list.innerHTML = rows.map(sub => {
    const left = daysRemaining(sub);
    const total = Math.max(1, Math.round((dateAtLocalMidnight(sub.end) - dateAtLocalMidnight(sub.start)) / 86400000));
    const fraction = Math.max(0, Math.min(1, left / total));
    const expired = left < 0;
    const label = expired ? 'Expired' : left === 0 ? 'Ends today' : `${left} days left`;
    const price = Number(sub.price) || 0;
    return `<article class="subscription-row" id="subscription-${escapeHtml(sub.id)}"><div class="days-ring ${expired ? 'expired' : ''}" role="img" aria-label="${escapeHtml(label)}"><svg viewBox="0 0 50 50"><circle class="ring-track" cx="25" cy="25" r="22"></circle><circle class="ring-value" cx="25" cy="25" r="22" stroke-dasharray="${(circumference * fraction).toFixed(1)} ${circumference.toFixed(1)}"></circle></svg><b>${Math.max(0, left)}</b></div><div><div class="subscription-name">${escapeHtml(sub.title)}</div><div class="subscription-meta">${escapeHtml(formatDate(sub.start))} to ${escapeHtml(formatDate(sub.end))} · $${price.toFixed(2)}/mo</div>${sub.desc ? `<div class="subscription-description">${escapeHtml(sub.desc)}</div>` : ''}<div class="subscription-days">${label}</div></div><button class="billing-button billing-button-danger" type="button" data-action="delete-subscription" data-id="${escapeHtml(sub.id)}">Delete</button></article>`;
  }).join('');
}

function render() {
  renderTokenSummary();
  renderTabs();
  renderAccountForm();
  renderAccounts();
  renderSubscriptionSummary();
  renderSubscriptionForm();
  renderSubscriptions();
}

function updateCountdowns() {
  const now = Date.now();
  let becameReady = false;
  $$('[data-countdown]').forEach(el => {
    const remaining = Number(el.dataset.countdown) - now;
    if (remaining <= 0) becameReady = true;
    else el.textContent = formatDuration(remaining);
  });
  $$('[data-reset-at]').forEach(el => {
    const remaining = Number(el.dataset.resetAt) - now;
    if (remaining <= 0) becameReady = true;
    else el.textContent = `Next ${formatDuration(remaining)}`;
  });
  $$('[data-progress-from]').forEach(el => {
    const start = Number(el.dataset.progressFrom);
    const end = Number(el.dataset.progressTo);
    const pct = end > start ? Math.max(0, Math.min(100, ((now - start) / (end - start)) * 100)) : 0;
    el.style.width = `${pct}%`;
  });
  if (becameReady && isLoaded) {
    updateWithoutReplay([$('#tokenSummary'), $('#providerTabs'), $('#accountList')], () => {
      renderTokenSummary();
      updateTabCounts();
      renderAccounts();
    });
  }
}

async function addEmailToProvider(email, targetProvider = state.tab) {
  const normalized = String(email).trim().toLowerCase();
  if (!normalized) return false;
  const next = cloneState();
  if (next.accts.some(a => a.cat === targetProvider && String(a.email).trim().toLowerCase() === normalized)) {
    say(`That Gmail is already in ${provider(targetProvider).name}.`);
    return false;
  }
  const existing = next.accts.find(a => String(a.email).trim().toLowerCase() === normalized);
  const displayEmail = existing ? String(existing.email).trim() : String(email).trim();
  const id = uid();
  next.accts.push({ id, email: displayEmail, cat: targetProvider, end: null });
  return commit(next);
}

document.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button || isSaving || isAnimatingRemoval) return;
  const action = button.dataset.action;
  clearMessage();
  if (action === 'toggle-add-account') { ui.addAccount = !ui.addAccount; renderAccountForm(); }
  else if (action === 'close-account-form') { ui.addAccount = false; renderAccountForm(); }
  else if (action === 'toggle-sub-form') { ui.addSubscription = !ui.addSubscription; renderSubscriptionForm(); }
  else if (action === 'close-sub-form') { ui.addSubscription = false; renderSubscriptionForm(); }
  else if (action === 'select-provider') await switchProvider(button.dataset.provider);
  else if (action === 'add-existing-email') await addEmailToProvider(button.dataset.email);
  else if (action === 'add-all-emails') {
    const next = cloneState();
    const used = new Set(next.accts.filter(a => a.cat === state.tab).map(a => String(a.email).trim().toLowerCase()));
    allKnownEmails().forEach(([key, email]) => { if (!used.has(key)) next.accts.push({ id: uid(), email, cat: state.tab, end: null }); });
    if (next.accts.length !== state.accts.length) await commit(next);
  }
  else if (action === 'toggle-custom') {
    const key = button.dataset.key;
    if (ui.custom === key) { ui.custom = null; collapseCustom(key); }
    else { ui.custom = key; renderAccounts(); }
  }
  else if (action === 'close-custom') { const key = button.closest('.account-entry')?.querySelector('.custom-expand')?.dataset.key; ui.custom = null; collapseCustom(key); }
  else if (action === 'start-timer') {
    const next = cloneState();
    const account = next.accts.find(a => a.cat === button.dataset.provider && String(a.email).toLowerCase() === button.dataset.email.toLowerCase());
    if (account) {
      account.started = Date.now(); account.end = account.started + provider(account.cat).duration;
      const entryId = button.closest('.account-entry')?.id;
      button.disabled = true;
      const saved = await commit(next);
      if (saved) document.getElementById(entryId)?.classList.add('timer-starting');
      else button.disabled = false;
    }
  }
  else if (action === 'stop-timer') {
    const next = cloneState();
    const account = next.accts.find(a => a.cat === button.dataset.provider && String(a.email).toLowerCase() === button.dataset.email.toLowerCase());
    if (account) {
      account.end = null;
      account.started = null;
      await commit(next);
    }
  }
  else if (action === 'remove-timer') {
    const next = cloneState();
    next.accts = next.accts.filter(a => !(a.cat === button.dataset.provider && String(a.email).toLowerCase() === button.dataset.email.toLowerCase()));
    await animateRemoval(button.closest('.account-entry'), () => commit(next));
  }
  else if (action === 'delete-subscription') {
    const next = cloneState(); next.subs = next.subs.filter(s => String(s.id) !== button.dataset.id);
    await animateRemoval(button.closest('.subscription-row'), () => commit(next));
  }
  else if (action === 'retry-load') loadData();
});

document.addEventListener('submit', async event => {
  if (isSaving || isAnimatingRemoval) { event.preventDefault(); return; }
  const form = event.target;
  if (form.id === 'accountAddForm') {
    event.preventDefault();
    const email = new FormData(form).get('email').trim();
    if (!form.reportValidity()) return;
    const added = await addEmailToProvider(email);
    if (!added) return;
    ui.addAccount = false; renderAccountForm();
  } else if (form.id === 'subscriptionAddForm') {
    event.preventDefault();
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    const price = Number(data.get('price'));
    const start = String(data.get('start') || '');
    const end = String(data.get('end') || '');
    const error = $('.form-error', form);
    if (!title || !Number.isFinite(price) || price < 0 || !start || !end) { error.textContent = 'Enter a title, a valid price, and both dates.'; return; }
    if (end < start) { error.textContent = 'End date must be on or after the start date.'; return; }
    const next = cloneState();
    const id = uid();
    next.subs.push({ id, title, price, start, end, desc: String(data.get('description') || '').trim() });
    const saved = await commit(next);
    if (saved) { ui.addSubscription = false; renderSubscriptionForm(); }
  } else if (form.matches('[data-custom-form]')) {
    event.preventDefault();
    const data = new FormData(form);
    const days = Number(data.get('days')) || 0;
    const hours = Number(data.get('hours')) || 0;
    const minutes = Number(data.get('minutes')) || 0;
    const duration = ((days * 24 + hours) * 60 + minutes) * 60000;
    if (![days, hours, minutes].every(Number.isInteger) || days < 0 || hours < 0 || minutes < 0 || minutes > 59 || duration <= 0) {
      say('Enter a duration greater than zero, with whole days and hours and minutes from 0 to 59.');
      return;
    }
    const [cat, email] = form.dataset.customForm.split('|');
    const next = cloneState();
    const account = next.accts.find(a => a.cat === cat && String(a.email).toLowerCase() === email);
    if (account) { account.started = Date.now(); account.end = account.started + duration; }
    const saved = await commit(next);
    if (saved) { ui.custom = null; collapseCustom(`${cat}|${email}`); }
  }
});

async function loadData() {
  page.setAttribute('aria-busy', 'true');
  $('#accountList').innerHTML = '<div class="billing-loading">Loading token accounts…</div>';
  $('#subscriptionList').innerHTML = '<div class="billing-loading">Loading subscriptions…</div>';
  try {
    const data = await fetchSubsState();
    state.subs = Array.isArray(data.subs) ? data.subs : [];
    state.accts = Array.isArray(data.accts) ? data.accts : [];
    isLoaded = true;
    page.setAttribute('aria-busy', 'false');
    render(); clearMessage(); settleBillingMotion();
  } catch (error) {
    console.error('Could not load billing data from Supabase:', error);
    isLoaded = false;
    page.setAttribute('aria-busy', 'false');
    say('Could not load billing data from Supabase. Check the connection, then retry.');
    $('#accountList').innerHTML = '<div class="billing-empty">Token accounts are unavailable.</div>';
    $('#subscriptionList').innerHTML = '<div class="billing-empty">Subscriptions are unavailable.</div>';
    message.insertAdjacentHTML('beforeend', ' <button type="button" class="billing-button" data-action="retry-load">Retry</button>');
  }
}

setInterval(updateCountdowns, 1000);
loadData();
