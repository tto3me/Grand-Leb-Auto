import osmium as o,json
p=[]
for n in o.FileProcessor("raw/lb.osm.pbf",o.osm.NODE).with_filter(o.filter.KeyFilter("place")):
 t=dict(n.tags)
 if t.get('name') and t['place'] in 'city town village hamlet suburb quarter neighbourhood locality isolated_dwelling'.split():
  a=[n.id,round(n.lon,6),round(n.lat,6),t['place'],t.get('name:en',t.get('name:fr','')),t.get('name:ar',t['name']),' '.join(sorted(set(v for k,v in t.items() if k.startswith(('name','alt_name','int_name')))))]
  p.append(a)

json.dump(p,open('raw/p.json','w'))

