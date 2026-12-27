import numpy as np, shapely as s, osmium as o, json,gzip,math,tifffile,hashlib
from collections import defaultdict
from pathlib import Path
from scipy.ndimage import gaussian_filter,map_coordinates
out=Path('public/data')
(out/'tiles').mkdir(exist_ok=True,parents=True)
def dump(path,obj):
 b=json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode()
 (out/path).write_bytes(gzip.compress(b,3,mtime=0) if path.endswith('.gz') else b)
dump('sources.json',{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in Path('raw').glob('*') if p.name in ('lb.osm.pbf','LB.zip','33_00_E035.tif','33_00_E036.tif','34_00_E035.tif','34_00_E036.tif')})
def xy(lon,lat):return (round((lon-35.485)*92500,1),round((33.624-lat)*110920,1))
border=s.from_geojson(Path('raw/border.json').read_text())
s.prepare(border)
dump('border.json',[xy(*p) for p in border.simplify(.00012).exterior.coords])
dem=np.block([[tifffile.imread(f'raw/{y}_00_E0{x}.tif') for x in (35,36)] for y in (34,33)])
dem=gaussian_filter(dem,.95)
def heights(x,z):
 return map_coordinates(dem,[(35-33.624+z/110920)*3600,(.485+x/92500)*3600],order=1)
z,x=np.mgrid[-128000:72001:80,-48000:112001:80]
(out/'relief.bin.gz').write_bytes(gzip.compress(heights(x,z).round().astype('<i2').tobytes(),3,mtime=0))
del x,z
tiles=defaultdict(lambda:[[],[],[]])
graph={}; edges=[]; major=[]; tags={}
widths=dict(motorway=11,trunk=10,primary=9,secondary=8,tertiary=7,residential=6,unclassified=6,living_street=5,service=4)
def num(x,d):
 try:return float(x)
 except:return d
for w in o.FileProcessor("raw/lb.osm.pbf").with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)):
 t=w.tags; road=t.get('highway','').removesuffix('_link')
 land=t.get('landuse') or t.get('natural')
 b='building' in t and w.is_closed()
 if road not in widths and not b and land not in ('wood','forest','orchard','farmland','water','scrub'):continue
 if len(w.nodes)<2:continue
 pts=[xy(n.lon,n.lat) for n in w.nodes]
 xx,zz=zip(*pts)
 if b:
  h=num(t.get('height'),num(t.get('building:levels'),2+w.id%4)*3.1)
  tiles[int(sum(xx)/len(xx)//512),int(sum(zz)/len(zz)//512)][1].append([w.id,min(100,max(3,round(h,1))),pts[:-1],int('height' not in t)])
  continue
 if road not in widths:
  if not w.is_closed() or max(xx)-min(xx)>9000 or max(zz)-min(zz)>9000:continue
  for i in range(int(min(xx)//512),int(max(xx)//512)+1):
   for j in range(int(min(zz)//512),int(max(zz)//512)+1):tiles[i,j][2].append([land,pts])
  continue
 if t.get('motor_vehicle',t.get('vehicle',t.get('access'))) in ('private','no','agricultural','forestry') or t.get('area')=='yes' or t.get('tunnel')=='yes':continue
 if t.get('service') in ('driveway','parking_aisle'):continue
 one=t.get('oneway','yes' if road=='motorway' or t.get('junction')=='roundabout' else 'no')
 refs=[n.ref for n in w.nodes]
 if one=='-1':refs.reverse();pts.reverse()
 width=widths[road]
 tags[w.id]={k:v for k,v in t if k in ('highway','width','surface','bridge','layer','name','name:ar','name:en','junction','lanes','oneway','maxspeed','access')}
 if width>=8:major.append([width,[[round(x),round(z)] for x,z in s.LineString(pts).simplify(28).coords]])
 valid=s.contains_xy(border,np.asarray(xx)/92500+35.485,33.624-np.asarray(zz)/110920)
 if one=='-1':valid=valid[::-1]
 for k,(a,c) in enumerate(zip(pts,pts[1:])):
  if not(valid[k] and valid[k+1]) or a==c:continue
  u,v=[graph.setdefault(refs[r],(len(graph),pts[r]))[0] for r in (k,k+1)]
  edges.append((u,v if one in ('yes','1','true','-1') else ~v))
  for i in range(math.floor((min(a[0],c[0])-8)/512),math.floor((max(a[0],c[0])+8)/512)+1):
   for j in range(math.floor((min(a[1],c[1])-8)/512),math.floor((max(a[1],c[1])+8)/512)+1):
    tiles[i,j][0].append([*a,*c,width,u,v,w.id])
print('extracted',len(graph),len(edges),len(tiles),flush=True)
dump('roads.json.gz',major)
dump('attributes.json.gz',tags)
nodes=np.array([p for i,p in graph.values()])
(out/'graph.bin.gz').write_bytes(gzip.compress(np.array([len(nodes)],'<i4').tobytes()+(nodes*10).round().astype('<i4').tobytes()+np.array(edges,'<i4').tobytes(),3,mtime=0))
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
u,v=np.array(edges).T
v=np.where(v<0,~v,v)
_,labels=connected_components(csr_matrix((np.ones(len(u)),(u,v)),shape=(len(nodes),)*2),directed=False)
idx=np.where(labels==np.bincount(labels).argmax())[0]
tree=cKDTree(nodes[idx])
np.savez('raw/spawns',nodes=nodes[idx],idx=idx)
groups=defaultdict(dict)
for (i,j),data in tiles.items():
 groups[i//4,j//4][f'{i},{j}']=data
for (i,j),data in groups.items():
 z,x=np.mgrid[j*2048:(j+1)*2048+1:16,i*2048:(i+1)*2048+1:16]
 data['h']=(heights(x,z)*10).round().astype(int).ravel().tolist()
 dump(f'tiles/{i}_{j}.gz',data)
dump('coverage.json',[f'{i}_{j}' for i,j in groups])
print('groups',len(groups))
