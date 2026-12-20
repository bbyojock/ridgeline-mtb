import assert from 'node:assert/strict'
import {Lobby} from './worker.js'
let now=1000000
Date.now=()=>now
class Socket extends EventTarget{
 accept(){}
 send(json){this.last=JSON.parse(json)}
 close(){}
 emit(m){this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(m)}))}
}
globalThis.WebSocketPair=class{constructor(){this.client={};this.ws=new Socket()}}
globalThis.Response=class{}
const l=new Lobby(),req={url:'https://example.org/race?n=2&c=1'}
await l.fetch(req)
let a=l.waiting[0]
await l.fetch(req)
let b=a.r.players[1]
now=a.r.start+300000
for(let p of [a,b])p.ws.emit({t:'pose',a:[11937,0,0]})
a.ws.emit({t:'rescue'});a.ws.emit({t:'finish',s:11940})
now+=10000
b.ws.emit({t:'finish',s:11940})
assert.deepEqual(a.ws.last.results.map(x=>x.time),[320000,310000])
assert.deepEqual(a.ws.last,b.ws.last)
for(let p of [a,b])p.ws.dispatchEvent(new Event('close'))
console.log('PASS finish and penalty')
