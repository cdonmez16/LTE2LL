/* LTE2LL v1.0 — evidence briefing: compiled from the current selection; exports Markdown, JSON, CSV, print. */
(function () {
  'use strict';
  const A = window.A, esc = A.esc;
  function context() {
    const S = A.S; let ll = null, lte = null, links = [];
    if (S.selected && S.selected.type === 'll') { ll = A.llById.get(S.selected.id); links = A.linksForLL(ll); }
    else if (S.selected && S.selected.type === 'lte') { lte = A.lteById.get(S.selected.id); links = A.linksForLTE(lte); }
    else links = A.overviewLinks(3);
    let focus = S.link ? A.assess(A.llById.get(S.link.ll), A.lteById.get(S.link.lte)) : links[0] || null;
    return { ll, lte, links, focus };
  }
  function linkRow(l) { const ll = A.llById.get(l.ll), t = A.lteById.get(l.lte);
    return { tier: l.tier, living_lab: ll.name, ll_id: ll.id, ll_country: ll.country, ll_location_class: ll.geometry_class, lte: t.name, lte_id: t.id, lte_site: t.site, lte_country: t.country,
      lte_period: (t.start_year || '?') + '-' + (t.ongoing ? 'ongoing' : t.status), shared_practices: l.shared.map(A.pLabel), documented_needs: l.needDoc.map(A.oLabel), not_documented_needs: l.needGap.map(A.oLabel),
      distance_km: l.distReliable ? l.dist : '', lte_coordinate: t.spatial_use, lte_parameters: t.parameters, lte_institution: t.institution, lte_reference: t.doi || t.references || '', lte_source: t.source }; }
  function build() {
    const c = context(); const S = A.S; const md = []; const date = new Date().toISOString().slice(0, 10);
    const title = c.ll ? `Evidence briefing — ${c.ll.name}` : c.lte ? `Evidence briefing — ${c.lte.name}` : `Evidence briefing — LTE–LL candidate connections, ${A.scopeText()}`;
    md.push('# ' + title, '', `Generated ${date} with LTE2LL v1.0 (data build ${A.D.meta.build_date}). Scope: ${A.scopeText()}; link search range: ${S.linkRange}; minimum tier: ${S.minTier}.`, '');
    md.push('## Key messages');
    const nA = c.links.filter(l => l.tier === 'A').length, nB = c.links.filter(l => l.tier === 'B').length;
    if (c.ll) {
      md.push(`- **${c.ll.name}** (${c.ll.country}) names ${c.ll.practices.map(A.pLabel).join(', ').toLowerCase() || 'no detectable practice theme'}${c.ll.needs.length ? ' and needs evidence on ' + c.ll.needs.map(A.oLabel).join(', ').toLowerCase() : ''}.`);
      md.push(`- ${c.links.length} candidate LTEs in range (${nA} tier A, ${nB} tier B). These are thematic metadata overlaps, not demonstrated transferability.`);
      const gaps = A.practiceGapsForLL(c.ll); if (gaps.length) md.push(`- Experimental gap: no LTE in range tests ${gaps.map(A.pLabel).join(', ').toLowerCase()}.`);
    } else if (c.lte) {
      md.push(`- **${c.lte.name}** (${c.lte.site}, ${c.lte.country}, ${c.lte.start_year || '?'}–${c.lte.ongoing ? 'ongoing' : c.lte.status}) tests ${c.lte.practices.map(A.pLabel).join(', ').toLowerCase() || 'no detected theme'}; documented parameters: ${c.lte.outcomes_documented.map(A.oLabel).join(', ').toLowerCase() || 'none'}.`);
      md.push(`- ${c.links.length} Living Labs could draw on it (${nA} tier A, ${nB} tier B).`);
    } else {
      md.push(`- ${A.ltes.filter(A.lteInScope).length} LTEs and ${A.lls.filter(r => r.matchable && A.llInScope(r)).length} matchable Living Labs in scope; ${c.links.length} best candidate connections (3 per LL).`);
    }
    md.push('');
    md.push('## For whom');
    md.push('- **Researchers:** use the link table to identify LTE holders with treatment contrasts and indicators relevant to LL questions; request plot-level data before drawing conclusions.');
    md.push('- **Living Lab coordinators:** use tier A/B links to plan paired on-farm comparisons and to align monitoring indicators with long-term experiments.');
    md.push('- **Policy & funders:** experimental and monitoring gaps indicate where long-term infrastructure (LTE continuation, LL monitoring) lacks coverage for practices promoted by Living Labs.', '');
    md.push('## Candidate connections');
    md.push('| Tier | Living Lab | LTE (country, period) | Shared practices | Documented LL needs | Distance |', '|---|---|---|---|---|---|');
    c.links.slice(0, 20).forEach(l => { const r = linkRow(l); md.push(`| ${r.tier} | ${r.living_lab} | ${r.lte} (${r.lte_country}, ${r.lte_period}) | ${r.shared_practices.join(', ')} | ${r.documented_needs.join(', ') || '—'} | ${r.distance_km === '' ? 'n/a' : r.distance_km + ' km'} |`); });
    if (c.links.length > 20) md.push('', `(${c.links.length - 20} further links in the CSV export.)`);
    md.push('');
    if (c.focus) {
      const ll = A.llById.get(c.focus.ll), t = A.lteById.get(c.focus.lte), l = c.focus;
      md.push(`## Link dossier: ${ll.name} ↔ ${t.name}`);
      md.push(`1. **Why identified:** ${A.TIER_TEXT[l.tier]}. Shared: ${l.shared.map(A.pLabel).join(', ')}${l.needDoc.length ? '; documented needs: ' + l.needDoc.map(A.oLabel).join(', ') : ''}.`);
      md.push(`2. **Relevant practice/outcome:** ${t.category || 'category not recorded'}; parameters: ${t.parameters && t.parameters !== 'Unknown' ? t.parameters : 'not documented'}.`);
      md.push(`3. **Documented knowledge:** metadata only (${t.source}${t.doi ? '; DOI ' + t.doi : ''}${t.references ? '; ' + t.references : ''}); results not included.`);
      md.push('4. **What the LL could learn:** ' + A.learnings(ll, t, l).join(' '));
      md.push('5. **Local conditions to assess:** ' + A.conditions(ll, t, l).join(' '));
      md.push('6. **LL contribution back:** ' + A.contributions(ll, l).map(x => x.kind + ' — ' + x.text).join(' '));
      md.push('7. **Unverified:** ' + A.unverified(ll, t, l).join(' '));
      md.push('8. **Practical action:** ' + A.action(ll, t, l), '');
    }
    if (c.ll) {
      const inputs = A.inputsFor(c.ll.id);
      md.push('## Stakeholder inputs (not verified evidence)');
      if (inputs.length) inputs.forEach(i => md.push(`- [${A.ROLES[i.role].label}; ${i.type}; ${i.conf}] ${i.text}`)); else md.push('- None recorded in this browser.');
      md.push('');
    }
    md.push('## Data and limitations');
    md.push('- LTE metadata: BonaRes LTE Overview Map (https://tools.bonares.de/ltfe/), snapshot ' + A.D.meta.build_date + '; coordinates screened against Natural Earth 1:10m countries and a GeoNames gazetteer; ' + A.D.meta.counts.lte_corrected + ' coordinates corrected with documented sources (see provenance tables).');
    md.push('- Living Labs: official project pages, ZALF IAT Living Lab Explorer, PREPSOIL map (self-registered locations).');
    md.push('- Themes are keyword-derived from titles/descriptions; outcome evidence means “parameter is measured”, not “effect shown”. No transfer probability is computed.');
    md.push('- Distances are context information only; climate and soil similarity are not yet assessed quantitatively.');
    const json = { title, generated: date, app: 'LTE2LL v1.0', data_build: A.D.meta.build_date, scope: { countries: [...S.countries], link_range: S.linkRange, min_tier: S.minTier }, selection: S.selected, links: c.links.map(linkRow), focus_link: c.focus ? linkRow(c.focus) : null, stakeholder_inputs: c.ll ? A.inputsFor(c.ll.id) : [], caveat: 'Candidate thematic connections from metadata; not proven transferability or existing collaboration.' };
    return { md: md.join('\n'), json, rows: c.links.map(linkRow), c };
  }
  A.buildBriefing = build;
  function render() {
    if (A.S.view !== 'brief') return;
    const b = build();
    document.getElementById('briefing').innerHTML = A.mdToHtml(b.md.replace(/^\|.*\|$/gm, '')) .replace('<h3>Candidate connections</h3>', '<h3>Candidate connections</h3>' + table(b.rows.slice(0, 20)));
  }
  function table(rows) {
    if (!rows.length) return '<p class="muted">No candidate connections in the current scope.</p>';
    return `<table class="brief-table"><thead><tr><th>Tier</th><th>Living Lab</th><th>LTE</th><th>Shared practices</th><th>Documented needs</th><th class="r">km</th><th>LTE coordinate</th></tr></thead><tbody>${rows.map(r => `<tr><td><span class="tier t${r.tier}">${r.tier}</span></td><td>${esc(r.living_lab)}<div class="muted small">${esc(r.ll_country)}</div></td><td>${esc(r.lte)}<div class="muted small">${esc(r.lte_country)} · ${esc(r.lte_period)}</div></td><td>${esc(r.shared_practices.join(', '))}</td><td>${esc(r.documented_needs.join(', ')) || '—'}</td><td class="r">${r.distance_km === '' ? 'n/a' : r.distance_km}</td><td class="small">${esc(r.lte_coordinate.replace(/_/g, ' '))}</td></tr>`).join('')}</tbody></table>`;
  }
  A.on('state', render); A.renderBrief = render;
  A.initBrief = () => {
    const slug = () => { const s = A.S.selected; return s ? s.id : 'scope'; };
    document.getElementById('briefMd').addEventListener('click', () => A.download(`lte2ll_briefing_${slug()}.md`, build().md, 'text/markdown;charset=utf-8'));
    document.getElementById('briefJson').addEventListener('click', () => A.download(`lte2ll_briefing_${slug()}.json`, JSON.stringify(build().json, null, 1), 'application/json'));
    document.getElementById('briefCsv').addEventListener('click', () => A.download(`lte2ll_links_${slug()}.csv`, A.csv(build().rows), 'text/csv;charset=utf-8'));
    document.getElementById('briefPrint').addEventListener('click', () => window.print());
  };
})();
