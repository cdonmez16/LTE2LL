"""Publication-quality figures for LTE2LL v1.0 (matplotlib; projection ETRS89-LAEA, EPSG:3035).

Outputs (figures/, PNG 200 dpi + SVG):
  fig1_map_lte_ll_epsg3035        LTE and LL locations with coordinate-verification classes and documented corrections
  fig2_practice_outcome_matrix    LTEs per practice theme × documented outcome (Europe)
  fig3_demand_supply              LL demand vs LTE supply by practice theme
  fig4_candidate_links_by_ll      candidate-link tiers for the curated Living Labs
  fig5_coordinate_verification    LTE coordinate verification status counts
Run: python scripts/make_figures.py
"""
import json, os, collections
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as MplPoly
from matplotlib.collections import PatchCollection
from pyproj import Transformer
import lte2ll_match as M

ROOT = M.ROOT; OUT = os.path.join(ROOT, 'figures'); os.makedirs(OUT, exist_ok=True)
TAX = json.load(open(os.path.join(ROOT, 'scripts', 'taxonomy.json'), encoding='utf-8'))
P = TAX['practices']; O = TAX['outcomes']
NAVY, BLUE, LBLUE, TEAL, AMBER, LAND, SEA, BORDER = '#13263a', '#2f6690', '#8fb3cf', '#16897a', '#d9822b', '#e9e4d8', '#d6e3eb', '#a99f8c'
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 8.5, 'axes.edgecolor': '#555', 'axes.titleweight': 'bold', 'axes.titlesize': 10})
T = Transformer.from_crs('EPSG:4326', 'EPSG:3035', always_xy=True)
D = M.load()

def save(fig, name):
    fig.savefig(os.path.join(OUT, name + '.png'), dpi=200, bbox_inches='tight'); fig.savefig(os.path.join(OUT, name + '.svg'), bbox_inches='tight'); plt.close(fig)

