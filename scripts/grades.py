"""Smooth the DEM along connected roads, conserving tested Chouf profiles."""
import gzip,json,numpy as np,tifffile
from scipy.ndimage import gaussian_filter,map_coordinates
from pathlib import Path
root=Path('public/data')
g=np.frombuffer(gzip.open(root/'graph.bin.gz').read(),'<i4')
n=int(g[0]);x,z=g[1:1+n*2].reshape(-1,2).T/10
u,v=g[1+n*2:].reshape(-1,2).T
v=np.where(v<0,~v,v)
dem=np.block([[tifffile.imread(f'raw/{y}_00_E0{i}.tif') for i in (35,36)] for y in (34,33)])
h=map_coordinates(gaussian_filter(dem,.95),[(35-33.624+z/110920)*3600,(.485+x/92500)*3600],order=1,output=float)
base=np.maximum(1.1,h)
del dem
length=np.hypot(x[u]-x[v],z[u]-z[v])
fixed=json.load(gzip.open(root/'chouf.json.gz'))['heights']
idx=np.array(list(map(int,fixed)))
base[idx]=list(fixed.values())
y=base.copy()
degree=np.bincount(u,minlength=n)+np.bincount(v,minlength=n)
w=.13*np.exp(-length/25)
def stats(a):
 slope=np.abs(a[u]-a[v])/length
 return dict(above20percent=int((slope>.20).sum()),p95=float(np.percentile(slope,95)))
for _ in range(32):
 delta=y[v]-y[u]
 push=w*delta+.83*(delta-np.clip(delta,-.164*length,.164*length))
 y+=(np.bincount(u,push,n)-np.bincount(v,push,n))/np.maximum(1,degree)+.017*(base-y)
 y[idx]=base[idx]
q=np.rint(y*10).clip(-32767,32767).astype('<i2')
report=dict(nodes=n,edges=len(u),before=stats(h),after=stats(q/10),preserved=len(idx))
print(report)
(root/'grade.bin.gz').write_bytes(gzip.compress(q.tobytes(),4,mtime=0))
Path('reports/grades.json').write_text(json.dumps(report,indent=2))
