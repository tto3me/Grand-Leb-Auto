import {StreetAudio} from './street-audio'
import {emergencyAudio} from './rescue'
import {cue} from './flood'
import {Engine} from './engine'
import {wet as roadWet} from './climate'
import {Activity} from './activity'
import {Climate,night,wet,wind} from './climate'
import {Archive,temple} from './heritage'
const archive=new Archive()
import {MotionPass} from './motion'
import {quality,skyProbe,TyrePlume} from './effects'
import './style.css'
import * as T from 'three'
import {setCoating} from './finishes'
import {createIcons,Map as MapIcon,Play,Warehouse,Settings2,MapPin,Camera,Lightbulb,RotateCcw,Pause,X,LocateFixed} from 'lucide'
import {World,clamp,segment} from './world'
import {Car,models} from './car'
import {Atlas,$,norm} from './map'
createIcons({icons:{Map:MapIcon,Play,Warehouse,Settings2,MapPin,Camera,Lightbulb,RotateCcw,Pause,X,LocateFixed}})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(59,1.7,.08,15000)
const sun=new T.DirectionalLight(0xffe6bf,2.7),skyLight=new T.HemisphereLight(0xc9e6ff,0xd7b996,1.4)
const world=new World(scene),car=new Car(world),atlas=new Atlas(world,car,select)
const keys=new Set<string>(),gps=new Worker(new URL('./gps.ts',import.meta.url),{type:'module'})
let renderer:T.WebGLRenderer,mode='home',last='home',playing=false,ready=false,bonnet=false,orbit=0,tilt=0,drag=null,job=0,traveling=false,here=null
const toast=(s)=>{$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3700)}
const activity=new Activity(scene),climate=new Climate(scene)
const motion=new MotionPass(),plume=new TyrePlume()
let timer
const sky=new T.Mesh(new T.SphereGeometry(12500,40,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{airColor:{value:new T.Color()},mist:{value:0},weather:wet,clock:wind,daylight:{value:1},panorama:{value:null},meter:{value:0},shift:{value:0},top:{value:new T.Color()},low:{value:new T.Color()}},
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 v;uniform vec3 top,low,airColor;uniform float mist;uniform sampler2D panorama;uniform float meter,shift,weather,clock,daylight;
 float hash(vec2 p){return fract(sin(dot(p,vec2(34.15,78.91)))*23453.78);}
 float noise(vec2 p){
  vec2 q=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(q),hash(q+vec2(1.,0.)),u.x),mix(hash(q+vec2(0.,1.)),hash(q+1.),u.x),u.y);
 }
 void main(){
 vec3 n=normalize(v);float glow=pow(max(0.,dot(n,normalize(vec3(-.72,.59,.42)))),24.);
 vec2 uv=n.xz/max(.03,n.y)*1.5;
 float cloud=noise(uv)*.6+noise(uv*2.7)*.28+noise(uv*6.)*.12;
 float mask=smoothstep(.52,.81,cloud)*smoothstep(.015,.22,n.y);
 vec3 col=mix(low,top,pow(max(n.y,0.),.42));
 gl_FragColor=vec4(mix(col,low,mask*.76)+vec3(1.,.79,.44)*glow,1.);
 if(meter>0.){
  vec2 st=vec2(atan(n.z,n.x)/6.2831853+shift,.5+asin(clamp(n.y,-1.,1.))/3.14159265);
  vec3 radiance=texture2D(panorama,st).rgb*meter;
  gl_FragColor.rgb=mix(low,min(radiance,vec3(16.)),smoothstep(-.02,.16,n.y));
 }
 if(weather>.01){
  float opacity=0.;
  for(int j=0;j<5;j++){
   vec2 p=n.xz*(2.5+float(j)*.21)/max(.14,n.y)+vec2(clock*.013,float(j)*.13);
   float water=noise(p)*.68+noise(p*2.7)*.32;
   opacity+=(1.-opacity)*smoothstep(.17,.79,water)*.49;
  }
  gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.39,.44,.49)*(1.-opacity*.61),weather*.94);
 }
 gl_FragColor.rgb*=daylight;
 float band=exp(-max(0.,n.y)*(.013/max(.00025,mist)));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,airColor,band*min(.98,1250.*mist));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}))
