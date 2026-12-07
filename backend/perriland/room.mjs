import {randomUUID} from 'node:crypto';import {performance} from 'node:perf_hooks';import {createRequire} from 'node:module';
import {BackendError} from '../repository.mjs';import {sessionKey} from '../security.mjs';import {pack,unpack} from './codec.mjs';
const require=createRequire(import.meta.url),{OverlayWorld,scene,E}=require('./vendor/src/world.cjs'),{FLAGS}=require('./vendor/src/reused/extras.cjs');
const fail=(s,c)=>{throw new BackendError(s,c)};
export class PerrilandRoom{
 constructor({store,clock=Date.now,autoTick=true}={}){this.store=store;this.clock=clock;this.autoTick=autoTick;this.world=this.makeWorld();this.actors=new Map();this.connections=new Set();this.observers=new Set();this.queue=Promise.resolve();this.pending=[];this.audits=[];this.saving=null;this.unconfirmedEvents=new Map();this.confirmedBalances=new Map();this.epoch=randomUUID();this.eventSequence=0;this.seq=0;this.opened=false;this.lastSave=0;this.balanceVersion=0;this.busy=false;this.timer=null;this.error=null;}
 makeWorld(){const w=new OverlayWorld({participants:[]});w.setBots(false);const original=w.respawn.bind(w);w.respawn=p=>{if(original(p))return true;const positions=[];for(let x=scene.floor.x+scene.radius+4;x<=scene.floor.x+scene.floor.w-scene.radius-4;x+=scene.radius*2+4)positions.push(x);positions.sort((a,b)=>Math.abs(a-scene.respawnCenterX)-Math.abs(b-scene.respawnCenterX));const y=scene.floor.y-scene.radius-scene.leg;for(const x of positions)if(w.freeAt(x,y,true,p)){Object.assign(p,{x,y,vx:0,vy:0,intent:0,flightIntent:0,dir:1,grounded:true,supportId:'floor',active:true,respawnAt:null,action:null,grabbedBy:null,reactionUntil:0,pushUntil:0,cooldownUntil:0,phase:0,slimePushUntil:0,nextThink:w.time+1});return true;}return false;};return w;}
 serial(work){const task=this.queue.then(work);this.queue=task.catch(()=>{});return task;}
 async open(){if(this.opened)return;const restored=await this.store.open();if(restored?.state)this.restore(restored.state);this.installEconomy();this.opened=true;if(this.autoTick){let last=performance.now(),acc=0;this.timer=setInterval(()=>{const now=performance.now();acc=Math.min(.1,acc+Math.min(.1,(now-last)/1000));last=now;if(this.busy||this.error)return;const steps=Math.min(6,Math.floor(acc/E.STEP));if(!steps)return;acc-=steps*E.STEP;this.busy=true;this.serial(async()=>{for(let i=0;i<steps;i++)await this.advance({waitForPersistence:false});}).catch(()=>{}).finally(()=>this.busy=false);},8);this.timer.unref?.();}}
 installEconomy(){const x=this.world.extras,original=x.scores;this.recording=false;x.scores=new Proxy(original,{set:(target,id,value)=>{const delta=value-(target[id]??0);target[id]=value;if(this.recording&&delta>0){const kind=delta===scene.coinPoints?'normal_coin':delta===scene.specialCoinPoints?'special_coin':null;if(!kind)throw Error('Unexpected PERRILAND reward');this.economicEvent(id,kind);}return true;}});const penalize=x.penalize.bind(x);x.penalize=p=>{if(this.recording)this.economicEvent(p.id,'void');penalize(p);};}
 economicEvent(id,kind){const actor=[...this.actors.values()].find(a=>a.id===id);if(!actor)return;const event={id:this.epoch+':'+ ++this.eventSequence,nick:actor.nick,kind,sessions:[...actor.sessions]};this.pending.push(event);this.unconfirmedEvents.set(event.id,event.nick);}
 capture(){const w=this.world;return pack({version:1,epoch:this.epoch,eventSequence:this.eventSequence,world:{time:w.time,serial:w.serial,paused:w.paused,contacts:w.contacts,events:w.events,lastEvent:w.lastEvent,players:w.players},actors:[...this.actors.values()].map(a=>({id:a.id,nick:a.nick,composition:a.composition,flag:a.flag,flagUntil:a.flagUntil,pendingFlag:a.pendingFlag,body:a.body})),systems:Object.fromEntries(['extras','enemies','bombs','jetpacks','equipment'].map(k=>[k,pack(w[k])]))});}
 restore(raw){const s=unpack(raw);if(s.version!==1)throw Error('Unsupported PERRILAND checkpoint');this.world=this.makeWorld();Object.assign(this.world,s.world);this.epoch=s.epoch;this.eventSequence=s.eventSequence;for(const k of ['extras','enemies','bombs','jetpacks','equipment'])Object.assign(this.world[k],s.systems[k]);this.actors=new Map(s.actors.map(a=>[a.nick,{...a,sessions:new Set(),owner:null,lastInput:0,lastSeen:0}]));for(const p of this.world.players){const actor=this.actors.get(p.name);if(actor)actor.body=p;p.intent=0;p.flightIntent=0;p.action=null;p.grabbedBy=null;}this.world.players=[];this.pending=[];}
 async context(user){return this.store.access(user);}
 async join(user,info){if(this.closed)fail(503,'perriland_closed');const joined=await this.serial(async()=>{await this.open();if(!info.configured||!info.available&&!info.isAdmin)fail(503,'perriland_disabled');let a=this.actors.get(user.nick);if(!a){a={id:randomUUID(),nick:user.nick,composition:info.composition,sessions:new Set(),owner:null,lastInput:0,lastSeen:this.clock(),flag:'none',flagUntil:0};this.actors.set(user.nick,a);const p={...this.world.template,id:a.id,name:a.nick,perrilogo:this.composition(a),active:false,respawnAt:0,intent:0,flightIntent:0,action:null,grabbedBy:null,vx:0,vy:0,slimePushUntil:0};this.world.players.push(p);this.world.respawn(p);}else{let p=this.world.get(a.id);if(!p&&a.body){p=a.body;a.body=null;this.world.players.push(p);p.intent=0;p.flightIntent=0;if(p.active&&!this.world.freeAt(p.x,p.y,true,p)){p.active=false;p.respawnAt=this.world.time;this.world.respawn(p);}}if(p&&!p.active&&!Number.isFinite(p.respawnAt)){p.respawnAt=this.world.time;this.world.respawn(p);}}
 a.composition=info.composition;a.sessions.add(sessionKey(user.token));a.lastSeen=this.clock();this.world.get(a.id).perrilogo=this.composition(a);this.world.extras.scores[a.id]=info.pc;this.confirmedBalances.set(a.nick,info.pc);return {id:a.id,persistence:this.flush()};});await joined.persistence;return {id:joined.id};}
 composition(a){return {fondo:a.composition.background,logo:a.composition.logo,marco:a.composition.frame};}
 async connect(user,socket,req,verify){return this.serial(()=>{const a=this.actors.get(user.nick);if(!a)throw Error('join required');if(!this.world.get(a.id)&&a.body){this.world.players.push(a.body);a.body=null;}const connection={user,socket,req,actor:a,lastSeq:0,lastCheck:this.clock(),verify,rateAt:this.clock(),rate:0};this.connections.add(connection);a.lastSeen=this.clock();socket.on('close',()=>{this.connections.delete(connection);this.serial(()=>{const owned=a.owner===connection;if(owned)a.owner=null;const p=this.world.get(a.id);if(p&&owned){p.intent=0;p.flightIntent=0;}if(p&&![...this.connections].some(c=>c.actor===a)){for(const holder of this.world.players)if(holder.action?.target===p.id)this.world.release(holder);this.world.release(p);p.intent=0;p.flightIntent=0;p.grabbedBy=null;a.body=p;this.world.players=this.world.players.filter(q=>q!==p);}a.lastSeen=this.clock();}).catch(()=>{});});this.send(connection);return connection;});}

