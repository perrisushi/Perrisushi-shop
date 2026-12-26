const modoLocal=new URLSearchParams(location.search).get('integrado');
const integrado=Boolean(modoLocal&&window.parent!==window&&window.parent.PerriPetRemake);
if(!integrado){document.body.textContent='Abre PerriPet desde Minijuegos.';throw Error('Vista disponible solo dentro de PerriPet')}
const puente=integrado?window.parent.PerriPetRemake:null;
const G=globalThis.Granja,D=globalThis.Duelo,$=id=>document.getElementById(id);
const art={
 semV:'farm_crops_seed-green',semR:'farm_crops_seed-red',normal:'farm_watering-can-v2',dorada:'farm_watering-can-gold-v2',divina:'items_agua-divina',ampliacion:'farm_locked-plot',morado:'items_frutos-morados',amarillo:'items_frutos-amarillos'
};
const llave='perripet-remake-granja-prueba-v1', posiciones=[[27, 34.8, 18, 14.4], [50, 35.5, 20, 14.6], [73.8, 37.1, 18, 13.4], [25.4, 54.2, 19, 14.2], [49.8, 54.5, 21, 14.4], [74.1, 55.8, 19.5, 14.5], [26, 74.3, 19.2, 15.2], [50.3, 75.2, 21, 15.5], [74.4, 76.4, 19.4, 15.4]];
let elegido=0,seccion='huerto',modoTienda='comprar',p;
try{p=JSON.parse(localStorage.getItem(llave));if(!Array.isArray(p?.parcelas)||p.parcelas.length!==9)p=null}catch{}
if(integrado)p=puente.leer(window);
p??=G.inicial(Date.now());
p.duelo??=D.inicial();
if(p.duelo.catalogo!==4){p.duelo=D.revisarCatalogo(p.duelo);guardar();}
p.relojDuelo??=0;
let cita=null;
const relojDuelo=()=>Date.now()+(p.relojDuelo??0);
const desdePrueba=!integrado&&new URLSearchParams(location.search).has('pruebas');
if(integrado){ $('volverPet').hidden=false; $('volverPet').onclick=()=>puente.volver(window); $('tiendaClasica').hidden=false; $('tiendaClasica').onclick=()=>puente.clasica(window);document.querySelector('main>details').hidden=true; }
$('dueloPruebas').hidden=!desdePrueba;
$('demoCriatura').value=p.duelo.tipo;
$('demoCriatura').onchange=()=>{
 const tipo=$('demoCriatura').value;
 const ratio=p.duelo.vida/D.estadisticas(p.duelo)[0];
 p.duelo.tipo=tipo;p.duelo.vida=D.estadisticas(p.duelo)[0]*ratio;
 guardar();pintar();
};
$('demoHora').onclick=()=>{p.relojDuelo+=D.HORA;p.duelo=D.actualizar(p.duelo,relojDuelo());cita=null;guardar();pintar();};

