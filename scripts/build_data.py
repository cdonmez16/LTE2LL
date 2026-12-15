"""LTE2LL v1.0 data pipeline.

Builds the validated LTE and Living Lab datasets, the LL region geometries and the provenance tables
used by the browser application.

Inputs (all in ../sources, snapshots retrieved 2026-12-15):
  bonares_ltfe_marker_data_2026-12-15.json   BonaRes LTE Overview Map (tools.bonares.de/ltfe), primary LTE source
  lte2ll_v089_ltes_workbook_import.json      LTE workbook import used by LTE2LL v0.8.9 (soil/texture/DOI enrichment)
  prepsoil_map_all_data_2026-12-15.json      PREPSOIL map of Living Labs & Lighthouses (prepsoil.eu)
  lte2ll_v089_living_labs.json               curated LL list of LTE2LL v0.8.9 (LILAS4SOILS, GOV4ALL, SOILCRATES, ZALF)
  iat_ll_boundaries.geojson / iat_ll_metadata_subset.json   ZALF IAT Living Lab Explorer (iat-dml/living-lab-explorer)
  _cache/ne_10m_admin_0_countries.geojson, _cache/ne_10m_admin_1_states_provinces.geojson   Natural Earth (public domain)

Run:  python scripts/build_basemap.py && python scripts/build_data.py
"""
import json, os, re, csv, math, unicodedata, collections, datetime, urllib.request
from shapely.geometry import shape, Point, mapping
from shapely.ops import unary_union
from shapely.strtree import STRtree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
SRC = os.path.join(ROOT, 'sources'); OUT = os.path.join(ROOT, 'data'); PROV = os.path.join(ROOT, 'provenance')
CACHE = os.path.join(HERE, '_cache')
NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/{}.geojson'
BUILD_DATE = '2026-12-15'

def load(p): return json.load(open(p, encoding='utf-8'))
def ne(name):
    p = os.path.join(CACHE, name + '.geojson')
    if not os.path.exists(p):
        os.makedirs(CACHE, exist_ok=True); urllib.request.urlretrieve(NE.format(name), p)
    return load(p)

# ---------------------------------------------------------------- text helpers
def fold(s):
    s = (s or '').lower().replace('ä', 'ae').replace('ö', 'oe').replace('ü', 'ue').replace('ß', 'ss')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return ' ' + re.sub(r'\s+', ' ', s) + ' '

TAX = load(os.path.join(HERE, 'taxonomy.json'))
def _rx(kws):
    parts = []
    for k in kws:
        k = fold(k).strip()
        if k.startswith('='): parts.append(r'(?<![a-z0-9])' + re.escape(k[1:]) + r'(?![a-z0-9])')
        else: parts.append(re.escape(k))
    return re.compile('|'.join(parts))
P_RX = {k: _rx(v['kw']) for k, v in TAX['practices'].items()}
O_RX = {k: _rx(v['kw']) for k, v in TAX['outcomes'].items()}
N_RX = {k: _rx(v) for k, v in TAX['ll_needs_extra'].items()}
def practices(text): t = fold(text); return [k for k, r in P_RX.items() if r.search(t)]
def outcomes(text): t = fold(text); return [k for k, r in O_RX.items() if r.search(t)]
def needs(text):
    t = fold(text); s = set(outcomes(text))
    s |= {k for k, r in N_RX.items() if r.search(t)}
    return sorted(s)

def km(a, b, c, d):
    p1, p2 = math.radians(a), math.radians(c); dp = p2 - p1; dl = math.radians(d - b)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))

def decimals(x):
    s = repr(float(x))
    if 'e' in s: return 0
    d = s.split('.')[1].rstrip('0'); return len(d)

# ---------------------------------------------------------------- countries
COUNTRY = {  # source spelling -> (display name, ISO2)
 'Great Britain': ('United Kingdom', 'GB'), 'United Kingdom': ('United Kingdom', 'GB'),
 'Czech Republik': ('Czechia', 'CZ'), 'Czech Republic': ('Czechia', 'CZ'), 'Czechia': ('Czechia', 'CZ'),
 'Finnland': ('Finland', 'FI'), 'Finland': ('Finland', 'FI'), "Cote d'Ivoire": ("Côte d'Ivoire", 'CI'),
 'Réunion (France)': ('Réunion (France)', 'RE'), 'French Guiana (France)': ('French Guiana (France)', 'GF'),
}
ISO = {'Germany':'DE','Sweden':'SE','Italy':'IT','France':'FR','Poland':'PL','Switzerland':'CH','Denmark':'DK','Austria':'AT',
 'Hungary':'HU','Spain':'ES','Romania':'RO','Norway':'NO','Belgium':'BE','Bulgaria':'BG','Lithuania':'LT','Slovenia':'SI',
 'Netherlands':'NL','Belarus':'BY','Estonia':'EE','Ireland':'IE','Moldova':'MD','Serbia':'RS','Latvia':'LV','Greece':'GR',
 'Iceland':'IS','Ukraine':'UA','Turkey':'TR','Portugal':'PT','Luxembourg':'LU','Kenya':'KE','Malawi':'MW','Burkina Faso':'BF',
 'Senegal':'SN','Niger':'NE','China':'CN','Taiwan':'TW','United States of America':'US','Australia':'AU','Argentina':'AR',
 'Brazil':'BR','South Africa':'ZA','Zambia':'ZM','Zimbabwe':'ZW','Egypt':'EG','Nigeria':'NG','Morocco':'MA','Israel':'IL'}
EUROPE = {'DE','SE','IT','FR','GB','PL','CH','DK','AT','HU','ES','RO','NO','BE','CZ','BG','FI','LT','SI','NL','BY','EE','IE','MD',
          'RS','LV','GR','IS','UA','TR','PT','LU','SK','HR','BA','ME','AL','MK','XK','CY','MT'}
def country(name):
    name = (name or '').strip()
    if name in COUNTRY: return COUNTRY[name]
    return (name, ISO.get(name, ''))

