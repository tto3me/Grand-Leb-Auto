// Hand-built national landmarks. Each one replaces the generic building that
// would be raised on the same mapped OpenStreetMap footprint, so position and
// plan are the real ones; elevations are approximate silhouettes.
const centre=pts=>[pts.reduce((s,p)=>s+p[0],0)/pts.length,pts.reduce((s,p)=>s+p[1],0)/pts.length]

// Crenellated curtain wall along the mapped perimeter, round towers at sharp corners.
function fortress(pts,ys,{part,streets,lines},{height,stone,dark,keep}){
 const base=Math.min(...ys)-1,top=Math.max(...ys)+height,n=pts.length
 for(let k=0;k<n;k++){
  const [a,b]=pts[k],[c,d]=pts[(k+1)%n],len=Math.hypot(c-a,d-b)
  if(len<.3)continue
  const rot=Math.atan2(b-d,c-a),mx=(a+c)/2,mz=(b+d)/2
  lines.push([a,b,c,d])
  part(mx,(base+top)/2,mz,len+.9,top-base,1.8,rot,stone)
  for(const t of [.34,.67])part(mx,base+(top-base)*t,mz,len+1,.42,1.96,rot,dark)
  part(mx,top+.12,mz,len+1.1,.3,2.2,rot,dark)
  const merlons=Math.max(1,Math.floor(len/2.3))
  for(let m=0;m<merlons;m++){
   const t=(m+.5)/merlons
   part(a+(c-a)*t,top+.85,b+(d-b)*t,Math.min(1.25,len/merlons*.55),1.15,1.8,rot,stone)
  }
  // Arrow slits on the longer faces.
  if(len>9)for(let m=1;m<len/6;m++){
   const t=m*6/len
   part(a+(c-a)*t,base+(top-base)*.52,b+(d-b)*t,.32,1.7,1.9,rot,0x2a251f)
  }
  const [e,f]=pts[(k+2)%n],turn=Math.abs(Math.atan2((c-a)*(f-d)-(d-b)*(e-c),(c-a)*(e-c)+(d-b)*(f-d)))
  if(turn>.75&&len>6&&Math.hypot(e-c,f-d)>6){
   const r=Math.min(4.2,2.4+height*.1)
   streets.cyl.push([c,(base+top+2.6)/2,d,r,top+2.6-base,stone],[c,top+2.75,d,r*1.1,.5,dark])
   for(let m=0;m<8;m++){
    const q=m*Math.PI/4
    part(c+Math.sin(q)*r*.94,top+3.5,d+Math.cos(q)*r*.94,1.05,1.1,.7,q,stone)
   }
  }
 }
 if(keep){
  const [x,z]=centre(pts),w=keep
  part(x,(base+top+5)/2,z,w,top+5-base,w,.3,stone)
  part(x,top+5.2,z,w+.7,.4,w+.7,.3,dark)
  for(let m=0;m<8;m++){
   const q=m*Math.PI/4+.3
   part(x+Math.sin(q)*w*.52,top+5.95,z+Math.cos(q)*w*.52,1.2,1.1,.8,q,stone)
  }
 }
}

// Our Lady of Lebanon: white conical pedestal with its spiral stair, crowned statue.
function harissa(pts,ys,{part,streets,lines}){
 const [x,z]=centre(pts),ground=Math.max(...ys),base=Math.min(...ys)-1
 const R=Math.max(...pts.map(([a,b])=>Math.hypot(a-x,b-z))),white=0xefece2,shade=0xd9d4c6,rise=20
 for(let k=0;k<pts.length;k++)lines.push([...pts[k],...pts[(k+1)%pts.length]])
 streets.cyl.push([x,(base+ground)/2+.6,z,R,ground-base+1.2,shade])
 const rings=14
 for(let i=0;i<rings;i++){
  const r=R*(1-.72*i/rings),h=rise/rings
  streets.cyl.push([x,ground+1.2+h*(i+.5),z,r,h+.02,i%2?white:shade])
 }
 // Spiral stair: balustrade blocks winding one and a half turns to the top.
 for(let s=0;s<96;s++){
  const t=s/96,q=t*Math.PI*3,r=R*(1-.72*t)+.35
  part(x+Math.sin(q)*r,ground+1.9+rise*t,z+Math.cos(q)*r,1.5,.95,.5,q+Math.PI/2,0xf8f6ee)
 }
 const top=ground+1.2+rise
 streets.cyl.push([x,top+.35,z,R*.3,.7,white],[x,top+1.1,z,1.5,.9,shade])
 // Statue: robe, shoulders, head and crown; arms opened toward the bay (west).
 streets.spires.push([x,top+5.4,z,1.75,8.2,0xf6f4ec])
 streets.cyl.push([x,top+7.3,z,.78,2.6,0xf6f4ec],[x,top+9,z,.44,.95,0xf1ede2],[x,top+9.62,z,.52,.3,0xc9a548])
 for(const side of [-1,1])part(x-.55,top+7.2,z+side*1.25,.42,.42,2,side*.5,0xf6f4ec)
}

const stone=0xc9b48f,dark=0xa8926e
export const sites={
 477872940:{en:'Our Lady of Lebanon · Harissa',ar:'سيدة لبنان · حريصا',alt:'Our Lady of Lebanon Harissa Notre Dame du Liban statue Jounieh سيدة لبنان حريصا',x:15386.9,z:-39668.8,build:harissa},
 570195151:{en:'Sidon Sea Castle',ar:'قلعة صيدا البحرية',alt:'Sidon Sea Castle Saida crusader fortress قلعة صيدا البحرية',x:-10534,z:6302,build:(p,y,c)=>fortress(p,y,c,{height:9,stone,dark,keep:9})},
 108248588:{en:'Citadel of Tripoli',ar:'قلعة طرابلس',alt:'Citadel of Raymond de Saint-Gilles Tripoli castle قلعة طرابلس سان جيل',x:33255.5,z:-89790.6,build:(p,y,c)=>fortress(p,y,c,{height:15,stone:0xbfa67c,dark:0x9c855f})}
}
// Returns true when the footprint was built as a landmark.
export function landmark(id,pts,ys,ctx){
 const site=sites[id]
 if(!site)return false
 site.build(pts,ys,ctx);return true
}
// Map entries. Sites without a stored position are skipped until measured.
export const places=Object.entries(sites).filter(([,s])=>s.x!=null).map(([id,s])=>({id:+id,en:s.en,ar:s.ar,alt:s.alt,kind:'landmark',zone:'',x:s.x,z:s.z,spawn:[s.x,s.z]}))