// Capture the same sky palette as the visible world. Filter the radiance
// only when the time preset changes. Keep one render target across resizes.
let lighting:T.WebGLRenderTarget,lightPreset=-1
let request=0
async function outdoorLight(preset:number){
 if(!renderer||lightPreset===preset)return
 const ticket=++request
 lightPreset=preset
 try{
  const hdr=await skyProbe(preset)
  if(ticket!==request){hdr.tex.dispose();return}
  const u=sky.material.uniforms
  u.panorama.value?.dispose()
  u.panorama.value=hdr.tex;u.shift.value=hdr.shift;u.meter.value=hdr.exposure
 }catch(e){if(ticket!==request)return;console.warn('Using procedural sky',e);sky.material.uniforms.meter.value=0}
 if(ticket!==request)return
 const horizon=sky.clone();horizon.position.set(0,0,0)
 horizon.material=sky.material.clone()
 horizon.material.uniforms.panorama=sky.material.uniforms.panorama
 horizon.material.fragmentShader=horizon.material.fragmentShader.replace('#include <colorspace_fragment>',`
  float hills=.048+.065*noise(n.xz*4.)+.055*noise(n.xz*18.);
  vec3 ridge=mix(vec3(.043,.046,.039),vec3(.17,.18,.13),noise(n.xz*15.));
  vec3 land=mix(vec3(.105,.092,.079),ridge,smoothstep(-.35,.025,n.y));
  gl_FragColor.rgb=mix(land,gl_FragColor.rgb,smoothstep(hills-.008,hills+.008,n.y));
  #include <colorspace_fragment>
 `)
 const outdoor=new T.Scene()
 outdoor.add(horizon)
 const pm=new T.PMREMGenerator(renderer)
 const next=pm.fromScene(outdoor,0,.1,15000)
 scene.environment=next.texture
 lighting?.dispose();lighting=next;lightPreset=preset
 horizon.material.dispose();pm.dispose()
}
let pixelRatio=1,coastScale=1,slowSeconds=0,fastSeconds=0
function adaptCoast(fps){
 const coast=!!world.near(car.x,car.z)?.shore
 slowSeconds=coast&&fps<45?slowSeconds+1:0
 fastSeconds=!coast||fps>58?fastSeconds+1:0
 const target=slowSeconds>=2?Math.max(.7,coastScale-.15):fastSeconds>=6?Math.min(1,coastScale+.15):coastScale
 if(Math.abs(target-coastScale)<.01)return
 slowSeconds=fastSeconds=0;coastScale=target
 renderer.setPixelRatio(pixelRatio*coastScale)
 motion.reset()
}
function settings(){
 const q=$('quality').selectedIndex,t=$('time').selectedIndex
 quality.value=q;world.radius=[185,300,355][q];motion.reset()
 if(renderer){
  pixelRatio=Math.min(devicePixelRatio,[.72,1.15,1.8][q])
  coastScale=1;slowSeconds=fastSeconds=0
  renderer.setPixelRatio(pixelRatio)
  renderer.setSize(innerWidth,innerHeight,false);renderer.shadowMap.enabled=q>0
 }
 sun.castShadow=q>0;sun.intensity=[3.65,2.4,.16][t];sun.color.setHex([0xffedd4,0xffad6a,0xff986a][t])
 skyLight.intensity=[1.04,.79,.42][t];scene.environmentIntensity=[.64,.42,.15][t]
 sky.material.uniforms.top.value.setHex([0x1e6fbb,0x446eb1,0x0c204b][t])
 const low=[0xe9f3f5,0xffc694,0x797999][t]
 sky.material.uniforms.low.value.setHex(low);scene.fog=new T.FogExp2(low,.00052)
 outdoorLight(t)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 if(mode==='map')atlas.fit()
}
function graphics(){
 renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=.89
 renderer.shadowMap.type=T.PCFShadowMap
 sun.shadow.mapSize.set(1536,1536)
 Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:.5,far:240})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.055;sun.shadow.bias=-.00015

 scene.add(plume.mesh,sky,sun,sun.target,skyLight,car.group);settings()
}
let floodedAt=0,ended=false,hitSound:GainNode
function respawn(){
 if(car.flooded&&!ended)return
 hitSound?.disconnect();ended=false;floodedAt=0
 delete document.body.dataset.flood
 citySound?.enable($('streetLife').checked);keys.clear();car.recover();bearing=car.angle;slope=car.pitch
 motion.reset();plume.clear();acc=0
}
$('returnRoad').onclick=respawn
function change(m){
 if(car.flooded)return
 motion.reset();plume.clear()
 if(m==='map'&&!atlas.places.length){toast('Loading national map…');return}
 if(mode==='drive'||mode==='home')last=mode
 citySound?.enable(false)
 if(motor)emergencyAudio(audio,m==='drive')
 if(motor)motor.bus.gain.setTargetAtTime(0,audio.currentTime,.04)
 keys.clear();drag=null;orbit=tilt=0;mode=m;document.body.dataset.mode=m
 if(m==='map'){
  $('search').value='';$('filter').value=atlas.filter='';results();select(here||atlas.places[0],false);atlas.fit()
 }
 if(m==='drive'){engine();playing=true;last='drive';$('hint').style.opacity='1';setTimeout(()=>$('hint').style.opacity='0',7000)}
}
$('scan').onclick=async()=>{
 try{
  await archive.load()
  if(mode==='map'&&atlas.selected===temple)change('archive')
 }catch(e){$('notice').textContent='Historical view unavailable'}
}
$('leaveScan').onclick=()=>{change('map');select(temple)}
function close(){if(mode==='archive'){$('leaveScan').click();return}if(!renderer||!ready||traveling)return;change(mode==='drive'?'home':mode==='home'&&playing?'drive':last)}
function info(){
 let nearest=Infinity
 for(const p of atlas.places){
  if(!['town','city','village'].includes(p.kind))continue
  const d=(p.x-car.x)**2+(p.z-car.z)**2
  if(d<nearest){nearest=d;here=p}
 }
 $('local').textContent=here.en+(here.ar!==here.en?' · '+here.ar:'')
 const poi=world.chouf.landmarks.map(p=>({p,d:Math.hypot(p.x-car.x,p.z-car.z)})).sort((a,b)=>a.d-b.d)[0]
 $('poi').textContent=poi?.d<135?'◆  '+poi.p.en+' · '+Math.round(poi.d)+' m':''
 $('coords').textContent=(33.624-car.z/110920).toFixed(5)+'° N   '+(35.485+car.x/92500).toFixed(5)+'° E'
}
async function travel(p,initial=false){
 if(!p?.spawn||traveling||!renderer)return
 traveling=true;$('notice').textContent='Loading nearby roads…'
 try{
  const pilot=p===atlas.places[0]
  const [x,z,id]=pilot?[315.6,48.1,5432]:p.spawn,i=Math.floor(x/512),j=Math.floor(z/512)
  const data=await world.load(i,j)
  // Landmarks added without a surveyed road node start on the nearest mapped road.
  let near=[]
  if(id==null)for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)near.push(...(await world.load(a,b))[0])
  const candidates=id==null?near:data[0].filter(r=>pilot?r[5]===id:r[5]===id||r[6]===id)
  const r=id==null?candidates.filter(r=>r[4]>=3).sort((a,b)=>segment(x,z,a)[0]-segment(x,z,b)[0])[0]:candidates.sort((a,b)=>score(b)-score(a))[0]
  function score(r){return r[4]*10+Math.min(25,Math.hypot(r[2]-r[0],r[3]-r[1]))}
  if(!r)throw Error('Missing road')
  const sx=(r[0]+r[2])/2,sz=(r[1]+r[3])/2
  await world.prepare(sx,sz)
  activity.reset();car.spawn(sx,sz,r)
  clearTimeout(timer);$('toast').textContent=''
  if(p.kind==='landmark'&&(p.x-sx)*(r[2]-r[0])+(p.z-sz)*(r[3]-r[1])<0){
   car.angle+=Math.PI;car.safe=[sx,sz,car.angle];car.pose(0,true)
  }
  
  info();clearGPS();ready=true;world.failure=false
  $('play').disabled=false;$('start').textContent=initial?'Play':'Resume'
  localStorage.setItem('place',String(p.id))
  if(!initial)change('drive')
  return true
 }catch(e){console.error(e);$('notice').textContent='Road tile unavailable. Choose another location.';if(initial)change('map')}
 finally{traveling=false}
}
function select(p,focus=true){
 if(!p)return
 $('scan').hidden=p!==temple||!renderer
 atlas.selected=p
 $('pin').textContent=p.en+(p.ar===p.en?'':' · '+p.ar)
 $('status').textContent=(p.zone?'Iklim register · ': 'Lebanon · ')+p.kind+' · '+(!renderer?'Map only · WebGL 2 unavailable':!p.spawn?'Map only · No nearby connected road':p.kind==='landmark'?'Mapped site · Approximate scenery':p===atlas.places[0]?'Chehim pilot':['Barja','Jiyeh','Saida','Beirut'].includes(p.en)?'Spawn tested':'Generated 3D · Untested')
 $('travel').disabled=!p.spawn||!renderer;$('route').disabled=!ready||!p.spawn;$('notice').textContent=''
 if(focus){
  atlas.scale=.048;atlas.x=p.x-(innerWidth>720?160:0)/atlas.scale;atlas.z=p.z+(innerWidth>720?0:innerHeight*.19)/atlas.scale
 }
 atlas.draw()
}
function results(){
 const q=norm($('search').value),f=atlas.filter=$('filter').value
 $('trips').hidden=!!q||!!f||!ready
 const list=atlas.places.filter(p=>(!f||(f==='zone'?p.zone:f==='city'?['city','town'].includes(p.kind):p.kind===f))&&norm(p.alt).includes(q))
 const rank=p=>[p.en,p.ar,...p.alt.split(' ')].some(v=>norm(v)===q)?0:norm(p.en).startsWith(q)?1:2
 if(q)list.sort((a,b)=>rank(a)-rank(b))
 $('results').replaceChildren()
 for(const p of list.slice(0,100)){
  const b=document.createElement('button'),span=document.createElement('span')
  b.textContent=p.en;span.textContent=p.ar===p.en?p.kind:p.ar;b.append(span);b.onclick=()=>select(p);$('results').append(b)
 }
 if(!list.length)$('results').textContent='No matching places'
 if(q&&list.length)select(list[0])
 atlas.draw()
}
function clearGPS(){job++;atlas.destination=null;atlas.path=[];$('gps').textContent='';$('clear').hidden=true}
async function startDrive(name){
 if(traveling||!ready)return
 const token=++job
 try{
  const path=(await (await fetch('/data/drives.json')).json())[name]
  if(mode!=='map'||job!==token||!await travel(atlas.places[0]))return
  atlas.path=path;atlas.destination=atlas.places.find(p=>p.en===name)
  $('clear').hidden=false
  guidance();toast(name==='Jiyeh'?'Chehim → Barja → Jiyeh':'Chehim → Mazboud')
 }catch(e){$('notice').textContent='Unable to load drive'}
}
$('coastal').onclick=()=>startDrive('Jiyeh')
$('valley').onclick=()=>startDrive('Mazboud')
function route(){
 const p=atlas.selected,d=world.closest(car.x,car.z)
 if(!d.r){$('notice').textContent='Return to a mapped road first.';return}
 $('notice').textContent='Calculating road route…'
 const request=++job
 gps.onmessage=({data})=>{
  if(data.id!==job)return
  if(data.error){$('notice').textContent=data.error;return}
  atlas.path=data.path;atlas.destination=p;$('clear').hidden=false
  $('notice').textContent='GPS active · '+p.en;atlas.draw();guidance()
 }
 gps.postMessage([d.node,p===atlas.places[0]?5432:p.spawn[2],request])
}
function guidance(){
 const path=atlas.path
 if(!path.length)return
 let idx=0,d=Infinity
 for(let i=0;i<Math.min(path.length-1,18);i++){
  const [m]=segment(car.x,car.z,[...path[i],...path[i+1]])
  if(m<d){idx=i;d=m}
 }
 if(idx)path.splice(0,idx)
 let distance=Math.hypot(car.x-path[0][0],car.z-path[0][1])
 if(path.length>1)distance=Math.hypot(car.x-path[1][0],car.z-path[1][1])
 for(let i=2;i<path.length;i++)distance+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
 if(distance<18){toast('Arrived · '+atlas.destination.en);clearGPS();return}
 const [x,z]=path[Math.min(2,path.length-1)],angle=Math.atan2(x-car.x,car.z-z)-car.angle
 $('gps').textContent=(Math.cos(angle)<-.5?'↶':Math.sin(angle)>.38?'↱':Math.sin(angle)<-.38?'↰':'↑')+'  '+atlas.destination.en+' · '+(distance>1000?(distance/1000).toFixed(1)+' km':Math.round(distance)+' m')
}
function model(i){
 car.model(i);const m=models[i]
 $('carname').textContent=m.name;$('spec').textContent=m.type+' · '+m.base+' m wheelbase · Driver cabin'
 Array.from($('cars').children).forEach((el:any,k)=>el.classList.toggle('active',k===i));localStorage.setItem('model',i)
}
models.forEach((m,i)=>{const b=document.createElement('button');b.textContent=m.name+'  /  '+m.type;b.onclick=()=>model(i);$('cars').append(b)})
for(const color of ['#c42424','#efe9da','#204a43','#4262ae','#242733','#db8733']){
 const b=document.createElement('button');b.style.background=color;b.title=color
 b.onclick=()=>{car.paint.color.set(color);localStorage.setItem('paint',color);$('colors').querySelector('.active')?.classList.remove('active');b.classList.add('active')}
 $('colors').append(b);if(color===(localStorage.paint||'#c42424'))b.click()
}
model(+localStorage.model||0)
function horn(){
 const ac=audio??=new AudioContext()
 for(const f of [350,440]){
  const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;o.type='sawtooth';g.gain.value=.045
  g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.4);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.41)
 }
}
let audio:AudioContext, motor:Engine,citySound:StreetAudio
function engine(){
 if(!window.AudioContext)return
 const ac=audio??=new AudioContext()
 ac.resume()
 motor??=new Engine(ac)
 citySound??=new StreetAudio(ac)
 citySound.enable($('streetLife').checked)
 emergencyAudio(ac,true)
}
const actions={
 play:()=>{if(ready){change('drive');$('start').textContent='Resume'}},mapBtn:()=>change('map'),radar:()=>change('map'),
 garageBtn:()=>change('garage'),settingsBtn:()=>change('settings'),done:close,back:close,go:()=>ready&&change('drive'),
 pause:()=>change('home'),cam:()=>{motion.reset();bonnet=!bonnet;orbit=tilt=0},light:()=>{$('light').classList.toggle('active',car.lights=!car.lights)},
 reset:respawn,fit:()=>atlas.fit(),plus:()=>atlas.zoom(1.6),minus:()=>atlas.zoom(.625),
 locate:()=>{atlas.x=car.x;atlas.z=car.z;atlas.scale=.32;atlas.draw()},
 travel:()=>travel(atlas.selected),route,clear:()=>{clearGPS();atlas.draw();$('notice').textContent=''}
}
for(const [id,fn] of Object.entries(actions))$(id).onclick=fn
$('search').oninput=results;$('filter').onchange=results
$('finish').value=setCoating(car.paint,localStorage.getItem('finish')||'Clearcoat')
$('finish').onchange=()=>{
 localStorage.setItem('finish',setCoating(car.paint,$('finish').value))
 $('finish').blur()
}
for(const id of ['weather','cycle','streetLife']){
 const el=$(id)
 if(id==='weather')el.selectedIndex=Number(localStorage.getItem(id)||0)
 else el.checked=localStorage.getItem(id)?localStorage.getItem(id)==='on':id==='streetLife'
 el.onchange=()=>{localStorage.setItem(id,id==='weather'?String(el.selectedIndex):el.checked?'on':'off');settings();if(id==='streetLife')activity.reset()}
}
$('haze').selectedIndex=climate.haze=Number(localStorage.haze??1)
$('haze').onchange=()=>{
 climate.haze=$('haze').selectedIndex;localStorage.haze=String(climate.haze)
 motion.reset();$('haze').blur()
}
$('blur').checked=localStorage.blur!=='off'
$('blur').onchange=()=>{localStorage.blur=$('blur').checked?'on':'off';motion.reset()}
for(const id of ['time','quality']){$(id).selectedIndex=Number(localStorage[id]??$(id).selectedIndex);$(id).onchange=()=>{localStorage[id]=$(id).selectedIndex;settings();if(id==='quality')activity.reset()}}
addEventListener('keydown',e=>{
 if(e.repeat||!atlas.places.length)return
 if(car.flooded){
  if(e.code==='KeyR'||e.code==='Enter')respawn()
  return
 }
 if(e.code==='Escape'){if(mode==='home'&&!playing)change('settings');else close();return}
 if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
 if(mode==='archive')return
 if(e.code==='KeyM'){if(mode==='map')close();else if(atlas.places.length)change('map');return}
 if(!ready)return
 if(e.code==='KeyG'){if(mode==='garage')close();else change('garage');return}
 if(mode==='home'&&e.code==='Enter'){e.preventDefault();actions.play()}
 if(mode!=='drive')return
 e.preventDefault();keys.add(e.code)
 ;({KeyC:actions.cam,KeyR:actions.reset,KeyL:actions.light,KeyH:horn})[e.code]?.()
})
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear())
for(const b of document.querySelectorAll<HTMLElement>('[data-key]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key!)}
 b.onlostpointercapture=()=>keys.delete(b.dataset.key!)
}
$('view').onwheel=e=>{if(mode==='archive')archive.distance=clamp(archive.distance+e.deltaY*.01,10,36)}
$('view').onpointerdown=e=>{if(mode==='archive'){drag=[e.clientX,e.clientY,archive.yaw,archive.pitch];$('view').setPointerCapture(e.pointerId);return}drag=[e.clientX,e.clientY,orbit,tilt];$('view').setPointerCapture(e.pointerId)}
$('view').onpointermove=e=>{if(drag&&mode==='archive'){archive.yaw=clamp(drag[2]+(drag[0]-e.clientX)*.002,-.56,.56);archive.pitch=clamp(drag[3]+(e.clientY-drag[1])*.002,-.35,.35);return}if(drag){orbit=drag[2]+(drag[0]-e.clientX)*.009;tilt=clamp(drag[3]+(e.clientY-drag[1])*.016,-1,6)}}
$('view').onlostpointercapture=()=>drag=null
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='drive')change('home')})
addEventListener('resize',settings)
let bearing=0,slope=0
let landmarkBlend=0
let before=performance.now(),acc=0,tick=0,frames=0,fps=0,lastFPS=0
function frame(now,single=false){
 if(!single)requestAnimationFrame(frame)
 const dt=Math.min(.1,(now-before)/1000);before=now
 if(!ready||mode==='map'||traveling)return
 if(mode==='archive'){archive.render(renderer);return}
 world.stream(car.x,car.z)
 if(world.failure){toast('Tile load failed · Recover or fast travel');world.failure=false}
 if(mode==='drive'){
  const traffic=$('streetLife').checked
  if(traffic)citySound?.update(activity,car,bearing+orbit)
  car.wetness=roadWet.value
  if(!car.flooded)acc+=dt
  while(acc>=1/120){

   const speed=Math.abs(car.v),beforeImpact=car.impact
   car.step(1/120,keys)
   if(car.flooded){
    citySound?.enable(false);floodedAt=now;acc=0;keys.clear();bonnet=false;orbit=tilt=0
    document.body.dataset.flood='stall'
    motor?.bus.gain.setTargetAtTime(0,audio.currentTime,.11)
    hitSound=cue(audio,false);plume.clear()
    break
   }
   if(car.impact!==beforeImpact)motor?.crash(speed)
   if(traffic){
    const hit=activity.step(1/120,world,car)
    if(hit)motor?.crash(hit)
   }
   acc-=1/120
  }
  if(car.flooded){
   const elapsed=(now-floodedAt)/1000
   const sign=car.entrySpeed<0?-1:1
   const drift=sign*(2.5+Math.min(3,Math.abs(car.entrySpeed)*.24))*(1-Math.exp(-elapsed*1.72))
   car.group.position.set(car.x+drift*Math.sin(car.angle),T.MathUtils.lerp(car.y,.15,Math.min(1,elapsed/2.6)),car.z-drift*Math.cos(car.angle))
   car.group.rotation.x=T.MathUtils.lerp(car.pitch,-.16*sign,Math.min(1,elapsed/1.5))
   if(!ended&&elapsed>=3){
    ended=true;document.body.dataset.flood='end'
    hitSound?.disconnect();hitSound=cue(audio,true)
   }
  }else motor?.update(car,keys.has('KeyW')&&car.v>=0||keys.has('KeyS')&&car.v<=0)
  if(!drag)orbit*=Math.exp(-dt*3)
  $('gear').textContent=car.v<-.2?'R':car.v<.2?'N':'D'+car.gear
  $('speed').textContent=String(Math.round(Math.abs(car.v)*3.6)).padStart(3,'0')
  $('bar').style.width=Math.abs(car.v)*1.9+'%'
  if(now-tick>125){info();guidance();atlas.draw(true);tick=now}
 }
 const showcase=mode!=='drive',hood=!showcase&&bonnet
 const follow=1-Math.exp(-dt*8)
 if(showcase||hood||Math.hypot(camera.position.x-car.x,camera.position.z-car.z)>20){bearing=car.angle;slope=car.pitch}
 else{
  bearing+=Math.atan2(Math.sin(car.angle-bearing),Math.cos(car.angle-bearing))*follow
  slope+=(car.pitch-slope)*follow
 }
 const landmarkView=!showcase&&!hood&&!drag&&Math.abs(car.v)<.1&&Math.hypot(car.x-1985.65,car.z+30003.5)<.2
 landmarkBlend+=((landmarkView?1:0)-landmarkBlend)*(1-Math.exp(-dt*5))
 if(showcase||hood)landmarkBlend=0
 const floodPan=car.flooded?Math.min(1,(now-floodedAt)/3400):0
 const a=bearing+orbit+.55*floodPan-.42*landmarkBlend+(mode==='garage'?now*.00035:showcase?-.64:0)
 const s=Math.sin(a),c=Math.cos(a),r=hood?-.87:showcase?(innerWidth<720?8:5.3):(innerWidth<720?9.5:6.7)
 const x=car.x-r*s,z=car.z+r*c
 const y=Math.max(world.height(x,z)+.85,car.y+(hood?1.31:mode==='garage'?1.31:showcase?1.85:3.05)+tilt-r*Math.sin(mode==='garage'?0:slope))
 camera.position.set(x,y+2.2*floodPan,z)
 const offset=showcase&&innerWidth>720?-1.85:0
 const ahead=car.flooded?Math.sign(car.entrySpeed)*3:showcase?0:hood?18:innerWidth<720?3.5:6
 camera.lookAt(car.x+s*ahead+c*offset,car.y+(showcase?.79:hood?.78:.88+3.92*landmarkBlend)+ahead*Math.sin(slope),car.z-c*ahead+s*offset)
 sky.position.copy(camera.position)
 sun.position.set(car.x-68,car.y+($('time').selectedIndex?25:56),car.z+45);sun.target.position.copy(car.group.position)
 climate.update(dt,scene,sun,skyLight,camera,$('weather').selectedIndex,$('time').selectedIndex,$('cycle').checked,sky)
 if(mode==='drive'&&!single&&$('streetLife').checked)activity.update(dt,world,car,night.value>.5,camera)
 if(mode==='drive'&&!single)plume.update(dt,car,keys.has('Space'),renderer.domElement.height,$('time').selectedIndex)
 world.sea.update(world,scene,sky,sun)
 motion.draw(renderer,scene,camera,car,dt,!single&&mode==='drive'&&quality.value>0&&$('blur').checked,!single&&mode==='drive'&&quality.value===2)
 frames++;if(now-lastFPS>1000){fps=frames*1000/(now-lastFPS);frames=0;lastFPS=now
  if(mode==='drive'&&world.tiles.size===9){
   adaptCoast(fps)
   const cap=[185,300,355][quality.value]
   world.radius=clamp(world.radius+(fps<36?-24:fps>55?12:0),144,cap)
  }
 }
}
async function boot(){
 try{graphics()}catch(e){console.warn(e);renderer=null}
 try{
  await world.init();await atlas.init()
  if(!renderer){change('map');$('back').style.display='none';return}
  await travel(atlas.places.find(p=>String(p.id)===localStorage.place)||atlas.places[0],true)
  requestAnimationFrame(frame)
 }catch(e){console.error(e);$('start').textContent='Data unavailable · Reload';toast('Could not load national data')}
}
if(import.meta.env.DEV)Object.assign(window,{game:{get sound(){return citySound},car,world,atlas,activity,climate,archive,plume,motion,sky,renderCheck:()=>{const t=mode;mode='drive';acc=0;bearing=car.angle;slope=car.pitch;before=performance.now();frame(before,true);mode=t},get fps(){return fps},get mode(){return mode}}})
boot()

