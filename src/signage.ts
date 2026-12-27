import * as T from 'three'

// One local atlas for both actual shop names and road labels. Lettering
// and exact locations along the frontage are illustrative.
export class Signs{
 rows=[]
 add(x,y,z,angle,width,ar,en,style){
  if(this.rows.length>=32)return
  this.rows.push({x,y,z,angle,width,ar,en,style})
 }
 finish(obj,X,Z){
  if(!this.rows.length)return
  const c=document.createElement('canvas')
  const rows=Math.ceil(this.rows.length/4)
  c.width=1024;c.height=rows*64
  const g=c.getContext('2d')!,pos=[],uv=[]
  this.rows.forEach(({x,y,z,angle,width,ar,en,style},i)=>{
   const a=i%4,b=Math.floor(i/4)
   g.save();g.translate(a*256,b*64)
   g.fillStyle=style==='road'?'#174966':style==='pharmacy'?'#19634f':['#843e2b','#334a43','#364258','#233432'][i%4]
   g.fillRect(0,0,256,64);g.strokeStyle='#e7e2bb';g.lineWidth=1.5;g.strokeRect(4,4,248,56)
   g.fillStyle='#fffaeb';g.textAlign='center';g.textBaseline='middle'
   const two=ar&&en&&ar!==en
   g.font='bold '+(two?22:28)+'px Arial'
   g.fillText(ar||en,128,two?19:31,229)
   if(two){g.font='bold 17px Arial';g.fillText(en,128,45,230)}
   g.restore()
   const h=Math.min(.91,width*.25)
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
    const t=(u-.5)*width
    pos.push(x-X+Math.cos(angle)*t,y+(v-.5)*h,z-Z-Math.sin(angle)*t)
    uv.push((a+.009+.982*u)/4,1-(b+.98-.96*v)/rows)
   }
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const m=new T.Mesh(geometry,new T.MeshBasicMaterial({map,side:T.DoubleSide}))
  m.userData.ownMap=true;obj.add(m)
 }
}
