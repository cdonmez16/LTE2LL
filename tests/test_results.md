# LTE2LL v1.0 — browser test results

Run: 2026-12-15 13:39 · Headless Chrome via Playwright · viewport 1560×940 · served under `/LTE2LL/` (GitHub Pages-like sub-path) and from `file://`.

**50 / 50 passed**

| # | Test | Result | Detail |
|---|---|---|---|
| 1 | Data loading & initialisation (served under /LTE2LL/ sub-path) | PASS | 0.6s; errors=[] failed=[] |
| 2 | All European LTE markers rendered | PASS | 628 of 628 mapped European LTEs (dataset total 731) |
| 3 | All mapped Living Lab markers rendered (default layers) | PASS | 106 of 106 |
| 4 | Lighthouse and experimentation-site layers toggle on | PASS | 183 of 183 LL/LH/ES points |
| 5 | All LTE coordinates project to finite EPSG:3035 positions | PASS | 0 invalid |
| 6 | Browser (JS) and Python reference matching produce identical ranked links | PASS | 77 Living Labs compared; mismatches: [] |
| 7 | Selected LL points fall inside the correct country of the rendered basemap (incl. Lesvos, Menorca) | PASS | 16 checked |
| 8 | Island LLs: Lesvos and Menorca points inside their island polygons with correct extents | PASS | {"lesvos": true, "lesvosBounds": [38.967353, 25.834646, 39.383002, 26.612315], "menorca": true, "menorcaBounds": [39.816474, 3.803152, 40.079413, 4.337087]} |
| 9 | Documented coordinate corrections applied (Borgeby R3-9001 → SLU; La Cage → Versailles) | PASS | [55.7379, 13.0526, "corrected_authoritative_source", 48.8081, "corrected_probable_transcription_error"] |
| 10 | Every country filter shows exactly that country’s LTEs and LLs (32 countries) | PASS |  |
| 11 | Multi-country selection (Germany + France + Greece) | PASS | {"shown": 300, "exp": 300} |
| 12 | REGRESSION: selecting countries then “All Europe” restores all LTEs (none hidden) | PASS | {"shown": 628, "all": 628, "ll": 106, "btn": "All Europe"} |
| 13 | REGRESSION: All Europe after a selection-while-filtered still shows all LTEs | PASS | {"shown": 628, "all": 628} |
| 14 | Pan, zoom and reset extent | PASS | zoom after pan 4; after reset [1.25, 52.018934346959625, 11.01843531392072] |
| 15 | Zoom control button works | PASS | zoom 1.75 |
| 16 | LL → LTE (Germany): IAT-DE-02 shows candidate LTEs, map lines and an 8-point dossier | PASS | IAT Living Lab Havelland: 40 listed, 15 lines, dossier items 8 |
| 17 | LL → LTE (France): SOILCR-01 shows candidate LTEs, map lines and an 8-point dossier | PASS | SOILCRATES Landes Living Lab: 27 listed, 15 lines, dossier items 8 |
| 18 | LL → LTE (Spain): GOV-03 shows candidate LTEs, map lines and an 8-point dossier | PASS | Menorca Living Soil: 40 listed, 15 lines, dossier items 8 |
| 19 | LL → LTE (Italy): LILAS-03 shows candidate LTEs, map lines and an 8-point dossier | PASS | SHARE Innovation Lab: 40 listed, 15 lines, dossier items 8 |
| 20 | LL → LTE (Greece): GOV-01 shows candidate LTEs, map lines and an 8-point dossier | PASS | Aegean Living Lab: 5 listed, 5 lines, dossier items 8 |
| 21 | LL → LTE (Netherlands): SOILCR-04 shows candidate LTEs, map lines and an 8-point dossier | PASS | SOILCRATES Netherlands Living Lab: 40 listed, 15 lines, dossier items 8 |
| 22 | LTE → LL reverse exploration (Bad Lauchstädt) | PASS | {"n": 19, "lines": 15, "h": "LTE Bad Lauchstaedt, Modellversuch Stalldungsteigerung"} |
| 23 | Link search range “Same country” restricts candidates to the LL country | PASS |  |
| 24 | “Matched sites only” layer shows only linked sites | PASS | {"nLte": 5, "nLL": 1, "nLinks": 5} |
| 25 | Matrix → map synchronisation (Tillage × SOC cell filters LTE markers) | PASS | {"shown": 41, "exp": 41, "cell": "Tillage \u00d7 Soil organic carbon / SOM"} |
| 26 | Sankey LTE → LL renders four stages | PASS | {"n": 50, "l": 182} |
| 27 | Reverse Sankey starts with Living Labs and ends with LTE experiments | PASS | {"n": 54, "lastKinds": ["T"], "firstKinds": ["L"]} |
| 28 | Clicking a named Sankey node selects it on the map | PASS | {"view": "explore", "sel": {"type": "lte", "id": "BR-0513"}} |
| 29 | Stakeholder inputs recorded, flagged as unverified, turned into research questions | PASS | {"inputs": 2, "badge": 2, "qs": 2} |
| 30 | Joint protocol drafted (stakeholder inputs kept separate from evidence) | PASS | Joint LTE–Living Lab protocol (draft)  Living Lab: Menorca Living Soil (Spain) — Documented region (polygon)  Long-term  |
| 31 | Protocol Markdown export | PASS | lte2ll_joint_protocol_GOV-03.md |
| 32 | Stakeholder input JSON export carries unverified status | PASS | lte2ll_stakeholder_inputs_GOV-03.json |
| 33 | Stakeholder input never enters the evidence dataset | PASS |  |
| 34 | Assistant: “Which LTEs could inform the Menorca Living Lab on manure and nutrient losses?” | PASS | select Living Lab “Menorca Living Soil”; restrict to practices: Organic amendments; require documented outcome: Soil nutrients (N, P, K, Mg), Nutrient losses, l |
| 35 | Assistant: “Candidate LTEs for the Havelland Living Lab” | PASS | select Living Lab “IAT Living Lab Havelland”; open link dossier for the first candidate |
| 36 | Assistant: “Which Living Labs could use the Bad Lauchstädt experiments?” | PASS | select LTE “LTE Bad Lauchstaedt, Statischer Duengungsversuch V120” (reverse exploration) |
| 37 | Assistant: “Tillage experiments in Poland with documented SOC” | PASS | country filter: Poland; zoom to selection; map filter: Tillage × Soil organic carbon / SOM |
| 38 | Assistant: “show LTEs in Czechia and Austria” | PASS | country filter: Czechia, Austria; zoom to selection |
| 39 | Assistant: “What can the Lesvos Living Lab contribute to LTE research?” | PASS | select Living Lab “Aegean Living Lab”; derive LL → LTE contributions; open link dossier for the first candidate |
| 40 | Assistant: “Why is this link proposed and what is uncertain?” | PASS | explain current link |
| 41 | Assistant: “Show the evidence gaps” | PASS | compute gap assessment for scope Czechia, Austria |
| 42 | Assistant: “reset” | PASS | reset filters; reset map extent |
| 43 | Assistant keeps its answer visible and offers “View on map” | PASS |  |
| 44 | “View on map” opens Explore with the assistant’s selection and link | PASS |  |
| 45 | Briefing export .md | PASS | lte2ll_briefing_GOV-03.md (8182 chars) |
| 46 | Briefing export .json | PASS | lte2ll_briefing_GOV-03.json (111862 chars) |
| 47 | Briefing export .csv | PASS | lte2ll_links_GOV-03.csv (55534 chars) |
| 48 | Data & methods view renders verification and provenance tables | PASS | 4 tables |
| 49 | No JavaScript errors or failed requests during the session (HTTP) | PASS | errors=[] failed=[] |
| 50 | Opens directly from file:// without a server | PASS | {"nLte": 628, "nLL": 106, "nLinks": 116} |
