import {test} from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import {WebSocket} from 'ws';import {createRaffleLobbyGateway} from '../backend/raffle-lobby/room-gateway.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('dos conexiones reales: agarrar, mover, soltar, empujar y comprobar límites',async()=>{
 const users={A:{id:'A',nick:'A',roundId:'r1',tickets:5},B:{id:'B',nick:'B',roundId:'r1',tickets:3},C:{id:'C',nick:'C',roundId:'r1',tickets:0}};
 const server=http.createServer(),origin='http://127.0.0.1';
 const gateway=createRaffleLobbyGateway({authorize:req=>users[req.headers['x-test-user']],origin});server.on('upgrade',(req,s,h)=>{if(!gateway.accept(req,s,h))s.destroy()});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='ws://127.0.0.1:'+server.address().port+'/sorteo/sala/socket';
 async function connect(user){const ws=new WebSocket(url,{origin,headers:{'x-test-user':user}});const state={ws,players:[]};ws.on('message',d=>{const m=JSON.parse(d);if(m.type==='state')state.players=m.players});await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej)});return state}
 const a=await connect('A'),b=await connect('B');
 const send=(c,m)=>c.ws.send(JSON.stringify(m));const state=(id)=>a.players.find(p=>p.id===id);
 async function until(f,limit=5000){const s=Date.now();while(!f()){if(Date.now()-s>limit)throw Error('timeout '+JSON.stringify(a.players));await delay(50)}}
 async function move(c,dx,dy,ms){for(let i=0;i<ms;i+=80){send(c,{type:'move',dx,dy});await delay(80)}send(c,{type:'move',dx:0,dy:0})}
 try{
 await until(()=>a.players.length===2&&b.players.length===2);
 await move(a,1,0,480);await until(()=>Math.hypot(state('A').x-state('B').x,state('A').y-state('B').y)<128);
 send(a,{type:'action',action:'grab'});await until(()=>state('B').heldBy==='A'&&b.players.find(p=>p.id==='B').heldBy==='A');
 const old=state('B').x;await move(a,1,0,500);await until(()=>state('B').x>old+30);
 send(b,{type:'action',action:'grab'});await until(()=>state('B').heldBy===null);
 await delay(800);const before=state('B').x;send(a,{type:'action',action:'push'});await until(()=>state('B').x>before+10);
 assert.equal(state('B').tickets,3);assert.equal(state('A').tickets,5);
 await move(b,1,0,3800);await until(()=>state('B').x>=1607);assert(state('B').x<=1608);
 assert.equal(b.players.find(p=>p.id==='B').tickets,3);assert(!b.players.some(p=>p.id==='C'));
 await assert.rejects(connect('C'));
 }finally{a.ws.terminate();b.ws.terminate();await gateway.close();await new Promise(r=>server.close(r))}
});
