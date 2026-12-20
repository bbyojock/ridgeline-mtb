import assert from 'node:assert/strict'
const sockets=[]
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function connect(n,code='TEST',course=1){
 const socket=new WebSocket('ws://127.0.0.1:8790/race?n='+n+'&c='+course+'&code='+code)
 sockets.push(socket)
 socket.msg=[]
 socket.onmessage=e=>socket.msg.push(JSON.parse(e.data))
 await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject})
 socket.sendJSON=x=>socket.send(JSON.stringify(x))
 return socket
}
try{
 const a=await connect(2),x=await connect(2,'TEST',2),y=await connect(2,'DIFF'),d=await connect(3)
 await wait(150)
 for(let p of sockets)assert.equal(p.msg.at(-1).count,1)
 const b=await connect(2),e=await connect(3),f=await connect(3)
 await wait(250)
 for(let g of [[a,b],[d,e,f]]){
 assert.equal(new Set(g.map(p=>p.msg.at(-1).start)).size,1)
 assert.deepEqual(g.map(p=>p.msg.at(-1).id),g.map((_,i)=>i+1))
 }
 assert(x.msg.at(-1).count===1&&y.msg.at(-1).count===1)
 await wait(4100)
 a.sendJSON({t:'pose',a:[2,1,3]});d.sendJSON({t:'pose',a:[3,1,2]})
 await wait(200)
 assert.equal(b.msg.at(-1).a[0],2)
 for(let p of [e,f])assert.equal(p.msg.at(-1).a[0],3)
 a.close();d.sendJSON({t:'dead'})
 await wait(300)
 assert.equal(b.msg.at(-1).results[0].status,'left')
 assert.equal(f.msg.at(-1).results[0].status,'dead')
 console.log('PASS 2/3 matching, course and room isolation, relay, disconnect and DNF')
}finally{for(let p of sockets)p.close()}
