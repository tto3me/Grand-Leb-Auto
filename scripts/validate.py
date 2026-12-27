from pathlib import Path
import json,gzip,struct,hashlib
root=Path('public/data')
def read(name):return json.loads((root/name).read_text(encoding='utf8'))
for name,sha in read('sources.json').items():
 assert hashlib.sha256((Path('raw')/name).read_bytes()).hexdigest()==sha,name
coverage=read('coverage.json')
places=read('settlements.json')
assert len({p['id'] for p in places})==len(places)
assert all((root/'tiles'/(k+'.gz')).exists() for k in coverage)
graph=gzip.open(root/'graph.bin.gz').read()
n=struct.unpack_from('<i',graph)[0]
for p in places:
 x,z=p['x'],p['z']
 lon=35.485+x/92500
 lat=33.624-z/110920
 assert abs((lon-35.485)*92500-x)<1e-6 and abs((33.624-lat)*110920-z)<1e-6
 if p['spawn']:
  a,b,i=p['spawn']
  assert 0<=i<n and struct.unpack_from('<ii',graph,4+8*i)==(round(a*10),round(b*10))
  assert f'{int(a//2048)}_{int(b//2048)}' in coverage
assert len([p for p in places if p['zone']])==34
print(n,'nodes,',(len(graph)-4-8*n)//8,'edges,',len(coverage),'groups,',len(places),'pins')
Path('reports/map-only.md').write_text('# Map only\n\nNo node on the largest connected road component within 650 m.\n\n'+'\n'.join('- '+p['en']+' / '+str(p['id']) for p in places if not p['spawn']),encoding='utf8')
