const {abs,min,max,hypot,floor,round}=Math
const pick=(a,r)=>a[Math.min(a.length-1,Math.floor(r*a.length))]
const palette=[0xfff2d9,0xecd4b3,0xf5ebd7,0xf0b896,0xe0c097,0xd1cdc1,0xe7d5b9,0xfef5e8,0xc0c9bc,0xcab6a5,0xf4daad]

export const tint=(v,fallback)=>{
 const c=String(v||'').toLowerCase().trim()
 if(/^#[a-f0-9]{6}$/.test(c))return parseInt(c.substring(1),16)
 return ({grey:0xa7a6a1,white:0xffffff,'white stone':0xf6edd8,red:0xb75033,yellow:0xefd387,brown:0x795b43,green:0x417560,blue:0x4c7085,black:0x282929}[c]??fallback)
}
function seeded(id){
 let s=Math.imul(id^(id>>>16),0x45d9f3b)
 return ()=>{s=(s+0x6d2b79f5)|0;let h=Math.imul(s^(s>>>15),1|s);h^=h+Math.imul(h^(h>>>7),61|h);return ((h^(h>>>14))>>>0)/4294967296}
}
export const positive=v=>{const n=parseFloat(v);return n>0&&Number.isFinite(n)?n:0}
export function design(id:number,pts:number[][],elevation:number,data:any){
 const rand=seeded(id)
 const mapped=data.tags[id]||{}
 const survey=positive(mapped.height)||positive(mapped['building:levels'])||['mosque','ruins'].includes(mapped.building)?null:data.floors?.[id]
 const tags=survey?{...mapped,'building:levels':survey[0],height:survey[1]||undefined}:mapped
 const n=pts.length
 let x=0,z=0,area=0,longest=0,length=0
 for(let k=0;k<n;k++){
  const [a,b]=pts[k],[c,d]=pts[(k+1)%n],l=hypot(a-c,b-d)
  area+=a*d-b*c;x+=a;z+=b
  if(l>length){longest=k;length=l}
 }
 const side=Math.sign(area)||1
 area=abs(area)*.5;x/=n;z/=n
 const density=data.density[floor(z/64)*4096+floor(x/64)]??10
 const lon=35.485+x/92500,lat=33.624-z/110920
 const urbanCore=(lat>33.80&&lat<33.98&&lon<35.61)||(lat>34.38&&lat<34.49&&lon<35.89)
 const mountain=elevation>450,interior=lon>35.83&&elevation>680
 const kind=tags['building:use']||tags.building||''
 const high=density>32||urbanCore&&density>17
 const house=/^(house|detached|villa|bungalow|cabin|hut)$/.test(kind)
 const worship=/^(mosque|church|cathedral|monastery|chapel|temple)$/.test(kind)||tags.amenity==='place_of_worship'
 const shop=!!tags.shop||kind==='retail'||tags.zone==='retail'
 const publicUse=/^(school|university|hospital|clinic|townhall|college|kindergarten|education|public)$/.test(tags.amenity||kind)
 const complex=kind==='apartments'||kind==='hotel'||tags.tourism==='hotel'
 const service=/^(shed|garage|garages|carport|roof|farm_auxiliary|hut|service|barn|hangar|gatehouse)$/.test(kind)
 let family:string
 if(/^(demolished|destroyed|ruins|collapsed|abandoned)$/.test(kind))family='ruins'
 else if(worship)family=kind==='mosque'||tags.religion==='muslim'?'mosque':'sanctuary'
 else if(kind.includes('greenhouse')||tags.zone==='greenhouse_horticulture'&&!kind)family='greenhouse'
 else if(kind==='construction')family='frame'
 else if(service||area<43&&!complex&&!shop&&!publicUse)family='outbuilding'
 else if(publicUse)family='civic'
 else if(/^(warehouse|industrial|manufacture|factory|hangar|farm)$/.test(kind)||!kind&&(tags.zone==='industrial'||tags.zone==='farmyard'||area>950&&density<20&&elevation<1350))family='industrial'
 else if(tags.office||kind==='office'||kind==='commercial'||shop&&area>400||!kind&&tags.zone==='commercial'&&area>280)family='commercial'
 else if(shop)family='shop'
 else if(complex||!house&&(positive(tags['building:levels'])>=4||positive(tags.height)>12||high&&rand()<.72||area>260&&density>15)){
  family=rand()<(urbanCore?.49:.25)?'modern':'apartments'
 }else if(tags['building:material']==='stone'||tags.historic||rand()<(mountain&&!interior?.41:high?.1:.22))family='stone'
 else if(area>145&&rand()<.48)family='villa'
 else family=rand()<.48?'terrace':'plaster'
 const city=urbanCore&&density>15
 const tower=family==='apartments'||family==='modern'
 const single=['industrial','outbuilding','mosque','sanctuary','greenhouse'].includes(family)
 let levels=single?1:tower?round((city?4:3)+rand()*(city?6:3)):family==='commercial'?round(1+rand()*(high?6:2)):family==='civic'?2+floor(rand()*3):family==='stone'?1+Number(rand()<.74):1+floor(rand()*(high?4:3))
 if(kind==='bungalow')levels=1
 if(area<88&&family!=='commercial')levels=min(levels,2)
 const storey=({industrial:5.7+rand()*2.5,mosque:6.4,sanctuary:7,stone:3.58,greenhouse:2.5,outbuilding:2.76,civic:3.65}[family]||3.03+rand()*.36)
 const measured=positive(tags.height),count=positive(tags['building:levels'])
 if(count)levels=min(65,max(1,round(count)))
 else if(measured)levels=max(1,round(measured/storey))
 // Coarse neighbourhood support only. Prefer surveyed height and floors.
 const cell=((floor(z/64)+2048)*2560+floor(x/64)+768)*2
 const mean=(data.grid?.[cell]||0)*.5
 const guided=!measured&&!count&&!single&&family!=='ruins'&&kind!=='bungalow'&&mean>=3&&data.grid[cell+1]>=8
 if(guided){
  const nearby=min(tower?18:5,max(1,mean/storey))
  levels=max(tower?3:1,round(levels*.68+.32*nearby))
 }
 const height=min(240,measured||levels*storey)
 let roof=tags['roof:shape']
 if(!roof){
  if(family==='sanctuary'||family==='industrial'||family==='greenhouse')roof='gabled'
  else if(family==='mosque')roof='dome'
  else if(!tower&&levels<=3&&area<620&&rand()<({stone:.83,villa:.62,plaster:mountain?.32:.11,outbuilding:.12}[family]||0))roof='hipped'
  else roof='flat'
 }
 let wall=tint(tags['building:colour'],family==='stone'?pick([0xfff9e9,0xf3dbbb,0xf9dfaa,0xe5c7a6,0xe7e2d9],rand()):family==='modern'?pick([0xf5f2ee,0xeee1d4,0xd3d1c9,0xd5dfe6],rand()):pick(palette,rand()))
 // Shadow-normalized warm masonry samples from the two referenced street scenes.
 if(!tags['building:colour']&&urbanCore&&family!=='modern'&&!service&&id%3!==0)
  wall=lat>34?pick([0xd1c19f,0xb7aa90,0xe6d4b1],rand()):pick([0xc8b79d,0xe6dac9,0xcac2a6],rand())
 if(id===201251194)wall=0xd6ac74
 const roofColor=tint(tags['roof:colour'],pick([0xe5ae8d,0xeab08e,0xffd1ab,0xf09b72,0xc8957a,0xffe6d4],rand()))
 return {id,x,z,side,area,longest,length,density,family,wall,roof,roofColor,levels,height,tags,rand,high,tower,source:survey?'BBED':measured?'height':count?'levels':guided?'neighbourhood':'estimate'}
}

