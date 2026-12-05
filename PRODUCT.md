# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
W&L students who eat at campus dining and want to look back at a menu they missed, then roughly total what they ate. [inferred] Primary case: one student on a phone or laptop checking yesterday or a recent day; the README is written from the author's own use ("I wanted to look back at a day I missed").
Secondary: the maintainer(s) with repo write access who import each week by hand through the updater page, the GitHub workflow or a terminal script.

## Product Purpose
W&L publishes only the current week's menu, so "what was for lunch Tuesday?" has no answer by Thursday. Dining Rewind keeps dated snapshots of the weekly menu and adds a small private meal log with per-day calories, protein, carbs and fat. Success: a student can find a past day's menu and get an honest total for that day. [inferred] No success metric is stated in the repo.

## Positioning
Independent student project, not run by or affiliated with W&L Dining (stated in README and footer). The only way to look up past W&L menus, since W&L shows only the current week. Private: the log lives in the browser's localStorage, with no login, analytics or uploads. Never presents a blank nutrition value as zero.

## Operating Context
- Menus come from W&L's weekly feed, imported by hand each week. The feed host and CBORD both disallow automated crawling in robots files, so there is deliberately no scraper.
- Archive is one file, `site/data/archive.json`. Past dates are preserved on import; current and future dates are refreshed.
- Nutrition labels are checked by hand against W&L NetNutrition and archived with the item.
- Dates use Eastern time. The site opens on yesterday, or today if it has a menu.
- Venues where listed: Marketplace, Café 77, Sorority Dining.
- GitHub Pages from `site/`, deployed by an Actions workflow on push to `main` or manual dispatch. Updates have a preview mode that validates and counts without saving.

## Capabilities and Constraints
- Browse any archived date's menus with search and a per-venue filter.
- Log a menu item or add food manually; per-day entries and totals for kcal, protein, carbs, fat. Unknown values stay blank; totals with unknowns show known amounts only (trailing `+`) and say so.
- Entries carry a label source: "NetNutrition" if verified, "Manual" if the user edited values. Items without a label say "Nutrition not archived".
- Coverage is thin: the first snapshot is Nov 9 to 15, 2026, nothing earlier. The feed has no nutrition fields and does not list every venue or item. Only six Nov 9 Marketplace breakfast labels are verified.
- The archive records what was posted, not what was served.
- No build step: plain HTML, CSS and ES modules. Requires JavaScript (noscript message exists).
- No license (all rights reserved).

## Brand Commitments
Name: Dining Rewind. An "independent student tool" with a casual first-person README voice, candid about limits (a "Jank" section). Keep the not-affiliated disclaimer and the "published menus can change" notice visible.

## Evidence on Hand
Real archive data in `site/data/archive.json` (from Nov 9, 2026), six verified NetNutrition labels, the README. No testimonials, usage numbers, user counts or press; do not fabricate any.

## Product Principles
1. Honest about uncertainty: unknown nutrition stays unknown, never zero; archive limits are stated plainly.
2. Private by default: the log stays in the browser, with no accounts, trackers or uploads.
3. Archive what was posted and say so; never imply it is official or complete.
4. Fast lookup first: find the day, find the food, log it in a few taps. [inferred]
5. Lightweight and maintainable by one person: static, no build, manual weekly import.

## Accessibility & Inclusion
No stated standard. Existing markup has labeled controls, aria-live regions, screen-reader-only labels and a noscript message. [open] No target level recorded.
