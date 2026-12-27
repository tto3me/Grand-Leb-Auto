"""Download verified CC0 skies and scalar height maps from Poly Haven."""
import hashlib,json,subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
out=Path('public/effects')
out.mkdir(exist_ok=True)
def get(url):return subprocess.check_output(['curl.exe','-fsSL','--retry','2','--max-time','60',url])
def fetch(key):
 sky=key.endswith('puresky')
 info=json.loads(get('https://api.polyhaven.com/info/'+key))
 files=json.loads(get('https://api.polyhaven.com/files/'+key))
 item=files['hdri']['2k']['hdr'] if sky else files['Displacement']['1k']['jpg']
 path=out/(key+('.hdr' if sky else '.jpg'))
 data=path.read_bytes() if path.exists() else get(item['url'])
 assert hashlib.md5(data).hexdigest()==item['md5']
 path.write_bytes(data)
 print(key,len(data),info['authors'],flush=True)
 return dict(asset=key,authors=info['authors'],url=item['url'],md5=item['md5'])
with ThreadPoolExecutor(5) as pool:
 items=list(pool.map(fetch,['qwantani_'+t+'_puresky' for t in ['afternoon','sunset','dusk_1']]+['rock_face','asphalt_02','large_sandstone_blocks']))
Path('reports/effects.json').write_text(json.dumps(items,indent=2))
