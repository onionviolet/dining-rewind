# Dining Rewind

A static site that archives W&L dining menus by date and lets you log what you ate. **Independent student project, not run by or affiliated with W&L Dining.**

Live at https://onionviolet.github.io/dining-rewind/

## Huh?

W&L only publishes the current week's menu, so "what was for lunch Tuesday?" has no answer by Thursday. I wanted to look back at a day I missed and add up roughly what I ate. So this keeps dated snapshots of the weekly menu and gives you a small meal log on top.

## The fun parts

- Pick any archived date and browse its menus (Marketplace, Café 77, Sorority Dining where listed), with search and a per-venue filter.
- Tap "+ Log" on a menu item to add it to a day's meal log, or add your own food by hand.
- Calories, protein, carbs and fat add up per day. If an entry has no numbers, the total says so and shows known amounts only (a trailing `+`) instead of pretending a blank is zero.
- Where I checked a dish against W&L NetNutrition, the label is archived with the menu item. If you edit a logged item's values it flips from "NetNutrition" to "Manual".
- The log lives in your browser's localStorage. No login, no analytics, nothing uploaded. Everyone gets the same menu data and only you see your log.
- Dates use Eastern time, so "yesterday" is the right yesterday for campus, and it opens on yesterday, or today if that's the day you have a menu for.
- An updater page and a GitHub workflow for adding new weeks, with a preview mode that validates and counts before saving anything.

## How?

Plain HTML, CSS and ES modules in `site/`, no build step. All menu data is one file, `site/data/archive.json`. `scripts/import-menu.mjs` validates a weekly menu JSON (and optional hand-checked NetNutrition labels) and merges it in. It adds new dates, refreshes current and future menus, and leaves past menus alone. GitHub Actions deploys `site/` to Pages.

## Run it

1. Clone the repo.
2. Serve the site folder:
   ```
   python3 -m http.server 8765 --bind 127.0.0.1 --directory site
   ```
3. Open http://127.0.0.1:8765/.

To import a week from the terminal (needs Node; I used 24):

```
node scripts/import-menu.mjs /path/to/menu.json [verified-labels.json]
```

Use `-` instead of the menu path for a labels-only update. Review the diff to `site/data/archive.json`, then commit and push to `main`, which publishes it.

Without the terminal, open the [updater page](https://onionviolet.github.io/dining-rewind/update.html) and paste into the workflow's **Run workflow** form. That needs write access to this repo. Leave **Preview only** checked first.

## Jank

- Coverage is thin. The first snapshot is November 9 to 15, 2026, and nothing exists before that, because the feed only shows the current week.
- The weekly feed has no nutrition fields and doesn't list every venue or item. Only six November 9 Marketplace breakfast labels are checked against NetNutrition so far. Everything else says "Nutrition not archived", and you can type in your own estimate.
- Published menus change. The archive is what was posted, not a record of what was actually served.
- Menus don't update themselves. The W&L feed host and CBORD both disallow automated crawling in their robots files, so there's no scheduled scraper and I import each week by hand.

## License

None, all rights reserved.
