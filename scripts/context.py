from beirut import fetch
import shapely as s,collections,json,gzip,hashlib
from pathlib import Path
base=Path('public/data')
def read(k):return json.load(gzip.open(base/(k+'.gz')))
def save(k,d):(base/(k+'.gz')).write_bytes(gzip.compress(json.dumps(d,separators=(',',':')).encode(),4,mtime=0))
items={}
for a in range(-4,5):
 for b in range(-17,-10):
  key=f'{a}_{b}'
  if not (base/f'tiles/{key}.gz').exists():continue
  t=read('tiles/'+key)
  for k in t:
   if k=='h':continue
   for id,h,p,*_ in t[k][1]:
    if len(p)>=3:items[id]=s.Polygon(p)
tree=s.STRtree(list(items.values()));ids=list(items)
result=collections.defaultdict(dict)
for layer,fields in [(2,'Rootfop,Solar__Yes'),(0,'Gf,Gf_Com,Cons_Perio')]:
 byId=collections.defaultdict(list)
 for row in fetch(layer,fields):
  xy=row.get('geometry')
  if not xy:continue
  point=s.Point((xy['x']-35.485)*92500,(33.624-xy['y'])*110920)
  hit=tree.query(point,predicate='within')
  if len(hit)==1:byId[ids[hit[0]]].append(row['attributes'])
 for id,rows in byId.items():
  if len(rows)!=1:continue
  r=rows[0]
  if layer==2:
   if r['Solar__Yes'] in ['Yes','No']:result[id]['solar']=r['Solar__Yes']=='Yes'
  elif 'Commercial' in str(r['Gf']):result[id]['front']='retail'
  elif 'Parking' in str(r['Gf']):result[id]['front']='parking'
save('urban.json',result)
objs=json.loads(Path('raw/roadscape.json').read_text())
poly=s.Polygon(json.loads((base/'border.json').read_text()))
s.prepare(poly)
for k in list(objs):
 objs[k]=[r for r in objs[k] if s.contains_xy(poly,r[0],r[1])]
 if not objs[k]:del objs[k]
save('street.json',objs)
stats=dict(matched=len(result),fronts=collections.Counter(o.get('front','none') for o in result.values()),solar=collections.Counter(str(o.get('solar')) for o in result.values()),osm=collections.Counter(r[2] for v in objs.values() for r in v),hashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in Path('raw').glob('urban-*.json')})
print(stats)
Path('reports/contexts.json').write_text(json.dumps(stats,indent=2))
