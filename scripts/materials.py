"""Fetch original CC0 1K maps and verify hashes from Poly Haven."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess,json,hashlib
out=Path('public/materials')
out.mkdir(exist_ok=True)
def get(url):return subprocess.check_output(['curl.exe','-fsSL','--retry','2','--max-time','45',url])
def asset(name):
 d=json.loads(get('https://api.polyhaven.com/files/'+name))
 info=json.loads(get('https://api.polyhaven.com/info/'+name))
 result=dict(asset=name,authors=info['authors'],maps={})
 for channel in ['Diffuse','nor_gl','arm']:
  f=d[channel]['1k']['jpg']
  path=out/(name+'_'+channel+'.jpg')
  if not path.exists() or hashlib.md5(path.read_bytes()).hexdigest()!=f['md5']:
   b=get(f['url'])
   assert hashlib.md5(b).hexdigest()==f['md5']
   path.write_bytes(b)
  result['maps'][channel]=dict(url=f['url'],md5=f['md5'])
 print(name,info.get('authors'),flush=True)
 return result
with ThreadPoolExecutor(5) as pool:
 results=list(pool.map(asset,['asphalt_02','clay_roof_tiles','large_sandstone_blocks','rock_face','plastered_wall','aerial_grass_rock','brushed_concrete']))
Path('reports/pbr.json').write_text(json.dumps(results,indent=2))
