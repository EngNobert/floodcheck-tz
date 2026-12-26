# FloodCheck TZ

**Will this land flood?** A free flood check for people buying land or building in Tanzania.
*Je, ardhi hii hufurika? Kagua bure kabla ya kununua au kujenga.*

### 👉 [Open FloodCheck](https://engnobert.github.io/floodcheck-tz/)

Works in the browser on a phone or computer, in English and Kiswahili. No account needed.

![FloodCheck: pick a plot, run the storm, see the flood depth](docs/screenshots.jpg)

## How to use it

1. **Land**: tap your plot on the map, draw its boundary, use your GPS, or open the seller's KML/KMZ file.
2. **Rain**: choose a storm to test, from a common one to a 1-in-100-year storm, or a real past storm.
3. **Build**: choose what you want to build.
4. **Result**: see how deep the water gets, how often it floods, how long it stays, and how to build safely.

## What is free

The flood simulation, the full report, building advice and the AI engineer are free for everyone.

**FloodCheck Pro** is a paid plan for estate agents, surveyors, engineers, developers, banks and insurers. It adds your logo on reports, a report ID that others can check on the site, data download (CSV) and a list of your plots.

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

## Water tools (Pro)

The first screen lets people pick a tool. The flood check is free; three tools are part of Pro, with a free example near Morogoro.

| Tool | Answers |
| --- | --- |
| Harvest rain water | Litres a year from roof and land, best tank, days covered, share of storm runoff held back |
| Fish pond | Water depth each month, when to fill, water to add, number of fish, overflow size |
| Farming and rain | Best planting dates, good and bad years, water needed to save the crop |

- `water-engine.js`: the calculations, no page code. Test: `node tests/water-engine.test.js`
- `water-ui.js`, `water.css`: home page and tool screens. They use `window.FC`, set at the end of `app.js`.
- `rain-tz.json`: monthly rain 1981–2010 on a 0.25° grid from CHELSA V2.1, which is corrected with GPCC rain gauges.
- `future-tz.json`: change in monthly rain (ratio) and temperature (°C), 2041–2070 against 1981–2010, for 5 CMIP6 models (SSP3-7.0) from CHELSA V2.1, 1° grid. Used for the “When the climate changes” card and the flood note.
- `demo-rain.json`: 1991–2025 daily rain, evaporation and temperature for the free example near Morogoro, so it opens without any outside service.
- Rain: ERA5 daily since 1991 (Open-Meteo). If it fails or takes over 10 seconds, NASA POWER satellite rain. A place already opened is kept on the phone. Each month is set to the grid above.
- Yearly rain against gauges (NOAA station records): Dar es Salaam −7%, Mwanza −10%, Arusha +2%, Tabora −9%. Mountain places such as Mbeya can be about 40% too high; the page warns there.
- `floodcheck-ai` takes `tool` and `token` for these tools and checks the Pro plan on the server.