# Natural Earth country polygons for point-in-polygon checks
NE0 = ne('ne_10m_admin_0_countries')
NE_G = [shape(f['geometry']) for f in NE0['features']]
NE_ISO = [f['properties']['ISO_A2_EH'] for f in NE0['features']]
NE_NAME = [f['properties']['NAME'] for f in NE0['features']]
TREE = STRtree(NE_G)
def pip(lat, lon):
    p = Point(lon, lat); hit = list(TREE.query(p, predicate='intersects'))
    if hit: return NE_ISO[hit[0]], NE_NAME[hit[0]], 0.0
    i = TREE.nearest(p)
    d = NE_G[i].distance(p) * 111.2 * max(0.2, math.cos(math.radians(lat)))
    return NE_ISO[i], NE_NAME[i], round(d, 2)

# Gazetteer (GeoNames cities1000 as shipped with the reverse_geocoder package, CC-BY 4.0)
def load_gazetteer():
    try:
        import reverse_geocoder
        p = os.path.join(os.path.dirname(reverse_geocoder.__file__), 'rg_cities1000.csv')
    except Exception:
        return None
    g = collections.defaultdict(list)
    for r in csv.DictReader(open(p, encoding='utf-8')):
        n = fold(r['name']).strip()
        g[r['cc']].append((n, n.split(' ')[0], float(r['lat']), float(r['lon']), r['name'], r['admin1']))
    return g
GAZ = load_gazetteer()
def gazetteer(site, iso2, lat, lon):
    """Distance from the record coordinate to the nearest gazetteer place whose name equals a token of the site name.
    Homonyms make this a screening tool only; results are adjudicated manually (see MANUAL below)."""
    if GAZ is None or not iso2 or iso2 not in GAZ: return ('not_checked', None, None)
    toks = [fold(t).strip() for t in re.split(r'[,/();]| - | near | bei | am | an der ', site or '') if t.strip()]
    toks = [t for t in toks if len(t) >= 3]
    best = None
    for t in toks:
        t2 = t.replace('-', ' ')
        for n, first, a, b, nm, adm in GAZ[iso2]:
            if n == t or n == t2 or (first == t and len(t) >= 4) or n.startswith(t + ' (') :
                d = km(lat, lon, a, b)
                if best is None or d < best[0]: best = (d, nm + (', ' + adm if adm else ''))
    if best is None: return ('site_name_not_in_gazetteer', None, None)
    d, nm = best
    return ('consistent' if d <= 12 else 'check' if d <= 30 else 'inconsistent', round(d, 1), nm)

