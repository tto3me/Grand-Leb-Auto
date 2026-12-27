import osmium as o, shapely as s
from pathlib import Path
f="raw/lb.osm.pbf"
ids={m.ref for r in o.FileProcessor(f,o.osm.RELATION) if r.id==184843 for m in r.members if m.type=='w'}
lines=[]
for w in o.FileProcessor(f).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)):
 if w.id in ids or w.tags.get('natural')=='coastline':
  lines.append(s.LineString([(n.lon,n.lat) for n in w.nodes]))
# In the pinned extract these chains represent land frontier, coastline, maritime boundary.
a,b,c=sorted(s.get_parts(s.line_merge(s.MultiLineString(lines))),key=lambda p:-p.length)[:3]
assert a.coords[0]==b.coords[0] and a.coords[-1]==b.coords[-1]
p=s.Polygon(list(a.coords)+list(b.coords)[::-1])
assert .98<p.area<1.01 and p.contains(s.Point(35.5,33.62)) and not p.contains(s.Point(35.2,33.8))
Path('raw/border.json').write_text(s.to_geojson(p))
