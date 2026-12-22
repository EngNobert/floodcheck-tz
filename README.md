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
