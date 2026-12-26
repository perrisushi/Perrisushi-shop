const modoLocal=new URLSearchParams(location.search).get('integrado');
const integrado=Boolean(modoLocal&&window.parent!==window&&window.parent.PerriPetRemake);
if(!integrado){document.body.textContent='Abre PerriPet desde Minijuegos.';throw Error('Vista disponible solo dentro de PerriPet')}
const puente=integrado?window.parent.PerriPetRemake:null;
const G=globalThis.Granja,D=globalThis.Duelo,$=id=>document.getElementById(id);
const art={
 semV:'farm_crops_seed-green',semR:'farm_crops_seed-red',normal:'farm_watering-can-v2',dorada:'farm_watering-can-gold-v2',divina:'items_agua-divina',ampliacion:'farm_locked-plot',morado:'items_frutos-morados',amarillo:'items_frutos-amarillos'
};
const posiciones=[[27, 34.8, 18, 14.4], [50, 35.5, 20, 14.6], [73.8, 37.1, 18, 13.4], [25.4, 54.2, 19, 14.2], [49.8, 54.5, 21, 14.4], [74.1, 55.8, 19.5, 14.5], [26, 74.3, 19.2, 15.2], [50.3, 75.2, 21, 15.5], [74.4, 76.4, 19.4, 15.4]];
let elegido=null,modoTienda='comprar',pagina=0,cita=null,ocupado=false;
const seccion=['huerto','tienda','duelo'].includes(modoLocal)?modoLocal:'huerto';
let p=puente.leer(window);
if(!p)throw Error('No se pudo cargar la partida');
$(seccion).hidden=false;
$('volverPet').onclick=()=>puente.volver(window);
const relojDuelo=()=>Date.now();
function nodo(tag,txt,clase){const n=document.createElement(tag);if(txt)n.textContent=txt;if(clase)n.className=clase;return n}
function foto(id){const img=nodo('img');img.src=id.startsWith('../')?id:'arte/'+id+'.webp';img.alt='';return img}
async function respuesta(d){
 if(ocupado)return; ocupado=true;
 try{
  const r=await puente.actuar(window,d);
  if(!r)return;
  if(r.estado)p=r.estado;
  if(seccion==='huerto'&&r.ok&&dialogoParcela.open)dialogoParcela.close();
  pintar();$('aviso').textContent=r.mensaje||'';
 }finally{ocupado=false}
}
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
const dialogoParcela=$('panel');
let volverParcela=null;
dialogoParcela.addEventListener('click',e=>{
 if(e.target!==dialogoParcela)return;
 const r=dialogoParcela.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialogoParcela.close();
});
dialogoParcela.addEventListener('close',()=>{
 const i=volverParcela;
 elegido=null;volverParcela=null;
 pintarMapa();
 if(i!==null)$('mapa').children[i]?.focus({preventScroll:true});
});
function abrirParcela(i){
 if(ocupado)return;
 elegido=i;volverParcela=i;
 const llegada=puente.leer(window);
 if(llegada)p=G.avanzar(llegada,Date.now());
 const a=p.parcelas[i];
 if(p.adulta&&a.tipo&&a.progreso>=G.TOTAL){
  elegido=null;volverParcela=null;
  void respuesta({accion:'cosechar',i});
  return;
 }
 pintarMapa();pintarPanel();dialogoParcela.showModal();
}
const porcentaje=(valor,total)=>Math.max(0,Math.min(100,Math.ceil(100*valor/total)));
function tiempoCultivo(ms){
 const minutos=Math.ceil(ms/60000);
 return minutos>=60?Math.floor(minutos/60)+' h '+(minutos%60)+' min':minutos+' min';
}
function pintarMapa(){
 const mapa=$('mapa'), foco=document.activeElement?.dataset.parcela;
 mapa.replaceChildren(...p.parcelas.map((a,i)=>{
  const b=nodo('button',null,'parcela'+(!a.abierta?' bloqueada':''));
  b.type='button';b.dataset.parcela=String(i);
  const [x,y,w,h]=posiciones[i];Object.assign(b.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});
  const agua=porcentaje(a.agua,G.DEP);
  const lista=a.tipo&&a.progreso>=G.TOTAL;
  b.setAttribute('aria-label','Parcela '+(i+1)+': '+estado(a)+(a.tipo&&!lista?', '+agua+' % de agua':''));
  b.setAttribute('aria-pressed',String(i===elegido));b.onclick=()=>abrirParcela(i);
  if(!a.abierta)b.append(foto(art.ampliacion));
  if(a.tipo){
   b.dataset.fase=lista?'maduro':a.progreso>=G.TOTAL*.2?'joven':'brote';
   b.classList.add(a.agua>0?'humeda':'seca');
   const f=a.tipo==='verde'?'green':'red';
   const suf=lista?'mature':a.progreso>=G.TOTAL*.2?'young':'sprout-1';
   b.append(foto('farm_crops_'+f+'-'+suf));
   if(!lista){
    const nivelAgua=nodo('span',null,'nivel-agua');
    nivelAgua.style.setProperty('--agua',agua+'%');nivelAgua.setAttribute('aria-hidden','true');
    const regar=nodo('span',null,'regar-parcela');regar.append(foto(art.normal));
    b.append(nivelAgua,regar);
   }
   const etiqueta=nodo('span',lista?'Lista':a.agua<=0?'Sin agua':tiempoCultivo(G.TOTAL-a.progreso),'etiqueta');
   if(!lista)etiqueta.classList.add('etiqueta-cultivo');
   b.append(etiqueta);
  }
  return b
 }));
 if(foco!==undefined&&!dialogoParcela.open)mapa.children[Number(foco)]?.focus({preventScroll:true});
}
function pintarPanel(){
 const a=p.parcelas[elegido],n=dialogoParcela,filas=nodo('div',null,'acciones');
 if(!a)return;
 const titulo=nodo('h2',!p.adulta?'Huerto bloqueado':!a.abierta?'Parcela cerrada':!a.tipo?'Elige una semilla':'Elige una regadera');
 titulo.id='parcelaTitulo';
 const cerrar=nodo('button','×','cerrar-parcela');cerrar.type='button';cerrar.autofocus=true;
 cerrar.setAttribute('aria-label','Cerrar acciones de la parcela');cerrar.onclick=()=>n.close();
 n.replaceChildren(titulo,cerrar);
 if(!p.adulta){n.append(nodo('p','Se desbloquea con una criatura adulta.'));return;}
 if(!a.abierta){
  if(p.parcelasGuardadas)filas.append(card('Desbloquear','×'+p.parcelasGuardadas,art.ampliacion,accion('desbloquear'),false,true));
  else n.append(nodo('p','Puedes comprar una ampliación al granjero.'));
 }else if(!a.tipo){
  filas.append(card('Semilla verde','×'+p.semillas.verde,art.semV,accion('sembrar','verde'),!p.semillas.verde),card('Semilla roja','×'+p.semillas.roja,art.semR,accion('sembrar','roja'),!p.semillas.roja));
 }else if(a.progreso>=G.TOTAL){
  titulo.textContent='Listo para cosechar';
  filas.append(card('Cosechar','1 fruto',a.tipo==='verde'?art.morado:art.amarillo,accion('cosechar'),false,true));
 }else{
  barra(n,'Crecimiento',Math.floor(100*a.progreso/G.TOTAL));barra(n,'Agua',porcentaje(a.agua,G.DEP),true);
  filas.append(card('Regadera normal','+50 % de agua',art.normal,accion('regar','normal'),a.agua>=G.DEP,true));
  if(p.dorada)filas.append(card('Regadera dorada','−15 % de tiempo',art.dorada,accion('regar','dorada')));
  if(p.divina)filas.append(card('Agua divina','×'+p.divina,art.divina,accion('regar','divina')));
 }
 if(filas.children.length){
  filas.style.setProperty('--acciones',filas.children.length);
  n.append(filas);
 }
}
const porPagina=12;
const equipoRpg=[["mageRing","anillo-mago.png","Anillo de mago","25"],["arcaneStaff","baston-arcano.png","Bastón arcano","100"],["metalShield","escudo-metal.png","Escudo de metal","100"],["oakShield","escudo-roble.png","Escudo de roble","25"],["royalSword","espada-real.png","Espada real","100"],["shiningSword","espada-reluciente.png","Espada reluciente","25"],["goldenSpear","lanza-dorada.png","Lanza dorada","100"],["worldbreaker","mandoble-quebramundos.png","Quebramundos","100"],["executionerGreatsword","mandoble-verdugo.png","Mandoble verdugo","25"],["shuriken","shuriken.png","Shuriken","25"],["mediumRedPotion","pocion-mediana.png","Poción mediana","20"],["largeRedPotion","pocion-grande.png","Poción grande","100"],["armorPotion","pocion-armadura.png","Poción de armadura","20"],["criticalPotion","pocion-critico.png","Poción de crítico","20"],["masteryPotion","pocion-maestria.png","Poción de maestría","20"]];
const cuidados=[
 ['food-normal','Comida','../icons/icono-comida.png',10],
 ['food-prime','Comida Prime','../icons/icono-comida-prime.png',100],
 ['egg-green','Huevo verde','../items/huevo-verde.png',500],
 ['capsule-g','Cápsula G','../items/capsula-g.png',500]
];
function pintarTienda(){
 const f=nodo('div',null,'acciones'),productos=[];
 $('verComprar').setAttribute('aria-pressed',String(modoTienda==='comprar'));
 $('verEquipo').setAttribute('aria-pressed',String(modoTienda==='equipo'));
 $('verVender').setAttribute('aria-pressed',String(modoTienda==='vender'));
 if(modoTienda==='comprar'){
  for(const [id,nombre,imagen,precio] of cuidados)
   productos.push(card(nombre,precio+' G',imagen,{accion:'comprar-cuidado',tipo:id},Number.isFinite(p.gemas)&&p.gemas<precio));
  for(const [key,nombre,id] of [['semilla-verde','Semilla verde',art.semV],['semilla-roja','Semilla roja',art.semR],['regadera-dorada','Regadera dorada',art.dorada],['parcela','Ampliación de huerto',art.ampliacion]])
   productos.push(card(nombre,G.precios[key]+' CH',id,accion('comprar',key),!p.adulta||p.chatarra<G.precios[key]||(key==='regadera-dorada'&&p.dorada>0)||(key==='parcela'&&p.parcelas.filter(a=>!a.abierta).length<=p.parcelasGuardadas)));
 }else if(modoTienda==='equipo'){
  for(const [id,archivo,nombre,precio] of equipoRpg)
   productos.push(card(nombre,precio+' CH','../rpg/'+archivo,{accion:'comprar-equipo',tipo:id},p.chatarra<Number(precio)));
 }else{
  for(const [tipo,nombre,id] of [['verde','Fruto morado',art.morado],['roja','Fruto amarillo',art.amarillo]])
   if(p.frutos[tipo])productos.push(card(nombre+' ×'+p.frutos[tipo],'100 PC',id,accion('vender',tipo),!p.adulta,true));
  for(const [id,[nombre,precio]] of Object.entries(D.botin)){
   const cantidad=p.duelo.inventario[id]??0;
   if(cantidad)productos.push(card(nombre+' ×'+cantidad,precio+' CH','duelo-'+id,{accion:'vender-botin',tipo:id},!p.adulta));
  }
 }
 const ultima=Math.max(0,Math.ceil(productos.length/porPagina)-1);
 pagina=Math.min(ultima,Math.max(0,pagina));
 const visibles=productos.slice(pagina*porPagina,(pagina+1)*porPagina);
 f.dataset.columnas=visibles.length>8?'3':'2';
 f.append(...visibles);
 $('ventas').replaceChildren(productos.length?f:nodo('p','No tienes nada para vender.','vacio'));
 $('paginas').hidden=ultima===0;
 $('paginaActual').textContent=(pagina+1)+' / '+(ultima+1);
 $('paginaAnterior').disabled=pagina===0;
 $('paginaSiguiente').disabled=pagina===ultima;
}
$('verComprar').onclick=()=>{$('aviso').textContent='';modoTienda='comprar';pagina=0;pintarTienda()};
$('verVender').onclick=()=>{$('aviso').textContent='';modoTienda='vender';pagina=0;pintarTienda()};
$('verEquipo').onclick=()=>{$('aviso').textContent='';modoTienda='equipo';pagina=0;pintarTienda()};
$('paginaAnterior').onclick=()=>{$('aviso').textContent='';pagina--;pintarTienda()};
$('paginaSiguiente').onclick=()=>{$('aviso').textContent='';pagina++;pintarTienda()};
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
  izq.replaceChildren(nodo('h2','Duelo bloqueado'),nodo('p','Cría una criatura hasta que sea adulta.'));
  der.replaceChildren();der.hidden=true;return;
 }
 der.hidden=false;
 const estado=p.duelo,datos=D.criaturas[estado.tipo],v=D.estadisticas(estado);
 const ficha=nodo('div',null,'combatiente-ficha'),titulo=nodo('h2',datos.nombre),nivel=nodo('span','Nv. '+estado.nivel,'nv');
 ficha.append(titulo,nivel);
 const marcas=nodo('div',null,'barras-duelo');
 barra(marcas,'Vida',Math.round(100*estado.vida/v[0]));
 barra(marcas,'Energía',Math.round(estado.energia),true);
 const exp=estado.nivel>=D.MAX?'Nivel máximo':estado.xp+' / '+(estado.nivel*100)+' EXP';
 const estat=nodo('span',exp,'exp-duelo');
 const retrato=imgDuelo(estado.tipo);retrato.className='pet-duelo';retrato.alt=datos.nombre;
 marcas.append(estat);
 izq.replaceChildren(ficha,marcas,retrato);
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
  if(!cita||ocupado)return;
  const e=p.duelo.encuentros[cita.i], anterior=cita;cita=null;
  await respuesta({accion:e?.hasta?'cronotiempo':'duelo',i:anterior.i,version:anterior.v});
 };
 const pie=nodo('div',null,'pie-duelo');
 const pronostico=nodo('div',null,'pronostico-duelo');pronostico.id='pronosticoDuelo';
 pie.append(pronostico,lanzar);der.append(pie);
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
 b.textContent=reloj?'Usar Cronotiempo (×'+p.relojes+')':'Combatir';
 const mensaje=reloj?'Renueva este encuentro':s.vida<=0?'Tu criatura está muerta':s.dormida?'Tu criatura está durmiendo':cansada?'Necesitas '+D.COSTE+' de energía':disponible?D.estimar(s,e.rivales):'';
 pronostico.replaceChildren(nodo('span',mensaje),nodo('span',disponible?'Coste: '+D.COSTE+' energía':''));
 pronostico.dataset.riesgo=mensaje;
 pronostico.hidden=!mensaje;
 for(const f of $('cartelera').querySelectorAll('[data-slot]'))f.setAttribute('aria-pressed',String(Boolean(cita)&&Number(f.dataset.slot)===cita.i));
}
function pintar(){
 const estado=puente.leer(window);
 if(estado)p=G.avanzar(estado,Date.now());
 if(seccion==='huerto'){pintarMapa();pintarPanel()}
 if(seccion==='tienda')pintarTienda();
 if(seccion==='duelo')pintarDuelo();
}
pintar();
let pulso=0,dueloActual=p.duelo;
setInterval(()=>{
 // The parent refreshes expired cooldowns from the actual account.
 const recibido=puente.leer(window);
 if(seccion==='duelo'&&recibido?.duelo&&recibido.duelo!==dueloActual){
  dueloActual=recibido.duelo;
  if(cita&&dueloActual.encuentros[cita.i]?.version!==cita.v)cita=null;
  pintar();return;
 }
 if(seccion==='huerto'&&++pulso%4===0){
  const siguiente=G.avanzar(recibido??p,Date.now());
  const marca=a=>[estado(a),a.tipo,porcentaje(a.agua,G.DEP),Math.floor(100*a.progreso/G.TOTAL),tiempoCultivo(G.TOTAL-a.progreso)].join();
  if(!dialogoParcela.open&&p.parcelas.some((a,i)=>marca(a)!==marca(siguiente.parcelas[i]))){p=siguiente;pintarMapa()}
 }
 if(seccion==='duelo')for(const el of $('cartelera').querySelectorAll('.espera-duelo')){
  const e=p.duelo.encuentros[Number(el.closest('[data-slot]').dataset.slot)];
  el.textContent=contar(e.hasta-relojDuelo());
 }
},1000);
