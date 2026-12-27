"""Reproject Sentinel-2 L2A true colour overviews into the game's local grid."""
import numpy as np, tifffile, subprocess, concurrent.futures, pyproj, json, hashlib
from pathlib import Path
from PIL import Image
def fetch(key):
 zone='37' if key.startswith('B') else '36'
 date='20241026'
 name='S2B'+ '_' +zone+'S'+key+'_'+date+'_0_L2A'
 url='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/'+zone+'/S/'+key+'/2024/'+str(int(date[4:6]))+'/'+name+'/TCI.tif'
 path=Path('raw/'+name+'.tif')
 if not path.exists():
  def part(n):return subprocess.check_output(['curl.exe','--retry','3','-fsSL','-r','0-'+str(n-1),url])
  import io
  with tifffile.TiffFile(io.BytesIO(part(65536))) as f:n=min(f.pages[1].dataoffsets)
  b=part(n)
  assert len(b)>=n,(key,len(b),n)
  path.write_bytes(b[:n])
 with tifffile.TiffFile(path) as f:
  x,y,_=f.geotiff_metadata['ModelTiepoint'][3:]
  im=f.pages[2].asarray()
 print(key,x,y,im.shape,flush=True)
 return (x,y,im,dict(url=url,sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
with concurrent.futures.ThreadPoolExecutor(4) as exe:tiles=list(exe.map(fetch,['BS','BT','BU','XB','XC','YB','YC','YD']))
proj=pyproj.Transformer.from_crs(4326,32636,always_xy=True)
east=pyproj.Transformer.from_crs(4326,32637,always_xy=True)
out=np.zeros((5000,4000,3),np.uint8)
for row in range(0,5000,100):
 r,c=np.mgrid[row:row+100,0:4000]
 coords=[35.485+((c+.5)*40-48000)/92500,33.624-((r+.5)*40-128000)/110920]
 westxy=proj.transform(*coords);eastxy=east.transform(*coords)
 for a,b,im,info in tiles:
  x,y=eastxy if '/37/' in info['url'] else westxy
  u,v=np.floor((x-a)/40).astype(int),np.floor((b-y)/40).astype(int)
  mask=(u>=0)&(v>=0)&(u<2745)&(v<2745)
  pixels=im[v[mask],u[mask]]
  out[row:row+100][mask]=np.where(pixels.max(1)[:,None]>0,pixels,out[row:row+100][mask])
from PIL import ImageDraw
mask=Image.new('1',(4000,5000))
ImageDraw.Draw(mask).polygon([((x+48000)/40,(z+128000)/40) for x,z in json.loads(Path('public/data/border.json').read_text())],fill=1)
empty=(out.max(2)==0)&np.array(mask)
print('blank mainland pixels',empty.sum())
assert empty.sum()<100
Image.fromarray(out).save('public/data/satellite.jpg',quality=90)
Path('reports/satellite.json').write_text(json.dumps([t[3] for t in tiles],indent=2))
