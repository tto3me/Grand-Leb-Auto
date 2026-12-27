"""Derive nationwide building context without replacing the original OSM footprints."""
from pathlib import Path
import osmium as o, shapely as s, numpy as np, json, gzip, collections
from scipy.ndimage import gaussian_filter
root=Path('public/data')
f='raw/lb.osm.pbf'
tags={}; zones=[]; zone_names=[]; kinds=collections.Counter(); counts=collections.Counter()
fields=['building','building:use','building:material','building:colour','height','building:levels','roof:shape','roof:colour','roof:material','roof:height','amenity','shop','historic','religion','tourism','office','construction']
def xy(p):return ((p.lon-35.485)*92500,(33.624-p.lat)*110920)
for w in o.FileProcessor(f).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter('building','landuse')):
 if not w.is_closed() or len(w.nodes)<4:continue
 t=dict(w.tags)
 if 'building' in t:
  kinds[t['building']]+=1
  val={k:t[k] for k in fields if k in t and t[k] not in ('no','') and (k!='building' or t[k]!='yes')}
  if val:tags[w.id]=val;counts.update(val.keys())
 if t.get('landuse') in ('industrial','retail','commercial','farmyard','greenhouse_horticulture','quarry','railway','construction','cemetery'):
  p=s.Polygon([xy(n) for n in w.nodes])
  if p.is_valid:
   zones.append(p);zone_names.append(t['landuse'])
print('tags',len(tags),counts,'land use',len(zones),flush=True)
# Coverage represents fraction of horizontal land occupied by footprints.
# Smooth the irregular neighborhood of each cell, including adjacent tiles.
cover=np.zeros((3400,2500),np.float32)
places=[];indices=[]
for k in json.loads((root/'coverage.json').read_text()):
 data=json.load(gzip.open(root/'tiles'/(k+'.gz')))
 for key,items in data.items():
  if key=='h':continue
  for i,h,pts,estimated in items[1]:
   if len(pts)<3:continue
   cx=sum(p[0] for p in pts)/len(pts);cy=sum(p[1] for p in pts)/len(pts)
   places.append((cx,cy));indices.append(i)
   a=abs(sum(x*v-y*u for (x,y),(u,v) in zip(pts,pts[1:]+pts[:1])))*.5
   col,row=int(cx//64)+750,int(cy//64)+2100
   if 0<=col<2500 and 0<=row<3400 and tags.get(i,{}).get('building')!='greenhouse':
    cover[row,col]+=min(4200,a)/4096
cells=gaussian_filter(cover,1.9)
density={}
for x,z in places:
 col,row=int(x//64)+750,int(z//64)+2100
 if 0<=col<2500 and 0<=row<3400:
  density[int(z//64)*4096+int(x//64)]=min(99,round(100*float(cells[row,col])))
points=s.points(places)
tree=s.STRtree(zones)
a,b=tree.query(points,predicate='within')
for i,j in zip(a,b):tags.setdefault(indices[i],{})['zone']=zone_names[j]
result=dict(tags=tags,density=density)
raw=json.dumps(result,separators=(',',':'),ensure_ascii=False).encode()
(root/'architecture.json.gz').write_bytes(gzip.compress(raw,6,mtime=0))
summary=dict(buildings=len(indices),tagged_or_zoned=len(tags),tagCounts=dict(counts),landUseMatches=len(set(a)),types=dict(kinds.most_common()),densityCells=len(density))
Path('reports/architecture-data.json').write_text(json.dumps(summary,indent=2))
print({k:v for k,v in summary.items() if isinstance(v,int)})

