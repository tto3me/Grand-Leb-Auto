import {design} from '../src/building-profile.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
const read=name=>JSON.parse(gunzipSync(fs.readFileSync('public/data/'+name+'.gz')))
const data=read('architecture.json'),supp=read('outline.json'),overlay=read('chouf.json')
data.floors=read('floors.json').floors
data.grid=gunzipSync(fs.readFileSync('public/data/heights.bin.gz'))
const files=new Set(supp.manifest)
for(const key in supp.density)data.density[key]=Math.min(99,(data.density[key]||0)+supp.density[key])
const report={osm:0,satellite:0,skipped:0,groups:0,degenerate:0,family:{},heights:{},roof:{}}
const bump=(obj,k)=>obj[k]=(obj[k]||0)+1
const seen=new Set()
for(const key of JSON.parse(fs.readFileSync('public/data/coverage.json'))){
 const [a,b]=key.split('_').map(Number)
 const tile=read('tiles/'+key),sup=files.has(key)?read('outline/'+key):{}
 for(const k in sup){tile[k]??=[[],[],[]];tile[k][1].push(...sup[k])}
 const raw=(x,z)=>tile.h[Math.max(0,Math.min(128,Math.round((z-b*2048)/16)))*129+Math.max(0,Math.min(128,Math.round((x-a*2048)/16)))]/10
 report.groups++
 for(const k in tile)if(k!=='h')for(const [id,,source] of tile[k][1]){
  const pts=overlay.facades[id]||source
  if(id<0)report.satellite++;else report.osm++
  assert(!seen.has(id),'Duplicate '+id);seen.add(id)
  if(['demolished','destroyed'].includes(data.tags[id]?.building)){report.skipped++;continue}
  if(pts.length<3){report.degenerate++;continue}
  const elevation=Math.max(...pts.map(([x,z])=>raw(x,z)))
  const d=design(id,pts,elevation,data)
  if(d.area<1||d.length<.1){report.degenerate++;continue}
  if(d.family==='ruins'){bump(report.family,'ruins');continue}
  assert(Number.isFinite(d.height)&&d.height>0&&d.levels>0)
  assert(Number.isFinite(d.wall)&&Number.isFinite(d.roofColor))
  if(data.tags[id]?.['roof:shape'])assert.equal(d.roof,data.tags[id]['roof:shape'])
  if(seen.size%541===0){
   const same=design(id,pts,elevation,data)
   for(const k of ['family','height','roof','levels','wall','roofColor'])assert.equal(d[k],same[k])
  }
  bump(report.family,d.family);bump(report.heights,d.source);bump(report.roof,d.roof)
 }
}
assert.equal(report.osm,JSON.parse(fs.readFileSync('reports/architecture-data.json')).buildings)
assert.equal(report.satellite,JSON.parse(fs.readFileSync('reports/footprints.json')).accepted)
fs.writeFileSync('reports/national-buildings.json',JSON.stringify(report,null,2))
console.log(report)
