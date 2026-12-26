(function(root,factory){const v=factory();if(typeof module==='object')module.exports=v;else root.Granja=v})(globalThis,()=>{
 const MIN=60_000,TOTAL=1440*MIN,DEP=30*MIN,espera=(n)=>Math.max(0,Math.min(DEP,n));
 const tipos=['verde','roja'];
 const precios={'semilla-verde':10,'semilla-roja':10,'regadera-dorada':100,'parcela':1000};
 const inicial=(ahora,adulta=true)=>({adulta,reloj:0,chatarra:1150,pc:0,semillas:{verde:3,roja:3},frutos:{verde:0,roja:0},divina:2,dorada:0,parcelasGuardadas:0,parcelas:Array.from({length:9},(_,i)=>({abierta:i===0,tipo:null,progreso:0,agua:0,t:ahora}))});
 function avanzar(p,real){const q=structuredClone(p);const ahora=real+p.reloj;
 for(const a of q.parcelas){if(a.tipo&&a.progreso<TOTAL){const tiempo=Math.min(a.agua,Math.max(0,ahora-a.t));a.agua-=tiempo;a.progreso=Math.min(TOTAL,a.progreso+tiempo)}a.t=Math.max(ahora,a.t)}
 return q;}
 function actuar(p,real,a){
  const q=avanzar(p,real), fallar=mensaje=>({ok:false,estado:q,mensaje}), ok=mensaje=>({ok:true,estado:q,mensaje});
  const parcela=q.parcelas[a.i];
  if(a.accion==='demo-avanzar' && [15,30].includes(a.minutos)){q.reloj+=a.minutos*MIN;return{ok:true,estado:avanzar(q,real),mensaje:'Han pasado '+a.minutos+' minutos de prueba.'}}
  if(a.accion==='demo-ciclo'){
   if(!q.adulta||!parcela?.tipo||!parcela.abierta)return fallar('Elige primero un cultivo sembrado.');
   const pasos=Math.ceil((TOTAL-parcela.progreso)/DEP);
   let simulada=q;
   for(let j=0;j<pasos;j++){
    simulada=actuar(simulada,real,{accion:'regar',tipo:'normal',i:a.i}).estado;
    simulada=actuar(simulada,real,{accion:'regar',tipo:'normal',i:a.i}).estado;
    simulada=actuar(simulada,real,{accion:'demo-avanzar',minutos:30}).estado;
   }
   return {ok:true,estado:simulada,mensaje:'Ciclo de prueba completado con riego normal.'}
  }
  if(!q.adulta)return fallar('La granja se desbloquea con una criatura adulta.');
  switch(a.accion){
   case 'comprar': {
    const precio=Object.hasOwn(precios,a.tipo)?precios[a.tipo]:null;
    if(!precio)return fallar('Ese objeto no está en la tienda.');
    if(a.tipo==='regadera-dorada'&&q.dorada)return fallar('Ya tienes la regadera dorada.');
    if(a.tipo==='parcela'&&q.parcelas.filter(x=>!x.abierta).length<=q.parcelasGuardadas)return fallar('Ya tienes todas las ampliaciones.');
    if(q.chatarra<precio)return fallar('Te falta chatarra.');
    q.chatarra-=precio;
    if(a.tipo==='regadera-dorada')q.dorada=1;else if(a.tipo==='parcela')q.parcelasGuardadas++;else q.semillas[a.tipo.split('-')[1]]++;
    return ok('Compra hecha por '+precio+' chatarra.');
   }
   case 'desbloquear':
    if(!parcela||parcela.abierta||!q.parcelasGuardadas)return fallar('Necesitas una ampliación de huerto.');
    parcela.abierta=true;q.parcelasGuardadas--;return ok('Parcela '+(a.i+1)+' desbloqueada.');
   case 'sembrar':
    if(!parcela?.abierta||parcela.tipo||!tipos.includes(a.tipo)||!q.semillas[a.tipo])return fallar('No puedes sembrar aquí con esa semilla.');
    q.semillas[a.tipo]--;parcela.tipo=a.tipo;parcela.progreso=0;parcela.agua=0;
    return ok('Semilla '+a.tipo+' plantada. Ya puedes regarla.');
   case 'regar':
    if(!parcela?.abierta||!parcela.tipo||parcela.progreso>=TOTAL)return fallar('No hay un cultivo que regar aquí.');
    if (a.tipo==='normal')parcela.agua=espera(parcela.agua+DEP/2);
    else if(a.tipo==='dorada'&&q.dorada){parcela.agua=DEP;parcela.progreso=TOTAL-(TOTAL-parcela.progreso)*.85}
    else if(a.tipo==='divina'&&q.divina){q.divina--;parcela.agua=DEP;parcela.progreso=TOTAL-(TOTAL-parcela.progreso)*.5}
    else return fallar('No tienes ese objeto de riego.');
    return ok(a.tipo==='divina'?'Agua divina: −50 % del tiempo restante.':a.tipo==='dorada'?'Regadera dorada: depósito lleno y −15 % del tiempo restante.':'Regadera normal: +50 puntos de agua.');
   case 'cosechar':
    if(!parcela?.tipo||parcela.progreso<TOTAL)return fallar('El cultivo aún no está maduro.');
    q.frutos[parcela.tipo]++;const color=parcela.tipo==='verde'?'morado':'amarillo';Object.assign(parcela,{tipo:null,progreso:0,agua:0});
    return ok('Has recogido un fruto '+color+'.');
   case 'vender':
    if(!tipos.includes(a.tipo)||!q.frutos[a.tipo])return fallar('No te queda ese fruto.');
    q.frutos[a.tipo]--;q.pc+=100;return ok('Fruto vendido. Has recibido 100 PerriCoins.');
   default:return fallar('Acción no disponible.');
  }
 }
 return {MIN,TOTAL,DEP,precios,inicial,avanzar,actuar};
});
