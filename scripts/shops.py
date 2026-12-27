import osmium as o,json,gzip,collections,shapely as s
from pathlib import Path
src='raw/lb.osm.pbf'
base=Path('public/data')
groups=collections.defaultdict(list)
for n in o.FileProcessor(src).with_filter(o.filter.EntityFilter(o.osm.NODE)).with_filter(o.filter.KeyFilter('shop','amenity')):
 t=n.tags
 if t.get('amenity') not in ('pharmacy','bank','cafe','restaurant','fast_food','bakery') and not t.get('shop'):continue
 if t.get('shop') in ('vacant','no','closed'):continue
 en=t.get('name:en',t.get('name',''));ar=t.get('name:ar',t.get('name',''))
 if not (en or ar):continue
 x=(n.location.lon-35.485)*92500;z=(33.624-n.location.lat)*110920
 groups[f'{int(x//2048)}_{int(z//2048)}'].append((x,z,ar[:54],en[:54],t.get('shop') or t.get('amenity')))
out={}
for key,points in groups.items():
 path=base/f'tiles/{key}.gz'
 if not path.exists():continue
 t=json.load(gzip.open(path))
 shapes={id:s.Polygon(p) for k in t if k!='h' for id,h,p,*r in t[k][1] if len(p)>=3}
 if not shapes:continue
 ids=list(shapes);tree=s.STRtree(list(shapes.values()))
 for x,z,ar,en,k in points:
  rows=tree.query(s.Point(x,z),predicate='within')
  if len(rows)==1:
   id=ids[rows[0]]
   if id not in out and shapes[id].area<1200:out[id]=[ar,en,k]
print(len(out))
Path('public/data/shops.json.gz').write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,separators=(',',':')).encode(),5,mtime=0))
