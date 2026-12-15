/* LTE2LL v1.0 — Living Lab co-design: stakeholder perspectives, structured inputs, questions, joint protocol.
   Inputs live in localStorage (this browser only) and are always flagged as stakeholder input, never as evidence. */
(function () {
  'use strict';
  const A = window.A, esc = A.esc;
  const KEY = 'lte2ll_stakeholder_inputs_v1';
  const ROLES = {
    farmer: { label: 'Farmers', prompts: ['Which practice would you trial on one field if the risk were shared?', 'What limits adoption on your farm (machinery, labour, timing, cost, tenancy)?', 'Which soil problem do you see every season (compaction, erosion, waterlogging, low organic matter)?'] },
    researcher: { label: 'Researchers', prompts: ['Which LTE treatment contrast is closest to the LL practice question?', 'Which indicators, depths and sampling intervals are comparable between LTE plots and LL farms?', 'Which archived LTE samples or data could answer the LL question without new trials?'] },
    advisor: { label: 'Advisors', prompts: ['Which recommendations are currently given without long-term evidence?', 'Where do local soils or rotations differ from the experiment conditions?', 'What evidence format do farmers in this region trust?'] },
    coordinator: { label: 'LL coordinators', prompts: ['Which LL sites could host paired comparisons mirroring an LTE contrast?', 'What monitoring is already running and could be harmonised with LTE protocols?', 'Which stakeholder commitments and data-sharing agreements are needed?'] },
    policy: { label: 'Policy & funders', prompts: ['Which policy instrument (CAP eco-scheme, carbon farming certification, soil monitoring law) needs this evidence?', 'What decision would change with better long-term evidence?', 'Which long-term infrastructure (LTE continuation, LL monitoring) needs funding?'] }
  };
  const TYPES = { priority: 'Local research priority', intervention: 'Untested intervention', constraint: 'Feasibility constraint', monitoring: 'Monitoring capacity/gap', knowledge: 'Local knowledge', question: 'Question to LTE researchers' };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return A._mem || []; } };
  const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { A._mem = v; } };
  A.inputsFor = id => load().filter(i => i.ll === id);
  let lastProtocol = '';

  function llOptions() {
    const lls = A.lls.filter(r => r.matchable).sort((a, b) => (b.source !== 'PREPSOIL map') - (a.source !== 'PREPSOIL map') || a.name.localeCompare(b.name));
    return lls.map(r => `<option value="${r.id}">${esc(r.name)} — ${esc(r.country)}</option>`).join('');
  }
  function currentLL() { return A.llById.get(A.S.cdLL) || A.llById.get(document.getElementById('cdLL').value); }
  function renderQuestions(ll) {
    const inputs = A.inputsFor(ll.id); const links = A.linksForLL(ll, { all: true });
    const qs = [];
    inputs.forEach(i => {
      const tests = i.practice ? links.filter(l => l.shared.includes(i.practice)) : [];
      const withOut = i.outcome ? tests.filter(l => A.lteById.get(l.lte).outcomes_documented.includes(i.outcome)) : tests;
      const names = (withOut.length ? withOut : tests).slice(0, 3).map(l => A.lteById.get(l.lte).name.replace(/^LTE /, ''));
      let q;
      if (i.type === 'intervention') q = names.length ? `Which treatments in ${names.join('; ')} approximate the proposed intervention, and what long-term ${i.outcome ? A.oLabel(i.outcome).toLowerCase() : 'soil'} responses were observed?` : `No LTE in range tests ${i.practice ? A.pLabel(i.practice).toLowerCase() : 'this practice'}: should a new long-term trial or an LL-based monitoring network be established?`;
      else if (i.type === 'constraint') q = `Under the stated constraint, which LTE treatment levels remain realistic for ${ll.name}, and what effect size would justify adoption?`;
      else if (i.type === 'monitoring') q = `Can ${ll.name} monitoring adopt the indicators documented in ${names[0] || 'candidate LTEs'} ${i.outcome ? '(' + A.oLabel(i.outcome) + ')' : ''} to make results comparable?`;
      else if (i.type === 'question') q = i.text + (names.length ? ` — to be addressed with: ${names.join('; ')}.` : '');
      else q = `Does the long-term evidence on ${i.practice ? A.pLabel(i.practice).toLowerCase() : 'this topic'}${names.length ? ' from ' + names.join('; ') : ''} hold under the local conditions described (“${i.text.slice(0, 90)}${i.text.length > 90 ? '…' : ''}”)?`;
      qs.push({ q, role: ROLES[i.role].label, type: TYPES[i.type] });
    });
    if (!qs.length) {
      links.slice(0, 3).forEach(l => { const t = A.lteById.get(l.lte); qs.push({ q: `How did ${l.shared.map(A.pLabel).join(' / ').toLowerCase()} affect ${(l.needDoc.length ? l.needDoc : t.outcomes_documented.slice(0, 2)).map(A.oLabel).join(', ').toLowerCase() || 'soil properties'} over ${t.duration_years || 'many'} years at ${t.site || t.name}, and is this relevant for ${ll.name}?`, role: 'derived from metadata', type: 'Tier ' + l.tier + ' link' }); });
    }
    document.getElementById('cdQuestions').innerHTML = qs.length ? `<ol class="qs">${qs.map(x => `<li>${esc(x.q)} <span class="muted small">(${esc(x.type)} · ${esc(x.role)})</span></li>`).join('')}</ol>` : '<p class="small muted">No candidate links.</p>';
  }
  function renderInputs(ll) {
    const inputs = A.inputsFor(ll.id);
    document.getElementById('cdInputs').innerHTML = inputs.length ? inputs.map(i => `<div class="input-card"><div><span class="badge stake">stakeholder input · not verified evidence</span> <b>${esc(ROLES[i.role].label)}</b> · ${esc(TYPES[i.type])}${i.practice ? ' · ' + A.chip(i.practice, 'p') : ''}${i.outcome ? ' ' + A.chip(i.outcome, 'o') : ''} <span class="muted small">(${esc(i.conf)}, ${esc(i.date)})</span></div><p>${esc(i.text)}</p><button class="link-btn small" data-del="${i.uid}">remove</button></div>`).join('') : '<p class="small muted">No inputs recorded for this Living Lab yet.</p>';
  }
  function renderRole() {
    document.getElementById('cdRoles').innerHTML = Object.entries(ROLES).map(([k, r]) => `<button role="tab" data-role="${k}" aria-selected="${A.S.role === k}">${esc(r.label)}</button>`).join('');
    document.getElementById('cdRolePrompts').innerHTML = `<div class="small muted">Guiding questions — ${esc(ROLES[A.S.role].label)}</div><ul class="tight small">${ROLES[A.S.role].prompts.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`;
  }
  function render() {
    if (A.S.view !== 'codesign') return;
    const sel = document.getElementById('cdLL');
    if (!sel.options.length) sel.innerHTML = llOptions();
    if (!A.S.cdLL) A.S.cdLL = (A.S.selected && A.S.selected.type === 'll' && A.llById.get(A.S.selected.id).matchable) ? A.S.selected.id : sel.value;
    sel.value = A.S.cdLL;
    const ll = currentLL(); if (!ll) return;
    document.getElementById('cdLLsummary').innerHTML = `<p>${esc(ll.place_label)} · <span class="muted">${esc((A.GEOM[ll.geometry_class] || {}).label)}</span></p><div class="chips">${ll.practices.map(p => A.chip(p, 'p')).join('')}${ll.needs.map(o => A.chip(o, 'o')).join('')}</div>`;
    const pSel = document.getElementById('cdPractice'), oSel = document.getElementById('cdOutcome');
    if (!pSel.options.length) { pSel.innerHTML = '<option value="">— none —</option>' + A.PK.map(k => `<option value="${k}">${esc(A.pLong(k))}</option>`).join(''); oSel.innerHTML = '<option value="">— none —</option>' + A.OK.map(k => `<option value="${k}">${esc(A.oLabel(k))}</option>`).join(''); }
    renderRole(); renderInputs(ll); renderQuestions(ll);
    const lteSel = document.getElementById('cdLTE');
    const links = A.linksForLL(ll, { all: true }).slice(0, 25);
    const prev = lteSel.dataset.for === ll.id ? lteSel.value : '';
    lteSel.innerHTML = links.map(l => `<option value="${l.lte}">[${l.tier}] ${esc(A.lteById.get(l.lte).name)}</option>`).join('');
    lteSel.dataset.for = ll.id; if (prev) lteSel.value = prev;
    if (!document.getElementById('cdProtocol').innerHTML) document.getElementById('cdProtocol').innerHTML = '<p class="muted small">Choose a candidate LTE and press “Draft protocol”.</p>';
  }
  function protocol(ll, lte) {
    const l = A.assess(ll, lte) || { shared: [], needDoc: [], tier: '-', llOnly: [], needGap: [] };
    const inputs = A.inputsFor(ll.id);
    const indicators = [...new Set([...(l.needDoc || []), ...lte.outcomes_documented])];
    const md = [];
    md.push(`# Joint LTE–Living Lab protocol (draft)`, '', `**Living Lab:** ${ll.name} (${ll.country}) — ${(A.GEOM[ll.geometry_class] || {}).label}`, `**Long-term experiment:** ${lte.name}, ${lte.site}, ${lte.country} (${lte.start_year || '?'}–${lte.ongoing ? 'ongoing' : lte.status}); holder: ${lte.institution || 'not recorded'}`, `**Basis:** candidate connection tier ${l.tier}; shared themes: ${l.shared.map(A.pLabel).join(', ') || '—'}. Metadata-based; to be confirmed with the LTE holder.`, `**Status:** DRAFT generated ${new Date().toISOString().slice(0, 10)} by LTE2LL v1.0. Items marked [TO DEFINE] require joint decisions.`, '');
    md.push('## 1. Joint research question');
    md.push(`Does the long-term effect of ${l.shared.map(p => A.pLong(p).toLowerCase()).join(' and ') || 'the shared practice'} observed at ${lte.site || 'the LTE'} on ${indicators.slice(0, 3).map(A.oLabel).join(', ').toLowerCase() || 'soil indicators [TO DEFINE]'} hold on farms of ${ll.name}, and which local conditions modify it?`, '');
    md.push('## 2. Design');
    md.push(`- **LTE component:** retrieve existing plot data for the treatments representing ${l.shared.map(A.pLabel).join(' / ').toLowerCase() || '[TO DEFINE]'}; identify control and contrast treatments [TO DEFINE with holder].`);
    md.push(`- **LL component:** paired on-farm strips or fields (practice vs. local reference) on ≥ [TO DEFINE] farms, mirroring the LTE contrast as closely as farm operations allow.`);
    if (l.llOnly && l.llOnly.length) md.push(`- **LL-only practices** (${l.llOnly.map(A.pLabel).join(', ')}): document as untested interventions; consider as additional LTE treatment or monitoring-only arm.`);
    md.push(`- **Site characterisation:** soil type (LTE: ${[lte.soil_wrb, lte.texture].filter(Boolean).join(', ') || 'not recorded'}), climate normals, management history for every LL field.`, '');
    md.push('## 3. Common indicator set');
    (indicators.length ? indicators : ['SOC', 'YIELD']).forEach(o => md.push(`- ${A.oLabel(o)} — method, depth and timing [TO DEFINE; align with LTE protocol]${(l.needDoc || []).includes(o) ? ' (LL need, documented at LTE)' : lte.outcomes_documented.includes(o) ? ' (documented at LTE)' : ' (proposed)'}`));
    (l.needGap || []).forEach(o => md.push(`- ${A.oLabel(o)} — LL need **not documented** at this LTE (monitoring gap; consider re-sampling archived LTE soils)`));
    md.push('');
    md.push('## 4. Roles');
    md.push('- Farmers: host paired comparisons, record management and costs.', '- Researchers (LTE holder, LL science partner): harmonise methods, analyse LTE and LL data jointly.', '- Advisors: translate results into recommendations, document adoption barriers.', '- LL coordinator: site selection, stakeholder process, data-sharing agreements.', '- Policy & funders: identify decision needs (e.g. eco-schemes, carbon farming certification).', '');
    md.push('## 5. Stakeholder inputs considered (not verified evidence)');
    if (inputs.length) inputs.forEach(i => md.push(`- [${ROLES[i.role].label} · ${TYPES[i.type]} · ${i.conf}] ${i.text}`)); else md.push('- none recorded yet');
    md.push('');
    md.push('## 6. Data management', '- FAIR metadata; LTE data via holder / BonaRes repository; LL data under agreed licence [TO DEFINE].', '- Keep LTE-derived evidence, LL monitoring data and stakeholder statements in separately labelled tables.', '');
    md.push('## 7. Limitations of this draft');
    A.unverified(ll, lte, l.shared.length ? l : { shared: [] }).forEach(u => md.push('- ' + u));
    md.push('', 'Sources: BonaRes LTE Overview Map (tools.bonares.de/ltfe); ' + ll.source_url);
    return md.join('\n');
  }
  A.cdDraftFor = (llId, lteId) => {
    A.S.cdLL = llId; render();
    const ll = A.llById.get(llId), lte = A.lteById.get(lteId);
    const sel = document.getElementById('cdLTE'); if (![...sel.options].some(o => o.value === lteId)) sel.insertAdjacentHTML('afterbegin', `<option value="${lteId}">${esc(lte.name)}</option>`);
    sel.value = lteId;
    lastProtocol = protocol(ll, lte);
    document.getElementById('cdProtocol').innerHTML = A.mdToHtml(lastProtocol);
  };
  A.mdToHtml = md => md.split('\n').map(line => {
    let h = esc(line).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[TO DEFINE[^\]]*\]/g, m => `<span class="todo">${m}</span>`);
    if (line.startsWith('# ')) return `<h2>${h.slice(2)}</h2>`; if (line.startsWith('## ')) return `<h3>${h.slice(3)}</h3>`;
    if (line.startsWith('- ')) return `<li>${h.slice(2)}</li>`; return line.trim() ? `<p>${h}</p>` : '';
  }).join('').replace(/(<li>.*?<\/li>)+/g, m => `<ul>${m}</ul>`);
  A.on('state', e => { if (A.S.view === 'codesign') render(); });
  A.renderCodesign = render;
  document.addEventListener('DOMContentLoaded', () => {});
  A.initCodesign = () => {
    document.getElementById('cdLL').addEventListener('change', e => { A.S.cdLL = e.target.value; document.getElementById('cdProtocol').innerHTML = ''; render(); });
    document.getElementById('cdRoles').addEventListener('click', e => { const b = e.target.closest('[data-role]'); if (b) { A.S.role = b.dataset.role; renderRole(); } });
    document.getElementById('cdForm').addEventListener('submit', e => {
      e.preventDefault(); const ll = currentLL(); const text = document.getElementById('cdText').value.trim(); if (!text) return;
      const v = load(); v.push({ uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ll: ll.id, role: A.S.role, type: document.getElementById('cdType').value, practice: document.getElementById('cdPractice').value, outcome: document.getElementById('cdOutcome').value, conf: document.getElementById('cdConf').value, text, date: new Date().toISOString().slice(0, 10), status: 'stakeholder_input_unverified' });
      save(v); document.getElementById('cdText').value = ''; render(); A.toast('Stakeholder input recorded (unverified)');
    });
    document.getElementById('cdInputs').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (b) { save(load().filter(i => i.uid !== b.dataset.del)); render(); } });
    document.getElementById('cdClear').addEventListener('click', () => { const ll = currentLL(); save(load().filter(i => i.ll !== ll.id)); render(); });
    document.getElementById('cdExportInputs').addEventListener('click', () => { const ll = currentLL(); A.download(`lte2ll_stakeholder_inputs_${ll.id}.json`, JSON.stringify({ note: 'Stakeholder inputs recorded in LTE2LL. Not verified scientific evidence.', living_lab: ll.id, name: ll.name, inputs: A.inputsFor(ll.id) }, null, 1), 'application/json'); });
    document.getElementById('cdMakeProtocol').addEventListener('click', () => { const ll = currentLL(); const id = document.getElementById('cdLTE').value; if (id) A.cdDraftFor(ll.id, id); });
    document.getElementById('cdExportProtocol').addEventListener('click', () => { if (!lastProtocol) { A.toast('Draft a protocol first'); return; } A.download('lte2ll_joint_protocol_' + currentLL().id + '.md', lastProtocol, 'text/markdown;charset=utf-8'); });
  };
  A.ROLES = ROLES;
})();
