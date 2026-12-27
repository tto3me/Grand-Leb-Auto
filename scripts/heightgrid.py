"""Sample Microsoft 2023 Q4 building context over the Lebanese game grid."""
from pathlib import Path
import subprocess,sqlite3,json,hashlib,gzip
from concurrent.futures import ThreadPoolExecutor
import numpy as np,tifffile,pyproj,shapely as s
raw=Path('raw/height');raw.mkdir(exist_ok=True)
def get(url,path):
 if not path.exists():
  b=subprocess.check_output(['curl.exe','-fsSL','--retry','2','--max-time','90',url])
  path.write_bytes(b)
index=Path('raw/ms.gpkg')
get('https://opendata.aiforgood.ai/building-density/tile_index.gpkg',index)
c=sqlite3.connect(index)
p=pyproj.Transformer.from_crs(4326,3857,always_xy=True)
border=s.Polygon(list(zip(*p.transform(*s.from_geojson(Path('raw/border.json').read_text()).exterior.xy)))).buffer(600)
a,b,d,e=border.bounds
rows=[url for url,x,y,u,v in c.execute('select data_2023q4,minx,miny,maxx,maxy from rtree_tile_index_updated_geom join tile_index_updated on fid=id where maxx>? and minx<? and maxy>? and miny<?',(a,d,b,e)) if border.intersects(s.box(x,y,u,v))]
def sample(url):
 path=raw/url.split('/')[-1]
 get(url,path)
 with tifffile.TiffFile(path) as f:
  m=f.geotiff_metadata;xx,yy=m['ModelTiepoint'][3:5];dx,dy=m['ModelPixelScale'][:2]
  arr=f.asarray()
 lon,lat=p.transform([xx,xx+dx*256],[yy,yy-dy*256],direction='INVERSE')
 u,v=np.floor((np.array(lon)-35.485)*92500/64).astype(int)
 r,t=np.floor((33.624-np.array(lat))*110920/64).astype(int)
 j,i=np.mgrid[r:t+1,u:v+1]
 x,y=p.transform(35.485+(i+.5)*64/92500,33.624-(j+.5)*64/110920)
 ix=np.floor((x-xx)/dx).astype(int);iy=np.floor((yy-y)/dy).astype(int)
 mask=(ix>=0)&(ix<256)&(iy>=0)&(iy<256)
 density,height=arr[iy[mask],ix[mask]].T
 return (j[mask],i[mask],density,height,hashlib.sha256(path.read_bytes()).hexdigest())
grid=np.zeros((3200,2560,2),np.uint8)
hashes={}
with ThreadPoolExecutor(6) as pool:
 for url,(j,i,d,h,sha) in zip(rows,pool.map(sample,rows)):
  hashes[url]=sha
  ok=(j>=-2048)&(j<1152)&(i>=-768)&(i<1792)&(h>.022)&(h<.99)&(d>.015)
  grid[j[ok]+2048,i[ok]+768]=np.stack((np.rint(h[ok]*200),np.rint(d[ok]*100)),axis=1).astype('uint8')
Path('reports/height-sources.json').write_text(json.dumps(hashes,indent=2))
Path('public/data/heights.bin.gz').write_bytes(gzip.compress(grid.tobytes(),5,mtime=0))
print(len(rows),np.sum(grid[:,:,0]>0),np.percentile(grid[:,:,0][grid[:,:,0]>0],[10,50,90,99])/2)