# ---------------------------------------------------------------- manual coordinate adjudication (LTEs)
SLU = 'https://www.slu.se/contentassets/0d70417377474164ae78a677005863b8/long-term-field-experiments-in-plant-nutrition-at-slu-2022.pdf'
CORRECTIONS = {
 # BonaRes id: (lat, lon, source, reason, precision, status)
 '123': (55.7379, 13.0526, SLU + ' (Table 13)', 'R3-9001 series is documented by SLU at Borgeby (M-4-2010); BonaRes point (55.86667, 12.86667) lies at Örja near Landskrona, the former site named in the record title.', 'site (4 decimals, ~10 m nominal)', 'corrected_authoritative_source'),
 '124': (55.8208, 13.5059, SLU + ' (Table 13)', 'Longitude 13.05 in BonaRes differs from SLU (13.5059); ~29 km east-west displacement.', 'site (4 decimals)', 'corrected_authoritative_source'),
 '126': (55.9916, 12.8809, SLU + ' (Table 13)', 'BonaRes value rounded to 1/60 degree; SLU site coordinate is more precise (~1.2 km shift).', 'site (4 decimals)', 'corrected_authoritative_source'),
 '122': (55.4105, 13.2283, SLU + ' (Table 13)', 'BonaRes value rounded to 1/60 degree; SLU site coordinate differs by ~3 km.', 'site (4 decimals)', 'corrected_authoritative_source'),
 '128': (58.2400, 13.0700, SLU + ' (Table 13)', 'Rounded BonaRes value replaced by SLU site coordinate (~4 km shift).', 'site (4 decimals)', 'corrected_authoritative_source'),
 '129': (58.4776, 15.5074, SLU + ' (Table 13)', 'Rounded BonaRes value replaced by SLU site coordinate (<1 km).', 'site (4 decimals)', 'corrected_authoritative_source'),
 '130': (58.4936, 15.4789, SLU + ' (Table 13)', 'BonaRes longitude 15.28333 differs from SLU 15.4789 (~11 km).', 'site (4 decimals)', 'corrected_authoritative_source'),
 '131': (59.8362, 17.6880, SLU + ' (Table 13)', 'Rounded BonaRes value replaced by SLU site coordinate (<1 km). Kungsängen is the SLU farm in Uppsala, not the town of Kungsängen.', 'site (4 decimals)', 'corrected_authoritative_source'),
 '746': (60.3153, 17.5044, SLU + ' (Table 13)', 'BonaRes value differs from SLU by ~4 km.', 'site (4 decimals)', 'corrected_authoritative_source'),
 '647': (48.8081, 2.0819, 'https://www.inrae.fr/sites/default/files/pdf/Fiche%20AGRONOMIE%20EN%20ID%202025%2001.pdf ; https://prodinra.inra.fr/record/258518', "Site 'La Cage' is the INRAE trial in Versailles (launched 1998). BonaRes latitude 47.8081 places it ~110 km south (Loiret); a one-digit latitude transcription error (47->48) is the most likely cause. Corrected value keeps the original decimals.", 'locality (~1 km; decimals retained from source)', 'corrected_probable_transcription_error'),
 '24':  (46.85, 26.833, 'https://www.incda-fundulea.ro/rar/nr38/rar38.20.pdf ; https://en.wikipedia.org/wiki/Secuieni,_Neam%C8%9B (46°51′N 26°50′E)', 'Experiment is at the Agricultural Research-Development Station Secuieni, Neamț County. BonaRes point (46.25449, 24.95485) matches a homonymous village in central Romania (~170 km away).', 'locality (~5 km; commune reference, not field)', 'corrected_locality_reference'),
 '724': (-1.257888, 36.774526, 'Record DOI 10.1007/978-94-007-2938-4_1; NARL Kabete, Nairobi (~1.25°S, 36.7°E)', 'Latitude -12.57888 places the Kabete experiment in Mozambique; NARL Kabete lies at ~1.25°S, consistent with a misplaced decimal point (-1.257888).', 'site (decimals retained from source)', 'corrected_probable_transcription_error'),
 '507': (52.50833, 5.475, 'https://www.wur.nl/en/research/facilities/trial-site-lelystad ; https://edepot.wur.nl/470618 ; GeoNames locality Lelystad', 'BonaRes value (51, 5) is an integer-degree placeholder located in Belgium/North Brabant; WUR documents the phosphate trial at trial site Lelystad. Locality reference used.', 'locality (~10 km; town reference, not field)', 'corrected_locality_reference'),
 '508': (52.50833, 5.475, 'https://www.wur.nl/en/research/facilities/trial-site-lelystad ; GeoNames locality Lelystad', 'Integer-degree placeholder (51, 5) replaced by Lelystad locality reference (WUR trial site Lelystad).', 'locality (~10 km; town reference, not field)', 'corrected_locality_reference'),
}
# reviewed but intentionally NOT changed (documented so the gazetteer screening is traceable)
REVIEWED_NO_CHANGE = {
 '28': 'Simnic research station lies at the northern edge of Craiova (Dolj); gazetteer homonym mismatch only.',
 '363': "Site label 'Adiyaman' conflicts with experiment name 'Karapinar Erosion Control Station'; coordinate lies at Karapınar (Konya), consistent with the station name. Site label should be corrected in BonaRes.",
 '142': 'Pietranera farm (University of Palermo) lies in Agrigento province ~70 km south of Palermo; coordinate consistent with farm, not with the city named in the title.',
 '161': 'Montepaldi farm (University of Florence) lies in San Casciano Val di Pesa south of Florence; consistent.',
 '296': 'Gladbacherhof (University of Giessen) lies near Villmar, ~37 km from Giessen; consistent with the farm name.',
 '465': 'INRAE Estrées-Mons experimental unit (Somme) — gazetteer lacks the hamlet; coordinate plausible but only 2 decimals (~1 km).',
 '568': "Integer-degree placeholder (52, -3) for 'Brignant', Wales. No authoritative site coordinate found; retained and excluded from distance-dependent analyses.",
 '151': 'Brody experimental station of Poznań University of Life Sciences (Greater Poland); gazetteer homonym in Lubusz only.',
 '143': 'Brody experimental station (Poznań University of Life Sciences); homonym only.',
 '154': 'Brody experimental station (Poznań University of Life Sciences); homonym only.',
 '157': 'Brody experimental station (Poznań University of Life Sciences); homonym only.',
 '485': 'IUNG Grabów experimental station (Masovian Voivodeship); gazetteer homonym in Łódź Voivodeship only.',
 '486': 'IUNG Grabów experimental station; homonym only.',
 '355': 'Grombach (Bad Rappenau, Baden-Württemberg); coordinate consistent.',
 '632': 'Site label Southern Bohemia (CZ) but point falls in Upper Austria (~50 km south of the border); no authoritative coordinate found. Retained and flagged.',
 '562': 'Coordinate (59.5, 17.4) has one decimal (~10 km); retained as approximate.',
}

