"""Fill coverage gaps with separate Microsoft footprints, preserving OSM priority."""
import math,gzip,json,collections,functools
import numpy as np,shapely as s
from pathlib import Path
from scipy.spatial import cKDTree
root=Path('public/data')
out=root/'outline';out.mkdir(exist_ok=True)
groups=collections.defaultdict(list);counts=collections.Counter()
border=s.Polygon(json.loads((root/'border.json').read_text()))
s.prepare(border)
coverage=set(json.loads((root/'coverage.json').read_text()))
for file in sorted(Path('raw/footprints').glob('*.gz')):
 for i,line in enumerate(gzip.open(file)):
  row=json.loads(line);counts['raw']+=1
  score=row['properties'].get('confidence')
  if score is not None and 0<=score<.82:continue
  if row['geometry']['type']!='Polygon':continue
  pts=[(round((x-35.485)*92500,1),round((33.624-y)*110920,1)) for x,y in row['geometry']['coordinates'][0][:-1]]
  if not 3<=len(pts)<=40:continue
  x=sum(v[0] for v in pts)/len(pts);z=sum(v[1] for v in pts)/len(pts)
  a,b=math.floor(x/512),math.floor(z/512)
  if f'{a//4}_{b//4}' not in coverage:continue
  # Negative identifiers encode source quadkey and line number.
  groups[a//4,b//4].append([-(int(file.stem)*1000000+i+1),pts,x,z,a,b,score if score!=None else -1])
 print(file.name,counts['raw'],flush=True)
@functools.lru_cache(maxsize=60)
def load(i,j):
 name=f'{i}_{j}'
 if name not in coverage:return {}
 data=json.load(gzip.open(root/'tiles'/(name+'.gz')));del data['h']
 return data
manifest=[];cover=np.zeros((3400,2500),np.float32)
for group,rows in sorted(groups.items()):
 I,J=group
 shapes=np.array([s.Polygon(r[1]) for r in rows])
 area=s.area(shapes)
 cent=np.array([r[2:4] for r in rows])
 scores=np.array([r[-1] for r in rows])
 neighbors=cKDTree(cent).query_ball_point(cent,105,return_length=True)
 # Older releases lack confidence. Require a settlement cluster and compact
 # geometry in those areas. Ignore isolated unscored detections.
 keep=(area>33)&(area<1500)&s.is_valid(shapes)&(s.length(shapes)**2<32*area)&s.contains_xy(border,cent[:,0],cent[:,1])&((scores>=.82)|((neighbors>=5)&(area>50)))
 if not keep.any():continue
 buildings=[];roads=[];widths=[]
 for i in range(I*4-1,I*4+5):
  for j in range(J*4-1,J*4+5):
   rr,bb,_=load(i//4,j//4).get(f'{i},{j}',[[],[],[]])
   buildings.extend(s.Polygon(p) for _,_,p,_ in bb if len(p)>=3)
   roads.extend([[r[:2],r[2:4]] for r in rr]);widths.extend(r[4] for r in rr)
 if buildings:
  hit,_=s.STRtree(buildings).query(shapes,predicate='dwithin',distance=3.0)
  keep[hit]=False
 if roads and keep.any():
  lines=s.linestrings(roads);active=np.flatnonzero(keep)
  hit,way=s.STRtree(lines).query(shapes[active],predicate='dwithin',distance=10.)
  gap=s.distance(shapes[active[hit]],lines[way])
  keep[active[hit[gap<np.array(widths)[way]/2+1.6]]]=False
 if not keep.any():continue
 layer=collections.defaultdict(list)
 overlaps=s.STRtree(shapes)
 for k in np.flatnonzero(keep):
  if not keep[k]:continue
  dup=overlaps.query(shapes[k],predicate='intersects')
  keep[dup]=False
  key,pts,x,z,a,b,score=rows[k]
  layer[f'{a},{b}'].append([key,0,pts,1,round(score,3)])
  counts['accepted']+=1;counts['scored' if score>=0 else 'cluster_screened']+=1
  cover[int(z//64)+2100,int(x//64)+750]+=area[k]/4096
 if layer:
  name=f'{I}_{J}';manifest.append(name)
  (out/(name+'.gz')).write_bytes(gzip.compress(json.dumps(layer,separators=(',',':')).encode(),3,mtime=0))
from scipy.ndimage import gaussian_filter
cover=gaussian_filter(cover,1.9)
r,c=np.where(cover>.005)
density={str(int((y-2100)*4096+x-750)):round(100*float(cover[y,x])) for y,x in zip(r,c)}
(root/'outline.json.gz').write_bytes(gzip.compress(json.dumps(dict(manifest=manifest,density=density),separators=(',',':')).encode(),mtime=0))
counts['groups']=len(manifest)
Path('reports/footprints.json').write_text(json.dumps(counts,indent=2))
print(counts)
