// Compact directed adjacency lists. Running in a worker keeps routing off the render thread.
let graph:Promise<any>
async function load(){
 const res=await fetch('/data/graph.bin.gz')
 const a=new Int32Array(await (res.headers.get('content-encoding')==='gzip'?res:new Response(res.body!.pipeThrough(new DecompressionStream('gzip')))).arrayBuffer())
 const n=a[0],head=new Int32Array(n).fill(-1),to=new Int32Array(a.length-1-2*n),next=new Int32Array(to.length)
 let k=0
 function add(i,j){to[k]=j;next[k]=head[i];head[i]=k++}
 for(let i=1+2*n;i<a.length;i+=2){
  let u=a[i],v=a[i+1]
  if(v<0){v=~v;add(v,u)}
  add(u,v)
 }
 return {a,n,head,to,next}
}
self.onmessage=async({data:[start,end,id]})=>{
 try{
 const {a,n,head,to,next}=await(graph??=load())
 const x=i=>a[1+i*2]/10,z=i=>a[2+i*2]/10
 const dist=(i,j)=>Math.hypot(x(i)-x(j),z(i)-z(j))
 const cost=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),heap=[[0,start]]
 cost[start]=0
 while(heap.length){
  const [f,u]=heap[0],last=heap.pop()!
  if(heap.length){
   let i=0
   while(i*2+1<heap.length){
    let c=i*2+1
    if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++
    if(heap[c][0]>=last[0])break
    heap[i]=heap[c];i=c
   }
   heap[i]=last
  }
  if(u===end){
   const path=[]
   for(let p=u;p>=0;p=prev[p])path.push([x(p),z(p)])
   postMessage({id,path:path.reverse()});return
  }
  if(f>cost[u]+dist(u,end)+.001)continue
  for(let e=head[u];e!==-1;e=next[e]){
   const v=to[e],g=cost[u]+dist(u,v)
   if(g>=cost[v])continue
   cost[v]=g;prev[v]=u
   let i=heap.length,h=g+dist(v,end)
   while(i&&heap[(i-1)>>1][0]>h){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
   heap[i]=[h,v]
  }
 }
 postMessage({id,error:'No connected route'})
 }catch{postMessage({id,error:'Road graph unavailable'})}
}