# ---------------------------------------------------------------- LTEs
def build_ltes():
    live = load(os.path.join(SRC, 'bonares_ltfe_marker_data_2026-12-15.json'))['records']
    wb = load(os.path.join(SRC, 'lte2ll_v089_ltes_workbook_import.json'))
    def nkey(s): return re.sub(r'[^a-z0-9]+', ' ', fold(s)).strip()
    wb_by_name = collections.defaultdict(list)
    for r in wb: wb_by_name[nkey(r['name'])].append(r)
    live_keys = {nkey(r['name']) for r in live}
    recs = []
    for r in live:
        recs.append({'src': 'BonaRes LTE Overview Map', 'src_id': str(r['id']), 'uid': 'BR-%04d' % int(r['id']), 'raw': r})
    # supplementary records only present in the v0.8.9 workbook import
    from rapidfuzz import fuzz
    for r in wb:
        k = nkey(r['name'])
        if k in live_keys: continue
        dup = None
        if r['latitude'] is not None:
            for x in live:
                if fuzz.token_set_ratio(k, nkey(x['name'])) >= 85 and km(r['latitude'], r['longitude'], x['latitude'], x['longitude']) < 15:
                    dup = x; break
        else:
            for x in live:
                if fuzz.token_set_ratio(k, nkey(x['name'])) >= 90 or (r.get('site') and fold(r['site']).strip() and fold(r['site']).strip() == fold(x['site']).strip() and fuzz.partial_ratio(k, nkey(x['name'])) > 70):
                    dup = x; break
        if dup: continue
        raw = dict(r); raw['trial_category'] = r.get('trial_category'); raw['research_parameters'] = 'Unknown'; raw['networks'] = 'Unknown'; raw['doi'] = r.get('source_doi', '')
        recs.append({'src': 'LTE2LL v0.8.9 workbook import', 'src_id': str(r['id']), 'uid': 'WB-' + r['record_uid'].split('-')[-1], 'raw': raw})
    # coordinate group sizes (identical coordinates shared by differently named sites)
    grp = collections.defaultdict(set)
    for x in recs:
        r = x['raw']
        if r.get('latitude') is not None: grp[(round(r['latitude'], 5), round(r['longitude'], 5))].add(fold(r.get('site') or '').strip())
    out = []; ver_rows = []; corr_rows = []
    for x in recs:
        r = x['raw']; cname, iso2 = country(r.get('country'))
        wbm = wb_by_name.get(nkey(r['name']), [None])[0] if x['src'].startswith('BonaRes') else r
        lat0, lon0 = r.get('latitude'), r.get('longitude')
        if lat0 is not None: lat0, lon0 = float(lat0), float(lon0)
        rec = {
            'id': x['uid'], 'source': x['src'], 'source_id': x['src_id'],
            'name': r['name'].strip(), 'site': (r.get('site') or '').strip(), 'country': cname, 'iso2': iso2,
            'europe': iso2 in EUROPE,
            'start': (str(r.get('start_date') or '')).strip(), 'status': (r.get('trial_status') or '').strip(),
            'institution': (r.get('trial_institution') or '').strip(), 'category': (r.get('trial_category') or '').strip(),
            'landuse': (r.get('landuse_type') or '').strip(), 'networks': (r.get('networks') or '').strip(),
            'parameters': (r.get('research_parameters') or '').strip(),
            'website': (r.get('website') or '').strip() if (r.get('website') or '').strip().lower() not in ('unknown', '') else '',
            'doi': (r.get('doi') or '').strip(),
        }
        if wbm:  # enrichment from the attached workbook (original metadata used by v0.8.9)
            for a, b in (('research_theme', 'theme'), ('soil_group_wrb', 'soil_wrb'), ('texture', 'texture'), ('farming_category', 'farming'), ('sources', 'references'), ('source_doi', 'doi_wb')):
                v = (wbm.get(a) or '').strip()
                if v and v.lower() not in ('unknown', 'none'): rec[b] = v
            if not rec['doi'] and rec.get('doi_wb'): rec['doi'] = rec['doi_wb']
            rec.pop('doi_wb', None)
        y = re.search(r'(1[89]\d\d|20\d\d)', rec['start']); rec['start_year'] = int(y.group(1)) if y else None
        rec['ongoing'] = rec['status'].lower().startswith('ongoing')
        # themes ------------------------------------------------------
        prac_text = ' '.join([rec['name'], rec['category'], rec.get('theme', ''), rec.get('farming', '')])
        P = set(practices(prac_text))
        lu = fold(rec['landuse'])
        if 'grassland' in lu or 'pasture' in lu or 'savanna' in lu: P.add('GRASS')
        if 'orchard' in lu or 'permanent' in lu: P.add('PERM')
        if 'agroforest' in lu: P.add('AGROF')
        if 'organic' in fold(rec.get('farming', '')): P.add('ORGSYS')
        rec['practices'] = sorted(P)
        par = rec['parameters'] if rec['parameters'].lower() != 'unknown' else ''
        rec['outcomes_documented'] = sorted(outcomes(par)) if par else []
        rec['outcomes_title'] = sorted(set(outcomes(rec['name'] + ' ' + rec.get('theme', ''))) - set(rec['outcomes_documented']))
        if rec['start_year']: rec['duration_years'] = (2026 if rec['ongoing'] else (int(re.search(r'(19|20)\d\d', rec['status']).group(0)) if re.search(r'(19|20)\d\d', rec['status']) else 2026)) - rec['start_year']
        # coordinates -------------------------------------------------
        v = {'id': rec['id'], 'source': rec['source'], 'source_id': rec['source_id'], 'name': rec['name'], 'site': rec['site'], 'country': cname,
             'original_lat': lat0, 'original_lon': lon0}
        if lat0 is None:
            rec.update({'lat': None, 'lon': None, 'coord_status': 'missing', 'spatial_use': 'not_mapped', 'precision': 'none'})
            v.update({'final_lat': None, 'final_lon': None, 'verification_status': 'missing_coordinates', 'spatial_use': 'not_mapped',
                      'note': 'No coordinate in source; not mapped. Candidate for completion from institutional sources.'})
            ver_rows.append(v); out.append(rec); continue
        dec = min(decimals(lat0), decimals(lon0))
        placeholder = dec == 0 or (dec <= 1 and (lat0 * 2).is_integer() and (lon0 * 2).is_integer())
        piso, pname, pdist = pip(lat0, lon0)
        g = gazetteer(rec['site'] or rec['name'], iso2, lat0, lon0)
        shared = len(grp[(round(lat0, 5), round(lon0, 5))])
        lat, lon = lat0, lon0
        status, use, note, src_url = None, None, '', ''
        prec = ('site (>=4 decimals)' if dec >= 4 else 'approx. 100 m (3 decimals)' if dec == 3 else 'approx. 1 km (2 decimals)' if dec == 2 else 'approx. 10 km (1 decimal)' if dec == 1 else 'placeholder (integer degrees)')
        if rec['source_id'] in CORRECTIONS and rec['source'].startswith('BonaRes'):
            lat, lon, src_url, reason, prec, status = CORRECTIONS[rec['source_id']]
            use = 'precise' if 'site' in prec else 'approximate'
            note = reason
            corr_rows.append({'id': rec['id'], 'bonares_id': rec['source_id'], 'name': rec['name'], 'site': rec['site'], 'country': cname,
                              'original_lat': lat0, 'original_lon': lon0, 'corrected_lat': lat, 'corrected_lon': lon,
                              'shift_km': round(km(lat0, lon0, lat, lon), 2), 'source': src_url, 'reason': reason,
                              'precision': prec, 'verification_status': status})
        else:
            in_country = (piso == iso2) or (iso2 in ('GB',) and piso == 'GB')
            if placeholder:
                status, use = 'placeholder_retained', 'excluded_from_distance'; note = 'Integer/half-degree coordinate: retained, flagged, excluded from distance-based ranking.'
            elif not in_country and pdist == 0:
                status, use = 'outside_stated_country', 'approximate'; note = 'Point falls in %s (Natural Earth 1:10m) while record states %s.' % (pname, cname)
            elif pdist > 0:
                status, use = 'coastal_or_border_generalisation', 'precise' if dec >= 3 else 'approximate'
                note = 'Point lies %.1f km outside the generalised 1:10m land polygon (coast/river/border generalisation); not moved.' % pdist
            elif dec <= 1:
                status, use = 'low_precision', 'approximate'; note = 'One decimal place (~10 km).'
            elif dec == 2:
                status, use = 'original_plausible_low_precision', 'approximate'; note = 'Two decimals (~1 km); location plausible.'
            else:
                status, use = 'original_plausible', 'precise'
            if g[0] == 'inconsistent' and status.startswith('original'):
                note = (note + ' ' if note else '') + 'Gazetteer screening: nearest homonym of site name %s km away (%s); see review note.' % (g[1], g[2])
            if rec['source_id'] in REVIEWED_NO_CHANGE and rec['source'].startswith('BonaRes'):
                note = (note + ' ' if note else '') + 'Reviewed: ' + REVIEWED_NO_CHANGE[rec['source_id']]
                if status.startswith('original'): status = status.replace('original_plausible', 'reviewed_retained')
        if shared > 1:
            note = (note + ' ' if note else '') + 'Identical coordinate shared by %d differently named sites (possible station/institution reference).' % shared
            if use == 'precise': use = 'approximate'
        rec.update({'lat': round(lat, 6), 'lon': round(lon, 6), 'coord_status': status, 'spatial_use': use, 'precision': prec})
        if rec['source'].startswith('LTE2LL'): rec['coord_note'] = 'Supplementary record from the v0.8.9 workbook import (not in the live BonaRes map snapshot). ' + note
        elif note: rec['coord_note'] = note
        v.update({'final_lat': rec['lat'], 'final_lon': rec['lon'], 'changed': (lat, lon) != (lat0, lon0), 'decimals': dec,
                  'precision_class': prec, 'placeholder': placeholder, 'natural_earth_country': pname, 'in_stated_country': piso == iso2,
                  'outside_land_km': pdist, 'gazetteer_status': g[0], 'gazetteer_km': g[1], 'gazetteer_place': g[2],
                  'shared_coordinate_sites': shared, 'verification_status': status, 'spatial_use': use, 'source_url': src_url, 'note': rec.get('coord_note', '')})
        ver_rows.append(v); out.append(rec)
    return out, ver_rows, corr_rows

