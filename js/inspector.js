/* LTE2LL v1.0 — inspector panel (selection details, candidate lists, link dossier). */
(function () {
  'use strict';
  const A = window.A, esc = A.esc;
  const el = () => document.getElementById('inspector');

  A.select = (sel, source) => {
    A.S.link = null;
    A.set({ selected: sel }, 'select:' + (source || ''));
    if (sel && A.map && A.S.view === 'explore') A.fitSelection();
  };
  A.selectLink = (llId, lteId) => {
    const keep = A.S.selected || { type: 'll', id: llId };
    A.set({ selected: keep, link: { ll: llId, lte: lteId } }, 'link');
  };

  const tierBadge = t => `<span class="tier t${t}" title="${esc(A.TIER_TEXT[t])}">${t}</span>`;
  const kv = (k, v) => v ? `<div class="kv"><span>${esc(k)}</span><span>${v}</span></div>` : '';

  function overview() {
    const S = A.S;
    const ltes = A.ltes.filter(A.lteInScope), lls = A.lls.filter(r => A.llInScope(r) && r.matchable);
    const prec = ltes.filter(r => r.spatial_use === 'precise').length;
    const links = A.S.layers.links ? A.currentLinks() : [];
    return `<div class="ins-head"><div class="eyebrow">Scope</div><h2>${esc(A.scopeText())}</h2></div>
      <p class="lead">Select a <b>Living Lab</b> to see candidate LTEs whose experimental knowledge may support it, or an <b>LTE</b> to see which Living Labs could use it (reverse exploration).</p>
      <table class="mini"><tbody>
        <tr><th>LTE records mapped</th><td>${ltes.length}</td><td class="muted">${prec} site-level coordinates</td></tr>
        <tr><th>Living Labs (matchable)</th><td>${lls.length}</td><td class="muted">agricultural/forestry LLs with ≥1 practice theme</td></tr>
        <tr><th>Connections on map</th><td>${links.length}</td><td class="muted">best ${A.OVERVIEW_K} per LL, ${S.minTier === 'C' ? 'tiers A–C' : S.minTier === 'A' ? 'tier A' : 'tiers A–B'}</td></tr>
      </tbody></table>
      <div class="ins-sec"><h3>Living Labs in scope</h3><div class="list" id="llQuick">${lls.sort((a, b) => (b.source !== 'PREPSOIL map') - (a.source !== 'PREPSOIL map') || a.name.localeCompare(b.name)).map(r => `<button class="li" data-ll="${r.id}"><span class="sym sym-${A.llSymbol(r)}"></span><span class="li-main">${esc(r.name)}</span><span class="li-sub">${esc(r.country)}</span></button>`).join('')}</div></div>
      <p class="small muted">Tip: the participatory research agent (04) can run these steps from a written question.</p>`;
  }

  function llPanel(ll) {
    const links = A.linksForLL(ll);
    const g = A.GEOM[ll.geometry_class] || {};
    const gaps = A.practiceGapsForLL(ll);
    return `<div class="ins-head"><div class="eyebrow">${esc(ll.initiative)} · ${esc(ll.project)}</div><h2>${esc(ll.name)}</h2>
      <div class="sub">${esc(ll.country)} · <span class="geo-badge g-${g.sym}">${esc(g.label || ll.geometry_class)}</span></div></div>
      <p class="small">${esc(ll.place_label)}. <span class="muted">${esc(ll.source_note || g.note || '')}</span></p>
      ${ll.also_registered ? `<p class="small muted">Also listed: ${esc(ll.also_registered)}.</p>` : ''}
      <div class="ins-sec"><h3>Research needs (from LL description)</h3>
        <div class="chips">${ll.practices.map(p => A.chip(p, 'p')).join('') || '<span class="muted small">no practice theme detected</span>'}</div>
        <div class="chips">${ll.needs.map(o => A.chip(o, 'o')).join('')}</div>
        <details class="small"><summary>Description used for theme detection</summary><p>${esc(ll.description)}</p><p><a href="${esc(ll.source_url)}" target="_blank" rel="noopener">Source ↗</a></p></details>
      </div>
      ${!ll.matchable ? `<p class="warn small">Not used for matching (${ll.initiative !== 'Living Lab' && ll.initiative !== 'Living Lab & Lighthouse' ? esc(ll.initiative) : 'no agricultural practice theme detected'}).</p>` : ''}
      <div class="ins-sec"><h3>Candidate LTEs <span class="count">${links.length}</span></h3>
        <p class="small muted">${esc(rangeText())}. Ranked by tier, shared themes, documented needs, distance band, duration.</p>
        <div class="list">${links.slice(0, 40).map(l => { const t = A.lteById.get(l.lte); return `<button class="li link-li ${A.S.link && A.S.link.lte === l.lte ? 'on' : ''}" data-link="${l.ll}|${l.lte}">${tierBadge(l.tier)}<span class="li-main">${esc(t.name)}</span><span class="li-sub">${esc(t.country)} · ${l.distReliable ? l.dist + ' km' : 'dist. n/a'} · ${l.shared.map(A.pLabel).join(', ')}${l.needDoc.length ? ' · <b>' + l.needDoc.map(o => A.oLabel(o).split(' ')[0]).join(', ') + '</b>' : ''}</span></button>`; }).join('') || '<p class="small muted">No candidate LTE at the current tier and range.</p>'}</div>
        ${links.length > 40 ? `<p class="small muted">+${links.length - 40} more (see briefing export).</p>` : ''}
      </div>
      ${gaps.length ? `<div class="ins-sec"><h3>Experimental gap</h3><p class="small">No LTE in range tests: ${gaps.map(p => A.chip(p, 'p', 'gap')).join(' ')}</p></div>` : ''}
      <div class="ins-actions"><button class="btn sm" data-go="brief">Briefing ›</button><button class="btn sm ghost" data-go="codesign">Co-design ›</button><button class="btn sm ghost" data-go="intel">Pathways ›</button></div>`;
  }
  function lteLink(r) { return r.website ? `<a href="${esc(r.website)}" target="_blank" rel="noopener">website ↗</a>` : ''; }
  function doiLink(d) { if (!d) return ''; const m = String(d).match(/10\.\d{4,9}\/\S+/); return m ? `<a href="https://doi.org/${esc(m[0])}" target="_blank" rel="noopener">${esc(m[0])}</a>` : esc(d); }
  function ltePanel(r) {
    const links = A.linksForLTE(r);
    return `<div class="ins-head"><div class="eyebrow">Long-term experiment · ${esc(r.source)}</div><h2>${esc(r.name)}</h2>
      <div class="sub">${esc(r.site)}, ${esc(r.country)} · <span class="geo-badge u-${r.spatial_use}">${esc(r.precision)}</span></div></div>
      <div class="kvs">
        ${kv('Period', esc((r.start_year || '?') + ' – ' + (r.ongoing ? 'ongoing' : r.status)) + (r.duration_years ? ` <span class="muted">(${r.duration_years} yr)</span>` : ''))}
        ${kv('Trial category', esc(r.category))}${kv('Land use', esc(r.landuse))}${kv('Farming', esc(r.farming || ''))}
        ${kv('Soil (WRB) / texture', esc([r.soil_wrb, r.texture].filter(Boolean).join(' · ')))}
        ${kv('Documented parameters', esc(r.parameters && r.parameters !== 'Unknown' ? r.parameters : 'not documented in metadata'))}
        ${kv('Institution', esc(r.institution))}${kv('Network', esc(r.networks && r.networks !== 'Unknown' ? r.networks : ''))}
        ${kv('Reference', doiLink(r.doi) || esc(r.references || ''))}${kv('Links', lteLink(r))}
        ${kv('Coordinate', `<span class="mono">${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</span> · ${esc(r.coord_status.replace(/_/g, ' '))}`)}
      </div>
      ${r.coord_note ? `<p class="small muted">${esc(r.coord_note)}</p>` : ''}
      <div class="ins-sec"><h3>Metadata themes</h3><div class="chips">${r.practices.map(p => A.chip(p, 'p')).join('') || '<span class="small muted">none detected</span>'}</div>
      <div class="chips">${r.outcomes_documented.map(o => A.chip(o, 'o')).join('')}${(r.outcomes_title || []).map(o => A.chip(o, 'o', 'weak')).join('')}</div>
      <p class="small muted">Solid outcome chips = documented parameters; pale = inferred from title only.</p></div>
      <div class="ins-sec"><h3>Living Labs that might benefit <span class="count">${links.length}</span></h3>
      <p class="small muted">${esc(rangeText())}.</p>
      <div class="list">${links.slice(0, 40).map(l => { const ll = A.llById.get(l.ll); return `<button class="li link-li" data-link="${l.ll}|${l.lte}">${tierBadge(l.tier)}<span class="li-main">${esc(ll.name)}</span><span class="li-sub">${esc(ll.country)} · ${l.distReliable ? l.dist + ' km' : 'dist. n/a'} · ${l.shared.map(A.pLabel).join(', ')}</span></button>`; }).join('') || '<p class="small muted">No Living Lab shares a practice theme at the current tier and range.</p>'}</div></div>`;
  }
  function rangeText() { const r = A.S.linkRange; return 'Search range: ' + (r === 'europe' ? 'all Europe' : r === 'same' ? 'same country' : 'selected countries (' + A.scopeText() + ')') + '; minimum tier ' + A.S.minTier; }

  A.dossierHTML = (llId, lteId, compact) => {
    const ll = A.llById.get(llId), lte = A.lteById.get(lteId); const l = A.assess(ll, lte);
    if (!l) return '<p>No shared practice theme.</p>';
    const contrib = A.contributions(ll, l);
    return `<div class="dossier">
      <div class="dossier-head">${tierBadge(l.tier)}<div><div class="eyebrow">Candidate knowledge connection</div><b>${esc(ll.name)}</b> ↔ <b>${esc(lte.name)}</b></div></div>
      <ol class="q8">
        <li><h4>Why was this connection identified?</h4><p>Shared practice themes: ${l.shared.map(p => A.chip(p, 'p')).join(' ')}${l.needDoc.length ? `; LL outcome needs documented among LTE parameters: ${l.needDoc.map(o => A.chip(o, 'o')).join(' ')}` : '; no LL outcome need is documented among the LTE parameters'}. ${esc(A.TIER_TEXT[l.tier])}.</p></li>
        <li><h4>Relevant experimental practice / outcome</h4><p>${esc(lte.category || 'Category not recorded')} · ${esc(lte.landuse)}${lte.duration_years ? ' · ' + lte.duration_years + ' years' : ''}. Parameters: ${esc(lte.parameters && lte.parameters !== 'Unknown' ? lte.parameters : 'not documented')}.</p></li>
        <li><h4>What knowledge is actually documented?</h4><p>Metadata only (BonaRes LTE Overview${lte.references ? '; reference: ' + esc(lte.references) : ''}${lte.doi ? '; DOI ' + doiLink(lte.doi) : ''}). Treatment levels and results are <b>not</b> part of this dataset.</p></li>
        <li><h4>What the LL could potentially learn</h4><ul>${A.learnings(ll, lte, l).map(x => `<li>${esc(x)}</li>`).join('')}</ul></li>
        <li><h4>Local conditions requiring assessment</h4><ul>${A.conditions(ll, lte, l).map(x => `<li>${esc(x)}</li>`).join('')}</ul></li>
        <li><h4>What the LL could contribute back</h4><ul>${contrib.map(c => `<li><b>${esc(c.kind)}:</b> ${esc(c.text)}</li>`).join('')}${(A.inputsFor ? A.inputsFor(ll.id) : []).slice(0, 3).map(i => `<li><span class="badge stake">stakeholder input</span> ${esc(i.text)}</li>`).join('')}</ul></li>
        <li><h4>What remains unverified</h4><ul>${A.unverified(ll, lte, l).map(x => `<li>${esc(x)}</li>`).join('')}</ul></li>
        <li><h4>Practical research action</h4><p>${esc(A.action(ll, lte, l))}</p></li>
      </ol>
      ${compact ? '' : `<div class="ins-actions"><button class="btn sm" data-go="brief">Add to briefing ›</button><button class="btn sm ghost" data-proto="${ll.id}|${lte.id}">Draft joint protocol ›</button><button class="btn sm ghost" data-close-link>Close</button></div>`}
    </div>`;
  };

  function render() {
    if (A.S.view !== 'explore') return;
    const S = A.S; let html;
    if (S.link) html = A.dossierHTML(S.link.ll, S.link.lte) + '<hr>' + (S.selected ? (S.selected.type === 'll' ? llPanel(A.llById.get(S.selected.id)) : ltePanel(A.lteById.get(S.selected.id))) : '');
    else if (S.selected && S.selected.type === 'll') html = llPanel(A.llById.get(S.selected.id));
    else if (S.selected && S.selected.type === 'lte') html = ltePanel(A.lteById.get(S.selected.id));
    else html = overview();
    el().innerHTML = (S.selected ? '<button class="back" data-clear>‹ Overview</button>' : '') + html;
    el().scrollTop = 0;
  }
  A.renderInspector = render;
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-ll],[data-link],[data-clear],[data-close-link],[data-go],[data-proto],[data-lte]');
    if (!t) return;
    if (t.dataset.ll && !t.closest('.cd-grid')) A.select({ type: 'll', id: t.dataset.ll }, 'list');
    else if (t.dataset.lte) A.select({ type: 'lte', id: t.dataset.lte }, 'list');
    else if (t.dataset.link) { const [a, b] = t.dataset.link.split('|'); A.selectLink(a, b); }
    else if (t.hasAttribute('data-clear')) A.set({ selected: null, link: null }, 'clear');
    else if (t.hasAttribute('data-close-link')) A.set({ link: null }, 'close-link');
    else if (t.dataset.go) A.go(t.dataset.go);
    else if (t.dataset.proto) { const [a, b] = t.dataset.proto.split('|'); A.S.cdLL = a; A.go('codesign'); A.cdDraftFor && A.cdDraftFor(a, b); }
  });
  A.on('state', render);
})();
