/* LTE2LL v1.0 — map: Leaflet + Proj4Leaflet in ETRS89-LAEA (EPSG:3035), offline Natural Earth basemap. */
(function () {
  'use strict';
  const A = window.A;
  const C = { lte: '#2f6690', lteLight: '#8fb3cf', ll: '#16897a', lh: '#6c5b9e', es: '#8a8f98', sel: '#d9822b', A: '#0d5c6b', B: '#2f9fb3', C: '#9cc9d3', land: '#e9e4d8', sea: '#cfdde6', border: '#a99f8c' };
  A.COLORS = C;
  A.OVERVIEW_K = 1;
  A.OVERVIEW_MAX = 18; // capped European overview; selecting a site reveals its own candidate pathways
  let map, baseLayer, gratLayer, lteLayer, llLayer, linkLayer, regionLayer, selLayer, labelLayer, curvedLinkRenderer;
  const lteMarkers = new Map(), llMarkers = new Map();

  // Projected quadratic Bézier routes: smooth, deterministic and independent of browser zoom.
  // Coordinates are converted to EPSG:3035 before offsetting the control point,
  // so a route from a coastal LL does not acquire a misleading linear-degree bend.
  function curvedRoute(ll, lte, key) {
    const a = proj4('EPSG:4326', 'EPSG:3035', [ll.lon, ll.lat]);
    const b = proj4('EPSG:4326', 'EPSG:3035', [lte.lon, lte.lat]);
    const dx = b[0] - a[0], dy = b[1] - a[1], distance = Math.hypot(dx, dy);
    if (!Number.isFinite(distance) || distance < 1) return [[ll.lat,ll.lon],[lte.lat,lte.lon]];
    // Arc is 7–12% of projected distance; capped to keep trans-European paths calm.
    const hash = [...String(key)].reduce((v,ch) => ((v * 31 + ch.charCodeAt(0)) >>> 0), 19);
    const side = hash % 2 ? 1 : -1;
    const bend = side * Math.min(115000, Math.max(14000, distance * .095));
    const control = [(a[0]+b[0])/2 - dy/distance*bend, (a[1]+b[1])/2 + dx/distance*bend];
    const pts = [];
    for (let i=0;i<=26;i++) {
      const t=i/26, u=1-t;
      const px=u*u*a[0]+2*u*t*control[0]+t*t*b[0];
      const py=u*u*a[1]+2*u*t*control[1]+t*t*b[1];
      const lnglat = proj4('EPSG:3035', 'EPSG:4326', [px,py]);
      pts.push([lnglat[1],lnglat[0]]);
    }
    return pts;
  }


  const crs = new L.Proj.CRS('EPSG:3035',
    '+proj=laea +lat_0=52 +lon_0=10 +x_0=4321000 +y_0=3210000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs',
    { resolutions: [16384, 8192, 4096, 2048, 1024, 512, 256, 128, 64, 32], origin: [0, 8000000], bounds: L.bounds([0, 0], [8000000, 8000000]) });

  function graticule() {
    const lines = [];
    for (let lon = -30; lon <= 45; lon += 10) { const pts = []; for (let lat = 27; lat <= 72; lat += 1) pts.push([lat, lon]); lines.push(pts); }
    for (let lat = 30; lat <= 70; lat += 10) { const pts = []; for (let lon = -32; lon <= 46; lon += 1) pts.push([lat, lon]); lines.push(pts); }
    return L.polyline(lines, { color: '#7d93a6', weight: 0.6, opacity: 0.45, dashArray: '2 4', interactive: false });
  }
  function svgIcon(kind, color, size, selected) {
    const s = size, h = s / 2, sw = selected ? 2.6 : 1.6, stroke = selected ? C.sel : '#ffffff';
    let shape;
    if (kind === 'site') shape = `<circle cx="${h}" cy="${h}" r="${h - 2}" fill="${color}" stroke="${stroke}" stroke-width="${sw}"/>`;
    else if (kind === 'region') shape = `<rect x="2" y="2" width="${s - 4}" height="${s - 4}" rx="2" fill="${color}" stroke="${stroke}" stroke-width="${sw}"/>`;
    else if (kind === 'ref') shape = `<circle cx="${h}" cy="${h}" r="${h - 2}" fill="#fff" stroke="${selected ? C.sel : color}" stroke-width="${sw + 0.8}"/><circle cx="${h}" cy="${h}" r="${Math.max(1.5, h / 3.2)}" fill="${color}"/>`;
    else if (kind === 'reg') shape = `<path d="M${h} 1.5 L${s - 1.5} ${h} L${h} ${s - 1.5} L1.5 ${h} Z" fill="#fff" stroke="${selected ? C.sel : color}" stroke-width="${sw + 0.6}"/>`;
    else if (kind === 'lh') shape = `<path d="M${h} 1.5 L${s - 1.5} ${s - 2} L1.5 ${s - 2} Z" fill="#fff" stroke="${selected ? C.sel : color}" stroke-width="${sw + 0.4}"/>`;
    else shape = `<circle cx="${h}" cy="${h}" r="${h - 3}" fill="${color}" stroke="#fff" stroke-width="1"/>`;
    return L.divIcon({ className: 'svg-marker', html: `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${shape}</svg>`, iconSize: [s, s], iconAnchor: [h, h] });
  }
  A.llSymbol = ll => ll.initiative === 'Lighthouse' ? 'lh' : ll.initiative === 'Experimentation site' ? 'es' : (A.GEOM[ll.geometry_class] || {}).sym || 'reg';
  A.llColor = ll => ll.initiative === 'Lighthouse' ? C.lh : ll.initiative === 'Experimentation site' ? C.es : C.ll;
  function lteStyle(r, emph) {
    const use = r.spatial_use;
    if (use === 'excluded_from_distance') return { radius: emph ? 6 : 4, color: '#6b7680', weight: 1.2, dashArray: '2 2', fillColor: '#ffffff', fillOpacity: 0.9 };
    if (use === 'approximate') return { radius: emph ? 6 : 4, color: C.lte, weight: 1.1, fillColor: C.lteLight, fillOpacity: 0.85 };
    return { radius: emph ? 6 : 4, color: '#ffffff', weight: 0.8, fillColor: C.lte, fillOpacity: 0.92 };
  }

  A.initMap = function () {
    map = L.map('map', { crs, center: [52, 11], zoom: 1.25, minZoom: 0.5, maxZoom: 9, zoomSnap: 0.25, zoomDelta: 0.5, preferCanvas: true, attributionControl: true, worldCopyJump: false });
    A.map = map;
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a> · Proj4Leaflet');
    map.attributionControl.addAttribution('Basemap: Natural Earth 1:10m (public domain) · LTEs: BonaRes LTE Overview · LLs: project pages, ZALF IAT, PREPSOIL');
    map.getContainer().style.background = C.sea;
    map.createPane('regions'); map.getPane('regions').style.zIndex = 380;
    map.createPane('links'); map.getPane('links').style.zIndex = 420;
    curvedLinkRenderer = L.svg({pane:'links',padding:0.35});
    map.createPane('ltes'); map.getPane('ltes').style.zIndex = 450;
    baseLayer = L.geoJSON(window.LTE2LL_BASEMAP, {
      style: f => ({ color: C.border, weight: 0.7, fillColor: f.properties.continent === 'Europe' ? C.land : '#e3ded2', fillOpacity: 1 }),
      onEachFeature: (f, l) => l.bindTooltip(f.properties.name, { sticky: true, className: 'tt-country', direction: 'top', opacity: 0.85 })
    }).addTo(map);
    gratLayer = graticule().addTo(map);
    regionLayer = L.layerGroup().addTo(map);
    linkLayer = L.layerGroup().addTo(map);
    lteLayer = L.layerGroup().addTo(map);
    llLayer = L.layerGroup().addTo(map);
    selLayer = L.layerGroup().addTo(map);
    const lteRenderer = L.canvas({ pane: 'ltes', padding: 0.3 });
    A.ltes.forEach(r => {
      const m = L.circleMarker([r.lat, r.lon], Object.assign({ renderer: lteRenderer, pane: 'ltes' }, lteStyle(r)));
      m.bindTooltip(() => `<b>${A.esc(r.name)}</b><br>${A.esc(r.site)}, ${A.esc(r.country)} · ${r.start_year || '?'}–${r.ongoing ? 'ongoing' : A.esc(r.status)}<br><span class="tt-sub">${A.esc(A.LTE_USE[r.spatial_use] || '')}</span>`, { direction: 'top', className: 'tt' });
      m.on('click', () => A.select({ type: 'lte', id: r.id }, 'map'));
      m._rec = r; lteMarkers.set(r.id, m);
    });
    A.lls.forEach(r => {
      const m = L.marker([r.lat, r.lon], { icon: svgIcon(A.llSymbol(r), A.llColor(r), r.source === 'PREPSOIL map' ? 12 : 15), riseOnHover: true, keyboard: true, title: r.name, alt: r.name });
      m.bindTooltip(() => `<b>${A.esc(r.name)}</b><br>${A.esc(r.initiative)} · ${A.esc(r.country)}<br><span class="tt-sub">${A.esc((A.GEOM[r.geometry_class] || {}).label || '')}</span>`, { direction: 'top', className: 'tt' });
      m.on('click', () => A.select({ type: 'll', id: r.id }, 'map'));
      m._rec = r; llMarkers.set(r.id, m);
    });
    // layer panel
    const LayerCtl = L.Control.extend({
      options: { position: 'topright' },
      onAdd() {
        const d = L.DomUtil.create('div', 'layer-ctl');
        d.innerHTML = `<button class="lc-toggle" type="button" aria-expanded="true">Layers ▾</button><div class="lc-body">
          <label><input type="checkbox" data-l="lte" checked><i class="lg lg-lte"></i>All European LTEs (@BonaRes)</label>
          <label><input type="checkbox" data-l="ll" checked><i class="lg lg-ll"></i>Living Labs (@PREPSOIL &amp; partner projects)</label>
          <label><input type="checkbox" data-l="lh"><i class="lg lg-lh"></i>Lighthouses (@PREPSOIL)</label>
          <label><input type="checkbox" data-l="es"><i class="lg lg-es"></i>Experimentation sites (@PREPSOIL)</label>
          <label><input type="checkbox" data-l="links" checked><i class="lg lg-link"></i>Candidate connections</label>
          <label><input type="checkbox" data-l="matched"><i class="lg lg-matched"></i>Matched sites only</label>
          <label><input type="checkbox" data-l="regions" checked><i class="lg lg-region"></i>LL regions (polygons)</label>
          <label><input type="checkbox" data-l="graticule" checked><i class="lg lg-grat"></i>Graticule 10°</label>
          <div class="lc-sep"></div>
          <div class="lc-title">Base map</div>
          <label><input type="radio" name="base" value="political" checked>Countries</label>
          <label><input type="radio" name="base" value="plain">Plain land</label>
          <button class="lc-btn" data-act="reset" title="Reset map extent">⌂ Reset extent</button></div>`;
        d.querySelector('.lc-toggle').addEventListener('click', e => { const o = d.classList.toggle('collapsed'); e.currentTarget.setAttribute('aria-expanded', String(!o)); });
        L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
        d.querySelectorAll('input[data-l]').forEach(i => i.addEventListener('change', () => { A.S.layers[i.dataset.l] = i.checked; A.emit('state', { reason: 'layers' }); }));
        d.querySelectorAll('input[name=base]').forEach(i => i.addEventListener('change', () => setBase(i.value)));
        d.querySelector('[data-act=reset]').addEventListener('click', () => A.resetExtent());
        return d;
      }
    });
    map.addControl(new LayerCtl());
    const Legend = L.Control.extend({
      options: { position: 'bottomleft' },
      onAdd() {
        const d = L.DomUtil.create('div', 'legend');
        d.innerHTML = `<button class="lc-toggle" type="button" aria-expanded="true">Legend ▾</button><div class="lc-body"><div class="lg-row"><b>LTE coordinate</b></div>
          <div class="lg-row"><i class="lg lg-lte"></i>site-level</div>
          <div class="lg-row"><i class="lg lg-lte-approx"></i>approximate</div>
          <div class="lg-row"><i class="lg lg-lte-ph"></i>placeholder (no distance use)</div>
          <div class="lg-row"><b>Living Lab location</b></div>
          <div class="lg-row"><i class="lg lg-ll"></i>verified site</div>
          <div class="lg-row"><i class="lg lg-llreg"></i>documented/official region</div>
          <div class="lg-row"><i class="lg lg-llref"></i>regional / network reference</div>
          <div class="lg-row"><i class="lg lg-llps"></i>self-registered (PREPSOIL)</div>
          <div class="lg-row"><b>Candidate connection</b></div>
          <div class="lg-row"><i class="lg lg-tA"></i>tier A <i class="lg lg-tB"></i>B <i class="lg lg-tC"></i>C</div>
          <div class="lg-foot">Curved paths = candidate thematic links.<br>Not verified transferability or collaborations.</div></div>`;
        L.DomEvent.disableClickPropagation(d);
        d.querySelector('.lc-toggle').addEventListener('click', e => { const o = d.classList.toggle('collapsed'); e.currentTarget.setAttribute('aria-expanded', String(!o)); });
        return d;
      }
    });
    map.addControl(new Legend());
    L.control.scale({ imperial: false, position: 'bottomright', maxWidth: 140 }).addTo(map);
    map.on('mousemove', e => { document.getElementById('cursorCoord').textContent = `${e.latlng.lat.toFixed(4)}° N, ${e.latlng.lng.toFixed(4)}° E`; });
    map.on('click', e => { if (e.originalEvent && e.originalEvent.target && e.originalEvent.target.tagName !== 'path') {/* background click keeps selection */} });
    A.on('state', render);
    render();
  };
  function setBase(kind) {
    baseLayer.setStyle(f => kind === 'plain' ? { color: C.land, weight: 0.4, fillColor: C.land, fillOpacity: 1 } : { color: C.border, weight: 0.7, fillColor: f.properties.continent === 'Europe' ? C.land : '#e3ded2', fillOpacity: 1 });
    A.S.base = kind;
  }
  A.resetExtent = () => { if (!map) return; if (A.S.countries.size) A.fitCountries(); else map.setView([52, 11], 1.25); };
  A.fitCountries = () => {
    const pts = [];
    A.ltes.forEach(r => { if (A.lteInScope(r)) pts.push([r.lat, r.lon]); });
    A.lls.forEach(r => { if (A.llInScope(r)) pts.push([r.lat, r.lon]); });
    if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 5 });
  };
  // fit the selected site together with its displayed candidate connections
  A.fitSelection = () => {
    const s = A.S.selected; if (!s || !map) return;
    const r = s.type === 'll' ? A.llById.get(s.id) : A.lteById.get(s.id);
    const pts = [[r.lat, r.lon]];
    A.currentLinks().forEach(l => { const o = s.type === 'll' ? A.lteById.get(l.lte) : A.llById.get(l.ll); pts.push([o.lat, o.lon]); });
    if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom(), 3)); else map.fitBounds(L.latLngBounds(pts).pad(0.12), { maxZoom: 5, paddingBottomRight: [0, 0] });
  };
  A.zoomTo = (lat, lon, z) => map && map.setView([lat, lon], z || Math.max(map.getZoom(), 3));

  // current link set shown on the map
  A.currentLinks = () => {
    const s = A.S.selected;
    if (s && s.type === 'll') return A.linksForLL(A.llById.get(s.id)).slice(0, 15);
    if (s && s.type === 'lte') return A.linksForLTE(A.lteById.get(s.id)).slice(0, 15);
    // Distribute the overview sample across LL countries rather than drawing every link.
    // The full inventory remains available through selection and the analysis views.
    const candidates = A.overviewLinks(A.OVERVIEW_K);
    const groups = new Map();
    for (const link of candidates) {
      const ll = A.llById.get(link.ll);
      if (!ll) continue;
      const key = ll.countryKey || ll.country;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(link);
    }
    const out = []; const keys = [...groups.keys()].sort();
    while (out.length < A.OVERVIEW_MAX && keys.some(k => groups.get(k).length)) {
      for (const key of keys) {
        const next = groups.get(key).shift();
        if (next) out.push(next);
        if (out.length >= A.OVERVIEW_MAX) break;
      }
    }
    return out;
  };

  function cellMatch(r) {
    const c = A.S.cell; if (!c) return true;
    if (c.kind === 'po') return r.practices.includes(c.a) && r.outcomes_documented.includes(c.b);
    if (c.kind === 'supply') return r.country === c.a && r.practices.includes(c.b);
    if (c.kind === 'practice') return r.practices.includes(c.a);
    return true;
  }
  A.cellMatch = cellMatch;

  function render() {
    if (!map) return;
    const S = A.S, L_ = S.layers;
    const links = L_.links || L_.matched ? A.currentLinks() : [];
    const matched = A.matchedSets(links);
    const sel = S.selected;
    // LTEs
    lteLayer.clearLayers();
    let nLte = 0, nLL = 0;
    if (L_.lte) A.ltes.forEach(r => {
      if (!A.lteInScope(r) && !(sel && links.some(l => l.lte === r.id))) return;
      if (!cellMatch(r)) return;
      if (L_.matched && !matched.lte.has(r.id) && !(sel && sel.id === r.id)) return;
      const m = lteMarkers.get(r.id); const emph = (sel && sel.type === 'lte' && sel.id === r.id) || (S.link && S.link.lte === r.id);
      m.setStyle(lteStyle(r, emph)); if (emph) m.setStyle({ color: C.sel, weight: 2.5 });
      lteLayer.addLayer(m); nLte++;
    });
    // LLs
    llLayer.clearLayers();
    A.lls.forEach(r => {
      const isLH = r.initiative === 'Lighthouse', isES = r.initiative === 'Experimentation site';
      const on = isLH ? L_.lh : isES ? L_.es : L_.ll;
      if (!on) return;
      if (!A.llInScope(r) && !(sel && links.some(l => l.ll === r.id))) return;
      if (L_.matched && !matched.ll.has(r.id) && !(sel && sel.id === r.id)) return;
      const m = llMarkers.get(r.id); const emph = (sel && sel.type === 'll' && sel.id === r.id) || (S.link && S.link.ll === r.id);
      m.setIcon(svgIcon(A.llSymbol(r), A.llColor(r), (r.source === 'PREPSOIL map' ? 12 : 15) + (emph ? 6 : 0), emph));
      m.setZIndexOffset(emph ? 1000 : r.source === 'PREPSOIL map' ? 0 : 200);
      llLayer.addLayer(m); nLL++;
    });
    // regions
    regionLayer.clearLayers();
    if (L_.regions) {
      const ids = sel && sel.type === 'll' ? [sel.id] : A.lls.filter(r => r.has_region && A.llInScope(r) && L_.ll).map(r => r.id);
      ids.forEach(id => { const f = A.regionsByLL.get(id); if (!f) return;
        const isSel = sel && sel.id === id;
        L.geoJSON(f, { pane: 'regions', interactive: false, style: { color: isSel ? C.sel : C.ll, weight: isSel ? 2.2 : 1.2, dashArray: f.properties.kind === 'official_ll_region' ? null : '5 4', fillColor: C.ll, fillOpacity: isSel ? 0.16 : 0.07 } }).addTo(regionLayer);
      });
    }
    // links
    linkLayer.clearLayers();
    if (L_.links) links.forEach(l => {
      const ll = A.llById.get(l.ll), lte = A.lteById.get(l.lte);
      const isSel = S.link && S.link.ll === l.ll && S.link.lte === l.lte;
      const overview = !sel;
      const route = curvedRoute(ll, lte, `${l.ll}|${l.lte}`);
      const line = L.polyline(route, {
        pane: 'links', renderer: curvedLinkRenderer, smoothFactor: 0,
        color: isSel ? C.sel : C[l.tier],
        weight: isSel ? 3.7 : overview ? 1.05 : l.tier === 'A' ? 1.85 : 1.35,
        opacity: isSel ? 1 : overview ? 0.28 : 0.38,
        className: 'lte2ll-connection' + (isSel ? ' is-selected' : ''),
        // Uncertain site precision is still indicated without obscuring the curve.
        dashArray: l.distReliable ? null : '5 5'
      });
      line.bindTooltip(`<b>Tier ${l.tier}</b> candidate connection<br>${A.esc(ll.name)} ↔ ${A.esc(lte.name)}<br>Shared: ${l.shared.map(A.pLabel).join(', ')}${l.needDoc.length ? '<br>Documented needs: ' + l.needDoc.map(A.oLabel).join(', ') : ''}<br>${l.distReliable ? l.dist + ' km' : 'distance not interpretable'}`, { sticky: true, className: 'tt' });
      line.on('click', () => A.selectLink(l.ll, l.lte));
      linkLayer.addLayer(line);
    });
    gratLayer.setStyle({ opacity: L_.graticule ? 0.45 : 0 });
    const linkTxt = L_.links ? ` · ${links.length} ${!sel ? 'sample ' : ''}candidate connection${links.length === 1 ? '' : 's'} shown${!sel ? ' (select a site for its own pathways)' : ''}` : '';
    document.getElementById('mapCounts').textContent = `${nLte} LTEs · ${nLL} LL/LH points${linkTxt}`;
    A.mapStats = { nLte, nLL, nLinks: links.length };
  }
  A.renderMap = render;
})();