# ---------------------------------------------------------------- Living Labs
NE1 = None
def admin1(iso2, names):
    global NE1
    if NE1 is None: NE1 = ne('ne_10m_admin_1_states_provinces')
    gs = [shape(f['geometry']) for f in NE1['features'] if f['properties']['iso_a2'] == iso2 and f['properties']['name'] in names]
    assert len(gs) >= len(names), (iso2, names, len(gs))  # some names (e.g. Limerick) have county + city parts
    return unary_union(gs)
def island(iso2, name, lon, lat):
    g = admin1(iso2, [name]); pt = Point(lon, lat)
    for part in getattr(g, 'geoms', [g]):
        if part.contains(pt): return part
    raise ValueError(name)

DESCR = {  # concise descriptions paraphrased from the official LL pages (used for metadata-based need themes)
 'LILAS-01': 'Cross-border Iberian living lab (4 sites in Portugal, 7 in Spain): rainfed extensive crops, cereals, fruits and vegetables, vineyards, traditional olive grove, pasture and livestock, montado/holm and cork oak agroforestry. Focus: carbon farming and soil organic carbon.',
 'LILAS-02': 'Southern France living lab (10 sites incl. 4 potential lighthouses): fruits and vegetables, cereals, vineyards, olive, almonds, dairy cows, ovine and bovine meat. Focus: carbon farming and soil organic carbon.',
 'LILAS-03': 'Soil Health & Regenerative Agriculture living lab in northern Italy (10 sites): arable land with plant-product, dairy and biogas farms; regenerative agriculture, digestate and manure use. Focus: carbon farming and soil organic carbon.',
 'LILAS-04': 'Greek carbon farming living lab (10 sites): vineyards, orchards, olive, berries, field crops, vegetables, cotton, currants, cereals, dairy cows, poultry and beekeeping. Focus: carbon farming and soil organic carbon.',
 'GOV-01': 'Aegean living lab on Lesvos: olive-dominated rural farmland on steep terrain under Aegean climate; soil health governance, erosion and soil organic matter.',
 'GOV-02': 'Altiplano Estepario (Almería, Granada, Murcia): semi-arid steppe with organic rainfed almond trees; degraded soils, erosion, drought and climate change; regenerative agriculture.',
 'GOV-03': 'Menorca living soil: 38 dairy cow farms on 2,900 ha; groundwater pollution from unmanaged cow manure, fertiliser-driven soil degradation, grassland and pasture management.',
 'GOV-04': "Solvi'Terra, living soils in the Drôme valley (Biovallée): regenerative soil management and organic farming transition led by local stakeholders.",
 'GOV-05': 'Thyrea (North Kynouria, Arcadia): forest and grassland management (~86% of area), olive orchards, vineyards and shepherding tradition; erosion and soil degradation.',
 'SOILCR-01': 'Landes living lab: soil health, water retention, biodiversity, agroforestry, regenerative hydrology, soil drought and irrigation optimisation.',
 'SOILCR-02': 'Granada Tierra Viva: soil erosion, water retention, restoring organic matter under arid and semi-arid conditions; olive groves and diverse soils from sea level to 2,000 m.',
 'SOILCR-03': 'SOILCRATES Ireland (Clare, Limerick, Tipperary): nitrogen fertiliser overuse, heavy clay soils with poor drainage, soil acidity, biodiversity, intercropping with nitrogen-fixing plants, biochar, drainage improvement; grassland livestock.',
 'SOILCR-04': 'North Netherlands living lab: irrigation efficiency, restoring soil biodiversity, soil compaction, salinisation and climate impacts on clay, sand and peat soils.',
 'ZALF-DE-01': 'patchCROP landscape laboratory: small-scale field patches with diversified crop rotations, reduced pesticide use, flower strips and biodiversity, precision agriculture on heterogeneous sandy soils.',
 'ZALF-DE-02': 'AgroscapeLab Quillow: agricultural landscape research in the Quillow catchment; water and matter fluxes, kettle holes, erosion, nutrient losses and biodiversity in arable landscapes.',
}
# PREPSOIL registrations: display names where the map title is a person's name (registrant), and evident coordinate typos
PS_NAME = {'61628': 'HumusKlimaNetz', '61629': 'HumusKlimaNetz project office', '61617': 'ARDS Livada long-term experiments', '61632': 'Experimentation site (Morocco)', '61611': 'GRAND FARM'}
PS_COORD_FIX = {'2229': (48.7138, 9.21646, 'registered latitude 487.138 corrected to 48.7138 (decimal-point error; Hohenheim)')}
IAT_SLUG = {'IAT-DE-01': 'east-brandenburg', 'IAT-DE-02': 'havelland', 'IAT-DE-03': 'north-hessian-loess', 'IAT-DE-04': 'hessian-low-mountain', 'IAT-DE-05': 'rheingau'}
IAT_URL = 'https://iat-dml.github.io/living-lab-explorer/'

