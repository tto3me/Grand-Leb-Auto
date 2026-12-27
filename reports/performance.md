# Play checks

See [the corridor report](corridor.md) for the updated 120 Hz physics and full drives.

Local Chrome headless, Playwright, Windows, 23 December 2026. Node 24.19 and Python 3.14.7.

- Before the nationwide building update, at 1280 × 720, the in-game requestAnimationFrame counter sampled about 180 frames/s in the Chehim test after warm-up. It fell to single digits during initial tile generation. These are brief headless browser samples. Actual GPU, display and mobile performance will differ. No sustained frame rate is guaranteed.
- The medium preset drove across z = 0 from z = 44.95 m and stopped around z = −22.9 m. Reverse, steering, recovery, camera switch, lights, horn and a simulated impact against a real footprint edge were exercised. Low quality, sunset and the SUV were selected for short forward drives in Barja, Jiyeh, Saida, Beirut and Chehim.
- GPS routes were computed to Barja and Beirut. Tests covered bilingual searches and aliases, zoom, pan, fast travel, touch acceleration in a 390 × 844 viewport and map-only fallback with WebGL disabled. Physical mobile devices were not tested.
- spawns.csv covers one simulated second of throttle at 34 regional pins and nine OSM cities with generated colliders. This detects immediate obstructions. It does not certify complete streets, towns or end-to-end routes.
- Compiled static production files tested separately with Python HTTP serving, Chrome, acceleration and Barja GPS. Vite reports a roughly 647 kB JavaScript chunk before compression. The graph is loaded separately on demand.


## Nationwide architecture build

All 14 areas in Lebanon.html loaded with at least five styles and positive acceleration. Both full route tests and all 43 one-second spawn checks passed. The keyboard boundary test exceeded its original 13-second deadline twice. The repeat with a 30-second ceiling crossed in 10.55 seconds with no impact. Low-quality fast travel checks now wait for actual movement instead of sampling after a fixed delay. Frame rate samples in headless Chrome ranged from single digits during streaming to about 45 fps in some driving checks. These are brief samples, not sustained benchmarks. Stutters remain possible.

## Satellite and road update

The Chehim test in tests/profile.mjs moves the vehicle over the adjacent tile boundary after warmup and times animation frame intervals while three new tiles stream. With task yielding alone, the largest observed interval was 79.4 ms and three intervals exceeded 50 ms. With frame scheduling and spatial filtering the peak was 38.4 ms. After national surface and lane data were enabled it was 49.8 ms, with a 5.4 ms median during the stationary sample. These short headless Chrome runs are sensitive to load. Rebuilding each tile still took 80 to 104 ms elapsed over multiple frames on the final run. Geometry uploads and scene changes can still cause visible hitches. Ground masks now use 1024 pixels per tile instead of 2048, reducing memory and softening edges.

Tests covered the five landmark entries, satellite map, 14 regional views and keyboard checks. After road attributes were added both automatic drives, the compiled game smoke test, 43 spawns, map fallback and five road attribute samples passed. See surface-checks.json. Mapped lane tags do not establish the exact placement of painted lines.

## Procedural instancing

One indexed quad per loaded tile draws wall panels. Each panel carries 48 bytes of placement, repetition, colour and atlas data. Tree instances now each contain a full three-plane crown. Roof shapes and collision perimeters still follow the source geometry.

The Chehim → Beirut → Chehim comparison counts unique typed array buffers for geometry and instance attributes in nine streamed tiles. It excludes textures, application overhead, GPU driver allocations and the distant terrain. See instances-before.json and instances-after.json. Reproduce the current measurement with node tests/instances.mjs current.

| Location | Panels | Trees | Wall MB before → after | All tile geometry MB before → after |
|---|---:|---:|---:|---:|
| Chehim | 25,766 | 3,710 | 7.42 → 1.24 | 61.65 → 54.91 |
| Beirut | 35,428 | 1,884 | 10.20 → 1.70 | 66.00 → 57.21 |

Median stationary frame times were 5.6 ms before and 5.5 ms after in these short Chrome samples. Mesh counts were unchanged. The separate streaming test observed a 26.6 ms peak gap in one run. This does not establish a sustained frame-rate improvement. Both full route tests and the production smoke test passed.

## PBR materials

