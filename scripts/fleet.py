"""Adapt the CC0 Quaternius GLB conversions to local vehicle and pedestrian axes."""
from pathlib import Path
import numpy as np,struct,json,gzip,hashlib,urllib.request
out={}
source={}
for n in ['sports_car','normal_car1','suv','normal_car2','sports_car2','male_shirt','female_casual','male_casual']:
 human='male' in n
 pack='animatedwomen' if 'female' in n else 'animatedmen' if human else 'cars'
 url=f'https://raw.githubusercontent.com/Papyszoo/CC0-Public-Domain-Models/main/packs/quaternius-{pack}/models/{n}/{n}.glb'
 file=Path('raw/models')/(n+'.glb')
 file.parent.mkdir(exist_ok=True,parents=True)
 if not file.exists():urllib.request.urlretrieve(url,file)
 b=file.read_bytes()
 source[n]=dict(url=url,sha256=hashlib.sha256(b).hexdigest(),license='CC0',creator='Quaternius')
 length=struct.unpack('<I',b[12:16])[0]
 g=json.loads(b[20:20+length]);data=b[28+length:]
 def arr(k):
  a=g['accessors'][k];q=g['bufferViews'][a['bufferView']]
  return np.frombuffer(data,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],offset=q.get('byteOffset',0),count=a['count']*{'SCALAR':1,'VEC3':3}[a['type']]).reshape(a['count'],-1)
 parts=[]
 for m in g['meshes']:
  for p in m['primitives']:
   a=p['attributes']
   name=g['materials'][p['material']]['name']
   v=-arr(a['POSITION'])[:,[0,2,1]]
   if not human and 'Wheel' in m['name']:name='wheel'+name
   parts.append((name,v,arr(p['indices']).flatten()))
 allv=np.concatenate([v for _,v,_ in parts])
 H=allv[:,1].max()
 result=out[n]=[]
 for mat,v,ind in parts:
  if human:
   v*=1.76/H
   v[:,2]+=.04
  else:
   v[:,1]/=H
   v[:,0]/=np.abs(allv[:,0]).max()*2
   v[:,2]/=np.abs(allv[:,2]).max()*2
  result.append([mat,np.rint(v*10000).astype(int).flatten().tolist(),ind.tolist()])
Path('public/data/fleet.json.gz').write_bytes(gzip.compress(json.dumps(out,separators=(',',':')).encode(),mtime=0))
Path('reports/model-sources.json').write_text(json.dumps(source,indent=2))

