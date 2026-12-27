"""Generate optional Chouf road profiles, landmark anchors and two reproducible drives."""
import json,gzip,math,heapq,collections
import shapely as s,numpy as np
from pathlib import Path
from scipy.ndimage import map_coordinates
root=Path('public/data')
tags=json.load(gzip.open(root/'attributes.json.gz'))
roads={};buildings={};terrain={};points={}
for i in range(-4,1):
 for j in range(-2,1):
  data=json.load(gzip.open(root/f'tiles/{i}_{j}.gz'))
  terrain[i,j]=np.array(data.pop('h')).reshape((129,129))*.1
  for rr,bb,_ in data.values():
   for a,b,c,d,w,u,v,id in rr:
    roads[u,v]=(w,id)
    points[u]=(a,b);points[v]=(c,d)
   for id,h,pts,_ in bb:
    if len(pts)>2:buildings[id]=s.Polygon(pts).buffer(0)
tree=s.STRtree(list(buildings.values()))
ids=list(buildings)
adj=collections.defaultdict(list)
for (u,v),(w,id) in roads.items():
 t=tags[str(id)]
 cost=math.dist(points[u],points[v])*{4:5,5:4,6:1.16,7:1.08}.get(w,1)
 adj[u].append((cost,v))
 if t.get('oneway') not in ['yes','true','1','-1'] and t.get('junction')!='roundabout' and t['highway']!='motorway':
  adj[v].append((cost,u))
def route(start,end):
 q=[(0,start)]
 prev={};cost={start:0}
 while q:
  g,u=heapq.heappop(q)
  if u==end:break
  if g!=cost[u]:continue
  for price,v in adj[u]:
   if g+price<cost.get(v,1e15):
    cost[v]=g+price;prev[v]=u;heapq.heappush(q,(cost[v],v))
 path=[end]
 while path[-1]!=start:path.append(prev[path[-1]])
 return path[::-1]
barja=route(5432,348013)
coast=route(348013,812585)
while len(barja)>1 and len(coast)>1 and barja[-2]==coast[1]:barja.pop();coast.pop(0)
paths={}
for name,nodes in [('Jiyeh',barja[:-1]+coast),('Mazboud',route(5432,2047232))]:
 path=[points[n] for n in nodes];line=s.LineString(path)
 print(name,len(path),round(line.length),path[:3],line.distance(s.Point(points[348013])))
 print('walls',[(ids[k],round(line.distance(tree.geometries[k]),2),round(line.project(tree.geometries[k].centroid))) for k in tree.query(line,predicate='dwithin',distance=1.6)])
 for i in range(1,len(path)-1):
  p=np.subtract(path[i],path[i-1]);q=np.subtract(path[i+1],path[i])
  ang=math.degrees(math.acos(np.clip(p@q/np.linalg.norm(p)/np.linalg.norm(q),-1,1)))
  if ang>92:print('tight',i,round(ang),path[i])
 paths[name]=path
(root/'drives.json').write_text(json.dumps(paths,separators=(',',':')))
print('ways',len(roads))
# Fit the road elevation profile to smoothed DEM heights. Use shared node IDs
# to keep junctions together and suppress short, implausibly steep ramps.
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import spsolve
keys=list(points)
idx={key:i for i,key in enumerate(keys)}
xy=np.array(list(points.values()))
elev=np.zeros(len(keys))
for (i,j),h in terrain.items():
 hit=((xy//2048)==[i,j]).all(1)
 elev[hit]=map_coordinates(h,((xy[hit]-[i*2048,j*2048])/16).T[::-1],order=1)
a,b=np.array([(idx[u],idx[v]) for u,v in roads]).T
length=np.maximum(.5,np.linalg.norm(xy[a]-xy[b],axis=1))
edges=np.arange(len(a))
D=coo_matrix((np.r_[1/length,-1/length],(np.r_[edges,edges],np.r_[a,b])),shape=(len(edges),len(keys))).tocsr()
scale=np.maximum(3,(np.bincount(a,length,minlength=len(keys))+np.bincount(b,length,minlength=len(keys)))/2)
M=diags(scale)
lap=D.T@diags(length)@D
fit=M+12**4*lap@diags(1/scale)@lap
h=spsolve(fit,scale*elev)
for _ in range(3):
 grade=D@h
 penalty=diags(np.where(abs(grade)>.15,1800*length,0))
 h=spsolve(fit+D.T@penalty@D,scale*elev+D.T@penalty@np.clip(grade,-.15,.15))
profile={k:round(z,2) for k,z in zip(keys,h)}
width={};unpaved=[]
for w,id in roads.values():
 tag=tags[str(id)]
 if 'width' in tag:
  try:
   value=float(tag['width'].replace('m','').strip())
   if 3<=value<=16:width[id]=value
  except ValueError:pass
 if tag.get('surface') in ('unpaved','dirt','ground','gravel','fine_gravel'):unpaved.append(id)
# Retain the original footprints in the source tiles. Trim only conflicting facades in the render overlay.
conflicts={}
for path in paths.values():
 line=s.LineString(path)
 corridor=line.buffer(2.15,quad_segs=3)
 for k in tree.query(line,predicate='dwithin',distance=2.15):
  bid=ids[k]
  p=s.Polygon(conflicts[bid]) if bid in conflicts else tree.geometries[k]
  cut=p.difference(corridor)
  if cut.is_empty:continue
  part=max(s.get_parts(cut),key=lambda p:p.area).simplify(.05)
  conflicts[bid]=np.round(np.array(part.exterior.coords)[:-1],3).tolist()
from scipy.spatial import cKDTree
ptree=cKDTree(xy)
landmarks=[]
for id,en,ar in [(735162409,'Municipality of Mazboud','بلدية مزبود'),(735162419,'Mazboud Mosque','مسجد مزبود'),(738927145,'Chehim Market Mosque','جامع السوق شحيم'),(12700460665,'Chehim Roman Temple','معبد شحيم الروماني')]:
 x,z=buildings[id].centroid.coords[0] if id in buildings else ((35.4797113-35.485)*92500,(33.624-33.6379108)*110920)
 _,k=ptree.query([x,z])
 landmarks.append(dict(id=id,en=en,ar=ar,alt=en+' '+ar+' landmark',kind='landmark',zone='',x=x,z=z,spawn=[*xy[k],keys[k]]))
import osmium as o
f='raw/lb.osm.pbf'
ruins=[e.id for e in o.FileProcessor(f,o.osm.WAY).with_filter(o.filter.TagFilter(('building','ruins'))) if e.id in buildings]
site=next([ [round((n.lon-35.485)*92500,1),round((33.624-n.lat)*110920,1)] for n in e.nodes] for e in o.FileProcessor(f).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.IdFilter([1066251191])))
assert {1203475475,1203475476}<=set(ruins)
out=dict(ruins=ruins,site=site,heights=profile,width=width,dirt=sorted(set(unpaved)),facades=conflicts,landmarks=landmarks)
(root/'chouf.json.gz').write_bytes(gzip.compress(json.dumps(out,separators=(',',':')).encode(),mtime=0))
print(len(profile),len(conflicts),len(width),len(set(unpaved)),len(landmarks))