function guardar(){if(integrado)return;try{localStorage.setItem(llave,JSON.stringify(p))}catch{}}
function nodo(tag,txt,clase){const n=document.createElement(tag);if(txt)n.textContent=txt;if(clase)n.className=clase;return n}
function foto(id){const img=nodo('img');img.src='arte/'+id+'.webp';img.alt='';return img}
async function respuesta(d){const r=await puente.actuar(window,d);if(!r)return;if(r.estado)p=r.estado;pintar();$('aviso').textContent=r.mensaje}
function card(nombre,detalle,imagen,d,inhabilitado=false,principal=false){
 const b=nodo('button',null,'ficha'+(principal?' destacado':''));b.disabled=inhabilitado;
 b.append(foto(imagen),nodo('span',nombre),nodo('span',detalle,'detalle'));b.onclick=()=>respuesta(d);return b
}
function accion(a,tipo){return{accion:a,tipo,i:elegido}}
function barra(panel,nombre,valor,h2o=false){
 const f=nodo('div',null,'medida');f.append(nodo('span',nombre),nodo('strong',valor+' %'));
 const b=nodo('progress',null,h2o?'agua':'');b.max=100;b.value=valor;b.setAttribute('aria-label',nombre);panel.append(f,b)
}
function estado(a){return !a.abierta?'Cerrada':!a.tipo?'Vacía':a.progreso>=G.TOTAL?'Lista para cosechar':a.agua<=0?'Sin agua':'Creciendo'}
function pintarMapa(){
 $('mapa').replaceChildren(...p.parcelas.map((a,i)=>{
  const b=nodo('button',null,'parcela'+(!a.abierta?' bloqueada':''));
  const [x,y,w,h]=posiciones[i];Object.assign(b.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});
  b.setAttribute('aria-label','Parcela '+(i+1)+': '+estado(a));b.setAttribute('aria-pressed',String(i===elegido));b.onclick=()=>{elegido=i;pintar()};
  if(!a.abierta)b.append(foto(art.ampliacion));
  if(a.tipo){
   b.dataset.fase=a.progreso>=G.TOTAL?'maduro':a.progreso>=G.TOTAL*.2?'joven':'brote';
   if(a.agua>0)b.classList.add('humeda');
   const f=a.tipo==='verde'?'green':'red';
   const suf=a.progreso>=G.TOTAL?'mature':a.progreso>=G.TOTAL*.2?'young':'sprout-1';
   b.append(foto('farm_crops_'+f+'-'+suf));
  }
  b.append(nodo('span',i===elegido?'Parcela '+(i+1):a.progreso>=G.TOTAL?'Cosechar':'','etiqueta'));return b
 }));
}
function pintarPanel(){
 const a=p.parcelas[elegido],n=$('panel'), filas=nodo('div',null,'acciones');n.replaceChildren(nodo('h2','Parcela '+(elegido+1)),nodo('p',estado(a)));
 if(!p.adulta){n.append(nodo('p','Se desbloquea con una criatura adulta.'));return;}
 if(!a.abierta){
  filas.append(card('Desbloquear','×'+p.parcelasGuardadas,art.ampliacion,accion('desbloquear'),!p.parcelasGuardadas,true));
  if(!p.parcelasGuardadas)n.append(nodo('p','Puedes comprar una ampliación al granjero.'));
 }else if(!a.tipo){
  n.append(nodo('h3','Qué quieres sembrar'));
  filas.append(card('Semilla verde','×'+p.semillas.verde,art.semV,accion('sembrar','verde'),!p.semillas.verde),card('Semilla roja','×'+p.semillas.roja,art.semR,accion('sembrar','roja'),!p.semillas.roja));
 }else{
  n.append(nodo('h3',a.tipo==='verde'?'Cultivo de fruto morado':'Cultivo de fruto amarillo'));
  barra(n,'Crecimiento',Math.floor(100*a.progreso/G.TOTAL));barra(n,'Agua',Math.ceil(100*a.agua/G.DEP),true);
  if(a.progreso>=G.TOTAL)filas.append(card('Cosechar','1 fruto',a.tipo==='verde'?art.morado:art.amarillo,accion('cosechar'),false,true));
  else{
   if(a.agua<=0)n.append(nodo('p','En seco no crece, pero conserva todo el progreso.'));
   filas.append(card('Regadera normal','+50 agua',art.normal,accion('regar','normal'),a.agua>=G.DEP,true),card('Regadera dorada','−15 % tiempo',art.dorada,accion('regar','dorada'),!p.dorada),card('Agua divina','×'+p.divina,art.divina,accion('regar','divina'),!p.divina));
  }
 }
 n.append(filas)
}
function pintarTienda(){
 const n=$('ventas'),f=nodo('div',null,'acciones');
 n.replaceChildren(f);
 $('verComprar').setAttribute('aria-pressed',String(modoTienda==='comprar'));
 $('verVender').setAttribute('aria-pressed',String(modoTienda==='vender'));
 if(modoTienda==='comprar'){
  for(const [key,nombre,id] of [['semilla-verde','Semilla verde',art.semV],['semilla-roja','Semilla roja',art.semR],['regadera-dorada','Regadera dorada',art.dorada],['parcela','Ampliación de huerto',art.ampliacion]])
   f.append(card(nombre,G.precios[key]+' CH',id,accion('comprar',key),!p.adulta||p.chatarra<G.precios[key]||(key==='regadera-dorada'&&p.dorada>0)||(key==='parcela'&&p.parcelas.filter(a=>!a.abierta).length<=p.parcelasGuardadas)));
 }else{
  for(const [tipo,nombre,id] of [['verde','Fruto morado',art.morado],['roja','Fruto amarillo',art.amarillo]])
   f.append(card(nombre+' ×'+p.frutos[tipo],'100 PC',id,accion('vender',tipo),!p.adulta||!p.frutos[tipo],true));
  for(const [id,[nombre,precio]] of Object.entries(D.botin)){
   const cantidad=p.duelo.inventario[id]??0;
   if(!cantidad)continue;
   const fila=card(nombre+' ×'+cantidad,precio+' CH','duelo-'+id,null,!p.adulta);
   fila.onclick=()=>{
    if(!p.adulta)return;
    if(integrado){respuesta({accion:'vender-botin',tipo:id});return;}
    const r=D.vender(p.duelo,id);if(!r)return;
    p.duelo=r.estado;p.chatarra+=r.chatarra;guardar();pintar();
    $('aviso').textContent=nombre+' vendido. +'+r.chatarra+' chatarra.';
   };
   f.append(fila);
  }

 }
}
$('verComprar').onclick=()=>{modoTienda='comprar';pintarTienda()};
$('verVender').onclick=()=>{modoTienda='vender';pintarTienda()};
const imgDuelo=id=>{
 const im=nodo('img');im.src='duelo/'+id+'.webp';im.alt='';return im;
};
function contar(t){
 const s=Math.max(0,Math.ceil(t/1000));
 return s>=3600?'1 h':Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}
