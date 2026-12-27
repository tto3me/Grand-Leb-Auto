import {segment} from './world'
import {finishes} from './pbr'

// Fixtures share the tile's existing instanced detail batches. Only traffic
// controls whose map nodes lie on the centreline are moved to the verge.
export function roadside(items,roads,surface,part,grove,X,Z){
 for(let [x,z,kind,end] of items){
  if(Array.isArray(end)){
   const [a,b]=end,len=Math.hypot(a-x,b-z),rot=Math.atan2(z-b,a-x)
   const spans=Math.ceil(len/4)
   if(len<.1)continue
   for(let j=0;j<spans;j++){
    const t=(j+.5)/spans,u=x+(a-x)*t,v=z+(b-z)*t
    if(u<X||v<Z||u>X+512||v>Z+512)continue
    const y=surface(u,v)
    if(kind==='wire'){
     const sag=4*t*(1-t)
     part(u,y+7.5-sag,v,len/spans+.08,.045,.045,rot,0x211e1a)
    }else if(kind==='fence'||kind==='guard_rail'){
     part(u,y+.45,v,.09,1.1,.09,rot,0x767777,finishes.steel)
     for(const h of [.46,.88])part(u,y+h,v,len/spans+.04,.105,.09,rot,0x979891,finishes.steel)
    }else{
     part(u,y+.39,v,len/spans+.025,kind==='wall'?1.85:2.55,.33,rot,0xbca88e)
     part(u,y+(kind==='wall'?1.34:1.69),v,len/spans+.02,.11,.44,rot,0xdbceb6)
    }
   }
   continue
  }
  let best=Infinity,r,point
  for(const s of roads){
   const q=segment(x,z,s)
   if(q[0]<best){r=s;best=q[0];point=q}
  }
  if(!r||best>55)continue
  const angle=Math.atan2(r[1]-r[3],r[2]-r[0]),nx=Math.sin(angle),nz=Math.cos(angle)
  if(kind==='crossing'){
   if(best>r[4]*.55)continue
   for(let o=-r[4]*.5+.65;o<r[4]*.5-.3;o+=.76){
    const u=point[1]+o*nx,v=point[2]+o*nz
    part(u,surface(u,v)+.031,v,2.7,.035,.39,angle,0xe7e3d6)
   }
   continue
  }
  if(best<r[4]*.5+.43){
   if(kind==='tree'||kind==='fuel')continue
   x=point[1]+nx*(r[4]*.5+.69);z=point[2]+nz*(r[4]*.5+.69)
  }
  const y=surface(x,z)
  if(kind==='tree'){grove.push([x-X,y,z-Z,7.4,0,6]);continue}
  const box=(h,w,l,d,color)=>part(x,y+h,z,w,l,d,angle,color,finishes.enamel)
  if(kind==='bollard'){box(.45,.17,.9,.17,0xe2be53);continue}
  const h=kind==='pole'||kind==='street_lamp'?7.5:kind==='traffic_signals'?3.4:2.75
  box(h/2,.116,h,.116,kind==='pole'?0x615440:0x766f64)
  if(kind==='street_lamp'){
   part(x-nx*.88,y+h,z-nz*.88,.12,.12,1.95,angle,0x767677)
   part(x-nx*1.77,y+h-.09,z-nz*1.77,.43,.2,.88,angle,0xf3eace)
  }else if(kind==='traffic_signals'){
   box(h,.48,1.26,.45,0x272d26)
   for(let i=0;i<3;i++)box(h+.39-i*.39,.51,.22,.21,[0xb5241f,0x8c6421,0x196448][i])
  }else if(kind!=='pole'){
   box(h,.11,.91,.76,kind==='stop'?0xbc2923:kind==='fuel'?0x218257:0x285485)
   box(h,.12,.36,.38,0xe6e1d1)
   if(kind==='bus_stop')box(.47,2,.19,.53,0x664a32)
  }
 }
}
