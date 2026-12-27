import * as T from 'three'
import {wind,wet} from './climate'

// Signed shore distance on the same two metre lattice as the wheel contacts.
export function shoreField(world,X,Z){
 const edges=[]
 for(let j=Z/512-1;j<=Z/512+1;j++)for(const r of world.coast.get(j)||[]){
  const [a,b,c,d]=r
  if(Math.min(a,c)<X+544&&Math.max(a,c)>X-32&&Math.min(b,d)<Z+544&&Math.max(b,d)>Z-32)edges.push(r)
 }
 if(!edges.length)return null
 const result=new Float32Array(257*257).fill(1024)
 for(const [a,b,c,d] of new Set(edges)){
  const dx=c-a,dz=d-b,inv=1/(dx*dx+dz*dz||1)
  const u0=Math.max(0,Math.floor((Math.min(a,c)-32-X)/2)),u1=Math.min(256,(Math.max(a,c)+32-X)/2)
  for(let j=Math.max(0,Math.floor((Math.min(b,d)-32-Z)/2));j<=Math.min(256,(Math.max(b,d)+32-Z)/2);j++){
   const h=Z+j*2-b
   for(let i=u0;i<=u1;i++){
    const w=X+i*2-a,t=Math.max(0,Math.min(1,(dx*w+dz*h)*inv))
    const k=j*257+i
    result[k]=Math.min(result[k],(w-t*dx)**2+(h-t*dz)**2)
   }
  }
 }
 for(let j=0;j<=256;j++){
  const z=Z+j*2,cuts=[]
  for(const [a,b,c,d] of world.border.get(Math.floor(z/512))||[])if((b>z)!==(d>z))cuts.push(a+(c-a)*(z-b)/(d-b))
  cuts.sort((a,b)=>a-b)
  let n=0
  for(let i=0;i<=256;i++){
   while(n<cuts.length&&cuts[n]<=X+i*2)n++
   const k=j*257+i
   result[k]=Math.sqrt(result[k])*(n%2?1:-1)
  }
 }
 return result
}
function ripples(){
 const a=new Uint8Array(256*256*4)
 let seed=97
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const h=Float32Array.from({length:65536},rand)
 for(let k=0;k<65536;k++){
  const p=(u,v)=>h[(((k>>8)+v)&255)*256+((k+u)&255)]
  a[4*k]=128+110*(p(1,0)-p(-1,0))
  a[4*k+1]=128+110*(p(0,1)-p(0,-1))
  a[4*k+2]=h[k]*255;a[4*k+3]=255
 }
 const t=new T.DataTexture(a,256,256);t.wrapS=t.wrapT=T.RepeatWrapping
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
export class Sea{
 data=new Uint8Array(769*769)
 depth=new T.DataTexture(this.data,769,769,T.RedFormat)
 origin=new T.Vector2()
 key=''
 mesh:T.Mesh
 constructor(scene){
  this.depth.magFilter=this.depth.minFilter=T.LinearFilter
  const mat=new T.ShaderMaterial({uniforms:{time:wind,rain:wet,shore:{value:this.depth},origin:{value:this.origin},ripples:{value:ripples()},
   density:{value:.00075},haze:{value:new T.Color()},sun:{value:new T.Vector3()},light:{value:1},sky:{value:null},meter:{value:0},shift:{value:0}},
   vertexShader:`uniform float time;varying vec3 pos;
   void main(){
    vec2 p=position.xy;
    vec2 xz=sign(p)*(exp(abs(p)*9.8)-1.)+floor(cameraPosition.xz);
    float h=.052*sin(dot(xz,vec2(.81,.33))-time*1.72)+.03*sin(dot(xz,vec2(1.37,-.65))-time*2.35);
    pos=vec3(xz.x,.6+h,xz.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`,
   fragmentShader:`varying vec3 pos;
   uniform sampler2D shore,ripples,sky;
   uniform vec2 origin;uniform float time,rain,light,meter,shift,density;uniform vec3 sun,haze;
   void main(){
    vec2 p=pos.xz;
    vec3 eye=cameraPosition-pos;float dist=length(eye);eye/=dist;
    vec2 uv=((p-origin)*.5+.5)/769.;
    float depth=mix(32.,texture2D(shore,uv).r*32.,1.-smoothstep(.45,.5,max(abs(uv.x-.5),abs(uv.y-.5))));
    vec3 a=texture2D(ripples,p*vec2(.019,.009)+time*vec2(-.008,.001)).rgb;
    vec3 b=texture2D(ripples,p.yx*vec2(.004,.008)+time*vec2(.001,-.003)).rgb;
    vec3 c=texture2D(ripples,p*vec2(.057,.026)-time*.014).rgb;
    vec2 slopes=(vec2(.042,.017)*cos(dot(p,vec2(.81,.33))-time*1.72+b.b)+vec2(.041,-.02)*cos(dot(p,vec2(1.37,-.65))-time*2.35+a.b))*(1.-smoothstep(28.,94.,dist));
    vec3 n=normalize(vec3(0.,1.,0.)+vec3(((a.rg+b.gr+c.rg-1.5+vec2(.36,.28)*(texture2D(ripples,p*.001+time*.0009).rg-.5))*(.17+rain*.14)-slopes),0.).xzy*(1.-smoothstep(80.,600.,dist)));
    vec3 r=reflect(-eye,n);r.y=abs(r.y);
    vec3 env=texture2D(sky,vec2(atan(r.z,r.x)/6.2831853+shift,.5+asin(min(1.,r.y))/3.14159265)).rgb*meter;
    float fres=.045+.67*pow(1.-clamp(dot(eye,n),0.,1.),4.);
    vec3 water=mix(vec3(.032,.42,.36),vec3(.004,.068,.14),smoothstep(.5,29.,depth));
    vec3 col=mix(water,mix(min(env*vec3(.23,.36,.48),vec3(.62,.85,1.)),haze,.09+rain*.61),fres);
    float glare=max(0.,dot(r,sun));
    col+=vec3(1.,.88,.64)*(6.*pow(glare,380.)+.28*pow(glare,24.))*(1.-rain);
    float crest=sin(depth*1.35+time*2.2+1.6*b.b+.4*a.b);
    float foam=(1.-smoothstep(0.,1.7,depth))*.85+(1.-smoothstep(1.,12.,depth))*smoothstep(.66,1.,crest)*.68;
    col=mix(col,vec3(.88,.96,1.),smoothstep(.23,.98,foam+.45*(a.b+c.b-1.)));
    gl_FragColor=vec4(mix(col*light,haze,1.-exp(-dist*dist*density*density*1.27)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,side:T.DoubleSide})
  this.mesh=new T.Mesh(new T.PlaneGeometry(2,2,128,128),mat)
  this.mesh.frustumCulled=false;this.mesh.renderOrder=2;scene.add(this.mesh)
 }
 update(world,scene,sky,sun){
  const u=(this.mesh.material as T.ShaderMaterial).uniforms,s=sky.material.uniforms
  u.density.value=scene.fog.density
  u.sky.value=s.panorama.value;u.meter.value=s.meter.value;u.shift.value=s.shift.value
  u.light.value=Math.min(1,.035+sun.intensity*.29);u.haze.value.copy(scene.fog.color)
  u.sun.value.subVectors(sun.position,sun.target.position).normalize()
  const key=world.center+'/'+world.tiles.size
  if(this.key===key)return
  this.key=key
  const [i,j]=world.center.split(',').map(Number)
  this.origin.set((i-1)*512,(j-1)*512)
  this.data.fill(255)
  for(const t of world.tiles.values())if(t.shore){
   const start=(t.i-i+1)*256+(t.j-j+1)*256*769
   for(let z=0;z<=256;z++)for(let x=0;x<=256;x++)
    this.data[start+z*769+x]=Math.max(0,-t.shore[z*257+x]*7.96)
  }
  this.depth.needsUpdate=true
 }
}