def build_lls():
    v089 = {r['ll_id']: r for r in load(os.path.join(SRC, 'lte2ll_v089_living_labs.json'))}
    iat_b = {f['properties']['ll_slug']: shape(f['geometry']) for f in load(os.path.join(SRC, 'iat_ll_boundaries.geojson'))['features']}
    iat_m = load(os.path.join(SRC, 'iat_ll_metadata_subset.json'))['records']
    regions = []; lls = []; prov = []
    def add_region(llid, geom, label, source, kind):
        regions.append({'type': 'Feature', 'properties': {'ll_id': llid, 'label': label, 'source': source, 'kind': kind},
                        'geometry': json.loads(json.dumps(mapping(geom.simplify(0.003, preserve_topology=True))))})
    GEO = {  # ll_id: (geometry_class, lat, lon, region_geometry or None, region_label, region_source, place_label, verification)
     'LILAS-01': ('network_reference', 40.6, -6.53, None, None, None, 'Ciudad Rodrigo (ES) – IBERSOILL launch location; network spans Spain and Portugal', 'Official page lists countries and leads (ITACyL, Food4Sustainability) but no site locations; point is a documented event location, not a field.'),
     'LILAS-02': ('network_reference', 43.6, 1.44, None, None, None, 'Toulouse area – SOFRALL coordination (Agri Sud-Ouest Innovation); 10 sites in southern France', 'Region documented only as southern France; point marks coordination reference.'),
     'LILAS-03': ('network_reference', 45.05, 9.69, None, None, None, 'Piacenza – SHARE coordination (Università Cattolica del Sacro Cuore); partners in Lombardy and Veneto', 'Sites not published; coordination reference.'),
     'LILAS-04': ('network_reference', 38.9, 22.43, None, None, None, 'Lamia – Region of Central Greece (GRECFL² partner); 10 sites in Greece', 'Sites not published; regional reference in partner region.'),
     'GOV-01': ('documented_region', None, None, island('GR', 'Voreio Aigaio', 26.3, 39.2), 'Lesvos island', 'Natural Earth 1:10m admin-1 (Voreio Aigaio), island part', 'Lesvos island (official page names the island)', 'Island documented on official page; polygon = island outline.'),
     'GOV-02': ('documented_region', 37.75, -2.1, admin1('ES', ['Almería', 'Granada', 'Murcia']), 'Almería, Granada and Murcia provinces (contain the Altiplano Estepario)', 'Natural Earth 1:10m admin-1', 'Altiplano Estepario – junction of Almería, Granada and Murcia', 'Provinces documented; polygon overstates the LL area (steppe highlands only).'),
     'GOV-03': ('documented_region', None, None, island('ES', 'Baleares', 4.1, 39.95), 'Menorca island', 'Natural Earth 1:10m admin-1 (Baleares), island part', 'Menorca island (38 farms, ~4% of the island)', 'Island documented; polygon = island outline.'),
     'GOV-04': ('documented_region', 44.72, 5.2, admin1('FR', ['Drôme']), 'Drôme department (contains the Drôme valley)', 'Natural Earth 1:10m admin-1', 'Val de Drôme (Saillans area) – Biovallée', 'Valley documented; department polygon is the containing unit.'),
     'GOV-05': ('regional_reference', 37.4, 22.72, None, None, None, 'Astros – seat of North Kynouria (Thyreatis), Arcadia', 'Municipality documented; point = municipal seat.'),
     'SOILCR-01': ('documented_region', None, None, admin1('FR', ['Landes']), 'Landes department', 'Natural Earth 1:10m admin-1', 'Landes department', 'Department documented; representative point inside polygon.'),
     'SOILCR-02': ('documented_region', 37.1868, -3.60443, admin1('ES', ['Granada']), 'Granada province', 'Natural Earth 1:10m admin-1', 'Granada (Granada Tierra Viva coordination point as registered on the PREPSOIL map)', 'Province documented; point from PREPSOIL registration (record 61618).'),
     'SOILCR-03': ('documented_region', None, None, admin1('IE', ['Clare', 'Limerick', 'North Tipperary', 'South Tipperary']), 'Counties Clare, Limerick and Tipperary', 'Natural Earth 1:10m admin-1', 'Mid-West Ireland (Clare, Limerick, Tipperary)', 'Counties documented on official page.'),
     'SOILCR-04': ('documented_region', None, None, admin1('NL', ['Groningen', 'Friesland', 'Drenthe']), 'Groningen, Friesland and Drenthe provinces', 'Natural Earth 1:10m admin-1', 'North Netherlands (three northern provinces)', "Official page states 'the North of the Netherlands'; three-province polygon is an interpretation."),
     'ZALF-DE-01': ('verified_site', 52.44774, 14.14405, None, None, None, 'patchCROP, Tempelberg (Brandenburg)', 'Field location from the official patchCROP experiment description.'),
     'ZALF-DE-02': ('regional_reference', 53.315, 13.858, None, None, None, 'Quillow catchment, near Prenzlau (Uckermark)', 'Catchment documented; point is a catchment reference.'),
    }
    for llid in list(v089):
        o = v089[llid]
        if llid in IAT_SLUG:
            slug = IAT_SLUG[llid]; g = iat_b[slug]; m = iat_m[slug]
            add_region(llid, g, m['name_en'] + ' (NUTS-3: ' + ', '.join(m['nuts3']) + ')', 'ZALF IAT Living Lab Explorer, ll_boundaries.geojson (NUTS-3 districts)', 'official_ll_region')
            rp = g.representative_point()
            descr = m['tagline_en'] + '. ' + ' '.join(m['narrative_challenges_en'].values())
            name = 'IAT Living Lab ' + m['name_en']
            rec = dict(id=llid, name=name, project='ZALF IAT (Innovation Area Agrarian Systems / Zukunft Land)', initiative='Living Lab', country='Germany', iso2='DE',
                       lat=round(rp.y, 5), lon=round(rp.x, 5), geometry_class='official_region', place_label=m['name_en'] + ' – official LL region (' + m['region'] + ')',
                       source_url=IAT_URL, source_note='Official LL boundary (NUTS-3 districts ' + ', '.join(m['nuts3']) + ') from iat-dml/living-lab-explorer; point = representative point inside the region.',
                       description=m['tagline_en'] + '. Regional challenges (IAT): ' + ' '.join(v[:220] for v in m['narrative_challenges_en'].values() if v), has_region=True, source='ZALF IAT', categories=['Agriculture'])
            prov.append({'ll_id': llid, 'name': name, 'original_lat': o['latitude'], 'original_lon': o['longitude'], 'final_lat': rec['lat'], 'final_lon': rec['lon'],
                         'geometry_class': 'official_region', 'geometry_source': 'iat-dml/living-lab-explorer ll_boundaries.geojson', 'source_url': IAT_URL,
                         'note': 'v0.8.9 town reference replaced by official LL polygon (' + ', '.join(m['nuts3']) + ').'})
        else:
            gc, lat, lon, geom, rlabel, rsrc, place, verif = GEO[llid]
            if geom is not None:
                add_region(llid, geom, rlabel, rsrc, 'documented_region')
                if lat is None: rp = geom.representative_point(); lat, lon = round(rp.y, 5), round(rp.x, 5)
            cname = o['country_or_countries'].split(';')[0].strip()
            rec = dict(id=llid, name=o['name'].replace('SolviTerra / SoliTerra', "Solvi'Terra"), project=o['project'], initiative='Living Lab' if 'ZALF' not in llid else 'Landscape laboratory (LL character)',
                       country=o['country_or_countries'].replace(';', ' /'), iso2=ISO.get(cname, ''), lat=lat, lon=lon, geometry_class=gc, place_label=place,
                       source_url=o.get('map_reference_source') or o['source_url'], source_note=verif, description=DESCR[llid], has_region=geom is not None, source='Curated (project pages)', categories=['Agriculture'])
            prov.append({'ll_id': llid, 'name': rec['name'], 'original_lat': o['latitude'], 'original_lon': o['longitude'], 'final_lat': lat, 'final_lon': lon,
                         'geometry_class': gc, 'geometry_source': rsrc or 'point reference', 'source_url': rec['source_url'], 'note': verif})
        lls.append(rec)
    # PREPSOIL registrations ------------------------------------------------
    pp = load(os.path.join(SRC, 'prepsoil_map_all_data_2026-12-15.json'))['records']
    from rapidfuzz import fuzz
    merged = {'61618': 'SOILCR-02'}  # Granada Tierra Viva = SOILCRATES Granada LL
    TYPES = {'LL': 'Living Lab', 'LH': 'Lighthouse', 'LL/LH': 'Living Lab & Lighthouse', 'ES': 'Experimentation site'}
    for r in pp:
        nid = r['nid']; cname, iso2 = country(r['field_country_select'])
        title = unicodedata.normalize('NFC', r['title'].replace('&amp;', '&').replace('&quot;', '"')).strip()
        lat, lon = float(r['field_latitude']), float(r['field_longitude'])
        fix = ''
        if nid in PS_COORD_FIX:
            lat, lon, fix = PS_COORD_FIX[nid]
        if nid in PS_NAME:
            title = PS_NAME[nid]  # registrant's personal name not shown
        if nid in merged:
            for x in lls:
                if x['id'] == merged[nid]: x['also_registered'] = 'PREPSOIL map record ' + nid + ' (' + title + ')'
            continue
        dec = min(decimals(lat), decimals(lon)); piso, pname, pdist = pip(lat, lon)
        flags = [fix] if fix else []
        if dec <= 1: flags.append('coarse coordinate (%d decimal%s)' % (dec, '' if dec == 1 else 's'))
        if piso != iso2: flags.append('point falls in %s (Natural Earth), registration says %s' % (pname, cname))
        if pdist > 0: flags.append('point %.1f km offshore of generalised coastline' % pdist)
        gc = 'registered_point'
        mappable = piso == iso2 or (pdist > 0 and pdist < 25)
        cats = [c.strip() for c in r['field_cat'].split(',') if c.strip()]
        rec = dict(id='PS-' + nid, name=title, project=('PREPSOIL map (' + r['field_source_ll_lh'] + ')'), initiative=TYPES.get(r['field_ll_or_lh'], r['field_ll_or_lh']),
                   country=cname, iso2=iso2, lat=round(lat, 5), lon=round(lon, 5), geometry_class=gc,
                   place_label='Self-registered map point (PREPSOIL)', source_url=r['field_link'] or 'https://prepsoil.eu/living-labs-and-lighthouses/map',
                   source_note='Location as registered on the PREPSOIL map (not independently verified). ' + ('; '.join(flags) + '.' if flags else ''),
                   description=r['body_text'][:900], has_region=False, source='PREPSOIL map', categories=cats,
                   prepsoil_evaluation=r['field_evaluation'] or 'not given', mappable=mappable, linked_sites=[('PS-' + s.strip()) for s in r['field_experimentation_site'].split(',') if s.strip()])
        lls.append(rec)
        prov.append({'ll_id': rec['id'], 'name': title, 'original_lat': lat, 'original_lon': lon, 'final_lat': lat, 'final_lon': lon, 'geometry_class': gc,
                     'geometry_source': 'PREPSOIL registration', 'source_url': 'https://prepsoil.eu/living-labs-and-lighthouses/map', 'note': '; '.join(flags) or 'no automatic flags'})
    # themes, scope and type for all LLs
    for x in lls:
        x.setdefault('mappable', x['lat'] is not None)
        text = x['name'] + ' ' + x['description']
        x['practices'] = practices(text)
        x['needs'] = needs(text)
        x['europe'] = x['iso2'] in EUROPE and x['lon'] is not None and -32.5 <= x['lon'] <= 46 and 26 <= x['lat'] <= 72.5
        x['agricultural'] = any(c in ('Agriculture', 'Forestry') for c in x['categories']) or not x['categories']
        x['matchable'] = x['mappable'] and x['initiative'] in ('Living Lab', 'Living Lab & Lighthouse', 'Landscape laboratory (LL character)') and x['europe'] and x['agricultural'] and len(x['practices']) > 0
    return lls, regions, prov

