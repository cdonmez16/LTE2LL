# Scientific limitations and development opportunities

## Limitations of v1.0

1. **Metadata, not evidence of effects.** Connections rest on what LTE and LL records *describe* (titles, categories, land use, listed parameters, LL descriptions). Treatment designs, effect directions and sizes, and data-access conditions are not in the dataset. A tier A link means strong thematic overlap with documented measurement, not demonstrated transferability.
2. **Keyword-derived themes.** Practice and outcome themes come from a transparent bilingual keyword vocabulary (`scripts/taxonomy.json`). Broad themes (especially *fertilisation*, which applies to >400 LTEs) produce many candidate links; specific practices described with unusual wording can be missed. 194 BonaRes records list no measured parameters, so they can only reach tiers B/C.
3. **Living Lab locations.** Only one LL (patchCROP) has a verified site point. IAT LLs have official regional boundaries; others are documented regions, network/coordination references or self-registered PREPSOIL points (not independently verified; registrations closed, map migrating to SOILL). Distances are planning context only.
4. **No pedoclimatic similarity yet.** Soil type, texture and climate are shown where recorded but not used for ranking. Distance is not a proxy for comparability.
5. **LTE coordinates.** 80 records have low precision (≤2 decimals), 4 are placeholders, several share station coordinates; 14 were corrected from documented sources. Remaining gazetteer flags were screened but not all verified with holders.
6. **Coverage.** The BonaRes snapshot is the reference; LTEs not registered there (and LLs funded after the PREPSOIL snapshot) are absent.
7. **Rule-based assistant.** The assistant recognises a fixed vocabulary of countries, LL aliases, LTE site names and theme keywords; it does not understand free-form scientific questions beyond that.
8. **Stakeholder inputs** are stored in the browser's local storage only (no shared database) and are never verified.

## Development opportunities

- Pedoclimatic similarity: add WRB soil (ESDAC), Köppen-Geiger or Environmental Stratification of Europe zones and aridity index to rank links by context similarity.
- Treatment-level LTE metadata (factors, levels, contrasts) from BonaRes/GLTEN to move from theme overlap to contrast-level matching.
- Mission Soil LL registry/SOILL API to replace PREPSOIL snapshot and obtain verified LL geometries.
- Shared (server-side, FAIR) store for co-design inputs with consent and versioning.
- Optional LLM-backed assistant behind an explicit, documented service, keeping the rule-based mode as default.
- Multilingual LL descriptions (ES, FR, IT, EL, NL) for theme detection.
