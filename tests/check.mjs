import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const key=k=>p.keyboard.press(k)
const go=async name=>{
 await key('m');await p.fill('#search',name);await p.click('#travel')
 await p.waitForFunction(()=>game.mode==='drive'&&game.world.tiles.size===9)
}
try{
await p.goto('http://127.0.0.1:5173/')
await p.waitForFunction(()=>window.game?.world.tiles.size===9)
await p.click('#play')
await p.keyboard.down('w')
const startDrive=Date.now()
try {
 await p.waitForFunction(()=>game.car.z<0,null,{timeout:30000})
} finally {
 console.log('boundary check ms',Date.now()-startDrive,await p.evaluate(()=>[game.car.x,game.car.z,game.car.v,game.car.impact,game.fps]))
}
await p.keyboard.up('w')
await p.keyboard.down('Space')
await p.waitForFunction(()=>!game.car.v)
await p.keyboard.up('Space')
console.log('crossed and stopped',await p.evaluate(()=>[game.car.x,game.car.z,game.car.y,game.fps]))
await p.keyboard.down('s');await p.keyboard.down('a')
await p.waitForFunction(()=>game.car.v<-2&&game.car.steer<-.1)
await p.keyboard.up('a');await p.keyboard.up('s')
await key('r');assert.equal(await p.evaluate(()=>game.car.v),0)
await key('c');await key('l');await key('h')
assert(await p.evaluate(()=>game.car.lights));await key('c')
await key('m')
for(const [q,expected] of [['Chhim','Chehim'],['شحيم','Chehim'],['برجا','Barja'],['بيروت','Beirut'],['صيدا','Saida'],['Sidon','Saida'],['Jiyyeh','Jiyeh']]){
 await p.fill('#search',q);assert.equal(await p.evaluate(()=>game.atlas.selected.en),expected)
}
await p.click('#fit');const before=await p.evaluate(()=>game.atlas.scale)
await p.click('#plus');assert(await p.evaluate(()=>game.atlas.scale)>before)
await p.mouse.move(700,300);await p.mouse.down();await p.mouse.move(800,380);await p.mouse.up()
await key('Escape')
await key('g');await p.locator('#cars button').nth(2).click();await p.click('#go')
assert.equal(await p.evaluate(()=>game.car.type),2)
await key('Escape');await p.click('#settingsBtn');await p.selectOption('#quality','Low');await p.selectOption('#time','Sunset');await p.click('#done');await p.click('#play')
for(const name of ['Barja','Jiyeh','Saida','Beirut','Chehim']){
 await go(name)
 const start=await p.evaluate(()=>[game.car.x,game.car.z])
 await p.keyboard.down('w');await p.waitForFunction(([x,z])=>Math.hypot(game.car.x-x,game.car.z-z)>1.2,start,{timeout:10000});await p.keyboard.up('w')
 const current=await p.evaluate(()=>[game.car.x,game.car.z,game.car.y,game.car.v,game.fps,game.car.impact])
 console.log(name,current)
 assert(Math.hypot(current[0]-start[0],current[1]-start[1])>1)
}
await p.setViewportSize({width:390,height:844})
await p.screenshot({path:'reports/mobile.jpg'})
await p.click('#radar');await p.screenshot({path:'reports/mobile-map.jpg'})
await key('Escape')
const result=await p.evaluate(()=>{
 const c=game.car,w=game.world
 const t=w.near(c.x,c.z)
 const wall=t.lines.find(([a,b,x,z])=>Math.hypot(x-a,z-b)>5&&Math.abs(a-256)<180&&Math.abs(b-256)<180)
 const [a,b,x,z]=wall,angle=Math.atan2(z-b,x-a)
 c.angle=angle;c.v=10;c.x=(a+x)/2-2.42*Math.sin(angle);c.z=(b+z)/2+2.42*Math.cos(angle)
 c.impact=0
 for(let n=0;n<6&&!c.impact;n++)c.step(1/120,new Set())
 return [c.impact,c.v]
})
console.log('wall',result);assert(result[0]&&result[1]<0)
assert.deepEqual(errors,[])
}finally{console.log(errors);await browser.close()}
