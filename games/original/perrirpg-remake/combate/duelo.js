'use strict';
const q=s=>document.querySelector(s),pantalla=q('.rey'),ctx=pantalla.getContext('2d',{alpha:true});
const arte=RpgCombateArte.datos,escudo=RpgCombateArte.crearCaparazon(arte.shield);
const imgs=new Map(), imagen=name=>{
 if(!name)return null;
 if(!imgs.has(name)){const i=new Image();i.src=name;imgs.set(name,i)}return imgs.get(name);
};
const base=imagen('rey/quieto.png');
for(const c of Object.values(arte.clips))for(const f of c.frames){imagen(f.png);if(f.fx)imagen(f.fx);}
for(const c of Object.values(arte.shield))for(const f of c.frames)imagen(f);
let pose=null,desde=0,derrota=false,ultimo=0,reposoDesde=null;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function pintar(t){
 if(t-ultimo>=15&&base.complete&&base.naturalWidth){
  ultimo=t;ctx.clearRect(0,0,448,360);let sprite=base,efecto=null;
  if(derrota){const caida=imagen('sprites/vencido.png');if(caida.complete&&caida.naturalWidth)sprite=caida;}
  else if(pose&&!reduce.matches){
   const frames=arte.clips[pose]?.frames??[];let ms=t-desde,f;
   for(const a of frames){if(ms<a.duration_ms){f=a;break}ms-=a.duration_ms}
   if(f){const i=imagen(f.png);if(i.complete&&i.naturalWidth)sprite=i;efecto=imagen(f.fx)}else pose=null;
  }
  if(derrota||(pose&&!reduce.matches)){reposoDesde=null;ctx.drawImage(sprite,0,0);}
  else {reposoDesde??=t;ReyIdle.pintar(ctx,base,t-reposoDesde,0,0,448,360,true);}
  if(!derrota&&efecto?.complete&&efecto.naturalWidth)ctx.drawImage(efecto,0,0);
  const a=imagen(escudo.fotograma(t));if(!derrota&&a?.complete&&a.naturalWidth)ctx.drawImage(a,0,0);
 }
 requestAnimationFrame(pintar);
}
requestAnimationFrame(pintar);

