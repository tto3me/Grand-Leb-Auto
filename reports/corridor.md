# Chehim and Mazboud driving update

Choose Explore map and a drive under Drives from Chehim. Either button moves the car to the same Chehim road edge, enables GPS and hands you control. The general Set destination command still computes shortest paths from the current location. It may choose different streets.

## End-to-end tests

| Preset | Mapped length | Simulated time | 512 m tile transitions | Distance to goal |
| --- | ---: | ---: | ---: | ---: |
| Chehim → Barja → Jiyeh | 11.713 km | 18 min 08 s | 26 | 2.36 m |
| Chehim → Mazboud | 4.046 km | 6 min 26 s | 8 | 1.97 m |

The route through Barja came within 154 m of its road anchor. The planner removed the out-and-back segment shared by the two legs. The Chehim starting point is the midpoint of the first edge. The preset planner uses the same OSM node connectivity as the game, with penalties for narrow roads. The general GPS uses distance. Neither accounts for all turn restrictions or current closures.

The automated Chrome driver uses analog steering, accelerator and brake inputs through the Touring S controller at 120 Hz. Both tests started once and continued through streamed tiles to a near stop. They fail on an impact, a reset-sized route deviation, unavailable tile or missed destination. No teleportation was used between endpoints. The harness advances the simulation faster than real time and samples rendered frames every ten simulated seconds. It waits for tile loads and does not measure continuous frame pacing or reproduce keyboard steering. At sharp turns the car can cut corners. Maximum distance from the local route samples was about 4.1 m and 2.6 m respectively. The checks do not certify lane keeping.

Jiyeh.json and Mazboud.json contain summaries and telemetry at five-second intervals. Sample columns are seconds, east metres, south metres, elevation metres, speed m/s and route metre index. The starting reference is 35.485° E, 33.624° N. The Jiyeh road screen capture is near the coast. Other images show Chehim, Barja and Mazboud.

## Vehicle measurements

| Fictional vehicle | 0–100 km/h | 100–0 km/h | 0–100 km/h on an 8% climb |
| --- | ---: | ---: | ---: |
| Touring S | 6.05 s | 38.8 m | 7.28 s |
| Heritage 86 | 8.68 s | 44.4 m | 11.68 s |
| Summit 4 | 7.63 s | 43.1 m | 9.78 s |

These are controller measurements on a synthetic test surface. The simulation includes front/rear slip response, combined grip, weight transfer, drag, six ratios, spring and damping, steering geometry and wheel contact heights. Independent rigid suspension, deformable tyres, drivetrain compliance and crash deformation remain outside the model.

## Source and precision

The road overlay fits a smooth height profile to 33,204 shared nodes in the regional extract. A curvature penalty and iterative grade penalty reduce short DEM spikes. Elevation, banking, kerbs, paint, lane count and widths remain approximate. One regional way had a usable numeric width. Most widths use road class. The renderer trims 44 conflicting façades to allow a 2.15 m clearance on either side of the preset centerlines. The original source tiles retain the untrimmed footprints.

Landmarks are searchable using the Landmarks filter or bilingual text. The game uses OSM ways 735162409 (Mazboud municipality), 735162419 (Mazboud Mosque), 738927145 (Chehim Market Mosque), 1066251191 (archaeological site), 1203475475 and 1203475476 (ruins) and node 12700460665 (temple). The site outline appears at street zoom. The two ruins use their mapped perimeter, with illustrative stone courses and openings. Architectural elevations, materials and decorative details are estimates. No official façade drawings, survey-grade road profiles, current street photography or lidar were available in the project. Real-world use requires independent verification.


Both route checks run without street activity. See contact.json for isolated vehicle collision, near miss, cornering and audio level checks.
