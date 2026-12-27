import {canvas,zipped,clamp} from './world'
export const $=(id:string)=>document.getElementById(id) as any
export const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\s'’\-]/g,'').replace(/[أإآ]/g,'ا')
export class Atlas{
 x=32000;z=-31000;scale=.003;places=[];pins=[];selected=null;path=[];roads=[];border=new Path2D();bg=canvas(2001,2501)
 filter='';destination=null
 constructor(public world,public car,public select){
  let drag=null,c=$('atlas')
  c.onwheel=e=>{e.preventDefault();this.zoom(e.deltaY<0?1.35:1/1.35,e.offsetX,e.offsetY)}
  c.onpointerdown=e=>{drag=[e.offsetX,e.offsetY,this.x,this.z];c.setPointerCapture(e.pointerId)}
  c.onpointermove=e=>{if(drag){this.x=drag[2]+(drag[0]-e.offsetX)/this.scale;this.z=drag[3]+(drag[1]-e.offsetY)/this.scale;this.draw()}}
  c.onpointerup=e=>{
   if(drag&&Math.hypot(drag[0]-e.offsetX,drag[1]-e.offsetY)<6){
    const pin=this.pins.find(([x,y,p])=>Math.hypot(x-e.offsetX,y-e.offsetY)<16||(e.offsetX>x&&e.offsetX<x+85&&Math.abs(e.offsetY-y)<10))
    if(pin)this.select(pin[2])
   }
   drag=null
  }
  c.onpointercancel=()=>drag=null
 }
 async init(){
  this.places=await(await fetch('/data/settlements.json')).json()
  this.places.push(...this.world.chouf.landmarks)
  const poly=await(await fetch('/data/border.json')).json()
  for(const [x,z] of poly)this.border.lineTo(x,z)
  this.world.setBorder(poly)
  this.border.closePath()
  this.roads=await(await zipped('roads.json')).json()
  if(this.world.relief){
   const h=this.world.relief,g=this.bg,d=g.createImageData(2001,2501)
   for(let i=0;i<h.length;i++){
    const s=clamp(((h[i+1]-h[i-1])+(h[i+2001]-h[i-2001]))*.42,-32,45)
    d.data.set([46+s+h[i]*.026,81+s+h[i]*.015,68+s+h[i]*.015,255],i*4)
   }
   g.putImageData(d,0,0)
  }
 }
 fit(){
  const c=$('atlas'),pad=innerWidth>720?350:0
  const bottom=pad?0:c.clientHeight*.46
  this.scale=Math.min((c.clientWidth-pad)/158000,(c.clientHeight-bottom)/206000)
  this.x=32000-pad/2/this.scale;this.z=-29000+bottom/2/this.scale;this.draw()
 }
 zoom(f,u=$('atlas').clientWidth/2,v=$('atlas').clientHeight/2){
  const k=this.scale;this.scale=clamp(k*f,.001,4)
  this.x+=(u-$('atlas').clientWidth/2)*(1/k-1/this.scale)
  this.z+=(v-$('atlas').clientHeight/2)*(1/k-1/this.scale);this.draw()
 }
 draw(mini=false){
  const c=mini?$('mini'):$('atlas'),w=c.clientWidth,h=c.clientHeight
  if(!w)return
  const g=c.getContext('2d'),d=Math.min(devicePixelRatio,2)
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=w*d;c.height=h*d}
  g.setTransform(d,0,0,d,0,0);g.fillStyle=mini?'#162c2a':'#122830';g.fillRect(0,0,w,h)
  const k=mini?.54:this.scale,X=mini?this.car.x:this.x,Z=mini?this.car.z:this.z
  const px=x=>(x-X)*k+w/2,pz=z=>(z-Z)*k+h/2
  g.save();g.translate(px(0),pz(0));g.scale(k,k)
  function line(points,color,size){
   g.beginPath();for(const [x,z] of points)g.lineTo(x,z)
   g.strokeStyle=color;g.lineWidth=size/k;g.stroke()
  }
  if(!mini){
   g.save();g.clip(this.border);g.drawImage(this.bg.canvas,-48000,-128000,160080,200080)
   g.globalAlpha=.78;g.drawImage(this.world.satellite,-48000,-128000,160000,200000)
   if(k>.014)for(const [id,t] of this.world.imagery){
    const [a,b]=id.split('_').map(Number)
    if(t.image?.complete)g.drawImage(t.image,1,1,512,512,a*5120,b*5120,5120,5120)
   }
   g.globalAlpha=1
   g.strokeStyle='#e3c99199';g.lineWidth=1/k;g.stroke(this.border)
   for(const [width,pts] of this.roads)if(width>8||k>.008)line(pts,'#e7d4a591',width>9?1.45:.75)
   g.restore()
  }
  if(mini||k>.06){
   g.lineCap='round'
   for(const t of this.world.tiles.values()){
    if(!mini&&k>.19){
     g.fillStyle='#ded0a574'
     g.beginPath()
     for(const [id,,pts] of t.buildings){
      const shape=this.world.chouf.facades[id]||pts
      if(!shape.length)continue
      g.moveTo(...shape[0]);for(const [x,z] of shape)g.lineTo(x,z)
      g.closePath()
     }
     g.fill()
    }
    g.beginPath()
    for(const [x,z,a,b] of t.roads){g.moveTo(x,z);g.lineTo(a,b)}
    g.lineWidth=Math.max(2,6*k);g.strokeStyle=mini?'#84948d':'#b0bca9';g.stroke()
   }
  }
  if(!mini&&k>.02)line(this.world.chouf.site,'#edc789',2)
  if(this.path.length){line(this.path,'#16232b',7);line(this.path,'#59f7bc',4)}
  g.restore()
  if(mini||k>.065)for(const p of this.world.chouf.landmarks){
   g.fillStyle='#ffcb74';g.beginPath();g.arc(px(p.x),pz(p.z),4,0,7);g.fill()
  }
  if(!mini){
   this.pins=[];g.textAlign='left';g.textBaseline='middle'
   for(const p of [this.selected,...this.places]){
    if(!p||this.filter&&p!==this.selected&&!(this.filter==='zone'?p.zone:this.filter==='city'?['city','town'].includes(p.kind):p.kind===this.filter))continue
    const x=px(p.x),y=pz(p.z),sel=p===this.selected
    if(x<0||y<0||x>w||y>h||!sel&&k<.009&&p.kind!=='city'&&p.kind!=='town'&&!p.zone&&!this.filter)continue
    if(this.pins.some(([u,v])=>Math.abs(u-x)<(k>.02?120:85)&&Math.abs(v-y)<(p.kind==='city'?16:23)))continue
    this.pins.push([x,y,p])
    g.fillStyle=sel?'#65ffc3':'#fff5dc';g.beginPath();g.arc(x,y,sel?7:3.3,0,7);g.fill()
    g.font=(sel?'bold 16':'600 12')+'px Inter, Arial'
    const label=p.en+(k>.022&&p.ar!==p.en?'  '+p.ar:'')
    g.lineWidth=4;g.strokeStyle='#13292a';g.strokeText(label,x+10,y);g.fillText(label,x+10,y)
   }
  }
  g.save();g.translate(px(this.car.x),pz(this.car.z));g.rotate(this.car.angle)
  g.beginPath();g.moveTo(0,-12);g.lineTo(9,10);g.lineTo(0,6);g.lineTo(-9,10);g.closePath()
  g.strokeStyle='#102523';g.lineWidth=4;g.stroke();g.fillStyle='#72ffd4';g.fill();g.restore()
 }
}
