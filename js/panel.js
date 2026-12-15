// ===== Side panel: slides away to the right so the cube gets the whole screen, and back again =====
// The tab on the edge of the panel toggles it; the choice is remembered (localStorage).
(function () {
  const app = document.querySelector('.app'), btn = document.getElementById('panelToggle'), KEY = 'aw_panel_hidden';
  if (!app || !btn) return;
  function set(hidden) {
    app.classList.toggle('panel-hidden', hidden);
    btn.textContent = hidden ? '‹' : '›';
    btn.title = btn.ariaLabel = hidden ? 'Show the panel' : 'Hide the panel';
    btn.setAttribute('aria-expanded', String(!hidden));
    try { localStorage.setItem(KEY, hidden ? '1' : '0'); } catch (e) { }
  }
  btn.onclick = () => set(!app.classList.contains('panel-hidden'));
  let saved = false; try { saved = localStorage.getItem(KEY) === '1'; } catch (e) { }
  set(saved);
})();
