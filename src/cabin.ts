import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export const skin=[0xd99b72,0xb87951,0xefbc94,0x966044,0xce9063]
const shirts=[0x92aec8,0xf2e5cf,0x597379,0xc37352,0x486684]
export function interior(add,belt,roof,id,driver=true){
 const seat=0x32353a,trim=0x1d2126,y=roof-.27
 add(0,belt+.054,0,1.35,.052,1.55,trim)
 add(0,belt+.076,-.691,1.27,.09,.19,trim)
 add(0,belt+.086,.70,1.28,.09,.32,seat)
 for(const s of [-1,1]){
  add(.39*s,belt+.112,-.013,.51,.31,.16,seat,.15)
  add(.39*s,y-.04,.029,.28,.2,.125,seat)
  add(.39*s,belt+.2,.87,.27,.15,.13,seat)
 }
 add(-.39,belt+.145,-.611,.335,.04,.05,0x151619)
 add(-.39,belt+.222,-.635,.247,.031,.042,trim)
 add(-.39,belt+.141,-.61,.105,.093,.076,0x42454b)
 if(!driver)return
 const face=skin[id%5],cloth=shirts[(id*3)%5],hair=id%4?0x2b201b:0x66544c
 add(-.39,(y+belt)/2-.024,-.201,.396,y-belt-.046,.214,cloth)
 add(-.39,y-.072,-.231,.112,.103,.12,face)
 for(const s of [-1,1]){
  add(-.39+s*.186,y-.136,-.34,.097,.097,.24,cloth,.06)
  add(-.39+s*.156,y-.137,-.518,.072,.077,.212,face,.12)
  add(-.39+s*.152,belt+.134,-.608,.033,.15,.041,trim)
 }
}
export function playerCabin(car,belt,h){
 const cabin=new T.InstancedMesh(new RoundedBoxGeometry(1,1,1,2,.24),new T.MeshStandardMaterial({roughness:.79,envMapIntensity:1.55}),36)
 cabin.name='Cabin and driver';cabin.count=0
 const o=new T.Object3D(),color=new T.Color()
 interior((x,y,z,w,a,d,c,r=0)=>{
  o.position.set(x,y,z);o.rotation.x=r;o.scale.set(w,a,d);o.updateMatrix()
  cabin.setMatrixAt(cabin.count,o.matrix);cabin.setColorAt(cabin.count++,color.setHex(c))
 },belt,h,car.type)
 car.group.add(cabin)
}

