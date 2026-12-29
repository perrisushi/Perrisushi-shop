import {randomBytes} from 'node:crypto';import {equalText} from '../security.mjs';import {WebSocketServer} from 'ws';
import {PerrilandRoom} from './room.mjs';import {createPerrilandStore} from './store.mjs';import {BackendError} from '../repository.mjs';
export function createPerriland({pool,enabled=false,moderation,store,autoTick=true,obsKey}={}){
 store??=createPerrilandStore({pool,enabled,moderation});const room=new PerrilandRoom({store,autoTick}),tickets=new Map();let wss;
 if(obsKey&&!/^[a-f0-9]{64}$/.test(obsKey))throw Error('PW2_PERRILAND_OBS_KEY debe tener 64 caracteres hexadecimales en minúscula');
 const obsEnabled=Boolean(store.configured&&obsKey);
 const api={room,configured:store.configured,
 async context(user){const c=await room.context(user);return {configured:c.configured,available:c.available,isAdmin:c.isAdmin,message:c.message};},
 async join(user,body){if(!body||Object.keys(body).length)throw new BackendError(400,'invalid_request');const info=await room.context(user);if(!info.configured||!info.available&&!info.isAdmin)throw new BackendError(503,'perriland_disabled');const result=await room.join(user,info);for(const [id,t]of tickets)if(t.expires<Date.now())tickets.delete(id);const ticket=randomBytes(24).toString('hex');tickets.set(ticket,{user,expires:Date.now()+15000,isAdmin:info.isAdmin});return {...result,ticket,isAdmin:info.isAdmin,available:info.available};},
 attach(server,{authenticate,origin,proxySecret}){wss=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false,handleProtocols:protocols=>protocols.has('pw2-perriland-obs')?'pw2-perriland-obs':[...protocols].find(p=>p.startsWith('pw2-perriland.'))});server.on('upgrade',async(req,socket,head)=>{if(req.url==='/sorteo/sala/socket')return;const reject=()=>{socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');socket.destroy();};try{if(req.headers.origin!==origin||proxySecret&&!equalText(req.headers['x-perriweb-proxy-secret'],proxySecret))return reject();const protocol=String(req.headers['sec-websocket-protocol']??'');
 if(req.url==='/perriland/obs/socket'){
  const match=/^pw2-perriland-obs,\s*key\.([a-f0-9]{64})$/.exec(protocol);
  if(!obsEnabled||!match||!equalText(match[1],obsKey)||room.observers.size>=4)return reject();
  wss.handleUpgrade(req,socket,head,ws=>{
   ws.on('error',()=>{});
   ws.on('message',()=>ws.close(1008,'read_only'));
   room.observe(ws).catch(()=>ws.close(1013,'perriland_unavailable'));
  });
  return;
 }
 if(req.url!=='/perriland/socket')return reject();if(!/^pw2-perriland\.[a-f0-9]{48}$/.test(protocol))return reject();const key=protocol.slice(14),ticket=tickets.get(key);tickets.delete(key);if(!ticket||ticket.expires<Date.now())return reject();const user=await authenticate(req);if(!user||user.nick!==ticket.user.nick||user.token!==ticket.user.token)return reject();const info=await store.access(user);if(!info.available&&!info.isAdmin)return reject();wss.handleUpgrade(req,socket,head,async ws=>{try{const c=await room.connect(user,ws,req,authenticate);ws.send(JSON.stringify({type:'context',isAdmin:info.isAdmin,available:info.available,id:c.actor.id}));ws.on('error',()=>{});ws.on('message',bytes=>{const now=Date.now(),actor=c.actor;if(!actor.inputRateAt||now-actor.inputRateAt>=1000){actor.inputRateAt=now;actor.inputRate=0;}if(++actor.inputRate>60){ws.close(1008,'too_many_inputs');return;}let body;try{body=JSON.parse(bytes.toString());}catch{ws.close(1008,'invalid_message');return;}if(body?.type==='ping'&&Object.keys(body).length===2&&Number.isFinite(body.sentAt)&&body.sentAt>=0){if(ws.readyState===1)ws.send(JSON.stringify({type:'pong',sentAt:body.sentAt}));return;}room.command(c,body).catch(error=>{if(ws.readyState===1)ws.send(JSON.stringify({type:'error',error:error instanceof BackendError?error.code:'perriland_unavailable'}));});});}catch{ws.close(1013,'perriland_unavailable');}});}catch{reject();}});},
 async close(){tickets.clear();await room.close();for(const client of wss?.clients??[])client.terminate();if(wss)await new Promise(r=>wss.close(r));}
 };return api;
}
