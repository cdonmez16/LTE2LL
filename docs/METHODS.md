# Methods (summary)

The full, data-driven methods page is in the application (workspace **06 Data & methods**). This file summarises the rules.

## Coordinate verification (scripts/build_data.py)
1. Point-in-polygon test against Natural Earth 1:10m Admin-0 countries; distance to land for points outside.
2. Precision class from decimal places (≥4 site; 3 ≈100 m; 2 ≈1 km; 1 ≈10 km; 0 placeholder) and placeholder detection (integer/half degrees).
3. Shared-coordinate detection (identical coordinates for differently named sites).
4. Gazetteer screening (GeoNames cities1000) of site names; flags reviewed manually (`REVIEWED_NO_CHANGE`).
5. Corrections only from documented sources (`CORRECTIONS`), each with original/corrected value, source, reason, precision and status.
Outcome per record: `coord_status` and `spatial_use` (`precise`, `approximate`, `excluded_from_distance`).

## Themes (scripts/taxonomy.json)
15 practice themes and 9 outcome themes, bilingual keyword rules on ASCII-folded text (`=word` = whole word, otherwise substring for German compounds). LTE practices from name, trial category, research theme, farming category and land use; LTE outcomes split into *documented* (BonaRes research parameters) and *title-inferred*. LL practices and needs from official/registered descriptions.

## Candidate connections (js/match.js = scripts/lte2ll_match.py)
- Link exists if LL and LTE share ≥1 practice theme.
- Tier A: ≥2 shared themes and ≥1 LL outcome need documented among LTE parameters. Tier B: ≥2 shared themes, or 1 shared theme + documented need. Tier C: 1 shared theme.
- Order within tier: shared themes, documented needs, distance band (<500, 500–1500, >1500 km or unreliable), experiment duration, distance.
- No probabilities or composite transferability scores.
- Matchable LLs: Living Labs (or LL/Lighthouse) in Europe, Agriculture/Forestry category, ≥1 practice theme.

## LL → LTE contributions
Derived per link: LL practices not tested by the LTE (untested interventions), LL outcome needs not documented at the LTE (monitoring gaps), context diversity, feasibility knowledge, and practices with no LTE in range (new experimental questions).
