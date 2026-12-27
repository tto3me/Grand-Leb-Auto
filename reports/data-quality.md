# Coverage and limits

## Nationwide buildings

The base contains 799,910 closed OSM ways. A separate layer adds 166,852 filtered Microsoft footprints, including 15,067 with confidence of at least 0.82 and 151,785 unscored detections screened by clustering and shape. These may contain mistakes, omissions or buildings that have since changed. The 966,762 records are outlines, not a census of standing structures. National checks skipped 41 demolished or destroyed records and 17 degenerate shapes. They classified 563 as ruins.

Of the remaining records, 811 used mapped heights, 1,631 used mapped floor counts, 10,053 used Beirut Built Environment Database matches, 275,664 used neighbourhood estimates and 677,982 used procedural estimates. Only 111 base records specify roof shape. Where details are missing, the generator considers building area, land use, local density, elevation and location. Windows, balconies, solar panels, roof tanks, wall finishes and shopfronts are illustrative. No individual façade match is guaranteed. Geometry checks sample the elevation grid, so terrain grading in the game may change individual estimates.

## Imagery and street details

The map uses a 40 m true-colour Sentinel-2 overview from 26 October 2024. A 2000 × 2500 texture supplies regional terrain colours at 80 m per pixel. The reprojection check found no blank pixels inside the mainland mask. Imagery can contain haze, transient features and differences from later maps. The national layer cannot resolve individual street details.

The 129,840 OSM way attribute records include 15,493 surface tags, 13 numeric widths and 4,672 lane tags, including one zero value which falls back to the default. The game uses loose surface tags for grip and rendering. Dashed lane dividers apply to eligible wide roads. Marking patterns, kerbs and road furniture remain illustrative.

Street references include one image each from Beirut and Tripoli for warm masonry tones. A separate photograph informed the arched facade, domes and four minarets on Beirut way 201251194. Its mapped 18 m building body has estimated decorative geometry. These three photos do not provide nationwide street coverage. See streets.json for sample values and satellite.json for source data.

## Roads and places

The 22 December 2026 Geofabrik OSM extract supplies the road network, place nodes, land-use polygons, closed building ways, mainland coastline and relation 184843. GeoNames supplements six locations. The public data directory includes input SHA-256 checksums, OSM way attributes, settlements, a coverage manifest and a directed road graph. A g prefix denotes a GeoNames identifier. The neutral mainland mask follows this extract and excludes maritime boundaries and offshore islands.

- 1,967 base records plus six searchable landmark anchors including districts, localities and selected points of interest. This is a node register. Some entries overlap and some lack bilingual names. The Mzaar pin is a lift station. Downtown uses Nejmeh Square. Region and corridor searches do not imply a single official center.
- 1,949 records within 650 m of a node on the largest weakly connected road component. Drive here selects an adjacent edge midpoint. Chehim uses a tested stretch of way 24677957 about 360 m from the place node. The remaining 18 records are listed in map-only.md.
- 34 of 35 requested Iklim entries matched to coordinates, including candidates. The DGLAC federation list names Bourjein and Mrayjet together. No independent Chouf Mrayjet point was reliably matched. Nearby homonyms were excluded. The 37-village regional definition and ambiguous boundaries remain unverified. See iklim.md. The seed classifications are provisional.
- 2,294,930 graph nodes, 2,340,105 segments, 2,578 compressed 2,048 m groups. The game loads a moving 3 × 3 grid of 512 m detail tiles plus a coarse terrain horizon. Map overview shows simplified major roads. Fine streets appear near the player. Geographic distances use a local approximation centered at 35.485 E, 33.624 N with 92,500 m per longitude degree and 110,920 m per latitude degree. The scale varies away from Chehim. Meshes use local tile coordinates.
- GPS uses A* with directed road edges and distance cost. No turn restrictions, live closures, automatic rerouting or live traffic routing. Tunnels and selected restricted roads are excluded. Bridges are draped on terrain. Some paths may be obstructed or disconnected. Use this only in the game.
- Copernicus GLO-30 is smoothed, resampled, and graded across the road. It includes buildings and tree canopy. It can produce steep slopes, steps, low coastal surfaces or visible seams. The nationwide design system supersedes legacy height estimates in base tiles. The renderer uses numeric width when available, with Chouf overlay priority. The renderer then checks 3,026 segment width estimates from paired Beirut road edges before using road class. Terrain colors use land cover. Trees, road furniture and façade details are procedural. Water is simplified. Landmark outlines and site positions are mapped, with approximate façades and ruin heights. Traffic uses oriented chassis contacts with the player and simplified braking. Pedestrians use roadside offsets, avoidance and animated falls on player contact. There is no crash deformation or full traffic-to-traffic solver. Complex junctions, dead ends and obstacles can still interrupt paths. Landmark models lack survey calibration and bespoke interiors.
- The fixed 120 Hz controller samples four wheel contact heights with damped heave, pitch and roll, bicycle steering, grip limits, speed drag and grade. It uses simplified wall, tree, water and boundary collisions. It does not simulate independent rigid wheels, rollover or crash deformation. Chase camera occlusion, sharp grade changes, streaming stalls, tight streets and overlaps need further testing.
- The three garage vehicles use adapted CC0 Mint vehicle bodies. No approved branded models or logo permissions were provided. The 18 reference models remain future targets. The game adds its own paint, cabin, steering and animated wheels. Chouf material credits are in credits.txt. See corridor.md for the two drives and precision limits.


## Reconstruction limits

Of 85,927 Greater Beirut records, just six supplied a positive NoofFloor. The central release contributed 10,366 of 10,367 accepted matches across both releases. Existing height and level tags take priority. See floors.json for input hashes. Visual floor styles and proportions can vary from the survey. The separate urban layer informs parking, shopfronts and rooftop equipment where available.

Grading reduced simulated segments above 20% from 152,725 to 78,907. Road surfaces follow estimated elevations. The matching rules cannot establish surveyed widths or resolve all bridges and tunnels. See grades.json.

Baalbek stereo depth is uncalibrated. The model preserves gaps and may contain errors in occluded areas. Its scale is relative. The road scene uses a separate mapped footprint with approximate ruins. No national LiDAR or calibrated street photography was integrated.
