'use strict';
const $=q=>document.querySelector(q);
const scene=$('.scene'),map=$('.mapa'),canvas=$('canvas'),ctx=canvas.getContext('2d',{alpha:true});ctx.imageSmoothingEnabled=false;ctx.setTransform(2,0,0,2,0,0);
const D=$('.scene>dialog'), title=$('#nombre'), UI=$('.interaccion');
const duelo=$('#reto-cangrosio');
const hayVentana=()=>D.open||duelo.open;
const heroAtlas=new Image();
heroAtlas.src='viajero.png';
const diagonalAtlas=new Image();
diagonalAtlas.src='viajero-diagonales.png';
const mercaderes=new Image();
mercaderes.src='mercaderes.png';
const puestosAtlas=new Image();
puestosAtlas.src='puestos.png';
const arenaArt=new Image(); arenaArt.src='arena-cangrosio-4k.webp';
const reyBase=new Image();reyBase.src='rey/quieto.png';
let reyEntrada=0;
const rey={x:240,y:168,tipo:'rey'};
let sala='castillo';
function actoresSala(){return sala==='arena'?[{id:'cangrosio',gx:240,gy:178,label:'Combatir',tipo:null}]:N}
function dibujarRey(t){
 if(!reyBase.complete||!reyBase.naturalWidth)return;
 const scale=.35;
 ctx.save();ctx.translate(rey.x,rey.y-5);ctx.scale(58,14);
 const sombra=ctx.createRadialGradient(0,0,0,0,0,1);
 sombra.addColorStop(0,'#080c11a0');sombra.addColorStop(.58,'#080c1164');sombra.addColorStop(1,'#080c1100');
 ctx.fillStyle=sombra;ctx.fillRect(-1,-1,2,2);ctx.restore();
 const x=rey.x-224*scale,y=rey.y-310*scale;
 ReyIdle.pintar(ctx,reyBase,t-reyEntrada,x,y,448*scale,360*scale);
}
const puestos=[
 {tipo:'puesto',rol:'green',x:85,y:191,h:73.8*1.2},
 {tipo:'puesto',rol:'red',x:395,y:191,h:73.8*1.2}
];
function puestoAncho(o){
 const rect=window.Puestos?.[o.rol];
 return rect?o.h*rect[2]/rect[3]:44;
}
function pintarPuesto(o){
 const rect=window.Puestos?.[o.rol];
 if(!puestosAtlas.complete||puestosAtlas.naturalWidth===0||!rect)return;
 const [sx,sy,sw,sh]=rect,w=puestoAncho(o),x=o.x,y=o.y;
 ctx.save();
 ctx.shadowColor='#1610227d';ctx.shadowBlur=6;ctx.fillStyle='#1d17275e';
 ctx.beginPath();ctx.ellipse(x,y-9,w*.51,10,0,0,Math.PI*2);ctx.fill();
 ctx.restore();
 ctx.drawImage(puestosAtlas,sx,sy,sw,sh,Math.round((x-w/2)*2)/2,Math.round((y-o.h)*2)/2,w,o.h);
}

// Contact shadow on the floor, cached once. Both the blurred edge and the
// darker contact soften toward transparency, so the floor texture stays visible.
const sombraSuave=document.createElement('canvas');
sombraSuave.width=128;sombraSuave.height=64;
{
 const s=sombraSuave.getContext('2d',{alpha:true});
 s.translate(64,32);s.scale(64,32);
 const g=s.createRadialGradient(0,0,0,0,0,1);
 for(const [r,a] of [[0,.66],[.22,.58],[.43,.39],[.62,.19],[.82,.045],[1,0]]){
  g.addColorStop(r,`rgba(17,10,19,${a})`);
 }
 s.fillStyle=g;s.fillRect(-1,-1,2,2);
}
function sombraEnSuelo(x,y,tipo){
 const rx=tipo==='player'?12.4:11.4, ry=tipo==='player'?5.15:4.85;
 ctx.save();ctx.imageSmoothingEnabled=true;
 ctx.drawImage(sombraSuave,x-rx,y+.2-ry,2*rx,2*ry);
 ctx.restore();
}

