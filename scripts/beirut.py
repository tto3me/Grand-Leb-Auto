from pathlib import Path
import subprocess,json,collections,hashlib
url='https://services3.arcgis.com/tuNLpt6Wfhd22qmO/arcgis/rest/services/BBED_Layers/FeatureServer/'
def fetch(layer,fields):
 rows=[]
 for offset in range(0,100000,5000):
  p=Path(f'raw/urban-{layer}-{offset}.json')
  if not p.exists():
   b=subprocess.check_output(['curl.exe','-fsSL','--retry','3','--max-time','45',url+str(layer)+'/query?where=1%3D1&outFields=OBJECTID_1,'+fields+'&outSR=4326&orderByFields=OBJECTID_1&resultOffset='+str(offset)+'&resultRecordCount=5000&f=json'])
   assert 'features' in json.loads(b),b[:200]
   p.write_bytes(b)
  d=json.loads(p.read_bytes())
  rows.extend(d['features'])
  if not d.get('exceededTransferLimit'):break
 for k in fields.split(','): print(k,len(rows),collections.Counter(r['attributes'][k] for r in rows).most_common(10),flush=True)
 return rows
if __name__=='__main__':
 fetch(2,'Rootfop,Solar__Yes')
 fetch(0,'Gf,Gf_Com,Cons_Perio')
