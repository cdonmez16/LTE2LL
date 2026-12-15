# Changelog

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

See docs/AUDIT_AND_CHANGES.md for the audit of v0.8.9 and coordinate/geometry decisions.


## v1.0.1 — 15 December 2026
- Added Cenk Dönmez copyright attribution in the application sidebar and retained MIT licence.
- Replaced straight map connections with restrained quadratic curves in ETRS89-LAEA; selected links are highlighted, overview is less cluttered, and tooltips remain interactive.
- Renamed Research Assistant to Participatory Research Agent, preserving its accurate local rule-based description.
- Kept source datasets and transferability algorithms unchanged.
