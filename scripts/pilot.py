import json,gzip,math,shapely as s
import numpy as np
roads=[];buildings=[]
for i in [-1,0]:
 for j in [-1,0]:
  for key,d in json.load(gzip.open(f'public/data/tiles/{i}_{j}.gz')).items():
   if key=='h':continue
   if max(map(abs,map(int,key.split(','))))>2:continue
   roads.extend(d[0])
   buildings.extend([s.Polygon(p) for _,_,p,_ in d[1] if len(p)>=3])
tree=s.STRtree(buildings)
lines=s.MultiLineString([[r[:2],r[2:4]] for r in roads if r[4]>=6])
near=s.STRtree(lines.geoms)
ranking=[]
for a,b,c,d,w,u,v,id in roads:
 if w<7 or math.hypot(a,b)>1050:continue
 length=math.hypot(a-c,b-d)
 if length<6:continue
 for m in (-1,1):
  x,z=(a+c)/2,(b+d)/2
  angle=math.atan2((c-a)*m,(b-d)*m)
  ray=lambda t:s.Point(x+t*math.sin(angle),z-t*math.cos(angle))
  dist=next((k for k in range(5,120,5) if ray(k).distance(near.geometries[near.nearest(ray(k))])>3),120)
  if dist<45:continue
  total=len(tree.query(ray(20),predicate='dwithin',distance=53))
  cross=any(int(math.floor(h/512))!=int(math.floor(l/512)) for h,l in zip([x,z],ray(dist-5).coords[0]))
  ranking.append((dist-2*total+cross*45-math.hypot(a,b)*.025,x,z,angle,w,dist,total,u,v,id))
picked=[]
for r in sorted(ranking,reverse=True):
 if all(math.hypot(s[1]-r[1],s[2]-r[2])>85 for s in picked):
  print(r);picked.append(r)
 if len(picked)>=12:break
json.dump(picked,open('raw/options.json','w'))
