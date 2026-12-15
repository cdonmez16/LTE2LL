/* LTE2LL v1.0 — core: data access, state, event bus, utilities.  Classic script (works from file:// and GitHub Pages). */
(function () {
  'use strict';
  const D = window.LTE2LL_DATA;
  if (!D) { document.body.innerHTML = '<p style="padding:2em">Data file data/lte2ll_data.js could not be loaded.</p>'; return; }
  const TAX = D.meta.taxonomy;
  const A = (window.A = window.A || {});
  A.D = D; A.TAX = TAX;
  A.P = TAX.practices; A.O = TAX.outcomes;
  A.PK = Object.keys(TAX.practices); A.OK = Object.keys(TAX.outcomes);

  // ---------- records (Europe scope, mapped) ----------
  A.ltes = D.ltes.filter(r => r.europe && r.lat != null);
  A.lls = D.lls.filter(r => r.europe && r.mappable !== false && r.lat != null);
  A.lteById = new Map(D.ltes.map(r => [r.id, r]));
  A.llById = new Map(D.lls.map(r => [r.id, r]));
  A.regionsByLL = new Map();
  (D.regions.features || []).forEach(f => A.regionsByLL.set(f.properties.ll_id, f));

  // country list (Europe) with counts
  const cc = new Map();
  A.ltes.forEach(r => { const c = cc.get(r.country) || { name: r.country, iso2: r.iso2, lte: 0, ll: 0 }; c.lte++; cc.set(r.country, c); });
  A.lls.forEach(r => { r.countryKey = r.country.split(' / ')[0]; const c = cc.get(r.countryKey) || { name: r.countryKey, iso2: r.iso2, lte: 0, ll: 0 }; c.ll++; cc.set(r.countryKey, c); });
  A.countries = [...cc.values()].sort((a, b) => a.name.localeCompare(b.name));

  // ---------- state + bus ----------
  A.S = {
    view: 'explore', countries: new Set(), linkRange: 'europe', minTier: 'B',
    layers: { lte: true, ll: true, lh: false, es: false, links: true, matched: false, regions: true, graticule: true },
    selected: null,            // {type:'ll'|'lte', id}
    link: null,                // {ll, lte}
    cell: null,                // {kind:'po'|'supply', a, b, label}
    sankeyDir: 'fwd', role: 'farmer', cdLL: null
  };
  const subs = {};
  A.on = (ev, fn) => { (subs[ev] = subs[ev] || []).push(fn); };
  A.emit = (ev, payload) => { (subs[ev] || []).forEach(fn => { try { fn(payload); } catch (e) { console.error(ev, e); } }); };
  A.set = (patch, reason) => { Object.assign(A.S, patch); A.emit('state', { patch, reason }); };

  // ---------- utilities ----------
  A.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  A.fold = s => ' ' + String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ') + ' ';
  const rx = kws => new RegExp(kws.map(k => {
    k = A.fold(k).trim(); const e = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return k.startsWith('=') ? '(?<![a-z0-9])' + e(k.slice(1)) + '(?![a-z0-9])' : e(k);
  }).join('|'));
  A.PRX = Object.fromEntries(A.PK.map(k => [k, rx(TAX.practices[k].kw)]));
  A.ORX = Object.fromEntries(A.OK.map(k => [k, rx(TAX.outcomes[k].kw.concat(TAX.ll_needs_extra[k] || []))]));
  A.textPractices = t => { const f = A.fold(t); return A.PK.filter(k => A.PRX[k].test(f)); };
  A.textOutcomes = t => { const f = A.fold(t); return A.OK.filter(k => A.ORX[k].test(f)); };
  A.km = (a, b, c, d) => { const R = 6371, t = Math.PI / 180, p1 = a * t, p2 = c * t, dp = p2 - p1, dl = (d - b) * t;
    const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  A.pLabel = k => (A.P[k] || {}).short || k;
  A.pLong = k => (A.P[k] || {}).label || k;
  A.oLabel = k => (A.O[k] || {}).label || k;
  A.oShort = k => (A.O[k] || {}).short || A.oLabel(k);
  A.chip = (k, kind, extra) => `<span class="chip ${kind || ''} ${extra || ''}" title="${A.esc(kind === 'o' ? A.oLabel(k) : A.pLong(k))}">${A.esc(kind === 'o' ? A.oLabel(k) : A.pLabel(k))}</span>`;
  A.download = (name, text, type) => {
    const b = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    A.toast('Downloaded ' + name);
  };
  A.toast = msg => { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(A._tt); A._tt = setTimeout(() => t.classList.remove('on'), 2600); };
  A.csv = rows => { if (!rows.length) return ''; const k = Object.keys(rows[0]); const q = v => { v = v == null ? '' : Array.isArray(v) ? v.join('; ') : String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return [k.join(',')].concat(rows.map(r => k.map(x => q(r[x])).join(','))).join('\n'); };

  // human-readable geometry / precision classes
  A.GEOM = {
    verified_site: { label: 'Verified site location', sym: 'site', note: 'Field/site coordinate from an official project source.' },
    official_region: { label: 'Official LL region (polygon)', sym: 'region', note: 'Official Living Lab boundary; point is a representative point inside the region.' },
    documented_region: { label: 'Documented region (polygon)', sym: 'region', note: 'Region named on the official LL page; polygon from Natural Earth admin units; point is a reference inside it.' },
    network_reference: { label: 'Network / coordination reference', sym: 'ref', note: 'Multi-site network; point marks a documented coordination or launch location, not a field.' },
    regional_reference: { label: 'Regional reference point', sym: 'ref', note: 'Region/catchment documented; point is a labelled reference, not a field.' },
    registered_point: { label: 'Self-registered map point (PREPSOIL)', sym: 'reg', note: 'Location entered by the initiative on the PREPSOIL map; not independently verified.' }
  };
  A.LTE_USE = {
    precise: 'Site-level coordinate (≥3 decimals, plausibility-checked)',
    approximate: 'Approximate coordinate (low precision, shared station point, or locality reference)',
    excluded_from_distance: 'Placeholder coordinate — excluded from distance-based ranking'
  };
  A.inScopeCountry = name => A.S.countries.size === 0 || A.S.countries.has(name);
  A.lteInScope = r => A.inScopeCountry(r.country);
  A.llInScope = r => A.S.countries.size === 0 || A.S.countries.has(r.countryKey) || r.country.split(' / ').some(c => A.S.countries.has(c));
  A.scopeText = () => A.S.countries.size ? [...A.S.countries].join(', ') : 'All Europe';
})();
