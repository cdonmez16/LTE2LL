# Audit of LTE2LL v0.8.9 and changes in v1.0

## A. Issues found in v0.8.9 and how v1.0 resolves them

| # | Issue in v0.8.9 | Effect | Resolution in v1.0 |
|---|---|---|---|
| 1 | Map used a linear lon/lat → SVG transform (`x=(lon+13)/52*1000`, `y=(72-lat)/39*700`) over a highly generalised country outline. | Unequal x/y scale, distorted shapes, points east of 39° E or south of 33° N clipped; coasts and islands (Lesvos, Menorca) misrepresented, so correct coordinates looked wrong. | Leaflet + Proj4Leaflet in **ETRS89-LAEA (EPSG:3035)** with a Natural Earth **1:10m** basemap; zoom, pan, scale bar, cursor coordinates, graticule. No tile server. |
| 2 | `index.html` (545 kB) embedded data plus ~10 inline scripts; `app.js`, `country.js`, `transfer.js`, `decision.js` in the repository were **not referenced** by `index.html`. | Repository files and the running app diverged; edits to the JS files had no effect. | One entry point, 10 small modules in `js/`, data loaded from `data/*.js` (works from `file://` and GitHub Pages). |
| 3 | 56 function names defined more than once (`render`, `renderMap`, `init`, `matches`, `applyFilters`, `exportBrief`, …) across inline scripts. | Later definitions silently overrode earlier ones; behaviour depended on script order. | Single namespace `A`, one event bus, no duplicates. |
| 4 | Several independent filters (LL selector, practice selector, LTE-country popover, LL target country, exchange mode, map layer checkboxes). | Conflicting states, e.g. country choice changed the LL list but not the map, or hid LTEs. | One state object: country set (empty = All Europe), link range, tier, layers, selection, matrix-cell filter. Regression tests guarantee that *All Europe* shows all LTEs. |
| 5 | Candidate-link drawing depended on `current`/`chosen` variables and German IAT defaults (`IAT-DE-01` pre-selected). | Links in practice appeared mainly for German LLs. | Links are computed for any LL or LTE in any country; tests for Germany, France, Spain, Italy, Greece and the Netherlands. |
| 6 | Relevance score `level()` added points for theme/category/name matches **plus a DOI**. | Score mixed relevance with documentation availability; no explicit meaning. | Transparent tiers A/B/C (shared practice themes, LL needs documented in LTE parameters). No scores or probabilities. |
| 7 | LTE dataset = workbook import (462 records), missing Austria, Hungary, Norway, Romania, Spain etc.; 6 records without coordinates. | Incomplete European coverage. | Primary source now the **live BonaRes LTE Overview** (682 records, 628 European mapped), workbook joined for soil/texture/farming/reference fields; 49 workbook-only records kept as flagged supplements. |
| 8 | LL positions were single town points for all initiatives; IAT LLs used invented town anchors. | Regions looked like sites. | Official IAT boundaries; documented regions and islands as polygons; four location classes with distinct symbols; PREPSOIL points marked self-registered. |
| 9 | Sankey ended with repeated LL names in the reverse direction; illustrative static flow figure. | Reverse pathway did not lead to experiments. | Reverse Sankey: Living Labs → research needs → experimental questions → **candidate LTEs** (tested). |
| 10 | Agent text implied analytical reasoning. | Over-claiming. | Assistant explicitly described as local and rule-based; every answer lists executed actions and evidence limits. |
| 11 | Stakeholder feedback stored next to evidence statements. | Risk of feedback being read as evidence. | Separate storage, badge on every item, separate section in protocol and briefing, test that inputs never enter the evidence data. |

## B. LTE coordinate corrections (documented)

