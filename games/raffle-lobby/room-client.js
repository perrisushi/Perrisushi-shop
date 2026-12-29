(()=>{
'use strict';
const world=document.querySelector('.world'),status=document.querySelector('.right .muted'),phase=document.querySelector('#phase'),prize=document.querySelector('#prize'),caption=document.querySelector('.caption'),grabButton=document.querySelector('[data-action="grab"]');
const W=1672,H=941,keys=new Set,pointers=new Map,nodes=new Map,photos=new Map;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,STEP=1000/60,approach=(a,b,d)=>a<b?Math.min(b,a+d):Math.max(b,a-d);
let self,players=[],goal=null,socket,closing=false,retry=0,retryTimer=0,lastReceived=0,connectedAt=0,seq=0,oneWay=86,latest=null,frames=[],offset=0,targetOffset=0,visualTime=0,lastFrame=0,pred=null,predAt=0,pending=[],correction={x:0,y:0,z:0},lastInput={dx:0,dy:0},lastSent=0,worldW=world.clientWidth,worldH=world.clientHeight;
new ResizeObserver(()=>{worldW=world.clientWidth;worldH=world.clientHeight}).observe(world);
const dirs={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down'};
function label(el,value){if(el.textContent!==value)el.textContent=value}
const reel=document.querySelector('#reel'),adminControls=document.querySelector('#draw-controls'),entryButton=document.querySelector('#close-entries'),drawButton=document.querySelector('#draw'),cancelButton=document.querySelector('#draw-cancel'),feedback=document.querySelector('#draw-feedback');
const ticketPages=document.querySelector('#ticket-pages'),prevTickets=document.querySelector('#prev-tickets'),nextTickets=document.querySelector('#next-tickets'),pageLabel=document.querySelector('#ticket-page');let ticketPage=0;
let roomMeta=null,roomId=null,isAdmin=false,confirming=false,adminBusy=false,clockOffset=0,displayIndex=0,displayKey='',drawTimer=0,csrf=null,drawSignature='',lastIdle=0;
function drawCards(entries,index,won=false,idle=false){
 const mobile=matchMedia('(max-width:700px),(max-height:500px)').matches,cap=Math.max(1,Math.floor((reel.clientHeight-12)/(matchMedia('(max-height:500px)').matches?18:31))),paged=idle&&mobile&&entries.length>cap,pages=paged?Math.ceil(entries.length/cap):1;ticketPage=Math.min(ticketPage,pages-1);ticketPages.hidden=!paged;prevTickets.disabled=ticketPage===0;nextTickets.disabled=ticketPage>=pages-1;label(pageLabel,(ticketPage+1)+'/'+pages);const visible=paged?entries.slice(ticketPage*cap,(ticketPage+1)*cap):entries;const key=JSON.stringify(visible.map(e=>[e.nick,e.tickets]));
 if(displayKey!==key||!reel.firstElementChild){displayKey=key;
  if(!visible.length){const empty=document.createElement('span');empty.className='reel-empty';empty.textContent='Esperando participantes';reel.replaceChildren(empty);return}
  const cards=visible.map(e=>{const card=document.createElement('div'),nick=document.createElement('strong'),right=document.createElement('span'),marks=document.createElement('span'),tickets=document.createElement('small');card.className='candidate';nick.textContent=e.nick;right.className='ticket-group';marks.className='ticket-marks';marks.setAttribute('aria-hidden','true');
   for(let i=0;i<Math.max(0,Math.min(7,Number(e.tickets)||0));i++){const mark=document.createElement('i');marks.append(mark)}
   tickets.textContent=e.tickets?e.tickets+' '+(e.tickets===1?'boleto':'boletos'):'Ganador';right.append(marks,tickets);card.append(nick,right);return card});
  reel.replaceChildren(...cards);
 }
 reel.classList.toggle('win',won);reel.classList.toggle('idle',idle);reel.classList.toggle('racing',!idle&&!won);
 const selected=!idle?reel.children[index]:null;
 if(selected&&!selected.classList.contains('center')){
  reel.querySelector('.center')?.classList.remove('center');selected.classList.add('center');
  const top=selected.offsetTop-reel.clientHeight/2+selected.offsetHeight/2;reel.scrollTo({top:Math.max(0,top),behavior:'smooth'});
 }else if(idle)reel.querySelector('.center')?.classList.remove('center');
}
function syncControls(){
 const m=roomMeta??{};adminControls.hidden=!isAdmin||m.phase==='finished';
 entryButton.hidden=confirming||m.phase==='finished';label(entryButton,m.phase==='open'?'Cerrar inscripciones':m.phase==='closed'?'Reabrir inscripciones':'Abrir inscripciones');
 drawButton.hidden=m.phase!=='closed';drawButton.disabled=adminBusy||!m.count;entryButton.disabled=adminBusy;cancelButton.hidden=!confirming;label(drawButton,confirming?'Confirmar sorteo':'Sortear');
}
function applyMeta(meta,serverTime){
 if(!meta)return;if(Number.isFinite(serverTime))clockOffset=serverTime-Date.now();
 const changed=roomMeta?.phase!==meta.phase;roomMeta={...roomMeta,...meta};
 if(changed){confirming=false;ticketPage=0;}
 label(prize,roomMeta.prize??'');syncControls();updateReel();
}
function updateReel(){
 if(!roomMeta)return;
 const m=roomMeta,entries=m.entrants??[],now=Date.now()+clockOffset;
 if(m.winner){
  const at=Date.parse(m.drawAt),elapsed=Number.isFinite(at)?Math.max(0,now-at):10000,duration=6500;
  let winnerIndex=entries.findIndex(e=>e.nick===m.winner);let list=entries;
  if(winnerIndex<0){list=[...entries,{nick:m.winner,tickets:0}];winnerIndex=list.length-1}
  if(elapsed>=duration){drawCards(list,winnerIndex,true);label(phase,'Ganador: '+m.winner+(m.winnerTicket?' · Boleto '+m.winnerTicket:''));return}
  // Purely visual rotation: the server has already chosen the only possible final winner.
  const f=Math.min(1,elapsed/duration),steps=Math.max(32,list.length+5),idx=Math.min(steps-1,Math.floor(steps*(1-Math.pow(1-f,2))));
  drawCards(list,((winnerIndex+idx-steps)%list.length+list.length)%list.length);label(phase,'Sorteando…');return;
 }
 if(!confirming)label(phase,m.phase==='closed'?'Inscripciones cerradas':m.phase==='standby'?'Inscripciones aún no abiertas':m.phase==='finished'?'Sorteo finalizado':'Inscripciones abiertas');
 drawCards(entries,0,false,true);
}
prevTickets.addEventListener('click',()=>{ticketPage=Math.max(0,ticketPage-1);updateReel()});nextTickets.addEventListener('click',()=>{ticketPage++;updateReel()});new ResizeObserver(()=>{ticketPage=0;updateReel()}).observe(reel);setInterval(updateReel,90);
async function adminPost(path,body){
 if(adminBusy||!isAdmin)return;adminBusy=true;syncControls();label(feedback,'');
 try{
  if(!csrf){const res=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});csrf=res.headers.get('x-csrf-token');if(!res.ok||!csrf)throw Error('Sesión no disponible.')}
  const res=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});
  const data=await res.json();if(!res.ok){const errors={room_still_open:'Cierra primero las inscripciones.',no_participants:'No hay boletos inscritos.',raffle_state:'La ronda ha cambiado.',spin_pending:'Hay una tirada pendiente.',csrf_invalid:'Actualiza tu sesión.'};if(data.error==='csrf_invalid')csrf=null;throw Error(errors[data.error]??'No se pudo completar la acción.')}
  confirming=false;
 }catch(e){label(feedback,e.message)}finally{adminBusy=false;syncControls()}
}
entryButton.addEventListener('click',()=>{if(!roomId||!roomMeta)return;confirming=false;adminPost('/api/raffles/room',{id:roomId,op:roomMeta.phase==='open'?'close':'open',operationId:crypto.randomUUID()})});
drawButton.addEventListener('click',()=>{if(roomMeta?.phase!=='closed'||!roomMeta.count||!roomId)return;if(!confirming){confirming=true;syncControls();label(phase,'¿Confirmar la extracción?');return}adminPost('/api/perruletas/admin/action',{game:'v4',action:'draw',confirmed:true,expectedRoundId:roomId,operationId:crypto.randomUUID()})});
cancelButton.addEventListener('click',()=>{confirming=false;syncControls();updateReel()});

