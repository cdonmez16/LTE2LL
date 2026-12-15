/* LTE2LL v1.0 — transfer intelligence: matrices, demand/supply, Sankey pathways, exchange, gaps. */
(function () {
  'use strict';
  const A = window.A, esc = A.esc;
  const blues = v => { const t = Math.min(1, v); return d3.interpolateRgb('#f3f1ea', '#1f4e79')(Math.sqrt(t)); };
  const scopeLTE = () => A.ltes.filter(A.lteInScope);
  const scopeLL = () => A.lls.filter(r => r.matchable && A.llInScope(r));

  function poMatrix() {
    const ltes = scopeLTE();
    const rows = A.PK.map(p => { const sub = ltes.filter(r => r.practices.includes(p)); return { p, n: sub.length, noDoc: sub.filter(r => !r.outcomes_documented.length).length, cells: A.OK.map(o => sub.filter(r => r.outcomes_documented.includes(o)).length) }; }).filter(r => r.n);
    const max = Math.max(1, ...rows.flatMap(r => r.cells));
    const sel = A.S.cell;
    return `<table class="matrix"><thead><tr><th class="rh">Practice \\ outcome</th>${A.OK.map(o => `<th title="${esc(A.oLabel(o))}"><span class="vert">${esc(A.oShort(o))}</span></th>`).join('')}<th title="LTEs with this practice"><span class="vert">LTEs</span></th><th title="of which: no parameters documented"><span class="vert">No params</span></th></tr></thead><tbody>
      ${rows.map(r => `<tr><th class="rh" title="${esc(A.pLong(r.p))}">${esc(A.pLabel(r.p))}</th>${r.cells.map((v, i) => { const on = sel && sel.kind === 'po' && sel.a === r.p && sel.b === A.OK[i]; return `<td class="cell ${on ? 'on' : ''}" style="background:${v ? blues(v / max) : '#faf8f3'};color:${v / max > 0.45 ? '#fff' : '#1b2733'}" data-cell="po|${r.p}|${A.OK[i]}" title="${esc(A.pLabel(r.p))} × ${esc(A.oLabel(A.OK[i]))}: ${v} LTEs">${v || ''}</td>`; }).join('')}<td class="tot">${r.n}</td><td class="tot muted">${r.noDoc}</td></tr>`).join('')}
      </tbody></table><p class="small muted">${ltes.length} LTEs in scope; ${ltes.filter(r => !r.outcomes_documented.length).length} have no documented parameters and appear only in the totals.</p>`;
  }
  function supplyMatrix() {
    const ltes = scopeLTE();
    const by = d3.rollups(ltes, v => v.length, d => d.country).sort((a, b) => b[1] - a[1]);
    const countries = by.slice(0, 16).map(d => d[0]);
    const max = Math.max(1, ...countries.flatMap(c => A.PK.map(p => ltes.filter(r => r.country === c && r.practices.includes(p)).length)));
    const sel = A.S.cell;
    return `<table class="matrix"><thead><tr><th class="rh">Country</th>${A.PK.map(p => `<th title="${esc(A.pLong(p))}"><span class="vert">${esc(A.pLabel(p))}</span></th>`).join('')}<th><span class="vert">All LTEs</span></th></tr></thead><tbody>
      ${countries.map(c => `<tr><th class="rh">${esc(c)}</th>${A.PK.map(p => { const v = ltes.filter(r => r.country === c && r.practices.includes(p)).length; const on = sel && sel.kind === 'supply' && sel.a === c && sel.b === p; return `<td class="cell ${on ? 'on' : ''}" style="background:${v ? blues(v / max) : '#faf8f3'};color:${v / max > 0.45 ? '#fff' : '#1b2733'}" data-cell="supply|${esc(c)}|${p}" title="${esc(c)} · ${esc(A.pLabel(p))}: ${v} LTEs">${v || ''}</td>`; }).join('')}<td class="tot">${ltes.filter(r => r.country === c).length}</td></tr>`).join('')}
      </tbody></table>${by.length > 16 ? `<p class="small muted">Showing the 16 countries with most LTEs in scope (of ${by.length}).</p>` : ''}`;
  }
  function demandChart() {
    const ltes = scopeLTE(), lls = scopeLL();
    const rows = A.PK.map(p => ({ p, ll: lls.filter(r => r.practices.includes(p)).length, lte: ltes.filter(r => r.practices.includes(p)).length })).filter(r => r.ll || r.lte).sort((a, b) => b.ll - a.ll || b.lte - a.lte);
    const mL = Math.max(1, ...rows.map(r => r.ll)), mT = Math.max(1, ...rows.map(r => r.lte));
    return `<table class="dd"><thead><tr><th>Practice theme</th><th class="r">LLs</th><th></th><th class="r">LTEs</th><th></th></tr></thead><tbody>${rows.map(r => `<tr data-cell="practice|${r.p}|" class="clickable"><th title="${esc(A.pLong(r.p))}">${esc(A.pLabel(r.p))}</th><td class="r">${r.ll}</td><td class="bar"><i class="b-ll" style="width:${(r.ll / mL * 100).toFixed(1)}%"></i></td><td class="r">${r.lte}</td><td class="bar"><i class="b-lte" style="width:${(r.lte / mT * 100).toFixed(1)}%"></i></td></tr>`).join('')}</tbody></table>
      <p class="small muted">${lls.length} matchable Living Labs and ${ltes.length} LTEs in scope. Bars are scaled separately per column.</p>`;
  }
  function exchangeMatrix() {
    const links = A.overviewLinks(5);
    const pairs = d3.rollups(links, v => v.length, d => A.llById.get(d.ll).countryKey, d => A.lteById.get(d.lte).country);
    const rowsC = pairs.map(p => p[0]).sort();
    const colTot = d3.rollups(links, v => v.length, d => A.lteById.get(d.lte).country).sort((a, b) => b[1] - a[1]).slice(0, 10).map(d => d[0]);
    const get = (r, c) => { const x = pairs.find(p => p[0] === r); if (!x) return 0; const y = x[1].find(q => q[0] === c); return y ? y[1] : 0; };
    const max = Math.max(1, ...rowsC.flatMap(r => colTot.map(c => get(r, c))));
    const dom = links.filter(l => { const ll = A.llById.get(l.ll), t = A.lteById.get(l.lte); return ll.country.split(' / ').includes(t.country); }).length;
    return `<table class="matrix"><thead><tr><th class="rh">LL country → LTE country</th>${colTot.map(c => `<th><span class="vert">${esc(c)}</span></th>`).join('')}<th><span class="vert">Total</span></th></tr></thead><tbody>
      ${rowsC.map(r => `<tr><th class="rh">${esc(r)}</th>${colTot.map(c => { const v = get(r, c); return `<td class="cell ${r === c ? 'diag' : ''}" style="background:${v ? blues(v / max) : '#faf8f3'};color:${v / max > 0.45 ? '#fff' : '#1b2733'}" title="${esc(r)} LLs → ${esc(c)} LTEs: ${v} links">${v || ''}</td>`; }).join('')}<td class="tot">${links.filter(l => A.llById.get(l.ll).countryKey === r).length}</td></tr>`).join('')}
      </tbody></table><p class="small muted">${links.length} links (best 5 per LL, tier ≥ ${A.S.minTier}, range: ${A.S.linkRange}). Within-country: ${dom} (${links.length ? Math.round(dom / links.length * 100) : 0}%); cross-border: ${links.length - dom}. Outlined cells = same country.</p>`;
  }
  function gapTable() {
    const ltes = scopeLTE(), lls = scopeLL();
    const rows = A.PK.map(p => {
      const llp = lls.filter(r => r.practices.includes(p)); if (!llp.length) return null;
      const ltp = ltes.filter(r => r.practices.includes(p));
      const needs = d3.rollups(llp.flatMap(r => r.needs), v => v.length, d => d).sort((a, b) => b[1] - a[1]);
      const covered = needs.filter(([o]) => ltp.some(r => r.outcomes_documented.includes(o)));
      const uncovered = needs.filter(([o]) => !ltp.some(r => r.outcomes_documented.includes(o)));
      const long = ltp.filter(r => (r.duration_years || 0) >= 20).length;
      let status = 'Supported', cls = 'ok';
      if (!ltp.length) { status = 'Experimental gap'; cls = 'gap'; }
      else if (uncovered.length && !covered.length) { status = 'Monitoring gap'; cls = 'warn'; }
      else if (ltp.filter(r => r.outcomes_documented.length).length < 3) { status = 'Thin documentation'; cls = 'warn'; }
      return { p, llp: llp.length, ltp: ltp.length, long, doc: ltp.filter(r => r.outcomes_documented.length).length, covered, uncovered, status, cls };
    }).filter(Boolean).sort((a, b) => b.llp - a.llp);
    return `<table class="gaps"><thead><tr><th>Practice theme</th><th class="r">LLs naming it</th><th class="r">LTEs testing it</th><th class="r">… with documented parameters</th><th class="r">… ≥20 years</th><th>LL outcome needs covered by documented LTE parameters</th><th>Not covered</th><th>Assessment</th></tr></thead><tbody>
      ${rows.map(r => `<tr><th>${esc(A.pLong(r.p))}</th><td class="r">${r.llp}</td><td class="r">${r.ltp}</td><td class="r">${r.doc}</td><td class="r">${r.long}</td><td>${r.covered.map(([o, n]) => A.chip(o, 'o') + `<sup>${n}</sup>`).join(' ') || '<span class="muted">—</span>'}</td><td>${r.uncovered.map(([o, n]) => A.chip(o, 'o', 'gap') + `<sup>${n}</sup>`).join(' ') || '<span class="muted">—</span>'}</td><td><span class="status ${r.cls}">${r.status}</span></td></tr>`).join('')}
      </tbody></table>
      <p class="small muted"><b>Experimental gap</b>: LLs name the practice, no LTE in scope tests it. <b>Monitoring gap</b>: LTEs exist but none documents any outcome these LLs need. <b>Thin documentation</b>: fewer than 3 LTEs with documented parameters. Superscripts = number of LLs expressing the need. Counts are metadata records, not evidence strength.</p>`;
  }

  // ---------------- Sankey ----------------
  function sankeyData(dir) {
    const S = A.S; let links, note;
    const sel = S.selected;
    if (sel && sel.type === 'll') { links = A.linksForLL(A.llById.get(sel.id)).slice(0, 12); note = 'Selected Living Lab and its 12 best candidate LTEs'; }
    else if (sel && sel.type === 'lte') { links = A.linksForLTE(A.lteById.get(sel.id)).slice(0, 12); note = 'Selected LTE and its 12 best candidate Living Labs'; }
    else { links = A.overviewLinks(3); note = 'Best 3 candidate LTEs per Living Lab in scope'; }
    // pathways: lte, practice, outcome(documented need or 'no documented need'), ll
    const paths = [];
    links.forEach(l => l.shared.forEach(p => { const outs = l.needDoc.length ? l.needDoc : ['_none']; outs.forEach(o => paths.push({ lte: l.lte, p, o, ll: l.ll, tier: l.tier })); }));
    const limit = (key, n) => { const c = d3.rollups(paths, v => v.length, d => d[key]).sort((a, b) => b[1] - a[1]); const keep = new Set(c.slice(0, n).map(d => d[0])); return { keep, others: c.length - keep.size }; };
    const kLte = limit('lte', 12), kLL = limit('ll', 12);
    const nm = d3.rollups([...kLte.keep].map(id => A.lteById.get(id).name), v => v.length, d => d); const dupNames = new Set(nm.filter(d => d[1] > 1).map(d => d[0]));
    const name = {
      lte: id => kLte.keep.has(id) ? 'T:' + id : 'T:_other', ll: id => kLL.keep.has(id) ? 'L:' + id : 'L:_other',
      p: p => 'P:' + p, o: o => 'O:' + o
    };
    const label = n => { const [k, id] = [n.slice(0, 1), n.slice(2)];
      if (k === 'T') { if (id === '_other') return `Other LTEs (${kLte.others})`; const r = A.lteById.get(id); return r.name.replace(/^LTE /, '') + (dupNames.has(r.name) ? ` (${r.start_year || r.id})` : ''); }
      if (k === 'L') return id === '_other' ? `Other Living Labs (${kLL.others})` : A.llById.get(id).name;
      if (k === 'P') return A.pLabel(id);
      if (k === 'Q') { if (id === '_other') return `Other questions (${qOther})`; const [p, o] = id.split('>'); return o === '_none' ? `${A.pLabel(p)}: which outcomes are measured?` : `${A.pLabel(p)} → ${A.oShort(o)}?`; }
      return id === '_none' ? 'No documented outcome need' : A.oLabel(id); };
    const agg = new Map(); const add = (s, t) => { const k = s + '→' + t; agg.set(k, (agg.get(k) || 0) + 1); };
    const qCount = d3.rollups(paths, v => v.length, d => d.p + '>' + d.o).sort((a, b) => b[1] - a[1]);
    const qKeep = new Set(qCount.slice(0, 12).map(d => d[0])); const qOther = qCount.length - qKeep.size;
    const qName = (p, o) => qKeep.has(p + '>' + o) ? 'Q:' + p + '>' + o : 'Q:_other';
    if (dir === 'fwd') paths.forEach(x => { add(name.lte(x.lte), name.p(x.p)); add(name.p(x.p), name.o(x.o)); add(name.o(x.o), name.ll(x.ll)); });
    else paths.forEach(x => { const q = qName(x.p, x.o); add(name.ll(x.ll), 'N:' + x.p); add('N:' + x.p, q); add(q, name.lte(x.lte)); });
    const nodes = new Map();
    const ln = [...agg].map(([k, v]) => { const [s, t] = k.split('→'); nodes.set(s, 1); nodes.set(t, 1); return { source: s, target: t, value: v }; });
    const nl = [...nodes.keys()].map(id => ({ id, label: id.startsWith('N:') ? 'Need: ' + A.pLabel(id.slice(2)) : label(id), kind: id[0] }));
    return { nodes: nl, links: ln, note, nPaths: paths.length, nLinks: links.length };
  }
  function drawSankey() {
    const host = document.getElementById('sankey'); if (!host) return;
    const dir = A.S.sankeyDir; const data = sankeyData(dir);
    document.getElementById('sankeyNote').innerHTML = `${esc(data.note)} · ${data.nLinks} candidate links → ${data.nPaths} metadata pathways. Band width = number of distinct LTE–practice–outcome–LL pathways (a link with 2 shared practices and 2 documented needs contributes 4). ${dir === 'fwd' ? 'Stages: <b>LTEs → management practices → documented outcomes → Living Labs</b>.' : 'Stages: <b>Living Labs → research needs → experimental questions → candidate LTEs</b>.'}`;
    host.innerHTML = '';
    if (!data.links.length) { host.innerHTML = '<p class="muted small">No candidate links in the current scope/tier.</p>'; return; }
    const perCol = d3.max(d3.rollups(data.nodes, v => v.length, n => n.kind === 'N' ? 'P' : n.kind), d => d[1]) || 8;
    const W = Math.max(760, host.clientWidth || 900), H = Math.max(380, Math.min(900, 24 * perCol + 40));
    const svg = d3.select(host).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('role', 'img').attr('aria-label', 'Sankey diagram of candidate knowledge pathways');
    const sk = d3.sankey().nodeId(d => d.id).nodeWidth(12).nodePadding(9).nodeAlign(d3.sankeyJustify).extent([[6, 18], [W - 6, H - 6]]);
    const g = sk({ nodes: data.nodes.map(d => Object.assign({}, d)), links: data.links.map(d => Object.assign({}, d)) });
    const col = k => ({ T: '#2f6690', P: '#3a7d8c', O: '#5ba3b5', L: '#16897a', N: '#3a7d8c', Q: '#7fb2c0' }[k] || '#888');
    const stageNames = dir === 'fwd' ? ['LTEs', 'Management practices', 'Documented outcomes', 'Living Labs'] : ['Living Labs', 'Research needs', 'Experimental questions', 'Candidate LTEs'];
    const xs = [...new Set(g.nodes.map(n => n.depth))].sort((a, b) => a - b);
    xs.forEach((dpt, i) => { const n = g.nodes.find(x => x.depth === dpt); svg.append('text').attr('x', i === xs.length - 1 ? n.x1 : n.x0).attr('y', 11).attr('text-anchor', i === xs.length - 1 ? 'end' : 'start').attr('class', 'sk-stage').text(stageNames[i] || ''); });
    const tip = d3.select(host).append('div').attr('class', 'sk-tip').style('opacity', 0);
    svg.append('g').attr('fill', 'none').selectAll('path').data(g.links).join('path')
      .attr('d', d3.sankeyLinkHorizontal()).attr('stroke', d => col(d.source.kind)).attr('stroke-opacity', 0.28).attr('stroke-width', d => Math.max(1, d.width))
      .on('mousemove', (e, d) => { tip.style('opacity', 1).style('left', (e.offsetX + 12) + 'px').style('top', (e.offsetY + 8) + 'px').html(`${esc(d.source.label)} → ${esc(d.target.label)}<br><b>${d.value}</b> pathway${d.value > 1 ? 's' : ''}`); d3.select(e.currentTarget).attr('stroke-opacity', 0.6); })
      .on('mouseleave', e => { tip.style('opacity', 0); d3.select(e.currentTarget).attr('stroke-opacity', 0.28); });
    const node = svg.append('g').selectAll('g').data(g.nodes).join('g').attr('class', d => 'sk-node ' + (d.id.startsWith('T:') && d.id !== 'T:_other' || d.id.startsWith('L:') && d.id !== 'L:_other' ? 'clickable' : ''));
    node.append('rect').attr('x', d => d.x0).attr('y', d => d.y0).attr('height', d => Math.max(1, d.y1 - d.y0)).attr('width', d => d.x1 - d.x0).attr('fill', d => col(d.kind)).attr('rx', 1.5)
      .append('title').text(d => `${d.label}\n${d.value} pathways`);
    node.append('text').attr('x', d => d.x0 < W / 2 ? d.x1 + 5 : d.x0 - 5).attr('y', d => (d.y0 + d.y1) / 2).attr('dy', '0.35em').attr('text-anchor', d => d.x0 < W / 2 ? 'start' : 'end')
      .attr('class', 'sk-label').text(d => { const mx = d.depth === 0 || d.height === 0 ? 46 : 30; return (d.label.length > mx ? d.label.slice(0, mx - 2) + '…' : d.label) + ' · ' + d.value; })
      .append('title').text(d => d.label);
    node.on('click', (e, d) => { if (d.id.startsWith('T:') && d.id !== 'T:_other') { A.select({ type: 'lte', id: d.id.slice(2) }, 'sankey'); A.go('explore'); } else if (d.id.startsWith('L:') && d.id !== 'L:_other') { A.select({ type: 'll', id: d.id.slice(2) }, 'sankey'); A.go('explore'); } });
    A.lastSankey = { dir, nodes: g.nodes.length, links: g.links.length };
  }
  A.sankeyData = sankeyData;

  function render() {
    if (A.S.view !== 'intel') return;
    document.querySelectorAll('.scope-ref').forEach(x => x.textContent = A.scopeText() + (A.S.selected ? ' · selection: ' + (A.S.selected.type === 'll' ? A.llById.get(A.S.selected.id).name : A.lteById.get(A.S.selected.id).name) : ''));
    document.getElementById('poMatrix').innerHTML = poMatrix();
    document.getElementById('supplyMatrix').innerHTML = supplyMatrix();
    document.getElementById('demandChart').innerHTML = demandChart();
    document.getElementById('exchangeMatrix').innerHTML = exchangeMatrix();
    document.getElementById('gapTable').innerHTML = gapTable();
    document.querySelectorAll('#view-intel .seg [data-dir]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.dir === A.S.sankeyDir)));
    drawSankey();
  }
  A.renderIntel = render;
  A.on('state', render);
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-cell]');
    if (c) {
      const [kind, a, b] = c.dataset.cell.split('|');
      const cur = A.S.cell;
      const same = cur && cur.kind === kind && cur.a === a && (cur.b || '') === (b || '');
      const label = kind === 'po' ? `${A.pLabel(a)} × ${A.oLabel(b)}` : kind === 'supply' ? `${a} × ${A.pLabel(b)}` : A.pLabel(a);
      A.set({ cell: same ? null : { kind, a, b, label } }, 'cell');
      if (!same) A.toast('Map filtered: ' + label + ' — open Explore Europe to view');
    }
    const d = e.target.closest('#view-intel .seg [data-dir]');
    if (d) A.set({ sankeyDir: d.dataset.dir }, 'sankey-dir');
  });
  window.addEventListener('resize', () => { if (A.S.view === 'intel') { clearTimeout(A._rs); A._rs = setTimeout(drawSankey, 200); } });
})();
