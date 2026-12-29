(()=>{
'use strict';
const world=document.querySelector('.world'),status=document.querySelector('.right .muted'),phase=document.querySelector('#phase'),prize=document.querySelector('#prize'),caption=document.querySelector('.caption'),grabButton=document.querySelector('[data-action="grab"]');
const W=1672,H=941,keys=new Set,pointers=new Map,nodes=new Map,photos=new Map;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,STEP=1000/60;
let self,players=[],goal=null,socket,closing=false,retry=0,retryTimer=0,lastReceived=0,connectedAt=0,seq=0,oneWay=86,latest=null,frames=[],offset=0,targetOffset=0,visualTime=0,lastFrame=0,pred=null,predAt=0,pending=[],correction={x:0,y:0,z:0},lastInput={dx:0,dy:0},lastSent=0,worldW=world.clientWidth,worldH=world.clientHeight;
new ResizeObserver(()=>{worldW=world.clientWidth;worldH=world.clientHeight}).observe(world);
const dirs={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down'};
function label(el,value){if(el.textContent!==value)el.textContent=value}
function clearVisual(){players=[];latest=null;frames=[];pred=null;pending=[];correction={x:0,y:0,z:0};visualTime=0;lastReceived=0;seq=0;lastSent=0;lastInput={dx:0,dy:0};for(const el of nodes.values())el.remove();nodes.clear();photos.clear()}
function eligible(p){return p&&!p.heldBy&&!p.grab&&!p.support&&!players.some(q=>q.support===p.id)&&Math.abs(p.pushX??0)<1&&Math.abs(p.pushY??0)<1}
function advance(t){
 if(!pred)return;const end=Math.min(t,lastReceived+150);let loops=0;
 while(predAt+STEP<=end+.001&&loops++<24){const dt=STEP/1000;pred.x=clamp(pred.x+pred.dx*285*dt,64,1608);pred.y=clamp(pred.y+pred.dy*285*dt,654,919);if(pred.z>0||pred.vz>0){pred.z+=pred.vz*dt-1150*dt*dt/2;pred.vz-=1150*dt;if(pred.z<=0){pred.z=0;pred.vz=0}}predAt+=STEP;}
}
function apply(m){if(!pred)return;if(m.type==='move'){pred.dx=m.dx;pred.dy=m.dy}else if(m.type==='action'&&m.action==='jump'&&pred.z<=.01&&pred.vz<=0)pred.vz=620}
function send(m){
 if(socket?.readyState!==WebSocket.OPEN)return;
 const t=performance.now(),message={...m,seq:++seq};
 socket.send(JSON.stringify(message));
 if(m.type==='move'||m.action==='jump'){
  advance(t);pending.push({message,at:t});if(pending.length>64)pending.shift();apply(message);
 }
}
function controls(){
 const inputs=new Set([...keys,...pointers.values()]);let dx=Number(inputs.has('right'))-Number(inputs.has('left')),dy=Number(inputs.has('down'))-Number(inputs.has('up'));
 const me=pred??players.find(p=>p.id===self);
 if(!dx&&!dy&&goal&&me){const vx=goal.x-me.x,vy=goal.y-me.y,d=Math.hypot(vx,vy);if(d<8){goal=null}else {const step=Math.min(1,d/25);dx=vx/d*step;dy=vy/d*step}}
 const d=Math.hypot(dx,dy);if(d>1){dx/=d;dy/=d}return {dx,dy}
}
function input(force=false){const v=controls(),t=performance.now();if(force||Math.abs(v.dx-lastInput.dx)>.035||Math.abs(v.dy-lastInput.dy)>.035||((v.dx||v.dy)&&t-lastSent>=350)){if(socket?.readyState===WebSocket.OPEN){send({type:'move',...v});lastInput=v;lastSent=t}}}
function clearInput(){keys.clear();pointers.clear();goal=null;input(true)}
const catalog=window.SalaPerrilogoCatalog.items;
const item=(id,layer,fallback)=>catalog.find(i=>i.id===id&&i.layer===layer&&i.active)?.src??catalog.find(i=>i.id===fallback)?.src;
function avatar(p){
 let el=nodes.get(p.id);
 if(!el){el=document.createElement('div');el.className='avatar';el.dataset.actorId=p.id;
 el.innerHTML='<div class="badge"><span class="nick"></span><br><span class="ticket"></span></div><div class="shadow"></div><i class="arm a"></i><i class="arm b"></i><i class="leg a"></i><i class="leg b"></i><div class="face"><img alt=""><img class="logo" alt=""><img alt=""></div>';el.style.left='0';el.style.top='0';el.style.transition='none';el.style.willChange='transform';world.append(el);nodes.set(p.id,el);}
 el.classList.toggle('me',p.id===self);el.classList.toggle('walk',p.moving);el.classList.toggle('grabbing',!!p.grab);el.classList.toggle('grabbed',!!p.heldBy);const partner=players.find(q=>q.id===(p.grab||p.heldBy));el.classList.toggle('reach-right',!!partner&&partner.x>=p.x);el.classList.toggle('reach-left',!!partner&&partner.x<p.x);
 label(el.querySelector('.nick'),p.nick);label(el.querySelector('.ticket'),p.tickets+' '+(p.tickets===1?'boleto':'boletos'));
 const comp=p.composition??{},key=[comp.background,comp.logo,comp.frame].join('|');
 if(photos.get(p.id)!==key){photos.set(p.id,key);const urls=[item(comp.background,'background','fondo-logo-negro'),item(comp.logo,'logo','logo-pelusa-1'),item(comp.frame,'frame','marco-basico')];[...el.querySelectorAll('img')].forEach((im,i)=>im.src=urls[i]);}
 el.classList.toggle('supporting',players.some(q=>q.support===p.id));el.dataset.support=p.support??'';el.dataset.height=p.z??0;el.dataset.floorX=p.x;el.dataset.floorY=p.y;el.dataset.grab=p.grab??'';el.dataset.heldBy=p.heldBy??'';
 return el;
}
function receive(m,t){
 const had=lastReceived>0,reset=!had||t-lastReceived>500||!latest||m.time<latest.time;
 advance(t);const old=pred?{x:pred.x+correction.x,y:pred.y+correction.y,z:pred.z+correction.z}:null;
 if(reset){frames=[];offset=targetOffset=t-m.time*1000;visualTime=0;pending=[]}
 else targetOffset=lerp(targetOffset,t-m.time*1000,.05);
 lastReceived=t;latest=m;retry=0;players=m.players;
 if(frames.at(-1)?.time===m.time)frames[frames.length-1]=m;else frames.push(m);if(frames.length>32)frames.shift();
 pending=pending.filter(i=>i.message.seq>m.inputAck&&t-i.at<=500);
 const me=players.find(p=>p.id===self);
 if(eligible(me)){
  pred={x:me.x,y:me.y,z:me.z??0,vz:me.vz??0,dx:me.dx??0,dy:me.dy??0};
  predAt=Math.max(t-250,Math.min(t-oneWay,pending[0]?.at??t));
  for(const i of pending){advance(i.at);apply(i.message)}advance(t);
  const smooth=old&&!reset&&Math.hypot(old.x-pred.x,old.y-pred.y)<80&&Math.abs(old.z-pred.z)<80;
  correction=smooth?{x:old.x-pred.x,y:old.y-pred.y,z:old.z-pred.z}:{x:0,y:0,z:0};
 }else {pred=null;correction={x:0,y:0,z:0};pending=[]}
 for(const p of players)avatar(p);for(const [id,el] of nodes){if(!players.some(p=>p.id===id)){el.remove();nodes.delete(id);photos.delete(id)}}
 label(caption,'Tus boletos: '+(me?.tickets??'—'));const a=m.meta??{};
 label(status,(a.count??players.filter(p=>p.tickets>0).length)+' participantes · '+(a.total??players.reduce((n,p)=>n+p.tickets,0))+' boletos');
 label(phase,a.winner?'¡Ganador: '+a.winner+'!':a.phase==='finished'?'Sorteo finalizado':'Esperando al sorteo');label(prize,a.prize??(a.phase==='closed'?'Inscripciones cerradas':a.phase==='standby'?'Inscripciones aún no abiertas':'Inscripciones abiertas'));
 label(grabButton,me?.grab||me?.heldBy?'Soltar':'Agarrar');
}
function frame(t){
 const elapsed=Math.max(0,Math.min(50,t-lastFrame));lastFrame=t;
 if(frames.length){
  // Same visual buffer and bounded drift as PerriLand: 100 ms delay / 150 ms cap.
  offset+=clamp(targetOffset-offset,-elapsed*.02,elapsed*.02);
  const first=frames[0],last=frames.at(-1);
  visualTime=Math.min(last.time,Math.max(first.time,visualTime,(t-offset-100)/1000,last.time-.15));
  let i=0;while(i<frames.length-1&&frames[i+1].time<visualTime)i++;
  const a=frames[i],b=frames[Math.min(i+1,frames.length-1)],f=b.time>a.time?clamp((visualTime-a.time)/(b.time-a.time),0,1):1;
  const before=new Map(a.players.map(p=>[p.id,p])),after=new Map(b.players.map(p=>[p.id,p]));
  advance(t);const decay=Math.exp(-elapsed/65);correction.x*=decay;correction.y*=decay;correction.z*=decay;
  for(const p of players){const el=nodes.get(p.id);if(!el)continue;const x=before.get(p.id),y=after.get(p.id);let v=p;
   if(x&&y&&Math.hypot(x.x-y.x,x.y-y.y)<150)v={...p,x:lerp(x.x,y.x,f),y:lerp(x.y,y.y,f),z:lerp(x.z??0,y.z??0,f)};
   if(p.id===self&&pred&&t-lastReceived<=500){v={...p,x:clamp(pred.x+correction.x,64,1608),y:clamp(pred.y+correction.y,654,919),z:Math.max(0,pred.z+correction.z)};el.classList.toggle('walk',!!(pred.dx||pred.dy));}
   el.style.transform='translate3d('+v.x/W*worldW+'px,'+(v.y-(v.z??0))/H*worldH+'px,0) translate(-50%,-100%)';el.style.zIndex=Math.round(v.y+(v.z??0)*2);
  }
 }
 requestAnimationFrame(frame);
}
function connect(){
 if(closing)return;clearTimeout(retryTimer);const scheme=location.protocol==='https:'?'wss:':'ws:';socket=new WebSocket(scheme+'//'+location.host+'/sorteo/sala/socket');const active=socket;connectedAt=0;
 active.addEventListener('open',()=>{if(active!==socket)return;connectedAt=performance.now();label(status,'Conectado');active.send(JSON.stringify({type:'ping',sentAt:performance.now()}));input(true)});
 active.addEventListener('message',e=>{if(active!==socket)return;const t=performance.now();let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==='welcome'){self=m.id;return}if(m.type==='pong'){oneWay=clamp((t-m.sentAt)/2,0,150);return}if(m.type==='state')receive(m,t)});
 active.addEventListener('close',e=>{if(active!==socket)return;clearVisual();keys.clear();pointers.clear();goal=null;if(closing)return;label(status,'Sin conexión');if(e.code===1008||e.reason==='replaced'||retry>=3){label(phase,e.reason==='replaced'?'Sala abierta en otra pestaña':'Acceso no disponible.');return}retry++;label(phase,'Reconectando…');retryTimer=setTimeout(connect,1500)});
 active.addEventListener('error',()=>{if(active===socket)label(status,'Conexión interrumpida')});
}
window.addEventListener('keydown',e=>{if(e.ctrlKey||e.altKey||e.metaKey)return;const dir=dirs[e.code];if(dir){e.preventDefault();if(!keys.has(dir)){keys.add(dir);goal=null;input(true)}return}const a={KeyE:'grab',KeyF:'push',Space:'jump'}[e.code];if(a&&!e.repeat){e.preventDefault();send({type:'action',action:a})}});
window.addEventListener('keyup',e=>{if(dirs[e.code]){keys.delete(dirs[e.code]);input(true)}});
window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()});
window.addEventListener('pagehide',()=>{closing=true;clearTimeout(retryTimer);clearInput();socket?.close()});
document.querySelectorAll('[data-dir]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.dataset.dir);goal=null;input(true)});['pointerup','pointercancel','lostpointercapture'].forEach(evt=>b.addEventListener(evt,e=>{if(pointers.delete(e.pointerId))input(true)}))});
document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>send({type:'action',action:b.dataset.action})));
document.querySelector('#exit').addEventListener('click',()=>{closing=true;socket?.close();location.href='/#raffles'});
world.addEventListener('pointerdown',e=>{if(e.button!==0)return;const r=world.getBoundingClientRect();goal={x:clamp((e.clientX-r.left)*W/r.width,64,1608),y:clamp((e.clientY-r.top)*H/r.height,654,919)};input(true)});
setInterval(()=>input(),50);setInterval(()=>{if(socket?.readyState===WebSocket.OPEN){const t=performance.now();if((lastReceived||connectedAt)&&t-(lastReceived||connectedAt)>3000){socket.close(4000,'stalled');return}socket.send(JSON.stringify({type:'ping',sentAt:t}))}},2000);
requestAnimationFrame(frame);connect();
})();
