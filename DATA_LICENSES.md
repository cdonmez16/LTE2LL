# Data sources, licences and attribution

| Data | Provider | Used for | Terms / note |
|---|---|---|---|
| LTE metadata (`sources/bonares_ltfe_marker_data_2026-12-15.json`) | BonaRes Data Centre / ZALF — BonaRes LTE Overview Map, https://tools.bonares.de/ltfe/ | primary LTE records and coordinates | Publicly displayed metadata; cite the BonaRes LTE Overview Map. Confirm reuse terms with BonaRes before redistributing derived datasets outside research use. |
| LTE workbook import (`sources/lte2ll_v089_ltes_workbook_import.json`) | LTE2LL v0.8.9 (ZALF workbook `LTE_recordsfor_mapping03072026_2_ZALF_DOI_updated.xlsx`) | soil group, texture, farming category, references; supplementary records | Same as above; record-level references cite original publications. |
| SLU long-term field experiments 2022 (Table 13) | Swedish University of Agricultural Sciences | 9 coordinate corrections | Cited per record in `provenance/lte_coordinate_corrections.csv`. |
| PREPSOIL map of Living Labs & Lighthouses (`sources/prepsoil_map_all_data_2026-12-15.json`) | PREPSOIL project (Horizon Europe), https://prepsoil.eu/living-labs-and-lighthouses/map | 167 LL/LH/experimentation-site records | Self-registered public entries. Registrants' personal names are not displayed. Treat as reference data; contact PREPSOIL/SOILL for reuse beyond research. |
| IAT Living Lab boundaries & narratives (`sources/iat_ll_*`) | ZALF IAT — Living Lab Explorer, https://iat-dml.github.io/living-lab-explorer/ (repo iat-dml/living-lab-explorer, commit 999bbc8) | official boundaries and challenge descriptions of 5 IAT LLs | The repository states no licence; used with attribution for research display. Boundaries derive from Eurostat GISCO NUTS-3 (© EuroGeographics for administrative boundaries). Confirm licence with ZALF IAT before wider redistribution. |
| LILAS4SOILS, GOV4ALL, SOILCRATES LL pages | respective Horizon Europe projects | LL names, regions, themes (paraphrased) | Cited via `source_url` per record. |
| Natural Earth 1:10m Admin-0/Admin-1 | naturalearthdata.com | basemap, region polygons, country checks | Public domain. |
| GeoNames cities1000 (via `reverse_geocoder` package) | GeoNames | coordinate plausibility screening (build time only) | CC BY 4.0. |

Third-party code in `vendor/`: Leaflet (BSD-2-Clause), Proj4js (MIT), Proj4Leaflet (BSD-2-Clause), D3 (ISC), d3-sankey (BSD-3-Clause); licence files included.
