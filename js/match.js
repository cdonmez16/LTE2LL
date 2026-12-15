/* LTE2LL v1.0 — transparent metadata-based matching (no probabilities).
   A candidate link LL ↔ LTE exists when both records share ≥1 practice theme.
   Tier A: ≥2 shared practices AND ≥1 LL outcome need documented among the LTE's measured parameters.
   Tier B: ≥2 shared practices, OR 1 shared practice + ≥1 documented outcome need.
   Tier C: exactly 1 shared practice, no documented outcome need.
   Ordering inside a tier: shared practices, documented needs, distance band (<500 / 500–1500 / >1500 km), experiment duration, distance. */
(function () {
  'use strict';
  const A = window.A;
  const TIER_RANK = { A: 3, B: 2, C: 1 };
  A.TIER_RANK = TIER_RANK;
  A.TIER_TEXT = {
    A: 'Tier A — ≥2 shared practice themes and ≥1 LL outcome need documented in the LTE parameters',
    B: 'Tier B — ≥2 shared practice themes, or 1 shared theme plus a documented outcome need',
    C: 'Tier C — 1 shared practice theme only (scoping-level overlap)'
  };
  const tierOK = t => TIER_RANK[t] >= TIER_RANK[A.S.minTier];

  function assess(ll, lte) {
    const shared = ll.practices.filter(p => lte.practices.includes(p));
    if (!shared.length) return null;
    const needDoc = ll.needs.filter(o => lte.outcomes_documented.includes(o));
    const needTitle = ll.needs.filter(o => (lte.outcomes_title || []).includes(o) && !needDoc.includes(o));
    let tier = 'C';
    if (shared.length >= 2 && needDoc.length >= 1) tier = 'A';
    else if (shared.length >= 2 || needDoc.length >= 1) tier = 'B';
    const distOK = lte.spatial_use !== 'excluded_from_distance';
    const dist = A.km(ll.lat, ll.lon, lte.lat, lte.lon);
    const llOnly = ll.practices.filter(p => !lte.practices.includes(p));
    const needGap = ll.needs.filter(o => !lte.outcomes_documented.includes(o));
    return { ll: ll.id, lte: lte.id, tier, shared, needDoc, needTitle, llOnly, needGap,
      dist: Math.round(dist), distReliable: distOK && lte.spatial_use !== undefined,
      sameCountry: ll.country.split(' / ').includes(lte.country),
      dur: lte.duration_years || 0 };
  }
  A.assess = assess;
  // distance band: 0 = <500 km, 1 = 500-1500 km, 2 = >1500 km or not interpretable (context, not a similarity measure)
  const band = l => !l.distReliable ? 2 : l.dist < 500 ? 0 : l.dist < 1500 ? 1 : 2;
  A.distBand = band;
  const order = (a, b) => TIER_RANK[b.tier] - TIER_RANK[a.tier] || b.shared.length - a.shared.length || b.needDoc.length - a.needDoc.length || band(a) - band(b) || (b.dur || 0) - (a.dur || 0) || a.dist - b.dist;
  A.linkOrder = order;

  function lteCandidatesInRange(ll) {
    const r = A.S.linkRange;
    return A.ltes.filter(x => r === 'europe' ? true : r === 'same' ? ll.country.split(' / ').includes(x.country) : A.lteInScope(x));
  }
  function llCandidatesInRange(lte) {
    const r = A.S.linkRange;
    return A.lls.filter(x => x.matchable && (r === 'europe' ? true : r === 'same' ? x.country.split(' / ').includes(lte.country) : A.llInScope(x)));
  }
  A.linksForLL = (ll, opts = {}) => {
    const out = [];
    for (const lte of lteCandidatesInRange(ll)) { const a = assess(ll, lte); if (a && (opts.all || tierOK(a.tier))) out.push(a); }
    return out.sort(order);
  };
  A.linksForLTE = (lte, opts = {}) => {
    const out = [];
    for (const ll of llCandidatesInRange(lte)) { const a = assess(ll, lte); if (a && (opts.all || tierOK(a.tier))) out.push(a); }
    return out.sort(order);
  };
  // overview network: best K links per matchable LL in country scope
  A.overviewLinks = (k = 4) => {
    const res = [];
    A.lls.filter(l => l.matchable && A.llInScope(l)).forEach(ll => res.push(...A.linksForLL(ll).slice(0, k)));
    return res;
  };
  // linked (matched) ids for "matched sites only"
  A.matchedSets = (links) => ({ ll: new Set(links.map(l => l.ll)), lte: new Set(links.map(l => l.lte)) });

  // derived LL → LTE contributions for a link or an LL
  A.contributions = (ll, link) => {
    const items = [];
    const llOnly = link ? link.llOnly : ll.practices;
    if (link && link.llOnly.length) items.push({ kind: 'Untested intervention (relative to this LTE)', text: 'The LL works on ' + link.llOnly.map(A.pLabel).join(', ') + ', which this LTE does not test. LL sites could pilot these practices beside the LTE contrast or propose them as a new LTE treatment.' });
    if (link && link.needGap.length) items.push({ kind: 'Monitoring gap', text: 'LL outcome needs not documented in this LTE’s parameters: ' + link.needGap.map(A.oLabel).join(', ') + '. LL monitoring could add these indicators or motivate re-sampling of archived LTE soils.' });
    items.push({ kind: 'Context diversity', text: 'Real-farm conditions of ' + ll.name + ' (' + ll.country + ') extend the environmental and management range covered by plot experiments; useful to test whether LTE effects hold outside station conditions.' });
    items.push({ kind: 'Feasibility & adoption knowledge', text: 'Farmer and advisor experience on cost, labour, machinery and timing — information LTE metadata does not record.' });
    const gaps = A.practiceGapsForLL(ll);
    if (gaps.length) items.push({ kind: 'New experimental question', text: 'No LTE in the link range tests ' + gaps.map(A.pLabel).join(', ') + ' — a candidate theme for a new or adapted long-term experiment.' });
    return items;
  };
  A.practiceGapsForLL = ll => ll.practices.filter(p => !lteCandidatesInRange(ll).some(x => x.practices.includes(p)));

  // what the LL could learn (templated, source-traceable)
  A.learnings = (ll, lte, link) => {
    const out = [];
    link.shared.forEach(p => {
      const docs = link.needDoc.length ? link.needDoc : lte.outcomes_documented.slice(0, 3);
      out.push(`${lte.duration_years ? lte.duration_years + '-year ' : 'Long-term '}response${docs.length ? ' of ' + docs.map(A.oLabel).join(', ').toLowerCase() : ''} to ${A.pLong(p).toLowerCase()} at ${lte.site || lte.name}${lte.soil_wrb ? ' (' + lte.soil_wrb + (lte.texture ? ', ' + lte.texture : '') + ')' : ''}.`);
    });
    return out.slice(0, 4);
  };
  A.conditions = (ll, lte, link) => {
    const c = [];
    c.push(link.distReliable ? `Distance ${link.dist.toLocaleString()} km${link.sameCountry ? ' (same country)' : ' (cross-border)'} — check climate and soil similarity; proximity alone does not imply comparability.` : 'LTE coordinate is a placeholder; distance is not interpretable.');
    c.push(lte.soil_wrb || lte.texture ? `LTE soil: ${[lte.soil_wrb, lte.texture].filter(Boolean).join(', ')} — compare with dominant LL soils.` : 'LTE soil type not recorded in the metadata — obtain from the experiment holder.');
    c.push(`LTE land use: ${lte.landuse || 'not recorded'}; LL production systems: see LL profile.`);
    c.push('Treatment levels, crop sequence and management intensity of the LTE versus local farm practice.');
    if (ll.geometry_class !== 'verified_site') c.push('LL location is ' + (A.GEOM[ll.geometry_class] || {}).label.toLowerCase() + '; identify the actual farms before site-specific comparison.');
    return c;
  };
  A.unverified = (ll, lte, link) => {
    const u = ['Practice themes are derived from record titles/categories by keyword rules (taxonomy v' + A.TAX.version + '), not from treatment protocols.'];
    if (!lte.outcomes_documented.length) u.push('No measured parameters are documented for this LTE in the BonaRes metadata.');
    else u.push('Documented parameters indicate what is measured, not the direction or size of effects.');
    if (lte.spatial_use !== 'precise') u.push('LTE coordinate: ' + (A.LTE_USE[lte.spatial_use] || lte.spatial_use) + '.');
    u.push('LL location: ' + (A.GEOM[ll.geometry_class] || {}).label + '.');
    if (ll.source === 'PREPSOIL map') u.push('LL description is self-reported on the PREPSOIL map.');
    if (!lte.ongoing) u.push('LTE status: ' + (lte.status || 'unknown') + ' — data availability must be confirmed.');
    return u;
  };
  A.action = (ll, lte, link) => {
    const inst = lte.institution || 'the experiment holder';
    if (link.tier === 'A') return `Request plot-level data on ${link.needDoc.map(A.oLabel).join(', ').toLowerCase()} for the ${link.shared.map(A.pLabel).join(' / ').toLowerCase()} treatments from ${inst}; co-design a paired on-farm comparison in ${ll.name} that mirrors the LTE contrast and uses the same indicators.`;
    if (link.tier === 'B') return `Confirm with ${inst} which treatments and indicators address ${link.shared.map(A.pLabel).join(' / ').toLowerCase()}; if suitable, organise a joint field visit and agree a minimum common indicator set.`;
    return `Scoping only: review published results of this LTE on ${link.shared.map(A.pLabel).join(', ').toLowerCase()} before contacting the holder.`;
  };
})();
