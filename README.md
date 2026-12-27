# LEBANON 3D — بلاد الأرز

## Play

On Windows open **Play Lebanon.cmd** with Python 3 installed. The launcher serves dist on a free local port, opens the default browser and stops when the console closes. The packaged game works offline. You can also run `python play.py` or serve dist over HTTP. Opening the HTML directly will not load the data. Use a current WebGL 2 browser with hardware acceleration. A map-only view remains available without WebGL.

For the tested drives choose **Explore map → Drives from Chehim → Barja → Jiyeh** or **Mazboud**. Both start on the Chehim pilot road. Press M to pause and inspect the route. Choose Landmarks from the map filter to find four Chouf points of interest and Beirut’s Mohammad Al-Amin Mosque. See [the full drive report](reports/corridor.md) for measurements and limits.

Play starts in Chehim on the first launch. To change locations, open the map, type a place name and choose Drive here. Set destination calculates a connected road route. Close the map to follow its line on the minimap. The first request loads the local 27 MB compressed graph. The north-up arrow shows the car heading. Use the Country button to reset the map.

| Keys | Action |
|---|---|
| W / S | Accelerate, brake and reverse |
| A / D | Steer |
| Space | Handbrake |
| C / drag | Chase or bonnet view / look around |
| R / L / H | Recover on road / headlights / horn |
| M / G / Escape | Map / garage / pause or back |

Touch pedals and steering appear on coarse pointers and small screens. In the garage select one of three unbranded cars and paint colors. Settings change lighting and graphics. The browser remembers the last fast-travel location, model, color and settings. Recovery uses the session's last aligned road position.

## Satellite landscape

The country map displays Sentinel-2 imagery from 26 October 2024. The 3D terrain blends a lower-resolution overview with rock and grass. Roads and footprints come from vector data. The satellite image does not show individual windows or provide accurate building heights. Use the Landmarks filter and select Mohammad Al-Amin Mosque for the photo-referenced model. The viewing angle returns to chase mode when you accelerate.

## Nationwide architecture

Zoom in around your car to compare building outlines. Try Beirut, Tripoli, Bcharre, Zahle, Tyre and Hermel from the map. The game uses mapped building attributes where available. It estimates missing geometry and appearance across the mainland. See [coverage and limitations](reports/data-quality.md), [national data checks](reports/national-buildings.json) and [driving samples](reports/national-scenes.json).

## Source workspace

The ready-to-play archive contains the compiled game and reports. The source workspace contains the Vite app, input manifests, generated public data, tests and generation tools.

- Run `npm ci` and `npm run dev -- --host 127.0.0.1 --port 5173` for development with Node 24.
- With that server running and Google Chrome installed, run `npm test` in another terminal. Playwright writes captures and spawn checks to reports.
- Run `npm run build` for type checking and production output. Then run `node tests/production.mjs` to test the static bundle with Python and Chrome.
- To regenerate data, install the packages with `python -m pip install -r scripts/requirements.txt` using Python 3.14. Run `./scripts/fetch.ps1` from the workspace. Run the Python scripts in order with `python scripts/places.py`, `python scripts/border.py`, `python scripts/build.py`, `python scripts/registry.py` `python scripts/corridor.py`, `python scripts/architecture.py`, `python scripts/satellite.py`, `python scripts/references.py` (optional reference samples), `python scripts/fetch-footprints.py`, `python scripts/supplement.py`, `python scripts/materials.py` and `python scripts/validate.py`. Run `node tests/buildings.mjs` for national geometry checks and `node tests/national.mjs` with the development server running for the 14 location test. Rebuild the app afterwards. Run `python scripts/package.py` to refresh the offline archive. Use `node tests/handling.mjs` for controlled braking and acceleration checks.
- The PBF date and the pilot edge are pinned together. GeoNames and DEM endpoints can change. Compare hashes against the bundled public/data/sources.json before regenerating. Recheck border assembly, pilot node and seed matches when changing extracts. scripts/pilot.py ranks alternative launch roads.

See reports/data-quality.md, reports/iklim.md, reports/map-only.md, reports/spawns.csv and reports/performance.md for scope and measured checks. Data and software credits are available through the game footer.


## Material finishes

