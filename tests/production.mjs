import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
const server=spawn('python',['-m','http.server','5187','--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await p.goto('http://127.0.0.1:5187/')
await p.click('#play',{timeout:15000})
await p.keyboard.down('w')
await p.waitForFunction(()=>Number(document.querySelector('#speed').innerText)>24)
await p.keyboard.up('w')
await p.keyboard.press('m')
await p.fill('#search','Barja')
await p.click('#route')
await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('GPS'),null,{timeout:15000})
await p.fill('#search','')
await p.click('#coastal')
await p.waitForFunction(()=>document.querySelector('#gps').textContent.includes('Jiyeh'))
assert.deepEqual(errors,[])
console.log('Production pass: play, acceleration, map, Barja GPS')
}finally{await browser.close();server.kill()}
