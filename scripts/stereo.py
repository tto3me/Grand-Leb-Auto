"""Historic stereo plate, Baalbek Temple of Venus, Library of Congress."""
import cv2 as cv,numpy as np,subprocess,hashlib,json,gzip
from pathlib import Path
src=Path('raw/temple.tif')
url='https://tile.loc.gov/storage-services/master/pnp/matpc/01100/01163u.tif'
if not src.exists():subprocess.run(['curl.exe','-fsSL',url,'-o',str(src)],check=True)
im=cv.imread(str(src),0)
assert im.shape==(4400,6036)
# Work in original scan coordinates. SIFT matches provide vertical rectification.
W=2770
left=im[450:4090,115:115+W]
right=im[450:4090,3010:3010+W]
sift=cv.SIFT_create(nfeatures=12000)
a,b=sift.detectAndCompute(left,None);c,d=sift.detectAndCompute(right,None)
pairs=cv.FlannBasedMatcher(dict(algorithm=1,trees=5),dict(checks=64)).knnMatch(b,d,k=2)
pts=np.float32([[*a[m.queryIdx].pt,*c[m.trainIdx].pt] for m,n in pairs if m.distance<n.distance*.68])
x,y,u,v=pts.T
good=(abs(x-u)<240)&(abs(y-v)<110)
print(len(pts),good.sum(),np.percentile((x-u)[good],[5,25,50,75,95]),np.percentile((v-y)[good],[5,25,50,75,95]))
for i in range(5):
 for j in range(4):
  mask=good&(x>i*540)&(x<(i+1)*540)&(y>j*900)&(y<(j+1)*900)
  if mask.sum()>10:print(i,j,mask.sum(),round(np.median((x-u)[mask]),1),round(np.median((v-y)[mask]),1))
# Robust quadratic fit for residual vertical error between the two dry plates.
def basis(x,y):
 return [np.ones_like(x),x,y,x*y,x*x,y*y]
A=np.stack(basis(x/1000,y/1000),axis=1)
for _ in range(5):
 coeff=np.linalg.lstsq(A[good],(v-y)[good],rcond=None)[0]
 residual=abs(A@coeff-(v-y))
 good&=residual<3
Y,X=np.indices(left.shape,np.float32)
offset=sum(k*p for k,p in zip(coeff,basis(X/1000,Y/1000)))
aligned=cv.remap(right,X,(Y+offset).astype(np.float32),cv.INTER_LINEAR)
def match(a,b,low):
 solver=cv.StereoSGBM_create(low,112,5,8*25,32*25,uniquenessRatio=14,speckleWindowSize=90,speckleRange=2,disp12MaxDiff=1,mode=cv.STEREO_SGBM_MODE_SGBM_3WAY)
 return solver.compute(a,b)/16.
# The two panes of this plate are in reverse stereo order.
D=match(aligned,left,-192)
back=match(left,aligned,80)
check=np.abs(D+back[Y.astype(int),np.clip(np.rint(X-D).astype(int),0,W-1)])
mask=(check<1.1)&(D>-181)&(D<-95)&(aligned>14)&(aligned<245)&(Y<3300)&(X>120)&(X<2330)
# Uncalibrated stereo: projective relief with assumed principal offset and
# focal length. Never use these points as absolute survey measurements.
j,i=np.nonzero(mask[::5,::5]);j*=5;i*=5
z=1400/(234+D[j,i])
cloud=np.column_stack(((i-1330)*z/3200,(1700-j)*z/3200,16-z,aligned[j,i]))
packed=np.rint(cloud*[100,100,100,1]).astype('<i2')
assert len(cloud)>35000 and np.median(residual[good])<2
Path('public/data/venus.bin.gz').write_bytes(gzip.compress(packed.tobytes(),5,mtime=0))
report=dict(source=url,sha256=hashlib.sha256(src.read_bytes()).hexdigest(),inliers=int(good.sum()),medianVerticalPixels=float(np.median(residual[good])),points=len(cloud),units='relative, uncalibrated')
Path('reports/stereo.json').write_text(json.dumps(report,indent=2))
print(report)
