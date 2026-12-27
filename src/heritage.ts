import * as T from 'three'
import {zipped} from './world'

export const temple={id:244881409,en:'Temple of Venus',ar:'معبد فينوس',kind:'landmark',zone:'',alt:'Temple of Venus Baalbek Roman ruins stereo archive معبد فينوس بعلبك',x:66712,z:-42374,spawn:[66721.1,-42344.7,2212742]}

// OSM way 244881409. Preserve the plan separately from the relative-depth plate.
const perimeter=[[66695.03,-42378.96],[66705.29,-42390.27],[66723.73,-42375.78],[66725.65,-42370.52],[66724.69,-42365.89],[66720.37,-42363.19],[66714.12,-42363.99]]
export function sanctuary(surface,part,streets,lines){
 const level=Math.max(...perimeter.map(([a,b])=>surface(a,b)))
 for(let i=0;i<perimeter.length;i++){
  const [x,z]=perimeter[i],[a,b]=perimeter[(i+1)%perimeter.length]
  lines.push([x,z,a,b])
  const h=level-Math.min(surface(x,z),surface(a,b))+1.1
  part((x+a)/2,level+1.1-h/2,(z+b)/2,Math.hypot(a-x,b-z),h,.72,Math.atan2(z-b,a-x),0xb6a48b)
 }
 const cx=66716.6,cz=-42371.4
 const stone=0xd6c3a4
 streets.cyl.push([cx,level+.54,cz,7.23,1.12,stone],[cx,level+1.25,cz,6.6,.38,0xc0ad90])
 for(let i=0;i<20;i++){
  const r=i*Math.PI/10,x=cx+Math.sin(r)*4.84,z=cz+Math.cos(r)*4.84
  if(i>=11&&i<15)continue
  const h=i<6||i>16?6.7:2+.6*Math.sin(i)
  for(let j=0;j<h-.4;j+=.58)part(x,level+1.72+j,z,1.51,.56,1.03,r,j%2<1?stone:0xc2ac8f)
 }
 for(const i of [0,1,2,3,4,5,7]){
  const r=i*Math.PI/4,x=cx+Math.sin(r)*6.32,z=cz+Math.cos(r)*6.32
  const h=i===3||i===4?2.45:7.6
  streets.cyl.push([x,level+1.7,z,.82,.59,stone],[x,level+2+h/2,z,.49,h,stone],[x,level+h+2,z,.73,.53,stone])
  if(h>7)part(x,level+h+2.6,z,2.1,.68,1.6,r,stone)
 }
}

export class Archive {
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(43,1,.1,120)
 loaded=false
 yaw=0;pitch=0;distance=26
 async load(){
  if(this.loaded)return
  const raw=new Int16Array(await (await zipped('venus.bin')).arrayBuffer())
  const pos=[],tint=[]
  for(let i=0;i<raw.length;i+=4){
   pos.push(raw[i]/100,raw[i+1]/100,raw[i+2]/100)
   const light=(raw[i+3]/255)**2.1
   tint.push(light*1.12,light*.98,light*.8)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  this.scene.add(new T.Points(geo,new T.PointsMaterial({vertexColors:true,size:.138,toneMapped:false})))
  this.scene.background=new T.Color(0x0b1618)
  this.loaded=true
 }
 render(renderer){
  const c=this.camera
  c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix()
  c.position.setFromSphericalCoords(this.distance,Math.PI/2-this.pitch,this.yaw)
  c.lookAt(0,0,0);renderer.render(this.scene,c)
 }
}