function clearVisual(){roomId=null;roomMeta=null;isAdmin=false;confirming=false;ticketPage=0;ticketPages.hidden=true;displayKey=null;reel.replaceChildren();syncControls();players=[];latest=null;frames=[];pred=null;pending=[];correction={x:0,y:0,z:0};visualTime=0;lastReceived=0;seq=0;lastSent=0;lastInput={dx:0,dy:0};for(const el of nodes.values())el.remove();nodes.clear();photos.clear()}
function eligible(p){return p&&!p.heldBy&&!p.grab&&!p.support&&!players.some(q=>q.support===p.id)&&!(p.impact>0)}
function advance(t){
 if(!pred)return;const end=Math.min(t,lastReceived+150);let loops=0;
 while(predAt+STEP<=end+.001&&loops++<24){
  const dt=STEP/1000,mag=Math.hypot(pred.vx,pred.vy);if(pred.dash>0){pred.vx=approach(pred.vx,pred.dashX*480,1600*dt);pred.vy=approach(pred.vy,pred.dashY*480,1600*dt);pred.dash=Math.max(0,pred.dash-STEP);}
  else if(pred.dx||pred.dy){if(mag<=340||pred.vx*pred.dx+pred.vy*pred.dy<=0){pred.vx=approach(pred.vx,pred.dx*340,1600*dt);pred.vy=approach(pred.vy,pred.dy*340,1600*dt)}else{pred.vx*=Math.exp(-1.8*dt);pred.vy*=Math.exp(-1.8*dt)}}
  else {pred.vx*=Math.exp(-3.2*dt);pred.vy*=Math.exp(-3.2*dt)}
  pred.cooldown=Math.max(0,pred.cooldown-STEP);pred.x=clamp(pred.x+pred.vx*dt,64,1608);pred.y=clamp(pred.y+pred.vy*dt,654,919);
  if(pred.z>0||pred.vz>0){pred.z+=pred.vz*dt-1150*dt*dt/2;pred.vz-=1150*dt;if(pred.z<=0){pred.z=0;pred.vz=0}}
  // Local prediction respects present body footprints; other avatars and impact results remain authoritative.
  for(const q of players){if(q.id===self||Math.abs((q.z??0)-pred.z)>=122)continue;const dx=pred.x-q.x,dy=pred.y-q.y,d=Math.hypot(dx,dy);if(d>.001&&d<94){const nx=dx/d,ny=dy/d;pred.x=clamp(pred.x+nx*(94-d),64,1608);pred.y=clamp(pred.y+ny*(94-d),654,919);const toward=pred.vx*nx+pred.vy*ny;if(toward<0){pred.vx-=toward*nx;pred.vy-=toward*ny}}}
  predAt+=STEP;
 }
}
function apply(m){if(!pred)return;if(m.type==='move'){pred.dx=m.dx;pred.dy=m.dy;const d=Math.hypot(m.dx,m.dy);if(d){pred.fx=m.dx/d;pred.fy=m.dy/d}}else if(m.type==='action'&&m.action==='jump'&&pred.z<=.01&&pred.vz<=0)pred.vz=620;else if(m.type==='action'&&m.action==='push'&&pred.cooldown<=0){pred.dash=350;pred.cooldown=950;pred.dashX=pred.fx;pred.dashY=pred.fy;pred.vx=pred.fx*480;pred.vy=pred.fy*480}}
function send(m){
 if(socket?.readyState!==WebSocket.OPEN)return;
 const t=performance.now(),message={...m,seq:++seq};
 socket.send(JSON.stringify(message));
 if(m.type==='move'||m.action==='jump'||m.action==='push'){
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
 el.classList.toggle('me',p.id===self);el.classList.toggle('walk',p.moving);el.classList.toggle('dashing',p.dash>0);el.classList.toggle('dash-left',p.dashX<0);el.classList.toggle('grabbing',!!p.grab);el.classList.toggle('grabbed',!!p.heldBy);const partner=players.find(q=>q.id===(p.grab||p.heldBy));el.classList.toggle('reach-right',!!partner&&partner.x>=p.x);el.classList.toggle('reach-left',!!partner&&partner.x<p.x);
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
  pred={x:me.x,y:me.y,z:me.z??0,vz:me.vz??0,dx:me.dx??0,dy:me.dy??0,vx:me.vx??0,vy:me.vy??0,fx:me.fx??1,fy:me.fy??0,dash:me.dash??0,dashX:me.dashX??1,dashY:me.dashY??0,cooldown:me.cooldown??0};
  predAt=Math.max(t-250,Math.min(t-oneWay,pending[0]?.at??t));
  for(const i of pending){advance(i.at);apply(i.message)}advance(t);
  const smooth=old&&!reset&&Math.hypot(old.x-pred.x,old.y-pred.y)<80&&Math.abs(old.z-pred.z)<80;
  correction=smooth?{x:old.x-pred.x,y:old.y-pred.y,z:old.z-pred.z}:{x:0,y:0,z:0};
 }else {pred=null;correction={x:0,y:0,z:0};pending=[]}
 for(const p of players)avatar(p);for(const [id,el] of nodes){if(!players.some(p=>p.id===id)){el.remove();nodes.delete(id);photos.delete(id)}}
 label(caption,'Tus boletos: '+(me?.tickets??'—'));const a=m.meta??{};
 label(status,(a.count??players.filter(p=>p.tickets>0).length)+' participantes · '+(a.total??players.reduce((n,p)=>n+p.tickets,0))+' boletos');
 if(a.phase&&(!roomMeta||roomMeta.phase!==a.phase||roomMeta.winner!==a.winner))applyMeta(a);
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
   if(p.id===self&&pred&&t-lastReceived<=500){v={...p,x:clamp(pred.x+correction.x,64,1608),y:clamp(pred.y+correction.y,654,919),z:Math.max(0,pred.z+correction.z)};el.classList.toggle('walk',Math.hypot(pred.vx,pred.vy)>2);el.classList.toggle('dashing',pred.dash>0);el.classList.toggle('dash-left',pred.dashX<0);}
   el.style.transform='translate3d('+v.x/W*worldW+'px,'+(v.y-(v.z??0))/H*worldH+'px,0) translate(-50%,-100%)';el.style.zIndex=Math.round(v.y+(v.z??0)*2);
  }
 }
 requestAnimationFrame(frame);
}
function connect(){
 if(closing)return;clearTimeout(retryTimer);const scheme=location.protocol==='https:'?'wss:':'ws:';socket=new WebSocket(scheme+'//'+location.host+'/sorteo/sala/socket');const active=socket;connectedAt=0;
 active.addEventListener('open',()=>{if(active!==socket)return;connectedAt=performance.now();label(status,'Conectado');active.send(JSON.stringify({type:'ping',sentAt:performance.now()}));input(true)});
 active.addEventListener('message',e=>{if(active!==socket)return;const t=performance.now();let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==='welcome'){self=m.id;roomId=m.roundId;isAdmin=m.admin===true;syncControls();return}if(m.type==='room-meta'){applyMeta(m.meta,m.serverTime);return}if(m.type==='pong'){oneWay=clamp((t-m.sentAt)/2,0,150);return}if(m.type==='state')receive(m,t)});
 active.addEventListener('close',e=>{if(active!==socket)return;clearVisual();keys.clear();pointers.clear();goal=null;if(closing)return;label(status,'Sin conexión');if(e.code===1008||e.reason==='replaced'||retry>=3){label(phase,e.reason==='replaced'?'Sala abierta en otra pestaña':'Acceso no disponible.');return}retry++;label(phase,'Reconectando…');retryTimer=setTimeout(connect,1500)});
 active.addEventListener('error',()=>{if(active===socket)label(status,'Conexión interrumpida')});
}
window.addEventListener('keydown',e=>{if(e.ctrlKey||e.altKey||e.metaKey)return;const dir=dirs[e.code];if(dir){e.preventDefault();if(!keys.has(dir)){keys.add(dir);goal=null;input(true)}return}const a={KeyF:'grab',KeyG:'push',Space:'jump'}[e.code];if(a&&!e.repeat){e.preventDefault();send({type:'action',action:a})}});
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
