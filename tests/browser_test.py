"""LTE2LL v1.0 — automated browser test suite (Playwright + Chromium/Chrome).

Runs the application (a) from a local HTTP server mounted under a GitHub-Pages-like sub-path (/LTE2LL/)
and (b) directly from file://, exercises all interactive functions and writes tests/test_results.md/.json
plus screenshots to screenshots/.

Usage:  pip install playwright shapely && playwright install chromium
        python tests/browser_test.py [--chrome /path/to/chrome]
"""
import asyncio, json, os, sys, threading, time, functools, http.server, socketserver, tempfile, shutil, csv
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SHOTS = os.path.join(ROOT, 'screenshots')
RESULTS = []

def record(name, ok, detail=''):
    RESULTS.append({'test': name, 'pass': bool(ok), 'detail': detail})
    print(('PASS ' if ok else 'FAIL ') + name + (' — ' + detail if detail else ''))

def serve_subpath():
    """Serve the repo under /LTE2LL/ to mimic https://<user>.github.io/LTE2LL/."""
    tmp = tempfile.mkdtemp(); os.symlink(ROOT, os.path.join(tmp, 'LTE2LL'))
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=tmp)
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=tmp))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, 'http://127.0.0.1:%d/LTE2LL/' % httpd.server_address[1]

JS_POINT_IN_COUNTRY = """
(([lat, lon]) => {
  const inRing = (x, y, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c; } return c; };
  const inPoly = (x, y, poly) => inRing(x, y, poly[0]) && !poly.slice(1).some(h => inRing(x, y, h));
  for (const f of window.LTE2LL_BASEMAP.features) { const g = f.geometry; const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; if (polys.some(p => inPoly(lon, lat, p))) return f.properties.name; }
  return null; })
"""