# ---------------------------------------------------------------- write
def write_csv(path, rows):
    if not rows: return
    keys = list(rows[0].keys())
    for r in rows:
        for k in r:
            if k not in keys: keys.append(k)
    with open(path, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=keys); w.writeheader()
        for r in rows: w.writerow({k: (';'.join(v) if isinstance(v, list) else v) for k, v in r.items()})

def main():
    os.makedirs(OUT, exist_ok=True); os.makedirs(PROV, exist_ok=True)
    ltes, ver, corr = build_ltes()
    lls, regions, llprov = build_lls()
    meta = {'version': '1.0.0', 'build_date': BUILD_DATE,
            'counts': {'lte_total': len(ltes), 'lte_europe_mapped': sum(1 for r in ltes if r['europe'] and r['lat'] is not None),
                       'lte_corrected': len(corr), 'll_total': len(lls), 'll_matchable': sum(1 for r in lls if r['matchable'])},
            'sources': {
              'lte': 'BonaRes LTE Overview Map, https://tools.bonares.de/ltfe/ (snapshot 2026-12-15) + LTE2LL v0.8.9 workbook import (enrichment, supplementary records)',
              'll': 'Curated project pages (LILAS4SOILS, GOV4ALL, SOILCRATES, ZALF), ZALF IAT Living Lab Explorer (https://iat-dml.github.io/living-lab-explorer/), PREPSOIL map (https://prepsoil.eu/living-labs-and-lighthouses/map, snapshot 2026-12-15)',
              'basemap': 'Natural Earth 1:10m Admin-0 countries (public domain)', 'regions': 'ZALF IAT official LL boundaries; Natural Earth 1:10m admin-1'},
            'taxonomy': TAX}
    json.dump(ltes, open(os.path.join(OUT, 'ltes.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    json.dump(lls, open(os.path.join(OUT, 'living_labs.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    rfc = {'type': 'FeatureCollection', 'features': regions}
    json.dump(rfc, open(os.path.join(OUT, 'll_regions.geojson'), 'w', encoding='utf-8'), ensure_ascii=False)
    js = 'window.LTE2LL_DATA=' + json.dumps({'meta': meta, 'ltes': ltes, 'lls': lls, 'regions': rfc}, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(os.path.join(OUT, 'lte2ll_data.js'), 'w', encoding='utf-8').write(js)
    # point GeoJSON for GIS users
    def pts(rows, keys):
        return {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [r['lon'], r['lat']]}, 'properties': {k: (';'.join(r[k]) if isinstance(r.get(k), list) else r.get(k)) for k in keys}} for r in rows if r.get('lat') is not None]}
    json.dump(pts(ltes, ['id', 'name', 'site', 'country', 'start_year', 'status', 'category', 'landuse', 'practices', 'outcomes_documented', 'coord_status', 'spatial_use', 'precision']), open(os.path.join(OUT, 'ltes.geojson'), 'w', encoding='utf-8'), ensure_ascii=False)
    json.dump(pts(lls, ['id', 'name', 'project', 'initiative', 'country', 'geometry_class', 'place_label', 'practices', 'needs', 'matchable']), open(os.path.join(OUT, 'living_labs.geojson'), 'w', encoding='utf-8'), ensure_ascii=False)
    write_csv(os.path.join(OUT, 'ltes.csv'), [{k: v for k, v in r.items()} for r in ltes])
    write_csv(os.path.join(OUT, 'living_labs.csv'), [{k: v for k, v in r.items() if k != 'description'} for r in lls])
    write_csv(os.path.join(PROV, 'lte_coordinate_verification.csv'), ver)
    write_csv(os.path.join(PROV, 'lte_coordinate_corrections.csv'), corr)
    write_csv(os.path.join(PROV, 'll_geometry_provenance.csv'), llprov)
    json.dump(meta, open(os.path.join(OUT, 'build_meta.json'), 'w'), indent=1, ensure_ascii=False)
    c = collections.Counter(v['verification_status'] for v in ver)
    print(json.dumps(meta['counts'], indent=1)); print(c)
    print('LL geometry classes', collections.Counter(r['geometry_class'] for r in lls))
    print('LL matchable', sum(r['matchable'] for r in lls), 'europe', sum(r['europe'] for r in lls))

if __name__ == '__main__':
    main()
