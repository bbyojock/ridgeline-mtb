export default {
 async fetch(req,env){
  let url=new URL(req.url)
  if(url.pathname!='/race')return env.ASSETS.fetch(req)
  if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('WebSocket required',{status:426})
  const origin=req.headers.get('Origin')
  if(origin&&origin!=='null'&&origin!==url.origin)return new Response('Origin',{status:403})
  const q=url.searchParams
  let n=q.get('n'),c=q.get('c'),code=q.get('code')||''
  if(!/^[23]$/.test(n)||!/^[0-5]$/.test(c)||!/^([A-Z0-9]{4,12})?$/.test(code))return new Response('Invalid queue',{status:400})
  return env.LOBBY.get(env.LOBBY.idFromName([c,n,code].join('/'))).fetch(req)
 }
}
function send(p,obj){
 if(!p.gone)try{p.ws.send(JSON.stringify(obj))}catch{}
}
function broadcast(group,obj){for(const p of group)send(p,obj)}
function board(r){
 let results=r.players.map(p=>({id:p.id,status:p.status,time:p.time||0}))
 broadcast(r.players,{t:'board',results})
}
export class Lobby{
 constructor(){this.waiting=[]}
 async fetch(req){
  let n=Number(new URL(req.url).searchParams.get('n'))
  const [client,ws]=Object.values(new WebSocketPair())
  ws.accept()
  const p={ws,stamp:Date.now(),last:0,status:'racing',penalty:0}
  const leave=()=>{
   if(p.gone)return
   p.gone=true;clearInterval(timer)
   if(!p.r){
    this.waiting=this.waiting.filter(x=>x!==p)
    broadcast(this.waiting,{t:'wait',count:this.waiting.length})
   }else if(p.status==='racing'){p.status='left';board(p.r)}
   try{ws.close(1000,'bye')}catch{}
  }
  let timer=setInterval(()=>{
   if(Date.now()-p.stamp>45000||(p.r&&Date.now()-p.r.start>1800000))leave()
  },15000)
  ws.addEventListener('close',leave);ws.addEventListener('error',leave)
  ws.addEventListener('message',e=>{
   if(p.gone)return
   if(typeof e.data!=='string'||e.data.length>2200)return leave()
   let m
   try{m=JSON.parse(e.data)}catch{return leave()}
   let now=Date.now();p.stamp=now
   if(m?.t==='ping'){send(p,{t:'pong',now});return}
   const r=p.r
   if(!r||p.status!=='racing'||now<r.start||!m)return
   if(m.t==='pose'&&now-p.last>=55){
    let a=m.a
    if(!Array.isArray(a)||a.length<3||a.length>160||!a.every(x=>Number.isFinite(x)&&Math.abs(x)<2e7))return
    if(a[0]>(now-r.start)*.044+12||a[0]<-500||a[0]>12050)return
    p.last=now;p.s=a[0]
    for(const other of r.players)if(other!==p)send(other,{t:'pose',id:p.id,a})
   }else if(m.t==='rescue'){p.penalty+=20000}
   else if(m.t==='dead'){p.status='dead';board(r)}
   else if(m.t==='finish'&&p.s>=11800&&m.s>=11940&&m.s<12050&&now-r.start>=286000){
    p.status='finish';p.time=now-r.start+p.penalty;board(r)
   }
  })
  this.waiting.push(p)
  if(this.waiting.length===n){
   const r={players:this.waiting,start:Date.now()+4000}
   this.waiting=[]
   r.players.forEach((x,i)=>{x.id=i+1;x.r=r;send(x,{t:'start',id:x.id,start:r.start,now:Date.now()})})
  }else broadcast(this.waiting,{t:'wait',count:this.waiting.length})
  return new Response(null,{status:101,webSocket:client})
 }
}
