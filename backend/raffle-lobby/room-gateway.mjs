import {WebSocketServer} from 'ws';
import {RaffleLobby} from './room-engine.mjs';
export function createRaffleLobbyGateway({authorize,origin,proxyCheck=()=>true,now=Date.now}){
 const wss=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
 const rounds=new Map(),clients=new Map();let previous=performance.now(),acc=0,lastBroadcast=0;
 // PerriLand: simulación 60 Hz, snapshots 30 Hz, máximos de 6 pasos de recuperación.
 const safe=(ws,m)=>{if(ws.readyState!==1)return;if(ws.bufferedAmount>512*1024){ws.close(1013,'slow_connection');return;}if(ws.bufferedAmount<128*1024)ws.send(JSON.stringify(m));};
 function setMeta(round,meta){if(!meta)return;if(round.meta?.winner&&!meta.winner)return;const {entrants,...compact}=meta;const signature=JSON.stringify(meta);if(round.metaSignature===signature)return;round.metaSignature=signature;round.meta=compact;round.fullMeta=meta;for(const ws of round.clients.values())safe(ws,{type:'room-meta',meta,serverTime:now()});}
 function publishMeta(id,meta){const round=rounds.get(id);if(round)setMeta(round,meta);}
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
    setMeta(round,info.meta);const existing=round.clients.get(info.id);if(existing){drop(existing);existing.close(1000,'replaced');rounds.set(round.id,round);}
    const p=round.engine.add(info.id,info),client={id:info.id,req,round,check:now(),rateAt:now(),rate:0,ack:0,failures:0,nextCheck:now()+4000+Math.random()*2000};clients.set(ws,client);round.clients.set(info.id,ws);
    ws.on('error',()=>{});ws.on('close',()=>drop(ws));
    ws.on('message',raw=>{if(!clients.has(ws))return;const t=now();if(t-client.rateAt>=1000){client.rateAt=t;client.rate=0;}if(++client.rate>60){ws.close(1008,'rate');return}try{const m=JSON.parse(raw.toString());if(m?.type==='ping'&&Number.isFinite(m.sentAt)){safe(ws,{type:'pong',sentAt:m.sentAt});return;}if(Number.isSafeInteger(m.seq)){if(m.seq<=client.ack)return;client.ack=m.seq;}round.engine.input(p.id,m)}catch{ws.close(1008,'invalid')}});
    safe(ws,{type:'welcome',id:info.id,roundId:info.roundId,admin:info.admin===true});if(round.fullMeta)safe(ws,{type:'room-meta',meta:round.fullMeta,serverTime:now()});
   });
  }catch{reject()}})();return true;
 }
 const tick=setInterval(()=>{const t=performance.now();acc=Math.min(100,acc+Math.max(0,Math.min(100,t-previous)));previous=t;const step=1000/60;let steps=Math.min(6,Math.floor(acc/step));acc-=steps*step;for(const round of rounds.values()){for(let i=0;i<steps;i++)round.engine.step(step);}if(t-lastBroadcast>=1000/30-1){lastBroadcast=t;for(const round of rounds.values()){const snap={type:'state',time:round.engine.clock/1000,players:round.engine.snapshot(),meta:round.meta};for(const ws of round.clients.values())safe(ws,{...snap,inputAck:clients.get(ws)?.ack??0});}}},8);tick.unref();
 // Revoke removed users, expired sessions, and finished/changed rounds on the server.
 const check=setInterval(()=>{for(const [ws,c] of clients){if(c.checking||now()<c.nextCheck)continue;c.checking=true;c.nextCheck=now()+5000;Promise.resolve(authorize(c.req)).then(info=>{if(!clients.has(ws))return;if(!info||info.id!==c.id||info.roundId!==c.round.id||(!info.admin&&!(info.tickets>0))){ws.close(1008,'room_access');return}c.failures=0;const p=c.round.engine.players.get(c.id);if(p){p.tickets=info.tickets;p.composition=info.composition??null;setMeta(c.round,info.meta);}}).catch(()=>{if(++c.failures>=2)ws.close(1013,'room_unavailable')}).finally(()=>{c.checking=false})}},500);check.unref();
 return {accept,publishMeta,close:async()=>{clearInterval(tick);clearInterval(check);for(const ws of clients.keys())ws.terminate();await new Promise(r=>wss.close(r))}};
}
