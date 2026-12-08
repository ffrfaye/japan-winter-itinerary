# Japan ski trip: winter itinerary

Shareable, no-login itinerary for a group winter in Tokyo and Yomase (27 Dec 2026 – 9 Jan 2027). The itinerary opens in List. Select Cards for the full-page diorama. Tokyo pt 1 (`#itinerary/tokyo`), Skiing (`#itinerary/yomase`) and Tokyo pt 2 (`#itinerary/asakusa`) each have a map and cards for transit, accommodation and activity bookings. On phones, open Trip details at the bottom of the map. Select a location in a card, on the diorama or in the map picker to frame its model. Switching between Tokyo and the ski arc traces the journey between stays on Japan’s terrain, then lands on the local diorama. The map picker also opens the full Japan overview. Zoom reaches the 1 km map scale, then magnifies the existing diorama. Drag to orbit or use the reset control to return to the overview.

## Run locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

```bash
npm run build    # production build
npm run preview  # serve the built files
```

## Edit the trip and terrain

The itinerary uses `src/data/days.ts` for days and `src/data/stays.ts` for booked stays and approximate lodging coordinates. `src/lib/atlas.ts` adds geographic context and official links for landmarks. The other trip, budget, lodging comparison, and flight planning data are in `src/data/`.

The map serves its terrain from `public/atlas-data/`. To refresh the bundled data, run `uv run scripts/build-atlas-data.py`. The grids use [GSI elevation tiles](https://maps.gsi.go.jp/development/ichiran.html#dem). Roads, water, and selected building footprints come from [GSI vector maps](https://maps.gsi.go.jp/vector/). Tokyo park boundaries come from [Tokyo Metropolitan Government Green Open Data](https://catalog.data.metro.tokyo.lg.jp/dataset/t000008d2000000024) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The city diorama exaggerates relief and landmark sizes for legibility. Each landmark keeps the same model, position and proportions throughout the zoom. The three stay models mark approximate neighborhood locations.

The Yomase board uses 250 m contours from the elevation grid and illustrative stands of firs. Its ropeway follows the terminal and pylon locations mapped by [OpenStreetMap contributors](https://www.openstreetmap.org/way/455838288) under the [ODbL](https://www.openstreetmap.org/copyright). To rebuild just the ski terrain, run `uv run scripts/build-atlas-data.py --region yomase`.

To refresh the Tokyo key after editing an overview miniature, use the console command in `scripts/render-tokyo-symbols.ts` on the local Vite dev server. Save the generated WebP in `public/atlas-data/`.

Hash tabs: `#itinerary` (default), `#lodging`, `#planning`, `#budget`, `#flights`.

Status values:

- `recommended`: a suggested extra, not a booking
- `open`: still deciding, or unpublished
- `calendar-published`: official open days are listed; not a booking
- `locked`: a confirmed fact we will not pretend is flexible

After you edit JSON, refresh the dev server.

## Share as a GitHub Pages URL

The workflow in `.github/workflows/deploy.yml` builds on every push to `main` and deploys to GitHub Pages.

1. In the GitHub repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Merge this project to `main` (or run the workflow from the Actions tab).
3. The site URL will be:

   `https://ffrfaye.github.io/japan-winter-itinerary/`

The production build sets `base` to `/japan-winter-itinerary/` so assets resolve on project Pages. Local `npm run dev` still uses `/`.

If the repository is ever renamed, change the `base` path in `vite.config.ts` to match.

## What this site is not

- Not a booking engine and not a login app.
- Not a changelog of cancelled houses.
- Schneider is closed through December 2027 and is not shown as bookable.
