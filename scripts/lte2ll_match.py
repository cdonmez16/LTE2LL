"""Reference implementation of the LTE2LL v1.0 matching rules in Python (mirrors js/match.js).

Used by make_figures.py and by tests/test_consistency.py to check that the browser and Python
implementations produce identical candidate links.

    from lte2ll_match import load, links_for_ll
    D = load(); links = links_for_ll(D, D['ll']['IAT-DE-02'])
"""
import json, math, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
TIER_RANK = {'A': 3, 'B': 2, 'C': 1}

def load():
    ltes = json.load(open(os.path.join(ROOT, 'data', 'ltes.json'), encoding='utf-8'))
    lls = json.load(open(os.path.join(ROOT, 'data', 'living_labs.json'), encoding='utf-8'))
    ltes_eu = [r for r in ltes if r['europe'] and r['lat'] is not None]
    lls_eu = [r for r in lls if r['europe'] and r.get('mappable', True) and r['lat'] is not None]
    return {'ltes': ltes_eu, 'lls': lls_eu, 'lte': {r['id']: r for r in ltes}, 'll': {r['id']: r for r in lls}}

def km(a, b, c, d):
    t = math.pi / 180; p1, p2 = a * t, c * t; dp = p2 - p1; dl = (d - b) * t
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))

def assess(ll, lte):
    shared = [p for p in ll['practices'] if p in lte['practices']]
    if not shared: return None
    need_doc = [o for o in ll['needs'] if o in lte['outcomes_documented']]
    tier = 'A' if len(shared) >= 2 and need_doc else 'B' if (len(shared) >= 2 or need_doc) else 'C'
    rel = lte['spatial_use'] != 'excluded_from_distance'
    dist = round(km(ll['lat'], ll['lon'], lte['lat'], lte['lon']))
    return {'ll': ll['id'], 'lte': lte['id'], 'tier': tier, 'shared': shared, 'need_doc': need_doc, 'dist': dist, 'dist_reliable': rel,
            'dur': lte.get('duration_years') or 0}

def _band(l):
    if not l['dist_reliable']: return 2
    return 0 if l['dist'] < 500 else 1 if l['dist'] < 1500 else 2

def _key(l):
    return (-TIER_RANK[l['tier']], -len(l['shared']), -len(l['need_doc']), _band(l), -l['dur'], l['dist'])

def links_for_ll(D, ll, min_tier='B', link_range='europe', countries=()):
    out = []
    for lte in D['ltes']:
        if link_range == 'same' and lte['country'] not in ll['country'].split(' / '): continue
        if link_range == 'selected' and countries and lte['country'] not in countries: continue
        a = assess(ll, lte)
        if a and TIER_RANK[a['tier']] >= TIER_RANK[min_tier]: out.append(a)
    return sorted(out, key=_key)

def links_for_lte(D, lte, min_tier='B'):
    out = [a for ll in D['lls'] if ll['matchable'] for a in [assess(ll, lte)] if a and TIER_RANK[a['tier']] >= TIER_RANK[min_tier]]
    return sorted(out, key=_key)
