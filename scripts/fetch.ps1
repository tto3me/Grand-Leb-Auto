New-Item -ItemType Directory raw -Force | Out-Null
curl.exe -fsSL https://download.geofabrik.de/asia/lebanon/lebanon-261222.osm.pbf -o raw/lb.osm.pbf
curl.exe -fsSL https://download.geonames.org/export/dump/LB.zip -o raw/LB.zip
foreach($id in '33_00_E035','33_00_E036','34_00_E035','34_00_E036'){
$name="Copernicus_DSM_COG_10_N${id}_00_DEM"
curl.exe -fsSL "https://copernicus-dem-30m.s3.amazonaws.com/$name/$name.tif" -o "raw/$id.tif"
}
