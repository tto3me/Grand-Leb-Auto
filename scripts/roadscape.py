"""Filter mapped roadside objects and landmark geometry from the pinned OSM extract."""
import osmium as o,json,gzip,collections
from pathlib import Path
src='raw/lb.osm.pbf'
def xy(n):return [round((n.lon-35.485)*92500,2),round((33.624-n.lat)*110920,2)]
out=collections.defaultdict(list);counts=collections.Counter()
def add(x,z,kind,desc=''):
 out[f'{int(x//512)},{int(z//512)}'].append([x,z,kind,desc])
 counts[kind]+=1
for n in o.FileProcessor(src).with_filter(o.filter.EntityFilter(o.osm.NODE)).with_filter(o.filter.KeyFilter('highway','name','power','natural','amenity','barrier','tourism','historic')):
 t=n.tags
 if not n.location.valid():continue
 x,z=xy(n.location)
 if abs(x-66600)<600 and abs(z+42400)<500 and t.get('name'):print(n.id,x,z,ascii(t.get('name:en',t.get('name'))),flush=True)
 kind=t.get('highway')
 if kind in ('traffic_signals','stop','give_way','street_lamp','crossing','bus_stop'):add(x,z,kind,t.get('crossing',''))
 elif t.get('power')=='pole':add(x,z,'pole')
 elif t.get('natural')=='tree':add(x,z,'tree')
 elif t.get('amenity') in ('fuel','parking_entrance'):add(x,z,t.get('amenity'))
 elif t.get('barrier')=='bollard':add(x,z,'bollard')
for w in o.FileProcessor(src).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter('historic','ruins','tourism','name:en','power','barrier')):
 if len(w.nodes)<2:continue
 x,z=xy(w.nodes[0]);t=w.tags
 if abs(x-66600)<600 and abs(z+42400)<500 and (t.get('historic') or t.get('name:en')):print(w.id,x,z,ascii(t.get('name:en',t.get('name'))),len(w.nodes),flush=True)
 if t.get('barrier') not in ('retaining_wall','guard_rail','wall','fence') and t.get('power')!='minor_line':continue
 k='wire' if t.get('power')=='minor_line' else t.get('barrier')
 pts=[xy(n) for n in w.nodes]
 for (a,b),(c,d) in zip(pts,pts[1:]):
  if (a-c)**2+(b-d)**2<40000:add(a,b,k,[c,d])
print(counts,flush=True)
Path('raw/roadscape.json').write_text(json.dumps(out))