async def run(chrome):
    httpd, base = serve_subpath()
    async with async_playwright() as p:
        kw = {'args': ['--no-sandbox']}
        if chrome: kw['executable_path'] = chrome
        browser = await p.chromium.launch(**kw)
        ctx = await browser.new_context(viewport={'width': 1560, 'height': 940}, accept_downloads=True)
        page = await ctx.new_page()
        errors, failed = [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('requestfailed', lambda r: failed.append(r.url))
        page.on('response', lambda r: failed.append(r.url + ' ' + str(r.status)) if r.status >= 400 else None)
        ev = page.evaluate

        # ---------- 1 initialisation (GitHub Pages sub-path) ----------
        t0 = time.time(); await page.goto(base + 'index.html'); await page.wait_for_function('window.A && window.A.ready', timeout=30000)
        record('Data loading & initialisation (served under /LTE2LL/ sub-path)', not errors and not failed, f'{time.time()-t0:.1f}s; errors={errors[:3]} failed={failed[:3]}')
        n = await ev('({lte: A.ltes.length, ll: A.lls.length, ms: A.mapStats, lteAll: A.D.ltes.length})')
        record('All European LTE markers rendered', n['ms']['nLte'] == n['lte'], f"{n['ms']['nLte']} of {n['lte']} mapped European LTEs (dataset total {n['lteAll']})")
        llDefault = await ev("A.lls.filter(r => r.initiative !== 'Lighthouse' && r.initiative !== 'Experimentation site').length")
        record('All mapped Living Lab markers rendered (default layers)', n['ms']['nLL'] == llDefault, f"{n['ms']['nLL']} of {llDefault}")
        await ev("document.querySelector('.layer-ctl input[data-l=lh]').click(); document.querySelector('.layer-ctl input[data-l=es]').click()")
        nAll = await ev('A.mapStats.nLL')
        record('Lighthouse and experimentation-site layers toggle on', nAll == n['ll'], f'{nAll} of {n["ll"]} LL/LH/ES points')
        await ev("document.querySelector('.layer-ctl input[data-l=lh]').click(); document.querySelector('.layer-ctl input[data-l=es]').click()")
        bad = await ev("A.ltes.filter(r => { const p = A.map.latLngToLayerPoint([r.lat, r.lon]); return !isFinite(p.x) || !isFinite(p.y); }).length")
        record('All LTE coordinates project to finite EPSG:3035 positions', bad == 0, f'{bad} invalid')
        await page.screenshot(path=os.path.join(SHOTS, '01_explore_europe.png'))
        # JS vs Python reference implementation of the matching rules
        sys.path.insert(0, os.path.join(ROOT, 'scripts')); import lte2ll_match as M
        Dm = M.load(); mism = []
        js_links = await ev("(() => { A.S.minTier = 'C'; const o = {}; A.lls.filter(r => r.matchable).forEach(r => o[r.id] = A.linksForLL(r).map(l => l.lte + ':' + l.tier)); A.S.minTier = 'B'; return o; })()")
        for llid, lst in js_links.items():
            py = [l['lte'] + ':' + l['tier'] for l in M.links_for_ll(Dm, Dm['ll'][llid], min_tier='C')]
            if py != lst: mism.append(llid)
        record('Browser (JS) and Python reference matching produce identical ranked links', not mism, f'{len(js_links)} Living Labs compared; mismatches: {mism[:5]}')

        # ---------- 2 geographic correctness ----------
        checks = [  # (record id, expected basemap country)
            ('GOV-01', 'Greece'), ('GOV-03', 'Spain'), ('GOV-05', 'Greece'), ('LILAS-04', 'Greece'), ('GOV-04', 'France'), ('SOILCR-01', 'France'),
            ('SOILCR-04', 'Netherlands'), ('IAT-DE-01', 'Germany'), ('IAT-DE-02', 'Germany'), ('IAT-DE-03', 'Germany'), ('IAT-DE-04', 'Germany'), ('IAT-DE-05', 'Germany'),
            ('SOILCR-03', 'Ireland'), ('LILAS-03', 'Italy'), ('SOILCR-02', 'Spain'), ('ZALF-DE-01', 'Germany')]
        geo_fail = []
        for rid, exp in checks:
            ll = await ev(f"(() => {{ const r = A.llById.get('{rid}'); return [r.lat, r.lon]; }})()")
            got = await ev(JS_POINT_IN_COUNTRY, ll)
            if got != exp: geo_fail.append(f'{rid}: {got} != {exp}')
        record('Selected LL points fall inside the correct country of the rendered basemap (incl. Lesvos, Menorca)', not geo_fail, '; '.join(geo_fail) or f'{len(checks)} checked')
        isl = await ev("""(() => { const pip=(pt,f)=>{const g=f.geometry;const polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;const inR=(x,y,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[xi,yi]=r[i],[xj,yj]=r[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c;}return c;};return polys.some(p=>inR(pt[1],pt[0],p[0]));};
          const r1=A.llById.get('GOV-01'), r2=A.llById.get('GOV-03'); const f1=A.regionsByLL.get('GOV-01'), f2=A.regionsByLL.get('GOV-03');
          const b1=L.geoJSON(f1).getBounds(), b2=L.geoJSON(f2).getBounds();
          return {lesvos: pip([r1.lat,r1.lon],f1), lesvosBounds:[b1.getSouth(),b1.getWest(),b1.getNorth(),b1.getEast()], menorca: pip([r2.lat,r2.lon],f2), menorcaBounds:[b2.getSouth(),b2.getWest(),b2.getNorth(),b2.getEast()]}; })()""")
        ok_isl = isl['lesvos'] and isl['menorca'] and 38.9 < isl['lesvosBounds'][0] < 39.1 and 26.5 < isl['lesvosBounds'][3] < 26.7 and 3.7 < isl['menorcaBounds'][1] < 3.9 and 4.2 < isl['menorcaBounds'][3] < 4.4
        record('Island LLs: Lesvos and Menorca points inside their island polygons with correct extents', ok_isl, json.dumps(isl))
        corr = await ev("(() => { const r = A.D.ltes.find(x => x.source_id === '123'); const s = A.D.ltes.find(x => x.source_id === '647'); return [r.lat, r.lon, r.coord_status, s.lat, s.coord_status]; })()")
        record('Documented coordinate corrections applied (Borgeby R3-9001 → SLU; La Cage → Versailles)', corr[0] == 55.7379 and abs(corr[3] - 48.8081) < 1e-6, json.dumps(corr))

        # ---------- 3 country filters + regression ----------
        countries = await ev('A.countries.map(c => c.name)')
        cf_fail = []
        for c in countries:
            await ev(f"A.setCountries([{json.dumps(c)}])")
            r = await ev(f"(() => {{ const c = {json.dumps(c)}; return {{ shown: A.mapStats.nLte, exp: A.ltes.filter(x => x.country === c).length, ll: A.mapStats.nLL, expLL: A.lls.filter(x => A.llInScope(x) && x.initiative !== 'Lighthouse' && x.initiative !== 'Experimentation site').length }}; }})()")
            if r['shown'] != r['exp'] or r['ll'] != r['expLL']: cf_fail.append(f"{c}: LTE {r['shown']}/{r['exp']} LL {r['ll']}/{r['expLL']}")
        record(f'Every country filter shows exactly that country’s LTEs and LLs ({len(countries)} countries)', not cf_fail, '; '.join(cf_fail[:5]))
        await ev("A.setCountries(['Germany','France','Greece'])")
        multi = await ev("({shown: A.mapStats.nLte, exp: A.ltes.filter(x => ['Germany','France','Greece'].includes(x.country)).length})")
        record('Multi-country selection (Germany + France + Greece)', multi['shown'] == multi['exp'], json.dumps(multi))
        await page.screenshot(path=os.path.join(SHOTS, '02_country_filter_DE_FR_GR.png'))
        # regression: switch through countries then back to All Europe
        await ev("A.setCountries(['Poland'])"); await ev("A.setCountries(['Italy'])")
        await page.click('#countryBtn'); await page.click('#countryAll')
        reg = await ev("({shown: A.mapStats.nLte, all: A.ltes.length, ll: A.mapStats.nLL, btn: document.getElementById('countryBtnText').textContent})")
        record('REGRESSION: selecting countries then “All Europe” restores all LTEs (none hidden)', reg['shown'] == reg['all'] and reg['btn'] == 'All Europe', json.dumps(reg))
        await ev("A.setCountries(['Spain'])"); await ev("A.select({type:'ll', id:'GOV-03'})"); await ev("A.setCountries([])")
        reg2 = await ev("({shown: A.mapStats.nLte, all: A.ltes.length})")
        record('REGRESSION: All Europe after a selection-while-filtered still shows all LTEs', reg2['shown'] == reg2['all'], json.dumps(reg2))
        await ev("void A.set({selected:null, link:null})")

        # ---------- 4 pan / zoom / reset ----------
        await page.wait_for_timeout(700); await ev("void A.map.setView([45, 15], 4, {animate:false})"); await ev("void A.map.panBy([200, 120], {animate:false})")
        z1 = await ev('A.map.getZoom()')
        await page.click('.layer-ctl [data-act=reset]'); await page.wait_for_timeout(400)
        z2 = await ev('[A.map.getZoom(), A.map.getCenter().lat, A.map.getCenter().lng]')
        record('Pan, zoom and reset extent', z1 == 4 and abs(z2[0] - 1.25) < 1e-6 and abs(z2[1] - 52) < 0.5, f'zoom after pan {z1}; after reset {z2}')
        await page.click('.leaflet-control-zoom-in'); await page.wait_for_timeout(400)
        z3 = await ev('A.map.getZoom()'); record('Zoom control button works', z3 > 1.25, f'zoom {z3}')
        await page.click('.layer-ctl [data-act=reset]')

        # ---------- 5 LL → LTE for six countries ----------
        tests = [('IAT-DE-02', 'Germany'), ('SOILCR-01', 'France'), ('GOV-03', 'Spain'), ('LILAS-03', 'Italy'), ('GOV-01', 'Greece'), ('SOILCR-04', 'Netherlands')]
        for rid, c in tests:
            await ev(f"(() => {{ const m = A.llById.get('{rid}'); A.go('explore'); A.select({{type:'ll', id:'{rid}'}}, 'test'); }})()")
            await page.wait_for_timeout(150)
            r = await ev("({links: A.mapStats.nLinks, cand: document.querySelectorAll('#inspector .link-li').length, name: document.querySelector('#inspector h2').textContent})")
            first = await page.query_selector('#inspector .link-li')
            dossier = 0
            if first:
                await first.click(); await page.wait_for_timeout(150)
                dossier = await ev("document.querySelectorAll('#inspector .q8 > li').length")
            record(f'LL → LTE ({c}): {rid} shows candidate LTEs, map lines and an 8-point dossier', r['cand'] > 0 and r['links'] > 0 and dossier == 8, f"{r['name']}: {r['cand']} listed, {r['links']} lines, dossier items {dossier}")
            if rid == 'GOV-03': await page.screenshot(path=os.path.join(SHOTS, '03_LL_Menorca_link_dossier.png'))
            if rid == 'IAT-DE-02': await page.screenshot(path=os.path.join(SHOTS, '04_LL_Havelland_official_region.png'))
        # reverse LTE → LL
        lid = await ev("A.ltes.find(r => /Bad Lauchstaedt|Bad Lauchstädt/.test(r.site) && r.practices.length).id")
        await ev(f"A.select({{type:'lte', id:'{lid}'}}, 'test')"); await page.wait_for_timeout(150)
        r = await ev("({n: document.querySelectorAll('#inspector .link-li').length, lines: A.mapStats.nLinks, h: document.querySelector('#inspector h2').textContent})")
        record('LTE → LL reverse exploration (Bad Lauchstädt)', r['n'] > 0 and r['lines'] > 0, json.dumps(r))
        await page.screenshot(path=os.path.join(SHOTS, '05_LTE_reverse_BadLauchstaedt.png'))
        # range options
        await ev("A.select({type:'ll', id:'GOV-01'}, 'test')")
        await page.select_option('#linkRange', 'same'); same = await ev("A.currentLinks().every(l => A.lteById.get(l.lte).country === 'Greece')")
        await page.select_option('#linkRange', 'europe')
        record('Link search range “Same country” restricts candidates to the LL country', same, '')
        # matched-only layer
        await ev("document.querySelector('.layer-ctl input[data-l=matched]').click()"); mo = await ev('A.mapStats'); await ev("document.querySelector('.layer-ctl input[data-l=matched]').click()")
        record('“Matched sites only” layer shows only linked sites', mo['nLte'] <= mo['nLinks'] + 1 and mo['nLte'] > 0, json.dumps(mo))

        # ---------- 6 transfer intelligence: matrix ↔ map sync, Sankey ----------
        await ev("void A.set({selected:null, link:null})"); await page.click('.nav[data-view=intel]'); await page.wait_for_timeout(500)
        await page.screenshot(path=os.path.join(SHOTS, '06_transfer_intelligence.png'), full_page=False)
        cell = await page.query_selector('#poMatrix td.cell[data-cell^="po|TILL|SOC"]')
        await cell.click(); await page.click('.nav[data-view=explore]'); await page.wait_for_timeout(200)
        sync = await ev("({shown: A.mapStats.nLte, exp: A.ltes.filter(r => r.practices.includes('TILL') && r.outcomes_documented.includes('SOC')).length, cell: A.S.cell && A.S.cell.label})")
        record('Matrix → map synchronisation (Tillage × SOC cell filters LTE markers)', sync['shown'] == sync['exp'] and sync['exp'] > 0, json.dumps(sync))
        await page.screenshot(path=os.path.join(SHOTS, '07_map_filtered_by_matrix_cell.png'))
        await ev("void A.set({cell:null})")
        await page.click('.nav[data-view=intel]'); await page.wait_for_timeout(300)
        fwd = await ev("({n: document.querySelectorAll('#sankey .sk-node').length, l: document.querySelectorAll('#sankey path').length})")
        await page.click('#view-intel .seg [data-dir=rev]'); await page.wait_for_timeout(300)
        rev = await ev("""(() => { const d = A.sankeyData('rev'); const maxDepth = Math.max(...[...document.querySelectorAll('#sankey .sk-node')].map(g => +g.__data__.depth)); const last = [...document.querySelectorAll('#sankey .sk-node')].map(g => g.__data__).filter(n => n.depth === maxDepth); return {n: document.querySelectorAll('#sankey .sk-node').length, lastKinds: [...new Set(last.map(n => n.kind))], firstKinds: [...new Set([...document.querySelectorAll('#sankey .sk-node')].map(g => g.__data__).filter(n => n.depth === 0).map(n => n.kind))]}; })()""")
        record('Sankey LTE → LL renders four stages', fwd['n'] > 8 and fwd['l'] > 8, json.dumps(fwd))
        record('Reverse Sankey starts with Living Labs and ends with LTE experiments', rev['lastKinds'] == ['T'] and rev['firstKinds'] == ['L'], json.dumps(rev))
        await page.screenshot(path=os.path.join(SHOTS, '08_sankey_reverse_LL_to_LTE.png'))
        node = await page.query_selector('#sankey .sk-node.clickable')
        await node.dispatch_event('click'); await page.wait_for_timeout(200)
        sk = await ev("({view: A.S.view, sel: A.S.selected})")
        record('Clicking a named Sankey node selects it on the map', sk['view'] == 'explore' and sk['sel'] is not None, json.dumps(sk))
        await page.click('.nav[data-view=intel]'); await page.click('#view-intel .seg [data-dir=fwd]')

        # ---------- 7 co-design ----------
        await ev("void A.set({selected:null, link:null})"); await page.click('.nav[data-view=codesign]'); await page.wait_for_timeout(200)
        await page.select_option('#cdLL', 'GOV-03')
        await page.click('#cdRoles [data-role=farmer]')
        await page.select_option('#cdType', 'intervention'); await page.select_option('#cdPractice', 'ORGAM'); await page.select_option('#cdOutcome', 'LOSS')
        await page.fill('#cdText', 'Composted dairy manure applied before autumn rains instead of raw slurry; farmers report fewer runoff events.')
        await page.click('#cdForm button[type=submit]'); await page.wait_for_timeout(150)
        await page.click('#cdRoles [data-role=policy]'); await page.select_option('#cdType', 'priority'); await page.select_option('#cdPractice', 'FERT')
        await page.fill('#cdText', 'Groundwater nitrate limits on Menorca require evidence for reduced mineral N.'); await page.click('#cdForm button[type=submit]')
        cd = await ev("({inputs: document.querySelectorAll('#cdInputs .input-card').length, badge: document.querySelectorAll('#cdInputs .badge.stake').length, qs: document.querySelectorAll('#cdQuestions li').length})")
        record('Stakeholder inputs recorded, flagged as unverified, turned into research questions', cd['inputs'] == 2 and cd['badge'] == 2 and cd['qs'] >= 2, json.dumps(cd))
        await page.click('#cdMakeProtocol'); await page.wait_for_timeout(150)
        proto = await ev("document.getElementById('cdProtocol').innerText")
        record('Joint protocol drafted (stakeholder inputs kept separate from evidence)', 'Stakeholder inputs considered (not verified evidence)' in proto and 'Composted dairy manure' in proto, proto[:120].replace('\n', ' '))
        async with page.expect_download() as d: await page.click('#cdExportProtocol')
        dl = await d.value; pth = await dl.path(); txt = open(pth, encoding='utf-8').read()
        record('Protocol Markdown export', txt.startswith('# Joint LTE') and dl.suggested_filename.endswith('.md'), dl.suggested_filename)
        async with page.expect_download() as d: await page.click('#cdExportInputs')
        dl = await d.value; js = json.load(open(await dl.path(), encoding='utf-8'))
        record('Stakeholder input JSON export carries unverified status', all(i['status'] == 'stakeholder_input_unverified' for i in js['inputs']) and len(js['inputs']) == 2, dl.suggested_filename)
        evid = await ev("A.D.ltes.some(r => JSON.stringify(r).includes('Composted dairy manure'))")
        record('Stakeholder input never enters the evidence dataset', not evid, '')
        await page.screenshot(path=os.path.join(SHOTS, '09_codesign_menorca.png'))

        # ---------- 8 agent ----------
        await page.click('.nav[data-view=agent]')
        qs = [('Which LTEs could inform the Menorca Living Lab on manure and nutrient losses?', "A.S.selected && A.S.selected.id === 'GOV-03' && !!A.S.link"),
              ('Candidate LTEs for the Havelland Living Lab', "A.S.selected && A.S.selected.id === 'IAT-DE-02'"),
              ('Which Living Labs could use the Bad Lauchstädt experiments?', "A.S.selected && A.S.selected.type === 'lte' && /Lauchst/.test(A.lteById.get(A.S.selected.id).site)"),
              ('Tillage experiments in Poland with documented SOC', "A.S.cell && A.S.cell.a === 'TILL'"),
              ('show LTEs in Czechia and Austria', "A.S.countries.has('Czechia') && A.S.countries.has('Austria')"),
              ('What can the Lesvos Living Lab contribute to LTE research?', "A.S.selected && A.S.selected.id === 'GOV-01'"),
              ('Why is this link proposed and what is uncertain?', "A.lastAgent.limits.length > 0"),
              ('Show the evidence gaps', "!!document.querySelector('#agentLog .msg.bot:last-child [data-agent-open=gaps]')"),
              ('reset', "A.S.countries.size === 0 && !A.S.selected")]
        for q, cond in qs:
            await page.click('.nav[data-view=agent]')
            await page.fill('#agentInput', q); await page.click('#agentForm button'); await page.wait_for_timeout(200)
            ok = await ev(cond); acts = await ev('A.lastAgent.acts')
            if q.startswith('Show the evidence gaps'):
                await page.click('#agentLog .msg.bot:last-child [data-agent-open=gaps]'); await page.wait_for_timeout(200)
                ok = ok and await ev("A.S.view === 'intel'")
            record(f'Assistant: “{q}”', bool(ok), '; '.join(acts)[:160])
        await page.click('.nav[data-view=agent]'); await page.fill('#agentInput', 'Which LTEs could inform the Menorca Living Lab on manure and nutrient losses?'); await page.click('#agentForm button'); await page.wait_for_timeout(200)
        vb = await page.query_selector('#agentLog .msg.bot:last-child [data-agent-open=explore]')
        record('Assistant keeps its answer visible and offers “View on map”', vb is not None and await ev("A.S.view === 'agent'"), '')
        await page.screenshot(path=os.path.join(SHOTS, '10_research_assistant.png'))
        await vb.click(); await page.wait_for_timeout(400)
        record('“View on map” opens Explore with the assistant’s selection and link', await ev("A.S.view === 'explore' && A.S.selected.id === 'GOV-03' && !!A.S.link"), '')

        # ---------- 9 briefing exports ----------
        await page.click('.nav[data-view=brief]'); await page.wait_for_timeout(200)
        await page.screenshot(path=os.path.join(SHOTS, '11_evidence_briefing.png'))
        for btn, ext in (('#briefMd', '.md'), ('#briefJson', '.json'), ('#briefCsv', '.csv')):
            async with page.expect_download() as d: await page.click(btn)
            dl = await d.value; pth = await dl.path(); txt = open(pth, encoding='utf-8').read()
            ok = dl.suggested_filename.endswith(ext) and len(txt) > 200
            if ext == '.json': ok = ok and len(json.loads(txt)['links']) > 0
            if ext == '.csv': ok = ok and len(list(csv.DictReader(txt.splitlines()))) > 0
            if ext == '.md': ok = ok and 'Link dossier' in txt and 'not verified evidence' in txt
            record(f'Briefing export {ext}', ok, f'{dl.suggested_filename} ({len(txt)} chars)')
            shutil.copy(pth, os.path.join(ROOT, 'tests', 'sample_exports', dl.suggested_filename))
        await page.click('.nav[data-view=methods]'); await page.wait_for_timeout(200)
        await page.screenshot(path=os.path.join(SHOTS, '12_data_methods.png'))
        mth = await ev("document.querySelectorAll('#methods table').length")
        record('Data & methods view renders verification and provenance tables', mth >= 4, f'{mth} tables')
        record('No JavaScript errors or failed requests during the session (HTTP)', not errors and not failed, f'errors={errors[:3]} failed={failed[:3]}')

        # ---------- 10 file:// ----------
        p2 = await ctx.new_page(); e2 = []
        p2.on('pageerror', lambda e: e2.append(str(e))); p2.on('console', lambda m: e2.append(m.text) if m.type == 'error' else None)
        await p2.goto('file://' + os.path.join(ROOT, 'index.html')); await p2.wait_for_function('window.A && window.A.ready', timeout=30000)
        s2 = await p2.evaluate('A.mapStats')
        record('Opens directly from file:// without a server', not e2 and s2['nLte'] > 600, json.dumps(s2))
        await browser.close()
    httpd.shutdown()

def main():
    chrome = None
    if '--chrome' in sys.argv: chrome = sys.argv[sys.argv.index('--chrome') + 1]
    elif os.path.exists('/usr/bin/google-chrome'): chrome = '/usr/bin/google-chrome'
    os.makedirs(SHOTS, exist_ok=True); os.makedirs(os.path.join(ROOT, 'tests', 'sample_exports'), exist_ok=True)
    asyncio.run(run(chrome))
    passed = sum(r['pass'] for r in RESULTS)
    json.dump({'date': time.strftime('%Y-%m-%d %H:%M'), 'passed': passed, 'total': len(RESULTS), 'results': RESULTS}, open(os.path.join(ROOT, 'tests', 'test_results.json'), 'w'), indent=1, ensure_ascii=False)
    with open(os.path.join(ROOT, 'tests', 'test_results.md'), 'w', encoding='utf-8') as f:
        f.write(f'# LTE2LL v1.0 — browser test results\n\nRun: {time.strftime("%Y-%m-%d %H:%M")} · Headless Chrome via Playwright · viewport 1560×940 · served under `/LTE2LL/` (GitHub Pages-like sub-path) and from `file://`.\n\n**{passed} / {len(RESULTS)} passed**\n\n| # | Test | Result | Detail |\n|---|---|---|---|\n')
        for i, r in enumerate(RESULTS, 1): f.write(f"| {i} | {r['test']} | {'PASS' if r['pass'] else 'FAIL'} | {r['detail'].replace('|', '/')[:220]} |\n")
    print(f'{passed}/{len(RESULTS)} passed')
    sys.exit(0 if passed == len(RESULTS) else 1)

if __name__ == '__main__':
    main()
