from PIL import Image
import numpy as np,subprocess,hashlib,urllib.parse,json
from pathlib import Path
out={}
for city,name in [('Beirut','Streets_of_Beirut,_Lebanon.jpg'),('Tripoli','Historical_districts,_streets_of_Tripoli,_Lebanon.jpg'),('Mosque','The_Mohammad_Al-Amin_Mosque_1.jpg')]:
 h=hashlib.md5(name.encode()).hexdigest()
 url='https://upload.wikimedia.org/wikipedia/commons/'+h[0]+'/'+h[:2]+'/'+urllib.parse.quote(name)
 path=Path('raw/'+city+'.jpg')
 if not path.exists(): subprocess.run(['curl.exe','-fLsS','--retry','2',url,'-o',str(path)],check=True)
 im=np.asarray(Image.open(path),dtype=np.int16)
 H,W=im.shape[:2]
 def palette(region):
  pixels=region.reshape((-1,3))
  pixels=pixels[(pixels[:,0]>=pixels[:,2])&(pixels[:,0]-pixels[:,2]<75)&(pixels[:,0]>60)&(pixels[:,0]<235)]
  return np.percentile(pixels,[30,60,85],axis=0).astype(int).tolist()
 out[city]=dict(url=url,wall=palette(np.concatenate((im[H//4:2*H//3,:W//4],im[H//4:2*H//3,-(W//4):]),axis=1)),road=palette(im[H*9//10:,W//3:2*W//3]))
 print(city,out[city])
Path('reports/streets.json').write_text(json.dumps(out,indent=2))