 async observe(socket){
 return this.serial(()=>{
  if(this.closed||this.error||this.observers.size>=4||socket.readyState!==1){socket.close(1013);return;}
  this.observers.add(socket);
  socket.once('close',()=>this.observers.delete(socket));
  this.sendObservers([socket]);
 });
 }
 sendObservers(sockets=this.observers){
  if(!this.observers.size)return;
  const {time,paused,players,slimes,bombs,jetpacks,coin,specialCoin,particles,popups}=this.snapshot();
  const visualPlayers=players.map(({id,x,y,vx,vy,phase,active,grounded,supportId,dir,action,pose,perrilogo,pushUntil,jetpack,grabbedBy,flightIntent})=>
   ({id,x,y,vx,vy,phase,active,grounded,supportId,dir,action,pose,perrilogo,pushUntil,jetpack,grabbedBy,flightIntent}));
  const message=JSON.stringify({type:'state',time,paused,players:visualPlayers,slimes,bombs,jetpacks,coin,specialCoin,particles,popups});
  for(const socket of sockets){
   if(socket.readyState!==1)continue;
   if(socket.bufferedAmount>512*1024)socket.close(1013,'slow_connection');
   else socket.send(message);
  }
 }

 send(c){if(c.socket.readyState!==1)return;if(c.socket.bufferedAmount>512*1024){c.socket.close(1013,'slow_connection');return;}c.socket.send(JSON.stringify({type:'state',...this.snapshot(),seq:++this.seq,you:c.actor.id,inputAck:c.appliedSeq??0,inputWaitMs:c.inputWaitMs??0,controller:!c.actor.owner||c.actor.owner===c,prediction:{player:pack(this.world.get(c.actor.id))}}));}
 snapshot(){const state=this.world.snapshot();for(const p of state.players){const a=this.actors.get(p.name);p.pc=this.confirmedBalances.get(p.name)??p.pc;if(a&&p.active&&a.flag!=='none'&&a.flagUntil>this.world.time&&!['grab','climb','ladder'].includes(p.action?.type)){const s=scene.characterScale,hand={x:Math.max(12*s,Math.min(scene.width-92*s,p.x+p.dir*24*s)),y:p.y-48*s};p.pose={item:a.flag,visible:true,flag:true,hands:[hand,{x:p.x-p.dir*38*s,y:p.y+14*s}],shape:{hand},phase:'bandera elevada'};}}const unsettled=new Set(this.unconfirmedEvents.values());const unsettledIds=new Set([...this.actors.values()].filter(a=>unsettled.has(a.nick)).map(a=>a.id));state.popups=state.popups.filter(popup=>!unsettledIds.has(popup.id));return {...state,economyPending:unsettled.size>0};}
 async flush(){
 if(this.error)fail(503,this.error);
 // Solo hay un guardado en curso. Quien necesita una barrera espera fuera de la cola de física.
 // Los ticks no acumulan promesas: los eventos nuevos se agrupan en el siguiente lote.
 if(this.saving){await this.saving;return this.flush();}
 const payload={commitId:randomUUID(),state:this.capture(),events:this.pending.splice(0),audits:this.audits.splice(0),nicks:[...this.actors.keys()]};
 this.balanceVersion++;
 const task=(async()=>{try{
 const result=await this.store.save(payload);
 for(const event of payload.events)this.unconfirmedEvents.delete(event.id);
 this.balanceVersion++;this.lastSave=this.clock();
 for(const [nick,pc]of Object.entries(result.balances??{})){this.confirmedBalances.set(nick,pc);const actor=this.actors.get(nick);if(actor)this.world.extras.scores[actor.id]=pc;}
 if(result.rejected?.length){const ids=new Set(result.rejected.map(nick=>this.actors.get(nick)?.id));this.world.extras.popups=this.world.extras.popups.filter(p=>!ids.has(p.id));}
 }catch(error){this.error='perriland_persistence_unavailable';for(const c of this.connections)c.socket.close(1013,this.error);for(const socket of this.observers)socket.close(1013,this.error);throw error;}})();
 this.saving=task.finally(()=>{this.saving=null;});return this.saving;
 }

