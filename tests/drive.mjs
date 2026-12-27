import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1100,height:670}})
 page.on('pageerror',e=>console.log(e.message))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
 await page.exposeFunction('saveShot',(id,data)=>fs.writeFileSync('reports/'+id+'.jpg',Buffer.from(data.split(',')[1],'base64')))
 await page.goto('http://127.0.0.1:5173/')
 await page.waitForFunction(()=>window.game?.world.tiles.size===9)
 await page.click('#play')
 await page.keyboard.press('m')
 for(const name of ['Jiyeh','Mazboud']){
 const report=await page.evaluate(async(name)=>{
  const {car:c,world:w,renderCheck}=game
  const path=(await (await fetch('/data/drives.json')).json())[name]
  const points=[],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  let len=0,next=0
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],l=dist(a,b)
   for(;next<len+l;next++){
    const t=(next-len)/l
    points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
   }
   len+=l
  }
  const last=points.length-1,at=i=>points[Math.min(last,Math.max(0,i))]
  const curve=points.map((p,i)=>{
   const a=at(i-5),b=at(i+5),u=Math.atan2(p[1]-a[1],p[0]-a[0]),v=Math.atan2(b[1]-p[1],b[0]-p[0])
   return Math.min(16,Math.sqrt(12/Math.max(.01,Math.abs(Math.atan2(Math.sin(v-u),Math.cos(v-u))))))
  })
  const r=[...path[0],...path[1]]
  const start=[(r[0]+r[2])/2,(r[1]+r[3])/2]
  await w.prepare(...start)
  c.spawn(...start,r);c.impact=0
  let i=4,step=0,peak=0,travel=0,err=0,barja=Infinity,changes=0,old=w.center,prev=-10,status='timeout',maxGrade=0
  const samples=[],keys=new Set(),shots=name==='Jiyeh'?[[400,'Chehim-road'],[8000,'Barja-road'],[11550,'Jiyeh-road']]:[[3600,'Mazboud-road']]
  const wait=async()=>{while(w.busy)await new Promise(r=>setTimeout(r,5))}
  for(;step<360000;step++){
   if(i-prev>=5){
    w.stream(c.x,c.z);prev=i
    if(old!==w.center){changes++;old=w.center}
    if(w.busy)await wait()
    if(w.failure)throw Error('streaming')
   }
   const x=c.x,z=c.z,s=Math.sin(c.angle),co=Math.cos(c.angle),rear=[x-s*1.46,z+co*1.46]
   for(let j=i+1;j<=Math.min(i+6,last);j++)if(dist(rear,at(j))<dist(rear,at(i)))i=j
   const aim=at(i+Math.round(4.5+c.v*.39)),dx=aim[0]-rear[0],dz=aim[1]-rear[1]
   const wheel=Math.atan(5.44*(dx*co+dz*s)/Math.max(1,dx*dx+dz*dz))/c.steeringLimit()
   let goal=16
   for(let n=0;n<48;n+=2)goal=Math.min(goal,Math.sqrt(curve[Math.min(last,i+n)]**2+6*Math.max(0,n-7)))
   if(last-i<4)goal=0
   if(last-i<4&&c.v<.06){status='arrived';break}
   const diff=goal-c.v
   c.step(1/120,keys,{wheel:Math.max(-1,Math.min(1,wheel)),gas:Math.max(0,Math.min(1,diff*.65)),brake:Math.max(0,Math.min(1,-diff*.4))})
   const deviation=Math.min(...[0,1,2,3].map(n=>dist([c.x,c.z],at(i+n))))
   barja=Math.min(barja,Math.hypot(c.x+4811.2,c.z+2300.2))
   err=Math.max(err,deviation);peak=Math.max(peak,c.v*3.6);travel+=Math.hypot(x-c.x,z-c.z)
   maxGrade=Math.max(maxGrade,Math.abs(c.pitch))
   if(step%600===0)samples.push([step/120,+c.x.toFixed(2),+c.z.toFixed(2),+c.y.toFixed(2),+c.v.toFixed(2),i])
   if(step%1200===0)renderCheck()
   if(shots.length&&i>=shots[0][0]){
    renderCheck()
    await window.saveShot(shots.shift()[1],document.querySelector('#view').toDataURL('image/jpeg',.92))
   }
   if(c.impact||deviation>6||!Number.isFinite(c.y)){status=c.impact?'impact':'off road';break}
  }
  return {name,status,step,seconds:step/120,len,travel,peak,err,barja,changes,maxGrade,i,x:c.x,z:c.z,v:c.v,endDistance:dist(path.at(-1),[c.x,c.z]),samples}
 },name)
 fs.writeFileSync('reports/'+name+'.json',JSON.stringify(report,null,1))
 const {samples,...stats}=report;console.log(stats)
 assert(report.endDistance<5&&report.v<.1&&report.status==='arrived'&&(name!=='Jiyeh'||report.barja<200))
 }
 for(const name of ['Jiyeh','Mazboud'])assert.equal(JSON.parse(fs.readFileSync('reports/'+name+'.json')).status,'arrived')
}finally{await browser.close()}