Seven Poly Haven CC0 materials use shared 1K base colour, OpenGL normal and packed ambient occlusion and roughness maps. See pbr.json for URLs, authors and checksums. The four ground materials use a shared two-channel array for occlusion and roughness. The 21 texture requests passed in tests/pbr.mjs for Chehim at Medium afternoon, High sunset and Low dusk. These are representative materials, not scans of the actual streets. The production acceleration and navigation smoke test passed. The streaming sample measured 5.6 ms median, 6.4 ms p95 stationary and 24.9 ms peak during the adjacent tile transition. No sustained performance claim is implied.

## Material finishes

The renderer filters the outdoor sky and an illustrative horizon when the sunlight setting changes. Vehicle paint, tyre tread and sidewalls, mirrors, tinted windows, alloy, trim and lenses use separate materials. Roofing, solar panels, rails, glazing, awnings and equipment housings use packed roughness and metalness attributes while sharing batches. In the Chehim test area the new buffers add about 0.72 MB over the previous geometry test. The tests/finishes.mjs checks covered all nine car and finish combinations, reload, lights and braking. The production smoke test and Chehim to Beirut return test passed. One short tile transition test measured a 21.7 ms peak frame gap.

## HDR lighting and driving effects

The 2K HDR skies provide visible clouds and filtered image-based lighting. Reflections include a generated distant horizon. Terrain vertices receive shallow displacement, masked away from road surfaces. This is visual only, so off-road wheel heights still follow the underlying grid. Asphalt and sandstone use shallow UV offsets from scalar height maps. Vegetation uses a thin-leaf approximation for subsurface scattering. The tyre system recycles 144 particles. Depth reprojection supplies camera motion blur, capped at 13 pixels, with a vehicle exclusion volume. The effect can show small edge artifacts. Low skips blur, relief and scattering. These local samples do not predict frame rates on other GPUs.

The effects test in Chrome checked HDR loading, blur above 18 m/s, handbrake smoke, particle expiry, synthetic loose-road dust, fast travel and blur disablement. The static production smoke test and both continuous route simulations passed. The route simulations exercise physics and streaming with intermittent renders. Motion blur was tested separately in real time.

## Beirut scene check

See city.json for 80 animation frame intervals per preset after warmup at 1280 × 720 in local headless Chrome. The test checks nine active tiles, weather, local imagery and moving activity. Stationary intervals do not capture streaming stalls or predict performance on other hardware.
The single Chehim streaming probe in tests/profile.mjs measured 5.5 ms median and 6.4 ms p95 before the tile change. The largest frame interval while three tiles loaded was 25.7 ms. This short run does not guarantee a minimum frame rate.

## Coast test

The 3 × 3 tile area near Wadi El Zeineh previously submitted 1,179,648 terrain triangles. Removing submerged ground reduced that to 603,665, excluding water and scenery. The new water adds a separate 32,768 triangle mesh. Before and after cameras differ because the original test camera intersected a building. The 140-frame headless samples do not demonstrate a frame rate improvement. The game also skips empty offshore tile assets. When the current tile intersects the coastline and frame rates stay below 45 FPS for two samples, the renderer can progressively reduce pixel ratio to 70% of its preset and restore it after sustained recovery or leaving the coast.
Street tests in tests/flow.mjs sample local traffic once per simulated second for 30 seconds. On the final run 237 of 249 Chehim samples and 281 of 281 Beirut samples were moving above 0.25 m/s, excluding parked and impacted vehicles. This short check does not cover every junction. tests/street.mjs checks a route extension, avoidance, impact persistence and recovery on synthetic roads. drivers.jpg is a staged side view for inspecting the cabin.

## Textured fleet and street sound

The Mint model bundle is about 6.7 MB on disk. Textures are 512 pixels or smaller on the long side except for the three 1024-pixel garage base maps. Full player meshes have 18,684 to 19,772 triangles. Simplified distant people have about 1,650 to 2,495 triangles. Traffic and walkers outside the view beyond 20 m still simulate. Only nearby vehicles show cabin details. See model-sources.json for the mesh counts.

Short 1280 × 720 headless Chrome captures in Beirut measured median / 95th-percentile frame intervals in ms of 5.5 / 6.8 on Low, 5.7 / 10.8 on Medium, 5.9 / 11.2 on High in rain. Results vary with camera, population and hardware. Mint-Beirut.jpg stages nearby people, a taxi and a police SUV for visibility. citysound.json is a controlled stereo positioning and volume test.
