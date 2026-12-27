import {playerBody} from './fleet'
import {playerCabin} from './cabin'
import * as T from 'three'

// Fit the imported shell, local cabin and registration plate to the chassis.
export function coachwork(car,box,belt,h,L,base,r,black,silver,rubber){
 playerBody(car,h,L)
 playerCabin(car,car.type===2?1.16:.90,h-(car.type===2?.093:0))
 box(0,.481,L-.02,.55,.158,.024,black)
 const tag=document.createElement('canvas');tag.width=512;tag.height=128
 const ctx=tag.getContext('2d')!
 ctx.fillStyle='#eeeae1';ctx.fillRect(0,0,512,128);ctx.fillStyle='#1277b1';ctx.fillRect(0,0,55,128)
 ctx.fillStyle='#fff';ctx.font='bold 32px Arial';ctx.fillText('LB',6,91)
 ctx.fillStyle='#182327';ctx.font='bold 82px Arial';ctx.fillText('CEDAR  03',72,94)
 const map=new T.CanvasTexture(tag);map.colorSpace=T.SRGBColorSpace
 const plate=new T.Mesh(new T.PlaneGeometry(.498,.12),new T.MeshStandardMaterial({map}))
 plate.position.set(0,.481,L+.008);car.group.add(plate)

}
 

