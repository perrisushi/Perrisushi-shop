(function(root,factory){if(typeof module==='object')module.exports=factory(require('./granja.cjs'),require('./duelo.cjs'));else root.PerriPetLocalCore=factory(root.Granja,root.Duelo)})(globalThis,(G,D)=>{
 const antiguos={acorn:'bellota',brokenSword:'espada-rota',normalChest:'cofre-normal',bearClaw:'garra-oso',bearHide:'piel-oso',dragonHorn:'cuerno-dragon',goldChest:'cofre-oro'};
 const viejos=Object.fromEntries(Object.entries(antiguos).map(([a,b])=>[b,a]));
 const cantidad=(v,pred=0)=>Number.isFinite(v)?Math.max(0,Math.floor(v)):pred;
 const nivel=x=>Math.min(30,Math.max(1,cantidad(x,1)));
 const adulta=e=>e.hasActiveCreature!==false&&['adult1','adult2'].includes(e.stage);
 const normalizarBotin=obj=>Object.fromEntries(Object.keys(D.botin).map(i=>[i,cantidad(obj?.[viejos[i]??i])]));
 const canonBotin=obj=>Object.fromEntries(Object.keys(D.botin).map(i=>[viejos[i]??i,cantidad(obj?.[i])]));
 const especiales=e=>e.specialInventory??{};
 function farmAntigua(f,ahora){
  const q=G.inicial(ahora);
  q.semillas={verde:cantidad(f?.seeds,8),roja:cantidad(f?.redSeeds)};
  q.frutos={verde:cantidad(f?.purpleFruits),roja:cantidad(f?.yellowFruits)};
  q.parcelasGuardadas=cantidad(f?.plotUnlockItems);
  q.dorada=cantidad(f?.goldenWateringCans,1)>0?1:0;
  if(f?.plots?.length===9)q.parcelas=f.plots.map((a,i)=>({
    abierta:a.unlocked===true||i===0,tipo:a.planted?(a.cropType==='red'?'roja':'verde'):null,
    progreso:Math.min(G.TOTAL,cantidad(a.growthMs)),
    agua:Math.min(G.DEP,Math.max(0,+a.water||0)*G.DEP/100),
    t:Number.isFinite(a.updatedAt)?a.updatedAt:ahora
  }));
  return q;
 }
 function encuentrosAntiguos(ds,d){
  if(ds?.length!==5)return d;
  return {...d,encuentros:d.encuentros.map((e,i)=>{
   const a=ds.find(x=>x.slotId===i+1);
   if(!a||!a.enemies?.every(x=>Object.hasOwn(D.enemigos,x))||!a.enemies.length)return e;
   return {rivales:a.enemies.slice(0,3),hasta:a.status==='cooldown'?cantidad(a.cooldownEnd):0,version:0};
  })};
 }
 function proyectar(pet,ahora,{farm,encuentros,stats,rng=Math.random}={}){
  const guardado=pet.remakeLocal;
  const tipo=pet.stage==='adult2'?'floralia':'carnalia';
  const lv=nivel(pet.level);
  const origenDuelo=guardado?.duelo?.encuentros?.length===5?guardado.duelo:encuentrosAntiguos(encuentros,D.inicial(tipo,rng,lv));
  const q=guardado?.granja?.parcelas?.length===9?structuredClone(guardado.granja):farmAntigua(farm,ahora);
  q.reloj=0;q.adulta=adulta(pet);q.chatarra=cantidad(pet.scrap);q.pc=cantidad(pet.perriCoins);
  q.divina=cantidad(especiales(pet).aguaDivina);
  q.relojes=cantidad(especiales(pet).relojCronotiempo);
  const duelo={...origenDuelo,tipo,nivel:lv,xp:cantidad(pet.experience),
   inventario:normalizarBotin(pet.lootInventory),
   vida:Number.isFinite(pet.hp)?Math.max(0,pet.hp):0,
   energia:Number.isFinite(pet.energy)?Math.min(100,Math.max(0,pet.energy)):0,
   felicidad:Number.isFinite(pet.happiness)?pet.happiness:100,dormida:Number.isFinite(pet.sleepUntil)&&pet.sleepUntil>ahora,
   entreno:[pet.lifeTrainings,pet.strengthTrainings,pet.defenseTrainings,pet.speedTrainings].map(x=>cantidad(x))
  };
  delete duelo.factores;
  if(stats&&q.adulta){
   const b=D.estadisticas(duelo);
   duelo.factores=[stats.hp,stats.attack,stats.defense,stats.speed].map((x,i)=>Number.isFinite(x)&&x>0?x/b[i]:1);
  }
  q.duelo=D.revisarCatalogo(duelo,rng);
  return G.avanzar(q,ahora);
 }
 function aplicar(pet,q,ahora){
  const {duelo,relojes,adulta:acceso,chatarra,pc,divina,...huerto}=q;
  const e={...pet,scrap:chatarra,perriCoins:pc,specialInventory:{...especiales(pet),aguaDivina:divina,relojCronotiempo:relojes}};
  if(acceso){
   e.hp=duelo.vida;e.energy=duelo.energia;e.level=duelo.nivel;e.experience=duelo.xp;
   e.lootInventory=canonBotin(duelo.inventario);
   e.combatItems=Object.values(e.lootInventory).reduce((a,b)=>a+b,0);
  }
  e.remakeLocal={granja:huerto,duelo:{catalogo:duelo.catalogo,encuentros:duelo.encuentros,ultimo:duelo.ultimo}};
  return e;
 }
 function hacer(pet,q,ahora,a,rng=Math.random){
  const no=mensaje=>({ok:false,estado:q,pet,mensaje});
  const si=(estado,mensaje)=>({ok:true,estado,pet:aplicar(pet,estado,ahora),mensaje});
  if(a.accion==='duelo'){
   const r=D.combatir(q.duelo,q.adulta,ahora,a.i,a.version,rng);
   if(!r.ok)return no(r.mensaje);
   return si({...q,duelo:r.estado},r.mensaje);
  }
  if(a.accion==='cronotiempo'){
   const e=q.duelo.encuentros[a.i];
   if(!q.adulta||!e||e.version!==a.version||e.hasta<=ahora||!q.relojes)return no('Ese encuentro no se puede regenerar ahora.');
   const s=structuredClone(q.duelo);
   s.encuentros[a.i].hasta=ahora;
   return si({...q,relojes:q.relojes-1,duelo:D.actualizar(s,ahora,rng)},'El Reloj Cronotiempo ha regenerado el encuentro.');
  }
  if(a.accion==='vender-botin'){
   if(!q.adulta)return no('Necesitas una criatura adulta.');
   const r=D.vender(q.duelo,a.tipo);
   if(!r)return no('No tienes ese objeto.');
   return si({...q,duelo:r.estado,chatarra:q.chatarra+r.chatarra},D.botin[a.tipo][0]+' vendido. +'+r.chatarra+' chatarra.');
  }
  if(a.accion==='revisar'){
   const estado=D.actualizar(q.duelo,ahora,rng);
   return estado!==q.duelo?si({...q,duelo:estado},''):no('');
  }
  if(!['comprar','desbloquear','sembrar','regar','cosechar','vender'].includes(a.accion))return no('Acción no disponible.');
  const r=G.actuar(q,ahora,a);
  return r.ok?si(r.estado,r.mensaje):no(r.mensaje);
 }
 return {proyectar,aplicar,hacer,canonBotin,farmAntigua};
});