const caja=q('.selector'),aviso=q('.mensaje');
const botones=[...document.querySelectorAll('.comando')],casillas=[...document.querySelectorAll('.casilla')],usar=q('.usar');
const tipos={ataque:'weapon',defensa:'shield',objetos:'potion'}, form=new Intl.NumberFormat('es-ES');
let data=null,actual=null,abierta=null,cola=[],ocupado=false;
let temporizadorAviso;
const avisar=(t,duracion=0)=>{
 clearTimeout(temporizadorAviso);
 aviso.textContent=t;
 aviso.hidden=!t;
 if(t&&duracion>0){
  temporizadorAviso=setTimeout(()=>{aviso.hidden=true;aviso.textContent=''},duracion);
 }
};
const pedir=(rpgAction,keepalive=false)=>RpgOnline.api('publicShopRpgRemake',{rpgAction},keepalive);
const costo=o=>o.kind==='shield'&&!cola.length?2:o.family==='Mandobles'?2:1;
const total=()=>cola.reduce((n,o)=>n+o.coste,0);
function permitido(o){
 return !ocupado&&!actual?.result&&total()+costo(o)<=2&&
 (o.kind!=='shield'||(!actual.player.undead&&(!cola.length||(cola.length===1&&cola[0].family==='Espadas'))))&&
 (data.inventory[o.id]??0)>cola.filter(x=>x.id===o.id).length;
}
function control(ui,hp,max){
 const hpActual=Math.max(0,hp);
 q(ui+' .barra i').style.width=(Math.max(0,Math.min(1,hp/max))*100)+'%';
 q(ui+' [role="meter"]')?.setAttribute('aria-valuenow',String(hpActual));
 q(ui+' [role="meter"]')?.setAttribute('aria-valuemax',String(max));
 const label=q(ui+'-datos > span');if(label)label.textContent=form.format(hpActual)+' / '+form.format(max);
}
function barras(a){
 control('.jefe',a.enemy.hp,a.enemy.maxHp);control('.jugador',a.player.hp,a.player.maxHp);
 q('.escudo-jefe').hidden=!a.enemy.shield;
 control('.escudo-jefe',a.enemy.shield,a.enemy.shieldMax);
}
function ponerNick(nick){
 const valor=typeof nick==='string'&&nick.trim()?nick.trim():'Jugador';
 q('.nick-vida').textContent=valor;q('.nick-vida').title=valor;q('.jugador [role="meter"]').setAttribute('aria-label','Vida de '+valor);
}
function render(){
 botones.forEach(b=>{b.disabled=ocupado||!actual||Boolean(actual.result)||(b.dataset.tipo==='defensa'&&actual.player.undead);b.setAttribute('aria-pressed',String(b.dataset.tipo===abierta))});
 const plan=cola.flatMap(o=>o.coste===2?[o,{nombre:'Ocupada',continuacion:true}]:[o]);
 casillas.forEach((c,i)=>{
  const o=plan[i];c.querySelector('span').textContent=o?.name??o?.nombre??'· · ·';
  c.classList.toggle('elegida',Boolean(o&&!o.continuacion));c.disabled=ocupado||!o||!!o.continuacion;
  c.setAttribute('aria-label',o?.name?'Quitar '+o.name:'Acción '+(i+1));
 });
 usar.disabled=ocupado||!actual||(!cola.length&&!actual.result);
 usar.textContent=actual?.result?'Volver':'Usar';
 caja.hidden=!abierta;
 if(!abierta||!data){caja.replaceChildren();return}
 const items=data.catalog.filter(i=>i.kind===tipos[abierta]&&data.loadout.includes(i.id)&&data.inventory[i.id]>0);
 if(!items.length){const p=document.createElement('p');p.textContent='No tienes objetos preparados de este tipo.';caja.replaceChildren(p);return;}
 caja.replaceChildren(...items.map(o=>{
  const b=document.createElement('button'),img=document.createElement('img'),t=document.createElement('strong'),meta=document.createElement('small');
  b.type='button';b.disabled=!permitido(o);img.src='articulos/'+RpgOnline.icono(o);img.alt='';t.textContent=o.name;meta.textContent='×'+data.inventory[o.id]+' · '+costo(o)+' acc.';
  b.append(img,t,meta);
  b.addEventListener('click',()=>{if(!permitido(o))return;const c=costo(o);cola.push({...o,coste:c});abierta=null;render();if(!usar.disabled)usar.focus();});return b;
 }));
}
function aceptar(r){
 data=r;actual=r.state;ponerNick(r.nick);barras(actual);
}
const espera=ms=>new Promise(r=>setTimeout(r,reduce.matches?0:ms));
async function mostrarTurno(r){
 for(const e of r.state.events){
  const t=performance.now(),clip={zarpazo:'Zarpazo de piedra',eco:'Eco vacío',ataque:e.damage>0?'Recibe un golpe':null}[e.type];
  if(clip){pose=clip;desde=t}
  const animacion=arte.clips[clip], impacto=animacion?.impact_ms??0;
  if(impacto)await espera(impacto);
  if(e.type==='escudo')escudo.proyectar(t);
  if(e.absorbed>0)escudo.impacto(e.shield,t);
  barras({...actual,player:{...actual.player,hp:e.playerHp},enemy:{...actual.enemy,hp:e.enemyHp,shield:e.shield}});
  avisar(e.message,1500);
  await espera(animacion?.length_ms ? animacion.length_ms-impacto : 440);
 }
 aceptar(r);
 if(actual.result==='victory'){derrota=true;avisar('Victoria · Pinza Real ×1')}
 if(actual.result==='defeat')avisar('Derrota · Los objetos usados se quedan gastados.');
}
async function salir(){
 if(ocupado)return;
 if(actual&&!actual.result&&!confirm('¿Abandonar el combate? Los objetos usados no se recuperan.'))return;
 ocupado=true;render();
 try{if(actual)await pedir({op:'leave',id:actual.id});location.replace('../castillo.html?sala=jefe')}
 catch(e){avisar(RpgOnline.error(e));ocupado=false;render()}
}
q('.salir-combate').addEventListener('click',salir);
botones.forEach(b=>b.addEventListener('click',()=>{avisar('');abierta=abierta===b.dataset.tipo?null:b.dataset.tipo;render()}));
casillas.forEach((c,i)=>c.addEventListener('click',()=>{cola=cola.slice(0,i);avisar('');render()}));
usar.addEventListener('click',async()=>{
 if(!actual||ocupado)return;
 if(actual.result){await salir();return}
 if(!cola.length)return;
 ocupado=true;abierta=null;render();
 try{const r=await pedir({op:'turn',id:actual.id,round:actual.round,items:cola.map(i=>i.id)});cola=[];await mostrarTurno(r)}
 catch(e){avisar(RpgOnline.error(e))}
 finally{ocupado=false;render()}
});
addEventListener('keydown',e=>{if(e.key==='Escape'){abierta=null;render()}});
render();
addEventListener('load',async()=>{
 try{const r=await pedir({op:'start'});aceptar(r);if(actual.enemy.shield>0)escudo.proyectar(performance.now());render()}
 catch(e){avisar(RpgOnline.error(e));render()}
},{once:true});