function comerciante(x,y,tipo){
 const rect=window.Mercaderes?.[tipo];
 if(!mercaderes.complete||mercaderes.naturalWidth===0||!rect){sprite(x,y,tipo,'down',0);return}
 const [sx,sy,sw,sh]=rect;
 const k=31/window.Mercaderes.maxH;
 const height=Math.round(sh*k*2)/2,width=Math.round(sw*k*2)/2;
 sombraEnSuelo(Math.round(x),Math.round(y),tipo);
 ctx.drawImage(mercaderes,sx,sy,sw,sh,Math.round(x-width/2),Math.round(y-height),width,height);
}

function viajero(x,y,face,pose,distancia=0,enMarcha=false){
 if(window.PerriMarcha?.lista()){
  sombraEnSuelo(Math.round(x),Math.round(y),'player');
  window.PerriMarcha.dibujar(ctx,x,y,face,distancia,enMarcha);
  return;
 }
 const diagonal=face.includes('-'), vertical=diagonal?face.split('-')[0]:face;
 const extra=diagonal&&diagonalAtlas.complete&&diagonalAtlas.naturalWidth>0&&window.PerriAtlasDiagonales?.[face]?.length;
 const frames=extra?window.PerriAtlasDiagonales[face]:window.PerriAtlas?.[vertical];
 const atlas=extra?diagonalAtlas:heroAtlas;
 if(!atlas.complete||atlas.naturalWidth===0||!frames?.length){sprite(x,y,'player',vertical,pose);return;}
 const index=pose===0||pose===2?0:pose===1?1:2;
 const [sx,sy,sw,sh]=frames[index]??frames[0];
 const k=31/(window.PerriAtlas.maxH??sh);
 const width=Math.round(sw*k*2)/2,height=Math.round(sh*k*2)/2;
 sombraEnSuelo(Math.round(x),Math.round(y),'player');
 ctx.drawImage(atlas,sx,sy,sw,sh,Math.round(x-width/2),Math.round(y-height),width,height);
}

