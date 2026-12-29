(()=>{
const world=document.querySelector('.world'),status=document.querySelector('.right .muted'),phase=document.querySelector('#phase'),prize=document.querySelector('#prize'),caption=document.querySelector('.caption');
const W=1672,H=941,keys=new Set,held=new Set,nodes=new Map;let self,players=[],goal=null,socket,closing=false,retry=0;
const dirs={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'up',w:'up',ArrowDown:'down',s:'down'};
function send(m){if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(m))}
const item=(id,layer,fallback)=>window.SalaPerrilogoCatalog.items.find(i=>i.id===id&&i.layer===layer&&i.active)?.src??window.SalaPerrilogoCatalog.items.find(i=>i.id===fallback)?.src;
function avatar(p){
 let el=nodes.get(p.id);
 if(!el){el=document.createElement('div');el.className='avatar';el.dataset.actorId=p.id;
 el.innerHTML='<div class="badge"><span class="nick"></span><br><span class="ticket"></span></div><div class="shadow"></div><i class="arm a"></i><i class="arm b"></i><i class="leg a"></i><i class="leg b"></i><div class="face"><img alt=""><img class="logo" alt=""><img alt=""></div>';world.append(el);nodes.set(p.id,el);}
 el.classList.toggle('me',p.id===self);el.classList.toggle('walk',p.moving);el.classList.toggle('grabbing',!!p.grab);el.classList.toggle('grabbed',!!p.heldBy);const partner=players.find(q=>q.id===(p.grab||p.heldBy));el.classList.toggle('reach-right',!!partner&&partner.x>=p.x);el.classList.toggle('reach-left',!!partner&&partner.x<p.x);
 el.querySelector('.nick').textContent=p.nick;el.querySelector('.ticket').textContent=p.tickets+' '+(p.tickets===1?'boleto':'boletos');
 const comp=p.composition??{},urls=[item(comp.background,'background','fondo-logo-negro'),item(comp.logo,'logo','logo-pelusa-1'),item(comp.frame,'frame','marco-basico')];
 [...el.querySelectorAll('img')].forEach((im,i)=>{if(im.getAttribute('src')!==urls[i])im.src=urls[i]});
 const lift=p.z??0;const topPlayer=players.some(q=>q.support===p.id);el.classList.toggle('supporting',topPlayer);el.dataset.support=p.support??'';el.dataset.height=lift;
 el.style.transition='left 50ms linear,top 50ms linear';el.style.left=(100*p.x/W)+'%';el.style.top=(100*(p.y-lift)/H)+'%';el.style.zIndex=Math.round(p.y+(p.z??0)*2);
 el.dataset.floorX=p.x;el.dataset.floorY=p.y;el.dataset.grab=p.grab??'';el.dataset.heldBy=p.heldBy??'';
}
function render(m){
 players=m.players;for(const p of players)avatar(p);for(const [id,el] of nodes){if(!players.some(p=>p.id===id)){el.remove();nodes.delete(id)}}
 const me=players.find(p=>p.id===self);caption.textContent='Tus boletos: '+(me?.tickets??'—');
 const a=m.meta??{};status.textContent=(a.count??players.filter(p=>p.tickets>0).length)+' participantes · '+(a.total??players.reduce((n,p)=>n+p.tickets,0))+' boletos';
 phase.textContent=a.winner?'¡Ganador: '+a.winner+'!':a.phase==='finished'?'Sorteo finalizado':'Esperando al sorteo';prize.textContent=a.prize??(a.phase==='closed'?'Inscripciones cerradas':'Inscripciones abiertas');
 const g=document.querySelector('[data-action="grab"]');g.textContent=me?.grab||me?.heldBy?'Soltar':'Agarrar';
}
function connect(){
 const scheme=location.protocol==='https:'?'wss:':'ws:';socket=new WebSocket(scheme+'//'+location.host+'/sorteo/sala/socket');
 socket.addEventListener('open',()=>{retry=0;status.textContent='Conectado'});
 socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.type==='welcome'){self=m.id;return}if(m.type==='state')render(m)});
 socket.addEventListener('close',e=>{status.textContent='Sin conexión';if(closing)return;if(e.code===1008||retry>=3){phase.textContent='No tienes acceso a esta sala';return}retry++;setTimeout(connect,1000*retry)});
}
window.addEventListener('keydown',e=>{if(dirs[e.key]){e.preventDefault();keys.add(dirs[e.key]);goal=null;return}const a={e:'grab',f:'push',' ':'jump'}[e.key];if(a&&!e.repeat){e.preventDefault();send({type:'action',action:a})}});
window.addEventListener('keyup',e=>keys.delete(dirs[e.key]));
window.addEventListener('blur',()=>{keys.clear();held.clear();goal=null;send({type:'move',dx:0,dy:0})});
document.querySelectorAll('[data-dir]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.add(b.dataset.dir);goal=null});['pointerup','pointercancel','lostpointercapture'].forEach(evt=>b.addEventListener(evt,()=>held.delete(b.dataset.dir)))});
document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>send({type:'action',action:b.dataset.action})));
document.querySelector('#exit').addEventListener('click',()=>{closing=true;socket?.close();location.href='/#raffles'});
world.addEventListener('pointerdown',e=>{if(e.button!==0)return;const r=world.getBoundingClientRect();goal={x:Math.min(1608,Math.max(64,(e.clientX-r.left)*W/r.width)),y:Math.min(919,Math.max(654,(e.clientY-r.top)*H/r.height))}});
setInterval(()=>{const inputs=new Set([...keys,...held]);let dx=Number(inputs.has('right'))-Number(inputs.has('left')),dy=Number(inputs.has('down'))-Number(inputs.has('up'));const me=players.find(p=>p.id===self);if(!dx&&!dy&&goal&&me){const vx=goal.x-me.x,vy=goal.y-me.y,d=Math.hypot(vx,vy);if(d<10)goal=null;else {const step=Math.min(1,d/25);dx=vx/d*step;dy=vy/d*step}}send({type:'move',dx,dy})},75);
connect();
})();
