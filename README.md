# LTE2LL v1.0 — Long-Term Experiments ↔ Living Labs

A browser-based geospatial workbench that connects European **long-term agricultural field experiments (LTEs)** with **soil Living Labs (LLs)**. It maps both on a projected European basemap, identifies *candidate thematic knowledge connections* in both directions, and turns them into evidence matrices, knowledge-pathway diagrams, co-design inputs and downloadable evidence briefings.

> **Scientific question.** How can long-term experimental knowledge support Living Lab research (LTE → LL), and what can Living Labs contribute back to long-term experimental research (LL → LTE)?

Lines on the map are **candidate thematic connections derived from metadata** — not proven transferability and not existing collaboration. No transfer probability is computed.

![Explore Europe](screenshots/01_explore_europe.png)

## What is in v1.0

| Workspace | Purpose |
|---|---|
| **01 Explore Europe** | Leaflet map in ETRS89-LAEA (EPSG:3035) with an offline Natural Earth 1:10m basemap. Independent layers for all LTEs, Living Labs, Lighthouses, experimentation sites, candidate connections, *matched sites only*, LL region polygons and graticule. Multi-country filter, link search range (all Europe / selected countries / same country) and link-strength tier. Select an LL → candidate LTEs; select an LTE → Living Labs that might benefit. Every link opens an 8-point dossier. |
| **02 Transfer intelligence** | Bidirectional Sankey (LTEs → practices → documented outcomes → LLs; LLs → research needs → experimental questions → candidate LTEs), practice–outcome evidence matrix, European evidence-supply matrix (country × practice), LL demand vs LTE supply, country knowledge exchange, evidence and research-gap assessment. Matrix cells filter the map. |
| **03 Living Lab co-design** | Five stakeholder perspectives (farmers, researchers, advisors, LL coordinators, policy & funders), structured inputs, generated research questions and a joint LTE–LL protocol draft. Inputs are stored locally and always labelled *stakeholder input · not verified evidence*. |
| **04 Participatory Research Agent** | A **local rule-based** assistant (no AI service) that parses questions for countries, Living Labs, LTE sites, practices and outcomes, executes the corresponding application functions and lists the actions and evidence limits. |
| **05 Evidence briefing** | Source-traceable briefing for researchers, LL coordinators and policy/funding stakeholders; export as Markdown, JSON, CSV or print/PDF. |
| **06 Data & methods** | Sources, coordinate-verification statistics, corrections, LL location classes, matching rules and definitions of every displayed number. |

## Data (build 2026-12-15)

| Dataset | Records | Source |
|---|---|---|
| LTEs | 731 (628 mapped in Europe) | BonaRes LTE Overview Map (682 records, snapshot) + 49 supplementary records of the v0.8.9 workbook import; WRB soil group, texture, farming category and references joined from the workbook |
| Living Labs & related initiatives | 187 (77 matchable LLs) | Official pages of LILAS4SOILS, GOV4ALL, SOILCRATES, ZALF; ZALF IAT Living Lab Explorer (official boundaries of the 5 IAT LLs); PREPSOIL map (167 self-registered LL/Lighthouse/experimentation-site records) |
| LL regions | 13 polygons | IAT official boundaries (NUTS-3 based); Natural Earth admin-1 for documented regions and islands (Lesvos, Menorca) |
| Basemap | 76 countries | Natural Earth 1:10m Admin-0 (public domain), simplified to ~0.006° |

**Coordinate verification.** All LTE coordinates were tested against Natural Earth 1:10m countries, classified by precision, screened for placeholders and shared station points, and checked against the GeoNames gazetteer by site name. 14 coordinates were corrected with documented sources (9 from the SLU 2022 site table, 2 evident transcription errors, 3 locality references); every other coordinate was kept as published and flagged where needed. Nothing was moved to fit the land mask. See [`provenance/`](provenance/) and [`docs/AUDIT_AND_CHANGES.md`](docs/AUDIT_AND_CHANGES.md).

## Run locally

No build step and no server needed:

```bash
git clone https://github.com/<user>/LTE2LL.git
cd LTE2LL
open index.html            # or double-click; works from file://
# optional local server
python -m http.server 8000 # → http://localhost:8000/
```

## Deploy on GitHub Pages

1. Push the repository to GitHub.
2. *Settings → Pages → Build and deployment → Deploy from a branch*, branch `main`, folder `/ (root)`.
3. The site is served at `https://<user>.github.io/LTE2LL/`. All paths are relative; `.nojekyll` is included. The test suite checks loading under a `/LTE2LL/` sub-path.

## Rebuild the data and figures

```bash
pip install -r requirements.txt
python scripts/build_basemap.py     # Natural Earth → data/basemap_europe.(geojson|js)
python scripts/build_data.py        # sources/ → data/*.json|csv|geojson|js, provenance/*.csv
cd scripts && python make_figures.py   # figures/*.png|svg
```

To update the LTE snapshot, export the BonaRes marker data to `sources/` (format of `bonares_ltfe_marker_data_2026-12-15.json`) and re-run. Matching rules and keyword vocabulary live in `scripts/taxonomy.json` (shared by Python and the browser); `scripts/lte2ll_match.py` is the Python reference implementation of `js/match.js`.

## Tests

```bash
pip install playwright shapely pyproj rapidfuzz reverse_geocoder
playwright install chromium
python tests/browser_test.py        # writes tests/test_results.md and screenshots/
```

50 browser tests (all passing in this release) cover initialisation, all markers, geographic correctness (incl. Lesvos and Menorca), all 32 country filters, the *All Europe* regression, pan/zoom/reset, LL → LTE for Germany, France, Spain, Italy, Greece and the Netherlands, LTE → LL, matrix–map synchronisation, Sankey direction and interactivity, co-design inputs, assistant queries, all exports, GitHub-Pages sub-path loading, `file://` loading, and identity of the JavaScript and Python matching implementations. Results: [`tests/test_results.md`](tests/test_results.md).

## Repository structure

```
index.html            application entry point
css/app.css           GIS-inspired theme
js/                   core, match (rules), map, inspector, analytics, codesign, agent, briefing, methods, app
data/                 generated datasets (+ lte2ll_data.js / basemap_europe.js for file:// use)
provenance/           coordinate verification, corrections, LL geometry provenance
sources/              raw source snapshots used by the build
scripts/              build_basemap.py, build_data.py, taxonomy.json, lte2ll_match.py, make_figures.py
figures/              scientific figures (PNG + SVG)
tests/                browser_test.py, results, sample exports
screenshots/          application screenshots from the test run
docs/                 audit & change record, methods, limitations
vendor/               Leaflet 1.9.4, Proj4js 2.15, Proj4Leaflet 1.0.2, D3 7.9, d3-sankey 0.12 (with licences)
```

## Licences and attribution

Code: MIT ([LICENSE](LICENSE)). Data: see [DATA_LICENSES.md](DATA_LICENSES.md) — BonaRes LTE metadata, PREPSOIL registrations and ZALF IAT boundaries remain subject to their providers' terms; Natural Earth is public domain. Please cite the BonaRes LTE Overview Map and the respective Living Lab projects when using derived results.

## Limitations

See [docs/LIMITATIONS.md](docs/LIMITATIONS.md). In short: connections are metadata-based; themes are keyword-derived; most LL locations are regional references or self-registered points; soil/climate similarity is not yet quantified.