function pintarDuelo(){
 const izq=$('combatiente'),der=$('cartelera');
 if(!p.adulta){
  izq.replaceChildren(nodo('h2','Duelo bloqueado'),nodo('p','Se desbloquea con una criatura adulta.'));
  der.replaceChildren();return;
 }
 const estado=p.duelo,datos=D.criaturas[estado.tipo],v=D.estadisticas(estado);
 const ficha=nodo('div',null,'combatiente-ficha'),titulo=nodo('h2',datos.nombre),nivel=nodo('span','Nv. '+estado.nivel,'nv');
 ficha.append(titulo,nivel);
 const marcas=nodo('div',null,'barras-duelo');
 barra(marcas,'Vida',Math.round(100*estado.vida/v[0]));
 barra(marcas,'Energía',estado.energia,true);
 const exp=estado.nivel>=D.MAX?'Nivel máximo':estado.xp+' / '+(estado.nivel*100)+' EXP';
 const estat=nodo('span',exp,'exp-duelo');
 const retrato=imgDuelo(estado.tipo);retrato.className='pet-duelo';retrato.alt=datos.nombre;
 const ataques=nodo('p',datos.ataques.join(' · '),'ataques-duelo');
 izq.replaceChildren(ficha,marcas,estat,retrato,ataques);
 der.replaceChildren();
 const lista=nodo('div',null,'encuentros');
 const cabe=nodo('div',null,'cabecera-duelo');
 const disponibles=estado.encuentros.filter(e=>e.hasta===0).length;
 cabe.append(nodo('h2','Encuentros'),nodo('span',disponibles+' de 5 disponibles','disponibles-duelo'));
 der.append(cabe,lista);
 estado.encuentros.forEach((e,i)=>{
  const fila=nodo('button',null,'encuentro'); fila.type='button';
  fila.dataset.slot=String(i);
  const duracion=e.hasta-relojDuelo();
  const mapa=new Map();
  for(const id of e.rivales)mapa.set(id,(mapa.get(id)??0)+1);
  const grupo=[...mapa].map(([id,n])=>D.enemigos[id].nombre+(n>1?' ×'+n:'')).join(' + ');
  const dibujos=nodo('span',null,'enemigos');
  for(const id of e.rivales)dibujos.append(imgDuelo(id));
  const fuerte=D.puntuacion(e.rivales)>=34;
  const texto=duracion>0?contar(duracion):fuerte?'Extremo':'Nv. '+D.nivelGrupo(e.rivales);
  const sugerido=duracion<=0&&D.nivelGrupo(e.rivales)<=estado.nivel&&!fuerte;
  fila.disabled=duracion>0&&!(integrado&&p.relojes>0);
  fila.setAttribute('aria-pressed',String(cita?.i===i&&cita.v===e.version));
  fila.setAttribute('aria-label','Encuentro '+(i+1)+': '+grupo+(duracion>0?', en espera':''));
  const estadoFila=nodo('span',texto,'riesgo'+(sugerido?' sugerido':'')+(duracion>0?' espera-duelo':'')+(fuerte&&duracion<=0?' extremo':''));
  if(sugerido)estadoFila.title='A tu nivel';
  fila.append(dibujos,nodo('strong',grupo),estadoFila);
  fila.onclick=()=>{cita={i,v:e.version};actualizarSeleccion();};
  lista.append(fila);
 });
 const lanzar=nodo('button','Combatir','lanzar');lanzar.id='lanzarDuelo';lanzar.type='button';
 lanzar.onclick=async()=>{
  if(!cita)return;
  const e=p.duelo.encuentros[cita.i];
  const r=integrado?await puente.actuar(window,{accion:e?.hasta?'cronotiempo':'duelo',i:cita.i,version:cita.v}):D.combatir(p.duelo,p.adulta,relojDuelo(),cita.i,cita.v);
  if(!r)return;
  if(integrado){if(r.estado)p=r.estado;}else p.duelo=r.estado;
  cita=null;guardar();pintar();
  $('resultadoDuelo').textContent=r.mensaje;
 };
 const pie=nodo('div',null,'pie-duelo');
 const pronostico=nodo('div',null,'pronostico-duelo');pronostico.id='pronosticoDuelo';
 const resultado=nodo('div',estado.ultimo?.mensaje??'', 'resultado-duelo');
 if(estado.ultimo)resultado.dataset.resultado=estado.ultimo.gano?'victoria':'derrota';
 resultado.id='resultadoDuelo';resultado.setAttribute('role','status');
 pie.append(pronostico,resultado,lanzar);der.append(pie);
 actualizarSeleccion();
}
function actualizarSeleccion(){
 const e=cita&&p.duelo.encuentros[cita.i];
 const b=$('lanzarDuelo');
 if(!b)return;
 const pronostico=$('pronosticoDuelo'),s=p.duelo;
 const cansada=s.energia<D.COSTE;
 const reloj=Boolean(integrado&&e?.hasta&&p.relojes>0);
 const disponible=Boolean(e)&&!e.hasta&&s.vida>0&&!s.dormida&&!cansada;
 b.disabled=!disponible&&!reloj;
 b.textContent=reloj?'Usar Reloj Cronotiempo (×'+p.relojes+')':'Combatir';
 const mensaje=reloj?'Regenerar solo esta casilla':cansada?'Necesitas '+D.COSTE+' de energía':s.vida<=0||s.dormida?'La criatura no puede combatir':disponible?D.estimar(s,e.rivales):'';
 pronostico.replaceChildren(nodo('span',mensaje),nodo('span',disponible?'Coste: '+D.COSTE+' energía':''));
 pronostico.dataset.riesgo=mensaje;
 pronostico.hidden=!mensaje;
 for(const f of $('cartelera').querySelectorAll('[data-slot]'))f.setAttribute('aria-pressed',String(Boolean(cita)&&Number(f.dataset.slot)===cita.i));
}
function pintar(){
 if(integrado){
  const res=puente.leer(window);
  if(res)p=G.avanzar(res,Date.now());
 }else{
  p=G.avanzar(p,Date.now());
  const d=D.actualizar(p.duelo,relojDuelo());if(d!==p.duelo){p.duelo=d;guardar()}
 }
 $('ch').textContent=p.chatarra.toLocaleString('es-ES')+' Chatarra';$('pc').textContent=p.pc.toLocaleString('es-ES')+' PerriCoins';
 pintarMapa();pintarPanel();pintarTienda();if(seccion==='duelo')pintarDuelo();
}
function cambiar(next){
 seccion=next;
 for(const [k,id] of [['huerto','verHuerto'],['tienda','verTienda'],['duelo','verDuelo']]){
  $(k).hidden=k!==seccion;$(id).setAttribute('aria-pressed',String(k===seccion));
 }
 $('aviso').textContent='';pintar();
}
$('verHuerto').onclick=()=>cambiar('huerto');
$('verTienda').onclick=()=>cambiar('tienda');
$('verDuelo').onclick=()=>cambiar('duelo');
for(const b of document.querySelectorAll('[data-min]'))b.onclick=()=>respuesta({accion:'demo-avanzar',minutos:Number(b.dataset.min)});
$('ciclo').onclick=()=>respuesta(accion('demo-ciclo'));
if(integrado&&['huerto','tienda','duelo'].includes(modoLocal))cambiar(modoLocal);else pintar();
let pulso=0;
setInterval(()=>{
 if(seccion!=='duelo'){if(++pulso%4===0&&!document.activeElement?.closest?.('section'))pintar();return}
 const q=D.actualizar(p.duelo,relojDuelo());
 if(q!==p.duelo){if(integrado)pintar();else{p.duelo=q;guardar();pintarDuelo()}return}
 for(const aviso of $('cartelera').querySelectorAll('.espera-duelo')){
  const e=p.duelo.encuentros[Number(aviso.closest('[data-slot]').dataset.slot)];
  aviso.textContent=contar(e.hasta-relojDuelo());
 }
},1000);
