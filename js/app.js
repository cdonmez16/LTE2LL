/* LTE2LL v1.0 — application shell: navigation, scope toolbar, initialisation. */
(function () {
  'use strict';
  const A = window.A, esc = A.esc;
  A.go = view => {
    if (A.S.view === view) return;
    document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== 'view-' + view; });
    document.querySelectorAll('.nav').forEach(b => { if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    A.set({ view }, 'view');
    if (view === 'agent') setTimeout(() => { const l = document.getElementById('agentLog'); l.scrollTop = l.scrollHeight; }, 20);
    if (view === 'explore' && A.map) setTimeout(() => { A.map.invalidateSize(); if (A.S.selected) A.fitSelection(); }, 30);
    try { history.replaceState(null, '', '#' + view); } catch (e) {}
  };
  function countryUI() {
    const list = document.getElementById('countryList'), q = A.fold(document.getElementById('countrySearch').value).trim();
    list.innerHTML = A.countries.filter(c => !q || A.fold(c.name).includes(q)).map(c => `<label class="opt"><input type="checkbox" value="${esc(c.name)}" ${A.S.countries.has(c.name) ? 'checked' : ''}><span>${esc(c.name)}</span><span class="opt-n">${c.lte} LTE · ${c.ll} LL</span></label>`).join('');
    document.getElementById('countryBtnText').textContent = A.S.countries.size ? `${A.S.countries.size} selected` : 'All Europe';
    document.getElementById('countryChips').innerHTML = [...A.S.countries].map(c => `<button class="chip-x" data-rm="${esc(c)}" title="Remove ${esc(c)}">${esc(c)} ×</button>`).join('');
  }
  function setCountries(set) {
    A.set({ countries: set, cell: null, link: null }, 'countries');
    countryUI();
    if (set.size) A.fitCountries(); else A.resetExtent();
  }
  A.setCountries = arr => setCountries(new Set(arr));
  function chrome() {
    const S = A.S;
    const nL = A.ltes.filter(A.lteInScope).length, nLL = A.lls.filter(r => A.llInScope(r) && r.matchable).length;
    document.getElementById('scopeLine').innerHTML = `<b>${esc(A.scopeText())}</b> · ${nL} LTEs · ${nLL} matchable LLs${S.selected ? ' · selected: <b>' + esc(S.selected.type === 'll' ? A.llById.get(S.selected.id).name : A.lteById.get(S.selected.id).name) + '</b>' : ''}`;
    document.getElementById('railCounts').innerHTML = `<div><b>${A.ltes.length}</b> European LTEs</div><div><b>${A.lls.filter(r => r.matchable).length}</b> matchable LLs</div><div class="muted">data build ${esc(A.D.meta.build_date)}</div>`;
    const b = document.getElementById('cellFilterBadge');
    if (S.cell) { b.hidden = false; b.innerHTML = `Filter: <b>${esc(S.cell.label)}</b> <button class="link-btn" id="clearCell">clear</button>`; } else b.hidden = true;
  }
  A.on('state', chrome);
  function init() {
    A.initMap();
    A.initCodesign(); A.initAgent(); A.initBrief();
    document.querySelectorAll('.nav').forEach(b => b.addEventListener('click', () => A.go(b.dataset.view)));
    const btn = document.getElementById('countryBtn'), menu = document.getElementById('countryMenu');
    btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) document.getElementById('countrySearch').focus(); });
    document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('.country-picker')) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; btn.focus(); } });
    document.getElementById('countrySearch').addEventListener('input', countryUI);
    document.getElementById('countryList').addEventListener('change', e => { const s = new Set(A.S.countries); if (e.target.checked) s.add(e.target.value); else s.delete(e.target.value); setCountries(s); });
    document.getElementById('countryAll').addEventListener('click', () => setCountries(new Set()));
    document.getElementById('countryChips').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { const s = new Set(A.S.countries); s.delete(b.dataset.rm); setCountries(s); } });
    document.getElementById('linkRange').addEventListener('change', e => A.set({ linkRange: e.target.value }, 'range'));
    document.getElementById('tierFilter').addEventListener('change', e => A.set({ minTier: e.target.value }, 'tier'));
    document.getElementById('resetAll').addEventListener('click', () => { document.getElementById('linkRange').value = 'europe'; document.getElementById('tierFilter').value = 'B'; A.S.linkRange = 'europe'; A.S.minTier = 'B'; setCountries(new Set()); A.set({ selected: null, link: null, cell: null }, 'reset'); });
    document.addEventListener('click', e => { if (e.target.id === 'clearCell') A.set({ cell: null }, 'cell'); });
    countryUI();
    A.S.view = 'explore';
    A.emit('state', { reason: 'init' });
    const h = (location.hash || '').slice(1);
    if (['intel', 'codesign', 'agent', 'brief', 'methods'].includes(h)) A.go(h);
    A.ready = true;
    document.body.classList.add('ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
