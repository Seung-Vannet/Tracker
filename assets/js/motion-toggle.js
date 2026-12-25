/* Site wide control for decorative and entrance animations. */
(function () {
  'use strict';
  var key = 'tracker:motion-enabled';
  var root = document.documentElement;
  var enabled = false;
  try { enabled = localStorage.getItem(key) === 'true'; } catch (_) {}
  root.classList.toggle('motion-effects-on', enabled);
  root.classList.toggle('motion-effects-off', !enabled);

  function mount() {
    if (document.getElementById('motionToggle')) return;
    var button = document.createElement('button');
    button.id = 'motionToggle';
    button.className = 'motion-toggle';
    button.type = 'button';
    button.setAttribute('role', 'switch');
    button.setAttribute('aria-checked', String(enabled));
    button.setAttribute('aria-label', 'Animations');
    button.innerHTML = '<span class="motion-toggle-label">Motion</span><span class="motion-toggle-state"></span><span class="motion-toggle-track" aria-hidden="true"><i></i></span>';
    function update() {
      button.setAttribute('aria-checked', String(enabled));
      button.querySelector('.motion-toggle-state').textContent = enabled ? 'On' : 'Off';
      button.title = 'Animations ' + (enabled ? 'on' : 'off');
    }
    button.addEventListener('click', function () {
      enabled = !enabled;
      root.classList.toggle('motion-effects-on', enabled);
      root.classList.toggle('motion-effects-off', !enabled);
      try { localStorage.setItem(key, String(enabled)); } catch (_) {}
      update();
      document.dispatchEvent(new CustomEvent('tracker-motion-change', { detail: { enabled: enabled } }));
    });
    update();
    document.body.appendChild(button);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
