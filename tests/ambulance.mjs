import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:5173/')
 await p.click('#play')
 await p.waitForFunction(()=>game.world.tiles.size===9&&game.activity.walkers.length>0)
 await p.waitForTimeout(900)
 await p.evaluate(()=>{
  const {activity:t,car:c,world}=game
  const dx=Math.sin(c.angle),dz=-Math.cos(c.angle),r=world.closest(c.x,c.z).r
  const w=t.walkers[0]
  Object.assign(w,{x:c.x+dx*2.39,z:c.z+dz*2.39,r,dx,dz,think:1})
  t.walkers=[w];t.cars=[];t.last=60;c.v=9
  t.step(1/120,world,c)
  c.v=0
  window.subject=w
 })
 await p.mouse.move(640,350);await p.mouse.down();await p.mouse.move(693,670)
 const result=[]
 for(const time of [.1,1,6,10.8,13.6,16,19,23,27]){
  await p.waitForFunction(t=>subject.elapsed>=t||subject.complete,time,{timeout:13000})
  const s=await p.evaluate(()=>{
   const {activity:t,world}=game,w=subject
   const mat=t.models.people[w.id%6].instanceMatrix.array
   return {time:w.elapsed,dead:w.dead||false,cry:!!w.cry,van:!!w.van,lights:t.beacons.count,siren:w.siren?.gain.gain.value||0,people:t.models.people[6].count,
    gap:mat[13]-world.height(mat[12],mat[14]),loaded:!!w.loaded,done:!!w.complete,remaining:t.walkers.length}
  })
  console.log(s);result.push(s)
  if([1,13.6,16].includes(time))await p.screenshot({path:'reports/response-'+time+'.jpg',quality:90})
 }
 assert(!result[0].dead&&result[0].cry&&result[1].dead&&Math.abs(result[1].gap)<.85)
 assert(result[2].siren>0&&result[3].lights===4&&result[4].people===2)
 assert(result[5].people===2&&result[6].loaded&&result[7].siren>0)
 assert(result[8].done&&!result[8].remaining&&!result[8].lights)
 assert.deepEqual(errors,[])
 fs.writeFileSync('reports/response.json',JSON.stringify(result,null,2))
}finally{await b.close()}