 async advance({waitForPersistence=true}={}){if(this.error)fail(503,this.error);const now=this.clock();for(const a of this.actors.values()){if(a.pendingFlag!==undefined&&a.pendingFlag!==null&&a.flagUntil<=this.world.time){a.flag=a.pendingFlag;a.pendingFlag=null;}const p=this.world.get(a.id);if(!p)continue;if(a.owner&&now-a.lastInput>scene.inputLease){p.intent=0;p.flightIntent=0;a.owner=null;}if(![...this.connections].some(c=>c.actor===a)&&now-a.lastSeen>30000){for(const holder of this.world.players)if(holder.action?.target===p.id)this.world.release(holder);this.world.release(p);p.active=false;p.intent=0;p.flightIntent=0;p.action=null;p.grabbedBy=null;p.respawnAt=Infinity;}}
 this.recording=true;try{this.world.step();}finally{this.recording=false;}if(!this.saving&&(this.pending.length||now-this.lastSave>=5000)){const persistence=this.flush();if(waitForPersistence)await persistence;else persistence.catch(()=>{});}else if(waitForPersistence&&this.saving){await this.saving;if(this.pending.length)await this.flush();}if(!this.lastBroadcast||now-this.lastBroadcast>=1000/scene.snapshotFps){this.lastBroadcast=now;for(const c of this.connections)this.send(c);this.sendObservers();}
 for(const c of this.connections)if(now-c.lastCheck>=1000&&!c.validation){c.lastCheck=now;const balanceVersion=this.balanceVersion;c.validation=(async()=>{const user=await c.verify(c.req);if(!user||user.nick!==c.user.nick)throw Error('session_expired');return this.store.access(user);})().then(access=>this.serial(()=>{if(!this.connections.has(c))return;if(!access.available&&!access.isAdmin){c.socket.close(1008,'perriland_disabled');return;}c.actor.composition=access.composition;const player=this.world.get(c.actor.id);if(player)player.perrilogo=this.composition(c.actor);if(balanceVersion===this.balanceVersion){this.world.extras.scores[c.actor.id]=access.pc;this.confirmedBalances.set(c.actor.nick,access.pc);}if(c.socket.readyState===1)c.socket.send(JSON.stringify({type:'context',isAdmin:access.isAdmin,available:access.available,id:c.actor.id}));})).catch(()=>c.socket.close(1008,'session_expired')).finally(()=>c.validation=null);}

 }
 async command(c,body){
 if(this.error||this.closed)fail(503,this.error??'perriland_closed');
 if(!body||typeof body!=='object'||Array.isArray(body))fail(400,'invalid_request');
 const now=this.clock();if(now-c.rateAt>=1000){c.rateAt=now;c.rate=0;}if(++c.rate>40)fail(429,'too_many_inputs');
 const admin=['spawn_slime','spawn_bomb','spawn_jetpack','pause','reset','slime_auto'].includes(body.type);
 const allowed=admin?['type',...(['pause','slime_auto'].includes(body.type)?['value']:body.type==='reset'?[]:['x','y'])]:body.type==='input'?['type','x','y','seq']:body.type==='equip'?['type','item','seq']:['type','action','seq'];
 if(Object.keys(body).some(k=>!allowed.includes(k)))fail(400,'invalid_request');
 // Las lecturas de permisos y las barreras de persistencia no retienen las órdenes de movimiento.
 // save vuelve a verificar el permiso admin dentro de su transacción antes de registrar la acción.
 if(admin){const access=await this.store.access(c.user);if(!access.isAdmin)fail(403,'admin_required');
 if(['pause','slime_auto'].includes(body.type)&&typeof body.value!=='boolean')fail(400,'invalid_request');
 if(body.type==='reset')await this.flush();}
 const result=await this.serial(()=>{
 if(this.error||this.closed)fail(503,this.error??'perriland_closed');
 if(admin){
 if(body.type==='pause'){this.world.paused=body.value;for(const p of this.world.players){p.intent=0;p.flightIntent=0;}}
 else if(body.type==='slime_auto')this.world.enemies.setAuto(body.value);
 else if(body.type==='reset'){const old=this.actors,present=new Set(this.world.players.map(p=>p.id));this.world=this.makeWorld();this.actors=new Map();this.installEconomy();for(const a of old.values()){this.actors.set(a.nick,a);a.owner=null;a.flagUntil=0;a.pendingFlag=null;const p={...this.world.template,id:a.id,name:a.nick,perrilogo:this.composition(a),active:false,respawnAt:0,intent:0,flightIntent:0,slimePushUntil:0};if(present.has(a.id)){a.body=null;this.world.players.push(p);this.world.respawn(p);}else a.body=p;this.world.extras.scores[a.id]=this.confirmedBalances.get(a.nick)??0;}}
 else{const target={spawn_slime:this.world.enemies,spawn_bomb:this.world.bombs,spawn_jetpack:this.world.jetpacks}[body.type];target.spawn(body.x,body.y);}
 this.audits.push({id:randomUUID(),user:c.user,action:body.type,details:body});return {persistence:this.flush()};
 }
 if(!['input','action','equip'].includes(body.type)||!Number.isSafeInteger(body.seq)||body.seq<=c.lastSeq)fail(400,'invalid_input');c.lastSeq=body.seq;
 c.inputWaitMs=Math.max(0,this.clock()-now);const a=c.actor;if(a.owner&&a.owner!==c&&now-a.lastInput<=scene.inputLease)fail(409,'controller_in_use');a.owner=c;a.lastInput=now;a.lastSeen=now;const p=this.world.get(a.id);if(!p?.active||this.world.paused)return;
 if(body.type==='input'){if(![-1,0,1].includes(body.x)||![-1,0,1].includes(body.y))fail(400,'invalid_input');p.intent=body.x;p.flightIntent=body.y;}
 else if(body.type==='equip'){if(!['none',...FLAGS.map(f=>f.id)].includes(body.item))fail(400,'invalid_item');if(a.flagUntil>this.world.time)a.pendingFlag=body.item;else a.flag=body.item;}
 else{if(!['jump','grab','dash','climb','use'].includes(body.action))fail(400,'invalid_action');if(body.action==='use'){if(a.flag!=='none'&&!p.action&&a.flagUntil<=this.world.time)a.flagUntil=this.world.time+scene.flagDuration;}else this.world[body.action](p.id);}
 c.appliedSeq=body.seq;
 });
 if(result?.persistence){await result.persistence;for(const connection of this.connections)this.send(connection);this.sendObservers();}
 }

 async close(){if(this.closed)return;this.closed=true;clearInterval(this.timer);await this.queue;await Promise.allSettled([...this.connections].map(c=>c.validation).filter(Boolean));await this.queue;for(const c of this.connections)c.socket.close(1001,'server_shutdown');for(const socket of this.observers)socket.close(1001,'server_shutdown');try{if(this.saving)await this.saving.catch(()=>{});if(this.opened&&!this.error)await this.flush();}finally{await this.store.close();}}
}
