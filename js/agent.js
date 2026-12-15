/* LTE2LL v1.0 — local rule-based participatory research agent. No external AI service: keyword parsing + application functions. */
(function () {
  'use strict';
  const A = window.A, esc = A.esc;
  const CTRY = { germany: 'Germany', german: 'Germany', deutschland: 'Germany', france: 'France', french: 'France', spain: 'Spain', spanish: 'Spain', italy: 'Italy', italian: 'Italy', greece: 'Greece', greek: 'Greece', netherlands: 'Netherlands', dutch: 'Netherlands', holland: 'Netherlands', poland: 'Poland', polish: 'Poland', czechia: 'Czechia', czech: 'Czechia', sweden: 'Sweden', swedish: 'Sweden', denmark: 'Denmark', danish: 'Denmark', austria: 'Austria', austrian: 'Austria', hungary: 'Hungary', hungarian: 'Hungary', romania: 'Romania', romanian: 'Romania', belgium: 'Belgium', belgian: 'Belgium', 'united kingdom': 'United Kingdom', uk: 'United Kingdom', britain: 'United Kingdom', british: 'United Kingdom', england: 'United Kingdom', ireland: 'Ireland', irish: 'Ireland', switzerland: 'Switzerland', swiss: 'Switzerland', norway: 'Norway', norwegian: 'Norway', finland: 'Finland', finnish: 'Finland', portugal: 'Portugal', portuguese: 'Portugal', lithuania: 'Lithuania', latvia: 'Latvia', estonia: 'Estonia', slovenia: 'Slovenia', bulgaria: 'Bulgaria', serbia: 'Serbia', ukraine: 'Ukraine', belarus: 'Belarus', turkey: 'Turkey', iceland: 'Iceland', moldova: 'Moldova', luxembourg: 'Luxembourg' };
  const ALIAS = { 'GOV-03': ['menorca', 'minorca'], 'GOV-01': ['lesvos', 'lesbos', 'aegean'], 'GOV-05': ['thyrea', 'kynouria'], 'GOV-02': ['alvelal', 'altiplano'], 'GOV-04': ['solvi', 'drome', 'biovallee'], 'SOILCR-01': ['landes'], 'SOILCR-02': ['granada', 'tierra viva'], 'SOILCR-03': ['soilcrates ireland', 'mid-west ireland', 'clare', 'limerick', 'tipperary'], 'SOILCR-04': ['north netherlands', 'northern netherlands', 'groningen', 'friesland'], 'LILAS-01': ['ibersoill', 'iberian'], 'LILAS-02': ['sofrall', 'southern france'], 'LILAS-03': ['share innovation', 'share living lab', 'po valley'], 'LILAS-04': ['grecfl', 'greece living lab'], 'IAT-DE-01': ['east brandenburg', 'ost-brandenburg', 'oderbruch'], 'IAT-DE-02': ['havelland'], 'IAT-DE-03': ['north hesse', 'north hessian', 'nordhessen'], 'IAT-DE-04': ['hessian low mountain', 'low mountain range', 'vogelsberg'], 'IAT-DE-05': ['rheingau'], 'ZALF-DE-01': ['patchcrop', 'tempelberg'], 'ZALF-DE-02': ['quillow', 'agroscapelab'] };
  const STOP = new Set(['living', 'lab', 'labs', 'soil', 'soils', 'health', 'project', 'farm', 'farms', 'the', 'and', 'for', 'with', 'region', 'network', 'experiment', 'experiments', 'field', 'long', 'term', 'long-term', 'agricultural', 'research', 'station', 'which', 'could', 'what', 'show', 'organic', 'lighthouse', 'agriculture', 'regional', 'germany', 'spain', 'italy', 'france', 'greece', 'netherlands', 'south', 'north', 'east', 'west', 'central']);

  Object.keys(CTRY).forEach(k => STOP.add(k));
  function findLL(q) {
    const f = A.fold(q); let best = null;
    for (const [id, al] of Object.entries(ALIAS)) for (const a of al) if (f.includes(' ' + a) || f.includes(a + ' ') || f.includes(a)) { const sc = 10 + a.length; if (!best || sc > best.sc) best = { id, sc }; }
    if (best) return A.llById.get(best.id);
    for (const r of A.lls) {
      const toks = A.fold(r.name).trim().split(/[^a-z0-9]+/).filter(t => t.length >= 5 && !STOP.has(t));
      const hit = toks.filter(t => new RegExp('(^|[^a-z])' + t + '([^a-z]|$)').test(f));
      if (hit.length) { const sc = hit.reduce((s, t) => s + t.length, 0); if (!best || sc > best.sc) best = { id: r.id, sc }; }
    }
    return best ? A.llById.get(best.id) : null;
  }
  function findLTE(q) {
    const f = A.fold(q); let best = null;
    for (const r of A.ltes) {
      const s = A.fold(r.site).trim(); if (s.length < 4) continue;
      const cands = [s, s.split(/[ ,(/]/)[0]].filter(x => x.length >= 4 && !STOP.has(x) && !CTRY[x]);
      for (const c of cands) if (new RegExp('(^|[^a-z])' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(f)) {
        const sc = c.length * 10 + (r.duration_years || 0) / 10; if (!best || sc > best.sc) best = { r, sc };
      }
    }
    return best && best.r;
  }
  function findCountries(q) { const f = A.fold(q); const out = new Set(); Object.entries(CTRY).forEach(([k, v]) => { if (new RegExp('(^|[^a-z])' + k + '([^a-z]|$)').test(f) && A.countries.some(c => c.name === v)) out.add(v); }); return [...out]; }

  function answer(q) {
    const acts = [], parts = [], limits = [], open = new Set();
    const f = A.fold(q);
    const has = re => re.test(f);
    if (has(/\b(reset|clear|start over)\b/)) { A.set({ countries: new Set(), selected: null, link: null, cell: null }, 'agent'); A.resetExtent(); return { parts: ['Scope reset to all of Europe; selection and filters cleared.'], acts: ['reset filters', 'reset map extent'], limits: [], open: ['explore'] }; }
    const countries = findCountries(q);
    let ll = findLL(q), lte = ll ? null : findLTE(q);
    const prac = A.textPractices(q), outs = A.textOutcomes(q);
    const reverse = has(/contribut|give back|feed ?back|reverse|ll ?(->|to) ?lte|offer/);
    if (countries.length && !ll && !lte) { A.set({ countries: new Set(countries), cell: null }, 'agent'); A.fitCountries(); acts.push('country filter: ' + countries.join(', '), 'zoom to selection'); open.add('explore'); }
    if (ll) {
      A.select({ type: 'll', id: ll.id }, 'agent'); open.add('explore'); open.add('brief'); acts.push('select Living Lab “' + ll.name + '”');
      let links = A.linksForLL(ll);
      if (prac.length) { links = links.filter(l => prac.some(p => l.shared.includes(p))); acts.push('restrict to practices: ' + prac.map(A.pLabel).join(', ')); }
      if (outs.length) { const w = links.filter(l => outs.some(o => A.lteById.get(l.lte).outcomes_documented.includes(o))); if (w.length) { links = w; acts.push('require documented outcome: ' + outs.map(A.oLabel).join(', ')); } else parts.push(`No candidate LTE documents ${outs.map(A.oLabel).join(', ').toLowerCase()} for these practices; showing practice matches only.`); }
      parts.push(`<b>${esc(ll.name)}</b> (${esc(ll.country)}; ${esc((A.GEOM[ll.geometry_class] || {}).label.toLowerCase())}) names ${ll.practices.map(A.pLabel).join(', ').toLowerCase() || 'no detectable practice theme'}${ll.needs.length ? ' and needs evidence on ' + ll.needs.map(A.oLabel).join(', ').toLowerCase() : ''}.`);
      if (reverse) {
        const c = A.contributions(ll, links[0] || null);
        parts.push('What it could contribute back to LTE research:<ul>' + c.map(x => `<li><b>${esc(x.kind)}</b>: ${esc(x.text)}</li>`).join('') + '</ul>');
        acts.push('derive LL → LTE contributions');
      }
      if (links.length) {
        parts.push(`Top candidate LTEs (${links.length} in range, tier ≥ ${A.S.minTier}):<ol>` + links.slice(0, 6).map(l => { const t = A.lteById.get(l.lte); return `<li><a href="#" data-link="${l.ll}|${l.lte}">${esc(t.name)}</a> — ${esc(t.country)}, tier ${l.tier}; shared: ${l.shared.map(A.pLabel).join(', ')}${l.needDoc.length ? '; documents ' + l.needDoc.map(A.oLabel).join(', ').toLowerCase() : ''}; ${l.distReliable ? l.dist + ' km' : 'distance n/a'}</li>`; }).join('') + '</ol>');
        A.selectLink(ll.id, links[0].lte); acts.push('open link dossier for the first candidate');
      } else parts.push('No candidate LTE at the current tier and search range. Try “Tiers A–C” or “All Europe”.');
      limits.push('Links rely on keyword-derived themes from LL descriptions and LTE titles; they indicate thematic overlap only.');
      if (ll.geometry_class !== 'verified_site') limits.push('LL location is ' + (A.GEOM[ll.geometry_class] || {}).label.toLowerCase() + '; distances are indicative.');
    } else if (lte) {
      A.select({ type: 'lte', id: lte.id }, 'agent'); open.add('explore'); acts.push('select LTE “' + lte.name + '” (reverse exploration)');
      const links = A.linksForLTE(lte);
      parts.push(`<b>${esc(lte.name)}</b> (${esc(lte.site)}, ${esc(lte.country)}, since ${lte.start_year || '?'}) — themes: ${lte.practices.map(A.pLabel).join(', ') || 'none detected'}; documented parameters: ${lte.outcomes_documented.map(A.oLabel).join(', ') || 'none'}.`);
      parts.push(links.length ? `Living Labs that might benefit (${links.length}):<ol>` + links.slice(0, 6).map(l => { const x = A.llById.get(l.ll); return `<li><a href="#" data-link="${l.ll}|${l.lte}">${esc(x.name)}</a> — ${esc(x.country)}, tier ${l.tier}; shared: ${l.shared.map(A.pLabel).join(', ')}</li>`; }).join('') + '</ol>' : 'No Living Lab shares a practice theme at the current tier and range.');
      limits.push('Experimental results are not in the dataset; contact the holder (' + (lte.institution || 'not recorded') + ').');
      if (lte.spatial_use !== 'precise') limits.push('Coordinate: ' + A.LTE_USE[lte.spatial_use] + '.');
    } else if (prac.length || outs.length) {
      const p = prac[0];
      if (p) { A.set({ cell: outs.length ? { kind: 'po', a: p, b: outs[0], label: A.pLabel(p) + ' × ' + A.oLabel(outs[0]) } : { kind: 'practice', a: p, label: A.pLabel(p) } }, 'agent'); acts.push('map filter: ' + A.pLabel(p) + (outs.length ? ' × ' + A.oLabel(outs[0]) : '')); }
      const sub = A.ltes.filter(r => A.lteInScope(r) && (!p || r.practices.includes(p)) && (!outs.length || outs.every(o => r.outcomes_documented.includes(o))));
      parts.push(`${sub.length} LTEs in ${esc(A.scopeText())} match ${p ? A.pLong(p).toLowerCase() : ''}${outs.length ? (p ? ' with documented ' : 'documenting ') + outs.map(A.oLabel).join(' and ').toLowerCase() : ''}. Longest-running:<ol>` + sub.sort((a, b) => (b.duration_years || 0) - (a.duration_years || 0)).slice(0, 6).map(r => `<li><a href="#" data-lte="${r.id}">${esc(r.name)}</a> — ${esc(r.country)}, ${r.start_year || '?'}${r.duration_years ? ' (' + r.duration_years + ' yr)' : ''}</li>`).join('') + '</ol>');
      const lls = A.lls.filter(r => r.matchable && A.llInScope(r) && (!p || r.practices.includes(p)));
      parts.push(`${lls.length} Living Labs in scope name ${p ? A.pLabel(p).toLowerCase() : 'these outcomes'}.`);
      open.add('explore'); open.add('intel');
      limits.push('Counts are metadata records; documented parameters indicate measurement, not effect direction.');
    }
    if (has(/\bgaps?\b/)) { open.add('gaps'); acts.push('compute gap assessment for scope ' + A.scopeText()); parts.push('The gap assessment table lists, per practice theme, LL demand, LTE supply and outcome needs not covered by documented LTE parameters.'); }
    if (has(/sankey|pathway|flow/)) { A.set({ sankeyDir: reverse ? 'rev' : 'fwd' }, 'agent'); open.add('intel'); acts.push('open knowledge pathways (' + (reverse ? 'LL → LTE' : 'LTE → LL') + ')'); }
    if (has(/matrix|supply|demand|compare/) && !has(/gap/)) { open.add('intel'); acts.push('update Transfer intelligence matrices for scope'); }
    if (has(/brief|report|summary|export/)) { open.add('brief'); acts.push('compile evidence briefing'); parts.push('The briefing reflects the current selection and can be exported as Markdown, JSON, CSV or PDF.'); }
    if (has(/protocol|co-?design|stakeholder|workshop/)) { if (ll) A.S.cdLL = ll.id; open.add('codesign'); acts.push('set co-design context'); }
    if (has(/why|explain|uncertain|limitation|reliable|unverified|trust/)) {
      const k = A.S.link;
      if (k) { const L_ = A.llById.get(k.ll), T = A.lteById.get(k.lte), l = A.assess(L_, T); parts.push(`Why <b>${esc(L_.name)}</b> ↔ <b>${esc(T.name)}</b>: ${esc(A.TIER_TEXT[l.tier])}. Shared: ${l.shared.map(A.pLabel).join(', ')}${l.needDoc.length ? '; documented needs: ' + l.needDoc.map(A.oLabel).join(', ') : ''}.`); A.unverified(L_, T, l).forEach(u => limits.push(u)); acts.push('explain current link'); }
      else limits.push('Select a link first to get a link-specific explanation. In general: lines are candidate thematic connections from metadata; no transfer probability is computed; LL locations are often regional references.');
    }
    if (!acts.length && !parts.length) parts.push('I could not recognise a Living Lab, LTE site, country or practice in that question. Try e.g. “candidate LTEs for Havelland”, “tillage experiments in Poland”, “what can the Menorca LL contribute?” or “show evidence gaps”.');
    return { parts, acts, limits, open: [...open] };
  }
  const OPEN = { explore: 'View on map', intel: 'Open transfer intelligence', gaps: 'Open gap assessment', brief: 'Open evidence briefing', codesign: 'Open co-design' };
  function log(html, cls) { const d = document.createElement('div'); d.className = 'msg ' + cls; d.innerHTML = html; const L_ = document.getElementById('agentLog'); L_.appendChild(d); L_.scrollTop = L_.scrollHeight; }
  A.ask = q => {
    log(esc(q), 'user');
    const r = answer(q);
    log(r.parts.map(p => `<div>${p}</div>`).join('') + (r.acts.length ? `<div class="acts"><span>Actions executed</span>${r.acts.map(a => `<code>✓ ${esc(a)}</code>`).join('')}</div>` : '') + (r.open && r.open.length ? `<div class="open-btns">${r.open.map(v => `<button class="btn sm ${v === 'explore' ? '' : 'ghost'}" data-agent-open="${v}">${OPEN[v]} ›</button>`).join(' ')}</div>` : '') + (r.limits.length ? `<div class="limits"><span>Evidence limits</span><ul>${r.limits.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''), 'bot');
    A.lastAgent = r; return r;
  };
  A.initAgent = () => {
    const sug = ['Which LTEs could inform the Menorca Living Lab on manure and nutrient losses?', 'Candidate LTEs for the Havelland Living Lab', 'Which Living Labs could use the Bad Lauchstädt experiments?', 'What can the Lesvos Living Lab contribute to LTE research?', 'Tillage experiments in Poland with documented SOC', 'Show the evidence gaps', 'Why is this link proposed?', 'Prepare a briefing'];
    document.getElementById('agentSuggest').innerHTML = sug.map(s => `<button class="sugg">${esc(s)}</button>`).join('');
    document.getElementById('agentSuggest').addEventListener('click', e => { const b = e.target.closest('.sugg'); if (b) { A.ask(b.textContent); } });
    document.getElementById('agentForm').addEventListener('submit', e => { e.preventDefault(); const i = document.getElementById('agentInput'); if (i.value.trim()) { A.ask(i.value.trim()); i.value = ''; } });
    document.getElementById('agentLog').addEventListener('click', e => { const ob = e.target.closest('[data-agent-open]'); if (ob) { const v = ob.dataset.agentOpen; if (v === 'gaps') { A.go('intel'); setTimeout(() => { const g = document.getElementById('gapTable'); g && g.scrollIntoView({ behavior: 'smooth' }); }, 80); } else A.go(v); return; } const a = e.target.closest('a[data-link],a[data-lte]'); if (a) { e.preventDefault(); e.stopPropagation(); if (a.dataset.link) { const [x, y] = a.dataset.link.split('|'); A.go('explore'); A.select({ type: 'll', id: x }); A.selectLink(x, y); } else { A.go('explore'); A.select({ type: 'lte', id: a.dataset.lte }); } } });
    log('Local rule-based agent ready. It recognises countries, Living Labs, LTE sites, practice and outcome terms, and runs the corresponding application functions. Results stay within the metadata.', 'bot');
  };
})();