const N=[
 {id:'tasador', name:'El tasador',label:'Vender botín',x:124,y:167,gx:143,gy:182,tipo:'green'},
 {id:'armero', name:'El armero',label:'Comprar equipo',x:356,y:167,gx:337,gy:182,tipo:'red'}
];
for(const n of N.filter(n=>n.tipo)){
 const hit=document.querySelector('[data-npc="'+n.id+'"]');
 hit.style.left=n.x/480*100+'%';hit.style.top=(n.y-31)/270*100+'%';
}
const p={x:240,y:221,face:'down',step:0};
const key=new Set();let goal=null,focusFrom=null,selection=null,ts=0;
const colores={
 player:{o:'#211a32',h:'#553445',b:'#b27353',s:'#f6c68b',d:'#8e5353',c:'#416ba0',a:'#569dd0',u:'#294872',g:'#ebbd59',t:'#664775',f:'#f4d18c'},
 green:{o:'#171a24',h:'#484d47',b:'#a69c7d',s:'#f0c897',d:'#9e665c',c:'#577942',a:'#89a761',u:'#314b47',g:'#dcb86b',t:'#684c3d',f:'#edd19a'},
 red:{o:'#261c2c',h:'#6b3f2a',b:'#bf8f57',s:'#f3c58d',d:'#965950',c:'#a94842',a:'#df7662',u:'#632e40',g:'#e8b465',t:'#604552',f:'#f1cf92'}
};
const faceRows={
 down:['....oooooo....','...ohbbbhho...','..ohbbhhhhho..','..ohhsssssho..','..ohsofosos...','...ossdssso...','....ossso.....','...oaguago....','..oaccuacco...','.oaccguccaco..','.ocsacccasao..','.ooacgaggsoo..','..oauuuauo....'],
 up:['....oooooo....','...ohbbbhho...','..ohbbhhhhho..','..obbhhhhhho..','..obhhhhhhoo..','...ohhhhho....','....ohhoo.....','...oagcago....','..oaccaaaco...','.oacccaacaco..','.ocsccaacsao..','.ooaacacgaoo..','..oauuuauo....'],
 left:['....oooooo....','...ohbbbhho...','..ohbbhhhhho..','..osshhhhhho..','..ososhhhho...','..osdsshhho...','...osssooo....','...ogacaao....','..occcaucco...','..ocgccaaco...','...ocsccaso...','...oagcago....','...ouuuuao....']
};
const caminar=[
 ['...ottaaoto...','...ottaaoto...','....foofo.....','....oo.oo.....'],
 ['...ottaotto...','..oto..aao....','..ofo...oo....','...oo.........'],
 ['...ottaaoto...','...ottaaoto...','....foofo.....','....oo.oo.....'],
 ['...ottatto....','....aao..oto..','....oo...ofo..','.........oo...']
];
function sprite(x,y,label,face='down',pose=0){
 const c=colores[label],w=14,h=17,z=1.28;
 sombraEnSuelo(Math.round(x),Math.round(y),label);
 const rows=[...(faceRows[face==='right'?'left':face]??faceRows.down),...caminar[pose]];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const token=rows[j]?.[face==='right'?w-i-1:i];if(!c[token])continue;
  const x0=Math.floor(x+(i-w/2)*z),y0=Math.floor(y+(j-h)*z);
  ctx.fillStyle=c[token];ctx.fillRect(x0,y0,Math.ceil(x+(i+1-w/2)*z)-x0,Math.ceil(y+(j+1-h)*z)-y0);
 }
}
function near(){return actoresSala().find(n=>Math.hypot(n.gx-p.x,n.gy-p.y)<=16)}
function plano(){
 if(sala==='arena')return {minX:35,maxX:445,minY:86,maxY:257,bordes:[
  {x1:199,x2:281,y1:132,y2:169},
 ]};
 const bordes=puestos.map(o=>({x1:o.x-puestoAncho(o)*.53-5,x2:o.x+puestoAncho(o)*.53+5,y1:o.y-o.h*(52/73.8),y2:o.y+5}));
 // These are the foot rectangles, never the full screen silhouette.
 for(const n of N.filter(n=>n.tipo))bordes.push({x1:n.x-8,x2:n.x+8,y1:n.y-5,y2:n.y+5});
 // The wings remain solid; the central threshold is walkable.
 bordes.push({x1:207,x2:217,y1:69,y2:98},{x1:263,x2:273,y1:69,y2:98});
 return {minX:35,maxX:445,minY:86,maxY:253,bordes};
}
const entradaPortal={x:240,y:90,toca:(x,y)=>Math.abs(x-240)<=20&&y<=94,apunta:(x,y)=>x>=209&&x<=271&&y>=28&&y<=94};
function solid(x,y){return !SalaMapa.estaLibre(x,y,plano())}
function goto(x,y,id=null){
 const map=plano(), fin={x:SalaMapa.clamp(x,map.minX,map.maxX),y:SalaMapa.clamp(y,map.minY,map.maxY)};
 if(solid(fin.x,fin.y)){goal=null;return;}
 const pasos=SalaMapa.buscar(p,fin,map);
 goal=pasos.length?{id,pasos}:null;
}
function interact(){
 const n=near();
 if(n)open(n.id);
}
function nowNear(){
 const n=near();
 $('[data-accion="interactuar"]').classList.toggle('disponible',Boolean(n));
 const teclado=document.activeElement?.matches('.npc-hit:focus-visible');
 const s=n?.id==='cangrosio'?'':teclado?'Enter · Hablar':n?(scene.dataset.input==='touch'?'A · ':n.tipo?'Clic izquierdo · ':'')+(n.tipo?'Hablar':n.label):'';
 if(UI.textContent!==s)UI.textContent=s;
}
function coord(e){
 const r=canvas.getBoundingClientRect();
 return [(e.clientX-r.left)*480/r.width,(e.clientY-r.top)*270/r.height];
}
const objetivoJefe=(x,y)=>sala==='arena'&&x>=195&&x<=285&&y>=78&&y<=178;
let puntoCursor=null,pulsoRaton=null;
const blancoRaton='canvas.sprites,.npc-hit';
function objetoRaton(target,x,y){
 if(sala==='castillo'&&entradaPortal.apunta(x,y))return {portal:entradaPortal};
 if(sala==='arena'&&PortalSalida.apunta(x,y))return {portal:PortalSalida};
 if(objetivoJefe(x,y))return {npc:actoresSala()[0]};
 const hit=target?.closest('.npc-hit:not([hidden])');
 const n=sala==='castillo'&&hit&&N.find(n=>n.tipo&&n.id===hit.dataset.npc);
 return n?{npc:n}:null;
}
function actualizarCursor(){
 const activo=puntoCursor&&!hayVentana()&&scene.dataset.input==='mouse';
 const [x,y,target]=puntoCursor??[-1,-1,null];
 canvas.classList.toggle('cursor-seleccion',!!activo&&!!objetoRaton(target,x,y));
}
function finRaton(cancelar=false){
 if(!pulsoRaton)return;
 const {id,mover}=pulsoRaton;pulsoRaton=null;
 if(cancelar&&mover)goal=null;
 if(scene.hasPointerCapture(id))scene.releasePointerCapture(id);
}
function sigueRaton(t){
 const r=pulsoRaton;if(!r?.mover||!r.destino||t-r.ultimoTiempo<55)return;
 const [x,y]=r.destino;
 if(r.ultimo&&Math.hypot(x-r.ultimo[0],y-r.ultimo[1])<2)return;
 r.ultimo=[x,y];r.ultimoTiempo=t;goto(x,y);
}
function acercarse(n){
 if(!n||hayVentana())return;
 if(Math.hypot(n.gx-p.x,n.gy-p.y)<=16)open(n.id);else goto(n.gx,n.gy,n.id);
}
function modo(tipo){
 if(tipo==='touch'||tipo==='mouse'){scene.dataset.input=tipo;if(tipo==='touch'){finRaton(true);puntoCursor=null;actualizarCursor()}}
}
modo(matchMedia('(pointer:coarse)').matches?'touch':'mouse');
scene.addEventListener('pointerdown',e=>modo(e.pointerType),true);
scene.addEventListener('pointerdown',e=>{
 if(hayVentana()||e.pointerType!=='mouse'||e.button!==0||!e.target.matches(blancoRaton))return;
 e.preventDefault();finRaton(true);key.clear();focusFrom=null;
 if(document.activeElement?.matches('.npc-hit'))document.activeElement.blur();
 const [x,y]=coord(e),objeto=objetoRaton(e.target,x,y);
 pulsoRaton={id:e.pointerId,x,y,objeto,mover:!objeto,destino:[x,y],ultimo:null,ultimoTiempo:-Infinity};
 scene.setPointerCapture(e.pointerId);sigueRaton(performance.now());
});
scene.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse')return;
 const [x,y]=coord(e);
 const sobre=document.elementFromPoint(e.clientX,e.clientY);
 puntoCursor=[x,y,sobre];actualizarCursor();
 const r=pulsoRaton;if(!r||r.id!==e.pointerId)return;
 if(!(e.buttons&1)){finRaton(true);return;}
 if(Math.hypot(x-r.x,y-r.y)>=4)r.mover=true;
 if(r.mover)r.destino=[x,y];
});
scene.addEventListener('pointerleave',()=>{puntoCursor=null;actualizarCursor()});
scene.addEventListener('pointerup',e=>{
 if(hayVentana()||e.button!==0)return;
 if(e.pointerType==='touch'){
  if(e.target.matches(blancoRaton)&&sala==='arena'&&PortalSalida.apunta(...coord(e)))goto(PortalSalida.x,PortalSalida.y);
  return;
 }
 const r=pulsoRaton;if(!r||r.id!==e.pointerId)return;
 const [x,y]=coord(e);
 if(r.mover||Math.hypot(x-r.x,y-r.y)>=4){
  if(!r.ultimo||Math.hypot(x-r.ultimo[0],y-r.ultimo[1])>=2)goto(x,y);
  finRaton();return;
 }
 finRaton();
 if(r.objeto?.portal){const portal=r.objeto.portal;goto(portal.x,portal.y);}
 else if(r.objeto?.npc?.id==='cangrosio')open('cangrosio');
 else if(r.objeto?.npc)acercarse(r.objeto.npc);
});
for(const tipo of ['pointercancel','lostpointercapture'])scene.addEventListener(tipo,e=>{if(pulsoRaton?.id===e.pointerId)finRaton(true)});
scene.addEventListener('contextmenu',e=>{if(!hayVentana()&&e.target.matches(blancoRaton))e.preventDefault()});
for(const b of document.querySelectorAll('.npc-hit')){
 b.onclick=e=>{if(e.detail!==0)return;focusFrom=b;acercarse(N.find(n=>n.id===b.dataset.npc))};
}
const baseJoystick=$('.joystick'), mando=$('.mando');
let dedo=null,analogX=0,analogY=0;
function resetJoystick(){
 const i=dedo;dedo=null;analogX=analogY=0;
 mando.style.transform='';baseJoystick.classList.remove('activo');
 if(i!==null&&baseJoystick.hasPointerCapture(i))baseJoystick.releasePointerCapture(i);
}
function orientar(e){
 const r=baseJoystick.getBoundingClientRect(), lim=r.width*.32;
 const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,m=Math.hypot(x,y);
 const f=m?Math.min(m,lim)/m:0, v=Math.max(0,(Math.min(1,m/lim)-.16)/.84);
 analogX=m?x/m*v:0;analogY=m?y/m*v:0;
 mando.style.transform='translate('+x*f+'px,'+y*f+'px)';
}
baseJoystick.addEventListener('pointerdown',e=>{
 if(dedo!==null||hayVentana())return;
 e.preventDefault();dedo=e.pointerId;goal=null;key.clear();
 baseJoystick.setPointerCapture(dedo);baseJoystick.classList.add('activo');orientar(e);
});
baseJoystick.addEventListener('pointermove',e=>{if(e.pointerId===dedo)orientar(e)});
for(const type of ['pointerup','pointercancel','lostpointercapture'])baseJoystick.addEventListener(type,e=>{if(e.pointerId===dedo)resetJoystick()});
$('[data-accion="interactuar"]').onclick=interact;
function abrirMenu(e){focusFrom=e?.currentTarget??null;open('menu')}
$('[data-accion="menu"]').onclick=abrirMenu;
$('.menu-pc').onclick=abrirMenu;
$('[data-accion="menu-dialogo"]').onclick=()=>open('menu',true);
$('[data-accion="aceptar"]').onclick=()=>{
 if(selection==='armero'||selection==='tasador')TiendaSala.aceptar();
};
const dirs={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
addEventListener('keydown',e=>{if(hayVentana())return;const k=e.key.length===1?e.key.toLowerCase():e.key;if(dirs[k]){e.preventDefault();finRaton(true);key.add(k);goal=null;}if(k==='e'){e.preventDefault();interact()}if(k==='m'&&!e.repeat){e.preventDefault();open('menu')}});
addEventListener('keyup',e=>key.delete(e.key.length===1?e.key.toLowerCase():e.key));
addEventListener('blur',()=>{finRaton(true);key.clear();resetJoystick()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){finRaton(true);key.clear();resetJoystick();goal=null}});
function cambiarSala(arena){
 finRaton();
 sala=arena?'arena':'castillo'; scene.dataset.sala=sala;
 if(arena)reyEntrada=ts;
 goal=null;key.clear();resetJoystick();focusFrom=null;
 p.x=240;p.y=arena?201:120;p.face=arena?'up':'down';p.step=0;p.distanciaMarcha=0;
 map.src=arena?arenaArt.src:'castillo-4k.webp';
 scene.setAttribute('aria-label',arena?'Sala del Rey Cangrosio IV':'Primera sala del castillo');
 actualizarCursor();
 $('.hid>span:last-child').textContent=arena?'Rey Cangrosio IV':'Castillo · Sala I';
 for(const hit of scene.querySelectorAll('.npc-hit'))hit.hidden=arena;
 nowNear();
}
function open(id,reemplazar=false){
 if(hayVentana()&&!reemplazar)return;
 finRaton();
 if(!RpgOnline.snapshot()&&id!=='cangrosio'){UI.textContent='Cargando inventario…';Comercio.refrescar().then(()=>open(id,reemplazar)).catch(e=>{UI.textContent=RpgOnline.error(e)});return;}
 if(id==='cangrosio'){
  goal=null;key.clear();resetJoystick();
  duelo.showModal();$('.reto-no').focus({preventScroll:true});actualizarCursor();return;
 }
 selection=id;goal=null;key.clear();resetJoystick();
 const n=N.find(o=>o.id===id), menu=id==='menu';
 title.textContent=n?.name??'Menú';
 $('.clase').hidden=menu;
 $('.clase').textContent=menu?'':'CASTILLO · SALA I';
 $('.texto').textContent=menu?'':id==='armero'?'Armas, escudos, pociones y armaduras.':'Elige cuánto botín quieres vender.';
 $('.texto').hidden=menu;
 $('.menu-juego').hidden=!menu;$('.pie-dialogo').hidden=menu;
 $('.cerrar').textContent=menu?'Cerrar':'×';
 $('[data-accion="aceptar"]').hidden=false;
 D.classList.toggle('comerciante-dialog',id==='armero'||id==='tasador');
 D.classList.toggle('jugador-dialog',menu);
 TiendaSala.abrir(id);
 if(menu)MenuJugador.abrir(heroAtlas);
 if(!hayVentana())D.showModal();$('.cerrar').focus();
}
$('.reto-no').onclick=()=>duelo.close();
$('.reto-si').onclick=()=>{location.href='combate/index.html'};
duelo.addEventListener('close',()=>{key.clear();actualizarCursor()});
$('.cerrar').onclick=$('.volver').onclick=()=>D.close();
D.addEventListener('close',()=>{selection=null;key.clear();resetJoystick();focusFrom?.focus({preventScroll:true});focusFrom=null});
const orientaciones=['right','down-right','down','down-left','left','up-left','up','up-right'];
function orientacion(dx,dy,anterior){
 const giro=Math.PI/4,angulo=(Math.atan2(dy,dx)/giro+8)%8;
 const prev=orientaciones.indexOf(anterior),dist=prev<0?8:Math.abs(angulo-prev);
 // A small margin avoids toggling at the sector edge; pure axes are unchanged.
 if(Math.min(dist,8-dist)<.58)return anterior;
 return orientaciones[Math.round(angulo)%8];
}
function tick(t){
 const dt=Math.min(.033,Math.max(0,(t-ts)/1000));ts=t;
 let dx=0,dy=0;
 if(!hayVentana()){
  sigueRaton(t);
  for(const k of key){dx+=dirs[k][0];dy+=dirs[k][1]}
  const manual=Math.hypot(analogX,analogY);
  if(manual){dx=analogX;dy=analogY;}
  if(goal&&!key.size&&!manual){
   while(goal.pasos.length&&Math.hypot(goal.pasos[0].x-p.x,goal.pasos[0].y-p.y)<1.9)goal.pasos.shift();
   if(goal.pasos.length){dx=goal.pasos[0].x-p.x;dy=(goal.pasos[0].y-p.y)/SalaMapa.DY;}
   else {const id=goal.id;goal=null;if(id)open(id)}
  }
  const m=Math.hypot(dx,dy);
  if(m>0){
   const anteriorX=p.x,anteriorY=p.y;
   let velocidad=82*dt*(manual||1);
   if(goal)velocidad=Math.min(velocidad,m);
   const vx=dx/m*velocidad,vy=dy/m*velocidad*SalaMapa.DY;let moved=false;
   if(!solid(p.x+vx,p.y)){p.x+=vx;moved=moved||Math.abs(vx)>.01;}
   if(!solid(p.x,p.y+vy)){p.y+=vy;moved=moved||Math.abs(vy)>.01;}
   if(moved){p.face=orientacion(p.x-anteriorX,p.y-anteriorY,p.face);p.step+=dt;p.distanciaMarcha=(p.distanciaMarcha??0)+Math.hypot(p.x-anteriorX,(p.y-anteriorY)/SalaMapa.DY)*((p.face==="up-left"||p.face==="up-right") ? 0.8 : 1);}else{p.step=0;p.distanciaMarcha=0;if(goal)goal=null;}
  }else {p.step=0;p.distanciaMarcha=0;}
  if(sala==='castillo'&&entradaPortal.toca(p.x,p.y))cambiarSala(true);
  else if(sala==='arena'&&PortalSalida.toca(p.x,p.y))cambiarSala(false);
  nowNear();
 }
 ctx.clearRect(0,0,480,270);
 if(sala==='castillo')Portal.dibujar(ctx,t);else PortalSalida.dibujar(ctx,t);
 Antorchas.dibujar(ctx,map,t,sala==='arena');
 const actors=sala==='arena'?[rey]:N.filter(x=>x.tipo).map(n=>({...n,face:'down',pose:0})).concat(puestos);
 actors.push({...p,tipo:'player',pose:Math.floor(p.step*10)%4});
 actors.sort((a,b)=>a.y-b.y).forEach(n=>n.tipo==='player'?viajero(n.x,n.y,n.face,n.pose,n.distanciaMarcha,n.step>0):n.tipo==='puesto'?pintarPuesto(n):n.tipo==='rey'?dibujarRey(t):comerciante(n.x,n.y,n.tipo));
 requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.addEventListener('load',()=>{Comercio.refrescar().catch(e=>{UI.textContent=RpgOnline.error(e)});if(new URLSearchParams(location.search).get('sala')==='jefe')cambiarSala(true);},{once:true});
