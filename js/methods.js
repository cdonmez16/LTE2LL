/* LTE2LL v1.0 — data & methods view (rendered from the data build so numbers always match). */
(function () {
  'use strict';
  const A = window.A, esc = A.esc;
  function render() {
    if (A.S.view !== 'methods' || A._methodsDone) return;
    const all = A.D.ltes, m = A.D.meta;
    const st = d3.rollups(all, v => v.length, d => d.coord_status).sort((a, b) => b[1] - a[1]);
    const corr = all.filter(r => (r.coord_status || '').startsWith('corrected'));
    const geo = d3.rollups(A.D.lls, v => v.length, d => d.geometry_class).sort((a, b) => b[1] - a[1]);
    const STATUS = { original_plausible: 'Original coordinate, ≥3 decimals, inside stated country, not flagged', original_plausible_low_precision: 'Original, 2 decimals (~1 km)', low_precision: 'Original, 1 decimal (~10 km)', reviewed_retained: 'Gazetteer flag reviewed manually; retained (homonym or farm away from town)', reviewed_retained_low_precision: 'Reviewed; retained; low precision', corrected_authoritative_source: 'Corrected from an authoritative site table (SLU 2022)', corrected_locality_reference: 'Replaced by documented locality reference (station town)', corrected_probable_transcription_error: 'Corrected evident transcription error (digit/decimal)', outside_stated_country: 'Point outside stated country — retained, flagged', placeholder_retained: 'Integer/half-degree placeholder — retained, excluded from distances', missing: 'No coordinate — not mapped', coastal_or_border_generalisation: 'Just outside generalised coastline/border — not moved' };
    document.getElementById('methods').innerHTML = `
      <h2>1. Sources</h2>
      <table class="brief-table"><tbody>
        <tr><th>LTE metadata (primary)</th><td>BonaRes LTE Overview Map, <a href="https://tools.bonares.de/ltfe/" target="_blank" rel="noopener">tools.bonares.de/ltfe</a> — snapshot ${esc(m.build_date)} of all ${all.filter(r => r.source.startsWith('BonaRes')).length} published records.</td></tr>
        <tr><th>LTE enrichment</th><td>Workbook import used by LTE2LL v0.8.9 (WRB soil group, texture, farming category, references) joined by experiment name; ${all.filter(r => r.source.startsWith('LTE2LL')).length} records not in the live map kept as supplementary (flagged).</td></tr>
        <tr><th>Living Labs</th><td>Official pages of LILAS4SOILS, GOV4ALL, SOILCRATES and ZALF; ZALF IAT Living Lab Explorer (<a href="https://iat-dml.github.io/living-lab-explorer/" target="_blank" rel="noopener">official LL boundaries</a>); PREPSOIL map of Living Labs and Lighthouses (${A.D.lls.filter(r => r.source === 'PREPSOIL map').length} records, self-registered; <a href="https://prepsoil.eu/living-labs-and-lighthouses/map" target="_blank" rel="noopener">prepsoil.eu</a>).</td></tr>
        <tr><th>Basemap & regions</th><td>Natural Earth 1:10m Admin-0 countries and Admin-1 units (public domain), simplified to ~0.006°; displayed in ETRS89 Lambert Azimuthal Equal-Area (EPSG:3035), the European statistical reference projection. No tile server is used.</td></tr>
      </tbody></table>
      <h2>2. LTE coordinate verification (${all.length} records)</h2>
      <p>Each coordinate was (a) tested against Natural Earth 1:10m country polygons, (b) classified by decimal precision, (c) checked for placeholder values (integer/half degrees), (d) checked for identical coordinates shared by different sites, and (e) screened against the GeoNames cities1000 gazetteer by site name. Gazetteer flags were reviewed manually because many station names have homonyms. Coordinates were changed only with a documented source; they were never moved to fit the generalised land mask.</p>
      <table class="brief-table"><thead><tr><th>Verification status</th><th class="r">Records</th><th>Meaning</th></tr></thead><tbody>${st.map(([k, v]) => `<tr><td><code>${esc(k)}</code></td><td class="r">${v}</td><td>${esc(STATUS[k] || '')}</td></tr>`).join('')}</tbody></table>
      <h3>Corrected coordinates (${corr.length})</h3>
      <table class="brief-table"><thead><tr><th>Record</th><th>Site</th><th>Status</th><th>Note / source</th></tr></thead><tbody>${corr.map(r => `<tr><td>${esc(r.name)}<div class="muted small">${esc(r.id)} · ${esc(r.country)}</div></td><td>${esc(r.site)}<div class="mono small">${r.lat}, ${r.lon}</div></td><td class="small">${esc(r.coord_status.replace(/_/g, ' '))}</td><td class="small">${esc(r.coord_note || '')}</td></tr>`).join('')}</tbody></table>
      <p class="small">Full per-record table: <code>provenance/lte_coordinate_verification.csv</code>; corrections with original and corrected values, shift, source, reason, precision and status: <code>provenance/lte_coordinate_corrections.csv</code>.</p>
      <h2>3. Living Lab locations (${A.D.lls.length} records)</h2>
      <table class="brief-table"><thead><tr><th>Location class</th><th class="r">Records</th><th>Map symbol & meaning</th></tr></thead><tbody>${geo.map(([k, v]) => `<tr><td>${esc((A.GEOM[k] || {}).label || k)}</td><td class="r">${v}</td><td class="small"><span class="sym sym-${(A.GEOM[k] || {}).sym}"></span> ${esc((A.GEOM[k] || {}).note || '')}</td></tr>`).join('')}</tbody></table>
      <p class="small">Islands and coasts: Lesvos and Menorca are shown as their Natural Earth 1:10m island outlines; Granada, Landes, Drôme, the Irish Mid-West counties and the three northern Dutch provinces as admin-unit polygons; the five ZALF IAT Living Labs as their official NUTS-3 based boundaries. Per-LL decisions: <code>provenance/ll_geometry_provenance.csv</code>.</p>
      <h2>4. Matching framework</h2>
      <p><b>Scientific question.</b> How can long-term experimental knowledge support Living Lab research (LTE → LL), and what can Living Labs contribute back to long-term experimental research (LL → LTE)?</p>
      <p><b>Themes.</b> ${A.PK.length} management-practice themes and ${A.OK.length} outcome themes are detected with transparent keyword rules (English and German) in LTE titles/categories/land use and in LL descriptions. LTE outcomes are split into <i>documented</i> (listed among BonaRes measured parameters) and <i>title-inferred</i>. Only documented outcomes count as evidence supply.</p>
      <ul>${A.PK.map(k => `<li><b>${esc(A.pLong(k))}</b> — <span class="small muted">${esc(A.P[k].kw.slice(0, 12).join(', '))}${A.P[k].kw.length > 12 ? ', …' : ''}</span></li>`).join('')}</ul>
      <p><b>Candidate connection.</b> A Living Lab and an LTE are linked when they share at least one practice theme. ${Object.values(A.TIER_TEXT).map(esc).join('. ')}. No probability or transferability score is computed. Within a tier, links are ordered by number of shared themes, number of documented needs, distance band (&lt;500, 500–1500, &gt;1500 km), experiment duration and distance; distance is context for planning (visits, comparable conditions), not a similarity measure.</p>
      <p><b>Matchable Living Labs.</b> Living Labs (and LL/Lighthouse combinations) in Europe with Agriculture or Forestry category and at least one detected practice theme (${A.D.lls.filter(r => r.matchable).length}). Lighthouses and experimentation sites are mapped but not matched.</p>
      <h2>5. Definitions of displayed quantities</h2>
      <ul>
        <li><b>Practice–outcome matrix cell</b>: number of LTEs in scope with the practice theme and the outcome among documented parameters.</li>
        <li><b>Evidence supply cell</b>: number of LTEs in a country with the practice theme.</li>
        <li><b>Demand vs supply bars</b>: number of matchable LLs naming a theme vs number of LTEs with that theme.</li>
        <li><b>Country exchange cell</b>: number of candidate links (best 5 per LL at the chosen tier) from LLs in a country to LTEs in another.</li>
        <li><b>Sankey band width</b>: number of distinct LTE–practice–outcome–LL pathways among the displayed links.</li>
        <li><b>Distance</b>: great-circle distance between LL reference point and LTE coordinate (km); not shown for placeholder coordinates.</li>
      </ul>
      <h2>6. Main limitations</h2>
      <ul>
        <li>Metadata-based: treatment designs, effect sizes and data access conditions are not part of the dataset.</li>
        <li>Keyword themes can miss practices described with other words, and can over-match general descriptions.</li>
        <li>Most LL locations are regional references or self-registered points; site-level comparison requires farm locations.</li>
        <li>Pedoclimatic similarity (soil, climate zone) is not yet quantified; distance is not a proxy for comparability.</li>
        <li>PREPSOIL registrations are self-reported; registrations are closed and the map is migrating to SOILL.</li>
      </ul>
      <h2>7. Downloads</h2>
      <ul>
        <li><a href="data/ltes.csv" download>data/ltes.csv</a> · <a href="data/ltes.geojson" download>ltes.geojson</a> · <a href="data/ltes.json" download>ltes.json</a></li>
        <li><a href="data/living_labs.csv" download>data/living_labs.csv</a> · <a href="data/living_labs.geojson" download>living_labs.geojson</a> · <a href="data/ll_regions.geojson" download>ll_regions.geojson</a></li>
        <li><a href="provenance/lte_coordinate_verification.csv" download>provenance/lte_coordinate_verification.csv</a> · <a href="provenance/lte_coordinate_corrections.csv" download>lte_coordinate_corrections.csv</a> · <a href="provenance/ll_geometry_provenance.csv" download>ll_geometry_provenance.csv</a></li>
      </ul>`;
    A._methodsDone = true;
  }
  A.on('state', render); A.renderMethods = render;
})();