Press G to open the garage. Choose a paint colour and Clearcoat, Metallic, Gloss or Satin. Clearcoat is the default for new players. Previously saved choices are preserved. In Settings choose Light, Natural or Dense atmospheric haze. Natural is the default. Haze changes with altitude, rain and daylight. The saved finish applies to all three cars. Settings changes the sunlight and the reflected sky. The tinted windows reveal seats, dashboards and drivers and the mirror surfaces reflect a filtered outdoor environment. They do not display a live rear camera.

## Driving effects

Medium and High enable off-road terrain displacement, asphalt and sandstone parallax, thin-leaf light scattering and optional camera motion blur. Use Settings to switch blur off. It begins above 25 km/h, fades in with speed and requires floating-point render targets. Low skips these effects and uses a lower particle emission rate. Normal, roughness and ambient occlusion maps work on all presets.

Loose ground produces dust. A moving handbrake slide or high lateral slip produces tyre smoke on pavement. The effects reset on menu and map transitions. The three 2K Qwantani sky panoramas provide image-based lighting and reflections. They are illustrative skies from Poly Haven, not photographs taken in Lebanon.

To refresh the local HDR and height assets in the source workspace run python scripts/effects.py. The command verifies source hashes. Run node tests/effects.mjs with the development server running to check the sky, motion pass, particle pool and settings.

## Reconstruction and driving

Press M and search Temple of Venus. Select Explore historical 3D scan, then drag or zoom to inspect the historical stereo point cloud. Return to the map to travel to the separate driving model. Satellite detail streams from 497 local 10 m tiles. See reports/data-quality.md for coverage and estimates.

Use Escape and Settings to change weather, time cycle, street activity and graphics. Traffic brakes and responds to player impacts. Walkers follow roadside paths, dodge approaching traffic and fall when struck by a moving player vehicle. A fatal collision triggers a short cry, then an ambulance arrives ten simulation seconds after death. Two medics collect the pedestrian on a stretcher. The encounter ends when the player leaves the 235 m activity area, resets traffic or travels elsewhere. The ambulance uses simplified road approaches and has no collision physics. Moving cars extend their routes on nearby roads. Parked cars are unoccupied. Impacted vehicles settle and stay until unloaded, fast travel or a traffic or quality reset. Use S to brake and release when stopped to avoid reversing. Space applies the handbrake. Engine, road and contact audio are synthesized locally. Try Medium first. High adds screen-space effects and costs more GPU time.

For the additional layers run the Python scripts in scripts/ after the base generation above, in order: roadscape.py, beirut.py, context.py, shops.py, grades.py, heightgrid.py, temple.py, stereo.py, detail.py and floorplan.py. See reports for provenance. Run node tests/heritage.mjs and node tests/city.mjs with the development server running.

## Mediterranean coast

Driving into the sea stalls the engine. After three seconds the METET screen appears. Press R or Enter, or choose Return to road to recover. The effect uses original synthesized sounds. It follows the mainland coastline and does not apply to inland lakes. Coastal elevations and wave depth are approximate. Sustained frame rates below 45 FPS near the coast trigger a temporary resolution reduction. Run node tests/beach.mjs against the development server for the Wadi El Zeineh shoreline test.


Mint CC0 1.0 assets
https://mint.gg/free-3d-models/collection/sedans/realistic
https://mint.gg/free-3d-realistic-human-models
See reports/model-sources.json for the 15 source pages, hashes and processed triangle counts. The game uses adapted models, procedural animation, simplified distant meshes and local textures. The models are generic, not licensed replicas of particular brands. The drivers combine textured heads and custom seated bodies. The windows, wheel arches and cabin fits are approximations. The ambulance uses custom lights, rear doors and stretcher.
Original dabke-style instrumental, street ambience and police siren generated with OpenAI Sound.

Keep Street activity enabled for passing cars, taxi radio and occasional police sirens. Police lights and sirens run in short intervals while moving. Ambulances respond to pedestrian incidents. Street audio fades on pause. The soundscape is illustrative and does not use actual Lebanese field recordings or commercial songs.

To rebuild the models run python scripts/realism.py. Test with node tests/citysound.mjs, node tests/city.mjs and node tests/ambulance.mjs while the development server is running.