| BonaRes id | Site | Original | Corrected | Shift | Source / reason |
|---|---|---|---|---|---|
| 123 | Borgeby (R3-9001) | 55.86667, 12.86667 | 55.7379, 13.0526 | 18.4 km | SLU 2022, Table 13; original point is Örja |
| 124 | Orup | 55.81667, 13.05 | 55.8208, 13.5059 | 28.5 km | SLU 2022, Table 13 (longitude error) |
| 130 | Högåsa | 58.5, 15.28333 | 58.4936, 15.4789 | 11.4 km | SLU 2022, Table 13 |
| 122, 126, 128, 129, 131, 746 | Fjärdingslöv, Ekebo, Bjertorp, Vreta Kloster, Kungsängen, Fors | rounded to 1/60° | SLU site coordinates | 0.4–4 km | SLU 2022, Table 13 |
| 647 | La Cage (INRAE, Versailles) | 47.8081, 2.0819 | 48.8081, 2.0819 | 111 km | INRAE unit sheet & publications: trial in Versailles; latitude digit error |
| 24 | Secuieni (ARDS, Neamț) | 46.25449, 24.95485 | 46.85, 26.833 | 158 km | Publications place the LTE at ARDS Secuieni, Neamț; original matched a homonym; locality reference |
| 507, 508 | Lelystad (WUR) | 51, 5 | 52.50833, 5.475 | 171 km | Integer placeholder in Belgium/North Brabant → Lelystad locality (WUR trial site Lelystad) |
| 724 | Kabete (Kenya, outside Europe) | −12.57888, 36.774526 | −1.257888, 36.774526 | — | Decimal-point error (point fell in Mozambique) |

Retained but flagged: 4 integer/half-degree placeholders (excluded from distance use), 4 points outside the stated country, 1 point just outside the generalised coastline (Rechtenfleth, Weser), 80 low-precision coordinates, 12 gazetteer flags reviewed as homonyms (e.g. Brody, Grabów, Simnic, Karapınar). Full table: `provenance/lte_coordinate_verification.csv`.

## C. Living Lab geometry decisions

| LL | v0.8.9 | v1.0 |
|---|---|---|
| IAT East Brandenburg, Havelland, North Hessian Loess Plain, Hessian Low Mountain Range, Rheingau | town reference points (Seelow, Paulinenaue, Kassel, Alsfeld, Geisenheim) | **official LL boundaries** (NUTS-3 based) from the ZALF IAT Living Lab Explorer; representative point inside |
| Aegean (GOV4ALL) | point on Lesvos, "schematic" | Lesvos island polygon (Natural Earth 1:10m) + point inside |
| Menorca Living Soil | point, "schematic" | Menorca island polygon + point inside |
| Altiplano Estepario (AlVelAl) | point | Almería + Granada + Murcia provinces (containing units; labelled as overstating LL area) + Altiplano reference point |
| Solvi'Terra | Saillans point | Drôme department as containing unit + Val de Drôme point |
| SOILCRATES Landes / Granada / Ireland / North Netherlands | town points (Mont-de-Marsan, Granada, Limerick, Groningen) | Landes; Granada province; Clare, Limerick, North & South Tipperary; Groningen + Friesland + Drenthe polygons |
| LILAS4SOILS (IBERSOILL, SOFRALL, SHARE, GRECFL²) | regional points | kept as **network/coordination references** (sites not published), hollow symbol |
| Thyrea | Astros point | kept, municipal seat of North Kynouria |
| patchCROP | site point | verified site (filled circle) |
| PREPSOIL registrations | not included | 167 records added as self-registered points; 1 coordinate typo corrected (Hohenheim, 487.138 → 48.7138); 1 point outside its country not mapped; registrant personal names replaced by project names |

## D. Change log

### 1.0.0 — 2026-12-15
- New architecture (static, modular, no build step); GitHub Pages and `file://` compatible.
- Projected EPSG:3035 map with offline Natural Earth 1:10m basemap, layer control, legend, scale, coordinates, reset.
- LTE data from the live BonaRes LTE Overview; coordinate verification pipeline with provenance tables; 14 documented corrections.
- Living Lab geometry classes; official IAT polygons; PREPSOIL map integration.
- Transparent tiered matching in both directions; 8-point link dossier; LL → LTE contributions.
- Transfer intelligence workspace: bidirectional Sankey, two evidence matrices, demand/supply, country exchange, gap assessment; matrix → map synchronisation.
- Co-design workspace with five stakeholder roles, structured inputs, research questions and protocol export.
- Rule-based research assistant that drives the application.
- Evidence briefing exports (MD, JSON, CSV, print).
- Python reference implementation of the matching rules, scientific figures, 50 browser tests.
- Removed: unreferenced legacy JS files, duplicated inline functions, illustrative knowledge-flow figure, DOI-weighted relevance score.
