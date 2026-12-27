from pathlib import Path
import subprocess,json,collections,gzip,hashlib
import numpy as np,shapely as s
from concurrent.futures import ThreadPoolExecutor
root=Path('public/data')
folder=Path('raw/urban');folder.mkdir(exist_ok=True)
urls='https://services3.arcgis.com/tuNLpt6Wfhd22qmO/arcgis/rest/services/'
def download(name,id,fields):
 url=urls+name+'/FeatureServer/'+str(id)+'/query?f=json&where=1%3D1&'
 def get(q):return json.loads(subprocess.check_output(['curl.exe','-fsSL','--retry','3','--max-time','90',url+q]))
 count=get('returnCountOnly=true')['count']
 def page(i):
  path=folder/f'{name}-{id}-{i}.json'
  if not path.exists():
   d=get(f'outFields=OBJECTID,{fields}&orderByFields=OBJECTID&resultOffset={i}&resultRecordCount=1500&outSR=4326&geometryPrecision=7')
   assert 'features' in d,str(d)[:300]
   path.write_text(json.dumps(d['features'],separators=(',',':')))
  return json.loads(path.read_bytes())
 with ThreadPoolExecutor(4) as pool:
  rows=[r for group in pool.map(page,range(0,count,1500)) for r in group]
 assert len({r['attributes']['OBJECTID'] for r in rows})==count
 print(name,id,count,flush=True)
 return rows
def xy(seq):return [((x-35.485)*92500,(33.624-z)*110920) for x,z,*_ in seq]
if __name__=='__main__':
 central=download('BaseMap_BBED2024',8,'NoofFloor,TypicalFloorHeight,Ground_Floor_Height')
 outer=download('GreaterBeirut_Basemap',0,'NoofFloor,ActualNoofFloor')
 edges=download('BaseMap_BBED2024',2,'OBJECTID')
 buildings={};roads={}
 for i in range(-3,9):
  for j in range(-19,-5):
   for name in ['tiles','outline']:
    path=root/f'{name}/{i}_{j}.gz'
    if not path.exists():continue
    tile=json.load(gzip.open(path))
    for k,data in tile.items():
     if k=='h':continue
     if name=='tiles' and -3<=i<=3 and -17<=j<=-12:
      for r in data[0]:roads[tuple(r[5:8])]=r
     for id,h,p,*_ in (data[1] if name=='tiles' else data):
      if len(p)<3:continue
      shape=s.Polygon(p)
      if shape.is_valid and shape.area>12:buildings[id]=shape
 index=s.STRtree(list(buildings.values()));keys=list(buildings)
 result={};matched={}
 for layer,records in enumerate([central,outer]):
  candidates=[]
  for row in records:
   a=row['attributes'];n=a.get('NoofFloor') or 0
   if n<=0:n=a.get('ActualNoofFloor') or 0
   if not 1<=n<=65 or not row.get('geometry'):continue
   rings=row['geometry']['rings']
   if not rings or len(rings[0])<4:continue
   poly=s.Polygon(xy(rings[0]))
   if not poly.is_valid or poly.area<14:continue
   hits=[]
   for ix in index.query(poly):
    id=keys[ix];other=buildings[id]
    if abs(poly.area-other.area)>max(poly.area,other.area)*.48:continue
    overlap=poly.intersection(other).area
    iou=overlap/(poly.area+other.area-overlap)
    if iou>.32:hits.append((iou,id))
   hits.sort(reverse=True)
   if not hits or hits[0][0]<.56 or (len(hits)>1 and hits[0][0]-hits[1][0]<.24):continue
   iou,id=hits[0]
   floor=a.get('TypicalFloorHeight') or 0;ground=a.get('Ground_Floor_Height') or 0
   height=round((n-1)*floor+ground,2) if 2.2<=floor<=6 and 2.2<=ground<=8 else 0
   candidates.append((iou,id,[n,height,layer,a['OBJECTID']]))
  for score,id,value in sorted(candidates,reverse=True):
   if id not in result:result[id]=value
  print('matched',layer,len(result),flush=True)
 lines=[]
 for row in edges:
  if row.get('geometry'):
   for path in row['geometry']['paths']:
    if len(path)>1:lines.append(s.LineString(xy(path)))
 edgesTree=s.STRtree(lines)
 widths={}
 for r in roads.values():
  x,z,a,b,w,u,v,id=r;length=np.hypot(a-x,b-z)
  if length<5:continue
  nx=(z-b)/length;nz=(a-x)/length
  samples=[]
  for t in [.3,.7]:
   cx=x+t*(a-x);cz=z+t*(b-z)
   chord=s.LineString([(cx-10*nx,cz-10*nz),(cx+10*nx,cz+10*nz)])
   offsets=[]
   for ix in edgesTree.query(chord,predicate='intersects'):
    for p in s.get_parts(chord.intersection(lines[ix])):
     if p.geom_type=='Point':offsets.append((p.x-cx)*nx+(p.y-cz)*nz)
   near=min([o for o in offsets if o>0],default=100)
   far=min([-o for o in offsets if o<0],default=100)
   if min(near,far)>1.3 and abs(near-far)<2.1 and 3.2<=near+far<=min(13,w*1.65):samples.append(near+far)
  if len(samples)==2 and abs(samples[0]-samples[1])<1.6:
   widths[f'{u}/{v}/{id}']=round(sum(samples)/2,1)
 report=dict(buildings=len(result),floorHeights=sum(v[1]>0 for v in result.values()),widths=len(widths),sources=collections.Counter(v[2] for v in result.values()),files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in folder.glob('*.json')})
 print({k:v for k,v in report.items() if k!='files'})
 Path('reports/floors.json').write_text(json.dumps(report,indent=2))
 Path('public/data/floors.json.gz').write_bytes(gzip.compress(json.dumps(dict(floors=result,widths=widths),separators=(',',':')).encode(),4,mtime=0))