def fig1():
    base = json.load(open(os.path.join(ROOT, 'data', 'basemap_europe.geojson'), encoding='utf-8'))
    fig, ax = plt.subplots(figsize=(8.2, 8.0)); ax.set_facecolor(SEA)
    patches = []
    for f in base['features']:
        g = f['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for poly in polys:
            xs, ys = T.transform([c[0] for c in poly[0]], [c[1] for c in poly[0]])
            patches.append(MplPoly(list(zip(xs, ys)), closed=True))
    ax.add_collection(PatchCollection(patches, facecolor=LAND, edgecolor=BORDER, linewidth=0.35, zorder=1))
    regions = json.load(open(os.path.join(ROOT, 'data', 'll_regions.geojson'), encoding='utf-8'))
    rp = []
    for f in regions['features']:
        g = f['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for poly in polys:
            xs, ys = T.transform([c[0] for c in poly[0]], [c[1] for c in poly[0]]); rp.append(MplPoly(list(zip(xs, ys)), closed=True))
    ax.add_collection(PatchCollection(rp, facecolor=TEAL, alpha=0.28, edgecolor=TEAL, linewidth=0.9, zorder=2))
    for use, st in (('precise', dict(c=BLUE, s=7, edgecolors='white', linewidths=0.25, label='LTE, site-level coordinate')),
                    ('approximate', dict(c=LBLUE, s=7, edgecolors=BLUE, linewidths=0.4, label='LTE, approximate coordinate')),
                    ('excluded_from_distance', dict(c='white', s=10, edgecolors='#555', linewidths=0.6, label='LTE, placeholder (no distance use)'))):
        rs = [r for r in D['ltes'] if r['spatial_use'] == use]
        x, y = T.transform([r['lon'] for r in rs], [r['lat'] for r in rs]); ax.scatter(x, y, zorder=4, **st)
    corr = [r for r in D['lte'].values() if (r.get('coord_status') or '').startswith('corrected') and r['europe']]
    src = {str(x['id']): x for x in json.load(open(os.path.join(ROOT, 'sources', 'bonares_ltfe_marker_data_2026-12-15.json'), encoding='utf-8'))['records']}
    for r in corr:
        o = src.get(r['source_id']);
        if not o: continue
        x0, y0 = T.transform(o['longitude'], o['latitude']); x1, y1 = T.transform(r['lon'], r['lat'])
        ax.annotate('', xy=(x1, y1), xytext=(x0, y0), arrowprops=dict(arrowstyle='->', color=AMBER, lw=0.9), zorder=5)
    ax.plot([], [], color=AMBER, lw=1, label=f'documented coordinate correction (n={len(corr)})')
    sym = {'verified_site': ('o', TEAL, TEAL), 'official_region': ('s', TEAL, TEAL), 'documented_region': ('s', TEAL, TEAL), 'network_reference': ('o', 'white', TEAL), 'regional_reference': ('o', 'white', TEAL), 'registered_point': ('D', 'white', TEAL)}
    labels = {'verified_site': 'LL, verified site', 'official_region': 'LL, official/documented region', 'documented_region': None, 'network_reference': 'LL, regional/network reference', 'regional_reference': None, 'registered_point': 'LL, self-registered (PREPSOIL)'}
    for gc, (m, fc, ec) in sym.items():
        rs = [r for r in D['lls'] if r['geometry_class'] == gc and r['initiative'] in ('Living Lab', 'Living Lab & Lighthouse', 'Landscape laboratory (LL character)')]
        if not rs: continue
        x, y = T.transform([r['lon'] for r in rs], [r['lat'] for r in rs])
        ax.scatter(x, y, marker=m, s=16 if m != 'D' else 12, facecolors=fc, edgecolors=ec, linewidths=1.0, zorder=6, label=labels[gc])
    ax.set_xlim(2.55e6, 7.35e6); ax.set_ylim(1.35e6, 5.45e6); ax.set_aspect('equal')
    ax.set_xticks([]); ax.set_yticks([])
    ax.legend(loc='upper left', fontsize=7, frameon=True, framealpha=0.95)
    ax.set_title('European LTEs (BonaRes) and soil Living Labs — ETRS89-LAEA (EPSG:3035)')
    ax.text(0.99, 0.005, 'Basemap: Natural Earth 1:10m · LTEs: BonaRes LTE Overview (2026-12-15) · LLs: project pages, ZALF IAT, PREPSOIL', transform=ax.transAxes, ha='right', va='bottom', fontsize=6, color='#444')
    save(fig, 'fig1_map_lte_ll_epsg3035')

def fig2():
    PK = list(P); OK = list(O)
    mat = [[sum(1 for r in D['ltes'] if p in r['practices'] and o in r['outcomes_documented']) for o in OK] for p in PK]
    fig, ax = plt.subplots(figsize=(7.6, 6.2)); im = ax.imshow(mat, cmap='Blues')
    ax.set_xticks(range(len(OK))); ax.set_xticklabels([O[o]['short'] for o in OK], rotation=40, ha='right')
    ax.set_yticks(range(len(PK))); ax.set_yticklabels([P[p]['short'] + f'  (n={sum(1 for r in D["ltes"] if p in r["practices"])})' for p in PK])
    mx = max(max(r) for r in mat)
    for i in range(len(PK)):
        for j in range(len(OK)):
            if mat[i][j]: ax.text(j, i, mat[i][j], ha='center', va='center', fontsize=7, color='white' if mat[i][j] > mx * 0.5 else NAVY)
    ax.set_title('LTEs per practice theme × documented outcome (Europe)')
    fig.colorbar(im, ax=ax, shrink=0.6, label='number of LTE records')
    ax.text(0, -0.24, 'Cell: LTEs whose metadata names the practice and lists the outcome among measured parameters (counts of records, not effects).', transform=ax.transAxes, fontsize=6.5, color='#444')
    save(fig, 'fig2_practice_outcome_matrix')

def fig3():
    lls = [r for r in D['lls'] if r['matchable']]
    rows = sorted([(P[p]['short'], sum(p in r['practices'] for r in lls), sum(p in r['practices'] for r in D['ltes'])) for p in P], key=lambda x: x[1])
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(8, 5), sharey=True)
    a1.barh([r[0] for r in rows], [r[1] for r in rows], color=TEAL); a1.invert_xaxis(); a1.set_title(f'Living Labs naming the theme (n={len(lls)})')
    a2.barh([r[0] for r in rows], [r[2] for r in rows], color=BLUE); a2.set_title(f'LTEs testing the theme (n={len(D["ltes"])})')
    for a in (a1, a2): a.spines[['top', 'right']].set_visible(False)
    fig.suptitle('Living Lab research demand vs. long-term experimental supply (metadata themes)', fontweight='bold', fontsize=10)
    save(fig, 'fig3_demand_supply')

def fig4():
    cur = [r for r in D['lls'] if r['source'] != 'PREPSOIL map' and r['matchable']]
    data = []
    for ll in cur:
        L = M.links_for_ll(D, ll, min_tier='C'); c = collections.Counter(l['tier'] for l in L)
        data.append((ll['name'].replace('IAT Living Lab ', 'IAT ').replace(' Living Lab', ' LL'), c['A'], c['B'], c['C']))
    data.sort(key=lambda x: (x[1], x[2]))
    fig, ax = plt.subplots(figsize=(8, 6.2)); y = range(len(data)); left = [0] * len(data)
    for k, col, lab in ((1, '#0d5c6b', 'Tier A'), (2, '#2f9fb3', 'Tier B'), (3, '#9cc9d3', 'Tier C')):
        v = [d[k] for d in data]; ax.barh(list(y), v, left=left, color=col, label=lab); left = [a + b for a, b in zip(left, v)]
    ax.set_yticks(list(y)); ax.set_yticklabels([d[0] for d in data]); ax.legend(frameon=False, loc='lower right')
    ax.set_xlabel('number of candidate LTEs (all Europe)'); ax.spines[['top', 'right']].set_visible(False)
    ax.set_title('Candidate LTE connections per curated Living Lab, by thematic-overlap tier')
    ax.text(0, -0.13, 'Tier A: ≥2 shared practice themes + ≥1 LL outcome need documented in LTE parameters; B: ≥2 shared themes or 1 + documented need; C: 1 shared theme.', transform=ax.transAxes, fontsize=6.5, color='#444')
    save(fig, 'fig4_candidate_links_by_ll')

def fig5():
    c = collections.Counter(r['coord_status'] for r in D['lte'].values())
    items = sorted(c.items(), key=lambda x: x[1])
    fig, ax = plt.subplots(figsize=(7.5, 4))
    cols = [AMBER if k.startswith('corrected') else '#b4483c' if k in ('placeholder_retained', 'outside_stated_country', 'missing') else LBLUE if 'low' in k else BLUE for k, _ in items]
    ax.barh([k.replace('_', ' ') for k, _ in items], [v for _, v in items], color=cols); ax.set_xscale('log')
    for i, (k, v) in enumerate(items): ax.text(v * 1.08, i, str(v), va='center', fontsize=7)
    ax.set_title(f'LTE coordinate verification status (n={sum(c.values())})'); ax.spines[['top', 'right']].set_visible(False)
    save(fig, 'fig5_coordinate_verification')

if __name__ == '__main__':
    fig1(); fig2(); fig3(); fig4(); fig5(); print('figures written to', OUT)
