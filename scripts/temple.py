import osmium as o,json,gzip
from pathlib import Path
for w in o.FileProcessor('raw/lb.osm.pbf').with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.IdFilter([244881409,244881407,244881408])):
 p=[[round((n.lon-35.485)*92500,2),round((33.624-n.lat)*110920,2)] for n in w.nodes]
 print(w.id,ascii(str(w.tags)),p,flush=True)
 if w.id==244881409:Path('raw/venus-outline.json').write_text(json.dumps(p))
