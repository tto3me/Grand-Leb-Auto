import csv,subprocess,hashlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
out=Path('raw/footprints');out.mkdir(exist_ok=True,parents=True)
def get(row):
 _,key,url,*_=row
 f=out/(key+'.gz')
 if not f.exists():
  subprocess.run(['curl.exe','-fsSL','--retry','3','--max-time','90',url,'-o',str(f)],check=True)
 return key+' '+hashlib.sha256(f.read_bytes()).hexdigest()
with ThreadPoolExecutor(5) as pool:
 hashes=list(pool.map(get,csv.reader(open('scripts/footprint-sources.csv'))))
Path('reports/footprints.sha256').write_text('\n'.join(hashes))
