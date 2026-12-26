# FloodCheck TZ

**Will this land flood?** Flood, rain water, pond and farm planning for land in Tanzania.
*Je, ardhi hii hufurika? Kagua kabla ya kununua au kujenga.*

### 👉 [Open FloodCheck](https://engnobert.github.io/floodcheck-tz/)

Works in the browser on a phone or computer, in English and Kiswahili. Flood checks need a free account; your own land needs a plan (one plot: TSh 5,000 for 7 days).

![FloodCheck: pick a plot, run the storm, see the flood depth](docs/screenshots.jpg)

## How to use it

1. **Land**: tap your plot on the map, draw its boundary, use your GPS, or open the seller's KML/KMZ file.
2. **Rain**: choose a storm to test, from a common one to a 1-in-100-year storm, or a real past storm.
3. **Build**: choose what you want to build.
4. **Result**: see how deep the water gets, how often it floods, how long it stays, and how to build safely.

## Plans and accounts

One price opens one plot for 7 days with all four tools and the AI. The account is a phone number and a password, so people can come back on any phone and find their work.

**FloodCheck Pro** is a paid plan for estate agents, surveyors, engineers, developers, banks and insurers. It adds your logo on reports, a report ID that others can check on the site, and unlimited plots.

## Where the data comes from

| Data | Source |
|---|---|
| Ground height | Copernicus GLO-30 |
| Buildings, roads, rivers | OpenStreetMap |
| Rain | ERA5, NASA POWER, NASA GPM IMERG |
| River flow | GloFAS |
| Past floods, to compare with the model | Sentinel-1 radar |

## Important

FloodCheck is a screening tool, not a survey. Confirm with a registered engineer and the local authority before buying or building.

## For developers

A static site with no build step: serve this folder with any web server and open `index.html`. The server functions are in `supabase/functions`, and the Android payment app is in `android-app`.

## Water tools

The first screen lets people pick a tool. Each has an example that anyone can open.

| Tool | Answers |
| --- | --- |
| Harvest rain water | Litres a year from roof and land, best tank, days covered, share of storm runoff held back |
| Water pond | For animals, crops, home, fish or other uses: best place on the plot, size, depth each month, water missing, overflow |
| Farming and rain | Best planting dates, good and bad years, water needed to save the crop |

- `water-engine.js`: the calculations, no page code. Test: `node tests/water-engine.test.js`
- `water-ui.js`, `water.css`: home page and tool screens. They use `window.FC`, set at the end of `app.js`.
- `rain-tz.json`: monthly rain 1981–2010 on a 0.25° grid from CHELSA V2.1, which is corrected with GPCC rain gauges.
- `future-tz.json`: change in monthly rain (ratio) and temperature (°C), 2041–2070 against 1981–2010, for 5 CMIP6 models (SSP3-7.0) from CHELSA V2.1, 1° grid. Used for the “When the climate changes” card and the flood note.
- `demo-rain.json`: 1991–2025 daily rain, evaporation and temperature for the example near Morogoro, so it opens without any outside service.
- Rain: ERA5 daily since 1991 (Open-Meteo). If it fails or takes over 10 seconds, NASA POWER satellite rain. A place already opened is kept on the phone. Each month is set to the grid above.
- Yearly rain against gauges (NOAA station records): Dar es Salaam −7%, Mwanza −10%, Arusha +2%, Tabora −9%. Mountain places such as Mbeya can be about 40% too high; the page warns there.
- `water-draw.js`: where a pond fits on a plot, and the construction drawings (SVG on A4, DXF). Pure geometry. Test: `node tests/water-draw.test.js`
- Roofs: building outlines from Google Open Buildings v3 (CC BY 4.0), Microsoft and OpenStreetMap (ODbL), joined by VIDA and read from `data.source.coop` as one map tile. If a house is missing, the person draws the roof. A found roof can be fitted to the real one (move, add or remove corners, move it whole) before paying and again from the results; its area, tank and drawings follow.
- Pond place: a grid of positions and directions is scored by height, slope, distance to houses, roads, streams and the boundary. The rules are in `KEEP`. Height data has about 30 m detail, so a small flat plot gets a note to check the ground after rain.
- Accounts (`floodcheck_accounts`, `floodcheck_sessions`, `floodcheck_work`, `floodcheck_resets`): only the server functions can read them. Passwords are PBKDF2 hashes, sessions are stored as hashes. `floodcheck-pay` does sign up, log in, reset (a 6-digit code to the email in `reset_email`, valid 15 minutes; without an email the person writes on WhatsApp and the owner makes a new password), payment requests, `unlock` and saved work. `_shared/access.ts` decides what an account may open and is used by `floodcheck-pay` and `floodcheck-ai`.
- Makers: a row in `floodcheck_accounts` with `user_id` and `free` logs in on `#admin` with a code sent to the admin email (`floodcheck-app`), valid 30 days. The admin page can give free access or a new password.
- The flood simulation runs in the browser, so its lock is only on the screen. The AI, report IDs and saved work are checked on the server.
- One-plot pass (`plot7`): `unlock` ties it to a plot; land within 250 m counts as the same plot. Prices live in the table `floodcheck_plans`.
