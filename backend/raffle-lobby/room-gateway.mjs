import {WebSocketServer} from 'ws';
import {RaffleLobby} from './room-engine.mjs';
export function createRaffleLobbyGateway({authorize,origin,proxyCheck=()=>true,now=Date.now}){
 const wss=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
 const rounds=new Map(),clients=new Map();let previous=now();
 const safe=(ws,m)=>{if(ws.readyState===1&&ws.bufferedAmount<100000)ws.send(JSON.stringify(m))};
 function drop(ws){const c=clients.get(ws);if(!c)return;clients.delete(ws);if(c.round.clients.get(c.id)===ws){c.round.clients.delete(c.id);c.round.engine.remove(c.id);if(!c.round.clients.size)rounds.delete(c.round.id);}}
 function accept(req,socket,head){
  const reject=()=>{if(!socket.destroyed){socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');socket.destroy()}};
  if(req.url!=='/sorteo/sala/socket')return false;
  (async()=>{try{
   if(req.headers.origin!==origin||!proxyCheck(req))return reject();
   const info=await authorize(req);if(!info?.id||!info?.roundId||(!info.admin&&!(info.tickets>0)))return reject();
   let round=rounds.get(info.roundId);if(!round){round={id:info.roundId,engine:new RaffleLobby(),clients:new Map()};rounds.set(round.id,round);}
   if(round.clients.size>=200&&!round.clients.has(info.id))return reject();
   wss.handleUpgrade(req,socket,head,ws=>{
    round.meta=info.meta??round.meta;const existing=round.clients.get(info.id);if(existing){drop(existing);existing.close(1000,'replaced');rounds.set(round.id,round);}
    const p=round.engine.add(info.id,info),client={id:info.id,req,round,check:now(),rateAt:now(),rate:0};clients.set(ws,client);round.clients.set(info.id,ws);
    ws.on('error',()=>{});ws.on('close',()=>drop(ws));
    ws.on('message',raw=>{if(!clients.has(ws))return;const t=now();if(t-client.rateAt>=1000){client.rateAt=t;client.rate=0;}if(++client.rate>45){ws.close(1008,'rate');return}try{const m=JSON.parse(raw.toString());round.engine.input(p.id,m)}catch{ws.close(1008,'invalid')}});
    safe(ws,{type:'welcome',id:info.id,roundId:info.roundId});
   });
  }catch{reject()}})();return true;
 }
 const tick=setInterval(()=>{const t=now(),dt=t-previous;previous=t;for(const round of rounds.values()){round.engine.step(dt);const snap={type:'state',players:round.engine.snapshot(),meta:round.meta};for(const ws of round.clients.values())safe(ws,snap)}},50);tick.unref();
 // Revoke removed users, expired sessions, and finished/changed rounds on the server.
 const check=setInterval(()=>{for(const [ws,c] of clients){if(c.checking)continue;c.checking=true;Promise.resolve(authorize(c.req)).then(info=>{if(!clients.has(ws))return;if(!info||info.id!==c.id||info.roundId!==c.round.id||(!info.admin&&!(info.tickets>0))){ws.close(1008,'room_access');return}const p=c.round.engine.players.get(c.id);if(p){p.tickets=info.tickets;p.composition=info.composition??null;c.round.meta=info.meta??c.round.meta;}}).catch(()=>ws.close(1013,'room_unavailable')).finally(()=>{c.checking=false})}},5000);check.unref();
 return {accept,close:async()=>{clearInterval(tick);clearInterval(check);for(const ws of clients.keys())ws.terminate();await new Promise(r=>wss.close(r))}};
}
