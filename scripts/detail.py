"""Read only intersecting 10 m tiles from Sentinel COGs. One-pixel halo for filtering."""
from pathlib import Path
import numpy as np,shapely as s,pyproj,tifffile,subprocess,hashlib,json
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
root=Path('raw/ten');root.mkdir(exist_ok=True)
geo=s.Polygon(json.loads(Path('public/data/border.json').read_text()))
entries=json.loads(Path('reports/satellite.json').read_text())
meta=[]
for d in entries:
 url=d['url'];name=url.split('/')[-2]
 f=tifffile.TiffFile('raw/'+name+'.tif')
 a,b,_=f.geotiff_metadata['ModelTiepoint'][3:]
 meta.append((url,a,b,f.pages[0],name[4:6]))
proj={k:pyproj.Transformer.from_crs(4326,32600+int(k),always_xy=True) for k in ('36','37')}
chunks=[(x,z) for x in range(-10,22) for z in range(-25,15) if geo.intersects(s.box(x*5120-1100,z*5120-1100,x*5120+6220,z*5120+6220))]
def inputs(x,z,step=1):
 j,i=np.mgrid[-1:513:step,-1:513:step]
 lon=35.485+(x*5120+(i+.5)*10)/92500;lat=33.624-(z*5120+(j+.5)*10)/110920
 result=np.full(i.shape,-1,np.int32)
 u=np.zeros_like(result);v=np.zeros_like(result)
 for zone in ['37','36']:
  e,n=proj[zone].transform(lon,lat)
  for k,(_,a,b,p,key) in enumerate(meta):
   if zone!=key:continue
   col=np.floor((e-a)/10).astype(int);row=np.floor((b-n)/10).astype(int)
   valid=(col>=0)&(col<10980)&(row>=0)&(row<10980)
   result[valid]=k*1000+(row[valid]//1024)*11+col[valid]//1024
   u[valid]=col[valid]%1024;v[valid]=row[valid]%1024
 return result,u,v
def download(index):
 k,t=divmod(index,1000);url,a,b,p,zone=meta[k]
 path=root/str(index);a=p.dataoffsets[t];b=a+p.databytecounts[t]
 if not path.exists():
  raw=subprocess.check_output(['curl.exe','--retry','3','-fsSL','--max-time','90','-r',f'{a}-{b-1}',url])
  assert len(raw)==b-a
  path.write_bytes(raw)
 return hashlib.sha256(path.read_bytes()).hexdigest()
@lru_cache(28)
def read(index):
 k,t=divmod(index,1000)
 return meta[k][3].decode((root/str(index)).read_bytes(),t)[0][0]
indices=set(int(id) for x,z in chunks for id in np.unique(inputs(x,z,16)[0]) if id>=0)
print(len(chunks),len(indices),flush=True)
with ThreadPoolExecutor(5) as pool:
 hashes=dict(zip(sorted(indices),pool.map(download,sorted(indices))))
print('source blocks downloaded',flush=True)
dest=Path('public/detail');dest.mkdir(exist_ok=True)
for x,z in chunks:
 result,u,v=inputs(x,z)
 out=np.zeros((*u.shape,3),np.uint8)
 for id in np.unique(result):
  if id<0:continue
  if id not in hashes:hashes[int(id)]=download(int(id))
  mask=result==id
  out[mask]=read(int(id))[v[mask],u[mask]]
 Image.fromarray(out).save(dest/f'{x}_{z}.jpg',quality=87)
Path('public/data/detail.json').write_text(json.dumps([f'{x}_{z}' for x,z in chunks]))
Path('reports/detail-checksums.json').write_text(json.dumps(hashes))
print('saved',len(chunks))
