"""Build textured LODs from the original CC0 Mint binary glTF assets."""
import json,struct,gzip,hashlib,io,urllib.request
from pathlib import Path
import meshoptimizer as mo,numpy as np
from PIL import Image
names=['red-sedan-car','1990s-luxury-sedan','silver-luxury-suv','silver-sedan-car','blue-sedan-car','white-taxi-sedan','police-suv','ambulance','man-in-casual-clothes','realistic-young-woman','realistic-old-man','realistic-woman','realistic-man','realistic-young-man','paramedic']
dest=Path('public/models');dest.mkdir(exist_ok=True)
report={}
for i,name in enumerate(names):
 f=Path('raw/models')/((name if name!='ambulance' else 'ambulance-van')+'.glb')
 f.parent.mkdir(exist_ok=True,parents=True)
 url='https://mint.gg/free-3d-models/'+name
 if not f.exists(): urllib.request.urlretrieve(url.replace('models/','models/download/'),f)
 b=f.read_bytes();L=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+L]);data=b[28+L:]
 def view(index):
  v=g['bufferViews'][index];return data[v.get('byteOffset',0):][:v['byteLength']]
 def arr(k):
  a=g['accessors'][k]
  return np.frombuffer(view(a['bufferView']),dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]).reshape(a['count'],-1)
 p=g['meshes'][0]['primitives'][0];a=p['attributes']
 v=arr(a['POSITION']).copy();N=arr(a['NORMAL']).copy();uv=arr(a['TEXCOORD_0'])
 idx=arr(p['indices']).flatten().astype('uint32')
 mn=v.min(0);mx=v.max(0)
 v-=(mn+mx)/2;v[:,1]+=(mx[1]-mn[1])/2
 v/=mx-mn if i<8 else (mx[1]-mn[1])/1.76
 v[:,[0,2]]*=-1;N[:,[0,2]]*=-1
 path=dest/str(i)
 for j,img in enumerate(g['images']):
  if j>0 and i>=3:continue
  t=Image.open(io.BytesIO(view(img['bufferView']))).convert('RGB')
  size=1024 if i<3 and j==0 else 512
  t.thumbnail((size,size),Image.Resampling.LANCZOS)
  t.save(str(path)+'-'+str(j)+'.webp',quality=89)
 out=bytearray()
 counts=[]
 for target in [21000 if i<3 else 8500,1650]:
  simp=np.empty_like(idx)
  k=mo.simplify(simp,idx,v,target_index_count=target*3,target_error=.06,options=16) if target*3<len(idx) else len(idx)
  used,inv=np.unique(simp[:k] if target*3<len(idx) else idx,return_inverse=True)
  out+=struct.pack('<II',len(used),k)
  out+=np.hstack([v[used],N[used],uv[used]]).astype('<f4').tobytes()+inv.astype('<u2').tobytes()
  counts.append(k//3)
 (dest/f'{i}.bin.gz').write_bytes(gzip.compress(out,compresslevel=4,mtime=0))
 report[name]=dict(source=url,license='CC0',sha256=hashlib.sha256(b).hexdigest(),triangles=counts,original=len(idx)//3)
 print(name,counts)
Path('reports/model-sources.json').write_text(json.dumps(report,indent=2))
