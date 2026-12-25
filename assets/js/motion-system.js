/* Shared micro-interactions and dynamic text motion across tracker pages. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var motionEnabled = function () { return !document.documentElement.classList.contains('motion-effects-off'); };
  var runningText = new WeakSet();
  var activeText = new WeakMap();
  var activeFinal = new WeakMap();
  var activeNodes = new Set();
  var revealObserver = null;
  var scope = document.body;

  function closest(el, selector) { return el && el.closest ? el.closest(selector) : null; }
  function isLiveOrDecorative(node) {
    var el = node && node.parentElement;
    return !el || closest(el, '[aria-live], [role="alert"], [role="status"], canvas, script, style, textarea, input, select, [contenteditable="true"], [data-motion-ignore]');
  }
  function isClock(text, node) {
    if (node && closest(node.parentElement, '[data-countdown],[data-reset-at],#clock,.account-clock,.timer')) return true;
    return /^\s*\d+(?:d\s+)?\d{2}:\d{2}(?::\d{2})?\s*$/.test(text) || /^\s*\d{4}-\d{2}-\d{2}\b/.test(text) || /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4}\b/i.test(text);
  }
  function numericTokens(text) { return text.match(/-?\d+(?:\.\d+)?/g) || []; }
  function animateNumberNode(node, from, to, owner) {
    var target = numericTokens(to);
    var origin = numericTokens(from);
    if (!target.length || isClock(to, node)) return false;
    if (!motionEnabled() || reduce) { node.nodeValue = to; return true; }
    var startValues = target.map(function (_, i) { return Number(origin[i] || 0); });
    var endValues = target.map(Number);
    var precision = target.map(function (n) { return (n.split('.')[1] || '').length; });
    var started = performance.now();
    var duration = 520;
    owner.classList.add('motion-counting');
    function tick(now) {
      var p = Math.min(1, (now - started) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      var i = 0;
      node.nodeValue = to.replace(/-?\d+(?:\.\d+)?/g, function () {
        var index = i++;
        var value = startValues[index] + (endValues[index] - startValues[index]) * eased;
        return precision[index] ? value.toFixed(precision[index]) : String(Math.round(value));
      });
      if (p < 1) activeText.set(node, requestAnimationFrame(tick));
      else { node.nodeValue = to; owner.classList.remove('motion-counting'); activeText.delete(node); activeFinal.delete(node); activeNodes.delete(node); runningText.delete(node); }
    }
    runningText.add(node);
    activeFinal.set(node, to);
    activeNodes.add(node);
    activeText.set(node, requestAnimationFrame(tick));
    return true;
  }
  function animateTextNode(node, from, to) {
    if (!motionEnabled() || !node || !node.parentElement || runningText.has(node) || isLiveOrDecorative(node) || from === to) return;
    if (isClock(to, node)) { node.nodeValue = to; return; }
    var owner = node.parentElement;
    var oldFrame = activeText.get(node);
    if (oldFrame) cancelAnimationFrame(oldFrame);
    if (animateNumberNode(node, from, to, owner)) return;
    node.nodeValue = to;
    if (reduce) return;
    owner.classList.remove('motion-text-fade');
    void owner.offsetWidth;
    owner.classList.add('motion-text-fade');
    setTimeout(function () { owner.classList.remove('motion-text-fade'); }, 460);
  }
  function animateAddedText(root) {
    if (!motionEnabled() || reduce || !root || root.nodeType !== 1 || isLiveOrDecorative({ parentElement: root })) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var nodes = [], node;
    while ((node = walker.nextNode()) && nodes.length < 180) if (node.nodeValue.trim()) nodes.push(node);
    nodes.forEach(function (textNode, i) {
      var value = textNode.nodeValue;
      runningText.add(textNode);
      setTimeout(function () { runningText.delete(textNode); animateTextNode(textNode, '', value); }, Math.min(220, i * 12));
    });
  }
  function markInteractive(root, quiet) {
    if (!root || root.nodeType !== 1) return;
    var selector = 'button, a, [role="button"], input[type="checkbox"], input[type="radio"], summary';
    if (root.matches(selector)) root.classList.add('motion-target');
    root.querySelectorAll(selector).forEach(function (el) { el.classList.add('motion-target'); });
    if (quiet) return;
    if (root.matches('.loading-state,.billing-loading')) root.classList.add('motion-shimmer');
    root.querySelectorAll('.loading-state,.billing-loading').forEach(function (el) { el.classList.add('motion-shimmer'); });
    root.querySelectorAll('.row-actions,.btns,.actions,.days,.week,.gmail-picker,.billing-form-grid,.sf,.tabs,.chk').forEach(function (group) {
      group.classList.add('motion-stagger');
      Array.from(group.children).forEach(function (child, i) { child.style.setProperty('--motion-index', Math.min(i, 8)); });
    });
  }
  function reveal(el) {
    if (!el || el.classList.contains('motion-mask')) return;
    el.classList.add('motion-mask');
    if (reduce || !revealObserver) el.classList.add('motion-visible');
    else revealObserver.observe(el);
  }
  function animateIcon(control) {
    if (!motionEnabled() || !control || !control.querySelector) return;
    var icon = control.querySelector('.box, svg, .icon, .dot, i');
    if (!icon) { icon = control; }
    icon.classList.remove('motion-icon-in');
    requestAnimationFrame(function () { icon.classList.add('motion-icon-in'); });
    setTimeout(function () { icon.classList.remove('motion-icon-in'); }, 360);
  }
  function pulse(control) {
    control.classList.remove('motion-pulse');
    requestAnimationFrame(function () { control.classList.add('motion-pulse'); });
    setTimeout(function () { control.classList.remove('motion-pulse'); }, 560);
  }
  function handleMutations(records) {
    records.forEach(function (record) {
      if (record.type === 'characterData') {
        if (!runningText.has(record.target)) animateTextNode(record.target, record.oldValue || '', record.target.nodeValue);
        return;
      }
      if (record.type === 'attributes') {
        var target = record.target;
        if (record.attributeName === 'aria-busy') {
          target.classList.toggle('motion-busy', target.getAttribute('aria-busy') === 'true');
          target.querySelectorAll('.loading-state,.billing-loading').forEach(function (el) { el.classList.add('motion-shimmer'); });
        }
        if (record.attributeName === 'aria-selected' && target.matches('.provider-tab')) return;
        if (['aria-selected', 'aria-pressed', 'aria-expanded', 'checked'].includes(record.attributeName)) animateIcon(target);
        return;
      }
      var targetEl = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (record.addedNodes.length && targetEl) {
        Array.from(record.addedNodes).forEach(function (added) {
          if (added.nodeType === 1) {
            var quiet = Boolean(closest(targetEl, '[data-motion-ignore]') || closest(added, '[data-motion-ignore]'));
            markInteractive(added, quiet);
            if (!quiet && !added.matches('.bg-glow,.vt-bg,script,style')) {
              added.classList.add('motion-focus-stage');
              setTimeout(function () { added.classList.remove('motion-focus-stage'); }, 680);
              animateAddedText(added);
            }
          } else if (added.nodeType === 3 && added.nodeValue.trim() && targetEl.childElementCount === 0 && !closest(targetEl, '[data-motion-ignore]')) {
            var removed = Array.from(record.removedNodes).filter(function (n) { return n.nodeType === 3; }).map(function (n) { return n.nodeValue; }).join('');
            animateTextNode(added, removed, added.nodeValue);
          }
        });
      }
    });
  }
  function initialize() {
    scope = document.body;
    revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) { entry.target.classList.add('motion-visible'); revealObserver.unobserve(entry.target); } });
    }, { threshold: .12, rootMargin: '0px 0px -3% 0px' }) : null;

    markInteractive(scope);
    scope.querySelectorAll('main > section, main > .hero, main > .tick, .wrap > header.hero, .wrap > section, .blk > section, .cr-root, .billing-section, .hub .card, .dx-card').forEach(reveal);
    scope.querySelectorAll('.loading-state,.billing-loading').forEach(function (el) { el.classList.add('motion-shimmer'); });
    scope.querySelectorAll('[aria-busy="true"]').forEach(function (el) { el.classList.add('motion-busy'); });

    var observer = new MutationObserver(handleMutations);
    observer.observe(scope, { subtree:true, childList:true, characterData:true, characterDataOldValue:true, attributes:true, attributeFilter:['aria-selected','aria-pressed','aria-expanded','aria-busy','checked'] });

    document.addEventListener('click', function (event) {
      var control = closest(event.target, 'button, a[href], [role="button"], summary');
      if (!control || closest(control, 'nav') || !motionEnabled() || reduce || control.disabled) return;
      if (closest(control, '.provider-tab')) return;
      pulse(control);
      if (control.matches('button,a[href],[role="button"]') && control.animate) control.animate([
        { transform:'scale(1)' }, { transform:'scale(1.075,.94)', offset:.38 }, { transform:'scale(.96,1.04)', offset:.67 }, { transform:'scale(1)' }
      ], { duration:420, easing:'cubic-bezier(.2,.8,.2,1)' });
      animateIcon(control);
      if (control.getAttribute('aria-expanded') === 'true') {
        setTimeout(function () {
          var container = closest(control, '.billing-section,section,.card') || document;
          var input = container.querySelector('.billing-expand.open input:not([type="hidden"]),input:not([type="hidden"]):not([disabled])');
          if (input) input.focus({ preventScroll:true });
        }, 430);
      }
    });
    document.addEventListener('change', function (event) {
      var input = event.target;
      if (!input.matches('input[type="checkbox"],input[type="radio"]') || !motionEnabled()) return;
      var owner = closest(input, '.roadmap-step,.hm-run-label,.ex,.account-entry,.card,.day') || input;
      pulse(owner);
      animateIcon(owner);
    });
    document.addEventListener('focusin', function (event) {
      var target = closest(event.target, '.card,.ph,.roadmap-step,.account-entry,.subscription-row,.day,.ex');
      if (target) { target.classList.add('motion-focused'); if (motionEnabled()) target.classList.add('motion-focus-stage'); }
    });
    document.addEventListener('focusout', function (event) {
      var target = closest(event.target, '.card,.ph,.roadmap-step,.account-entry,.subscription-row,.day,.ex');
      if (target) { target.classList.remove('motion-focused','motion-focus-stage'); }
    });
    document.addEventListener('tracker-motion-change', function (event) {
      if (event.detail.enabled) return;
      activeNodes.forEach(function (node) {
        var frame = activeText.get(node);
        if (frame) cancelAnimationFrame(frame);
        if (node.isConnected && activeFinal.has(node)) node.nodeValue = activeFinal.get(node);
        if (node.parentElement) node.parentElement.classList.remove('motion-typewriting','motion-text-fade','motion-counting');
        runningText.delete(node);
        activeText.delete(node);
        activeFinal.delete(node);
      });
      activeNodes.clear();
    });
    document.documentElement.classList.add('motion-system-ready');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once:true });
  else initialize();
})();
