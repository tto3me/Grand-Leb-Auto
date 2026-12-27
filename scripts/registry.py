import numpy as np,json,zipfile,shapely as s
from scipy.spatial import cKDTree
from pathlib import Path
data=dict(np.load('raw/spawns.npz'))
tree=cKDTree(data['nodes'])
places=json.load(open('raw/p.json'))
places.extend([[6068979102,35.5045614,33.8966472,'square','Downtown Beirut','ساحة النجمة','Nejmeh Square وسط بيروت'],[2971855538,35.8393948,33.978802,'lift station','Mzaar','مزار','Mzaar']])
aliases={'Ayn El Mrayseh':'Ain el-Mreisseh','Forn el Chebbak':'Furn el-Chebbak','Laqlouq':'Laklouk','Sir Ed Danniyeh':'Sir el-Danniyeh','El Beddaoui':'Beddawi','Aakkar El Attiqa':'Akkar al-Atika','Rayaq':'Riyaq','Meshref':'Mechref','Es Saadiyat':'Saadiyat','Baaqline':'Baakline','Rashaya':'Rachaya','Saghbine':'West Beqaa','Joub Jannine':'West Beqaa','Tibnine':'Tebnine','Moukhtara':'Mokhtara','Al Daoura':'Dora','Broumana':'Broummana','Aamchit':'Amchit','Qabb Ilyas':'Qab Elias','Khalde':'Khaldeh','Sinn El Fil':'Sin el-Fil','Burj Hammoud':'Bourj Hammoud','Enfeh':'Anfeh','Deir Al Qamar':'Deir el-Qamar','Maasser El Shouf':'Maasser el-Chouf','Chtoura':'Chtaura','Naqura':'Naqoura'}
region={}
for r in zipfile.ZipFile('raw/LB.zip').read('LB.txt').decode().splitlines():
 i,en,_,alt,y,x,*_=r.split('\t')
 if i=='276592':places.append(['g'+i,float(x),float(y),'town','Bint Jbeil','بنت جبيل',alt])
 if i=='274454':places.append(['g'+i,float(x),float(y),'neighbourhood','Haret Naameh','حارة الناعمة',alt])
 if i in ['266329','274434','275987','277664']:
  places.append(['g'+i,float(x),float(y),'village',en,'',alt])
ids='6383368493 5037444068 6110726738 7367663872 6918958779 6383373626 6110746424 6918418412 268981980 5764388273 6110740820 290253814 6221784178 6110735764 g274434 7644450812 6222603409 ? 6110718459 615473456 6383371971 6985824039 6110740965 6918958778 5944634633 6221743646 6921712759 g277664 g266329 6918958777 g275987 6918418411 6918919413 5944639563 6632309116'.split()
rows=Path('scripts/register.txt').read_text(encoding='utf8').strip().splitlines()
assert len(rows)==len(ids)
for i,row in zip(ids,rows):
 en,ar,status=map(str.strip,row.split('|')[1:4])
 region[i]=(en,ar,status)
names={'4799206602':'Saida / Sidon','803018184':'Tyre / Sour','4746570478':'Byblos / Jbeil','2337736413':'Bcharre / Bsharri'}
border=s.from_geojson(Path('raw/border.json').read_text())
s.prepare(border)
out=[]
for i,x,y,kind,en,ar,alt in places:
 if not s.contains_xy(border,x,y):continue
 key=str(i)
 title,arabic,zone=region.get(key,(names.get(key,en),ar,''))
 px,pz=round((x-35.485)*92500,1),round((33.624-y)*110920,1)
 d,k=tree.query([px,pz])
 spawn=[*data['nodes'][k],int(data['idx'][k])] if d<650 else None
 out.append(dict(id=i,x=px,z=pz,en=title.split(' / ')[0] or ar,ar=arabic,kind=kind,zone=zone,alt=' '.join([title,en,alt,ar,aliases.get(en,''),'Iklim al-Kharroub Iqlim al-Kharoub إقليم الخروب' if zone else '']),spawn=spawn))
out.sort(key=lambda p:0 if p['en']=='Chehim' else 1 if p['kind']=='city' else 2 if p['zone'] else 3 if p['kind']=='town' else 4)
Path('public/data/settlements.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(len(out),sum(bool(p['spawn']) for p in out))
Path('reports/iklim.md').write_text('# Seed reconciliation\n\nOSM node IDs or g-prefixed GeoNames IDs. Membership follows the supplied categories pending independent review.\n\n'+''.join('- '+r.strip('| ')+' / '+(i if i!='?' else 'Unresolved Chouf pin, joint municipality with Bourjein')+'\n' for i,r in zip(ids,rows)),encoding='utf8')
