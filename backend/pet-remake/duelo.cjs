(function(root,factory){const v=factory();if(typeof module==='object')module.exports=v;else root.Duelo=v})(globalThis,()=>{
 const HORA=3_600_000, MAX=30;
 const botin={bellota:['Bellota',5],'espada-rota':['Espada rota',8],'cofre-normal':['Cofre normal',10],'garra-oso':['Garra de oso',30],'piel-oso':['Piel de oso',15],'cuerno-dragon':['Cuerno de dragón',50],'cofre-oro':['Cofre de oro',100],"gel-musgoso":["Gel musgoso",8],"caparazon-cobrizo":["Caparazón cobrizo",12],"membrana-brezal":["Membrana del brezal",16],"raiz-chillona":["Raíz chillona",20],"gota-cieno":["Gota de cieno",24],"aguijon-zarzas":["Aguijón de zarzas",28],"paja-embrujada":["Paja embrujada",28],"hilo-umbral":["Hilo del umbral",34],"nucleo-piedra":["Núcleo de piedra",42],"velo-espectral":["Velo espectral",46],"escama-hidra":["Escama de hidra",55]};
 const enemigos={
  goblin:{nombre:'Goblin',nivel:1,hp:60,ataque:10,defensa:4,velocidad:10,xp:33,extra:5,botin:[['bellota',1,2],['espada-rota',.25,1],['cofre-normal',.05,1]]},
  bear:{nombre:'Oso',nivel:16,hp:125,ataque:20,defensa:12,velocidad:7,xp:156,extra:9,botin:[['bellota',1,3],['garra-oso',.25,1],['piel-oso',.05,1]]},
  dragon:{nombre:'Dragón',nivel:26,hp:175,ataque:27,defensa:17,velocidad:12,xp:390,extra:13,botin:[['espada-rota',1,1],['cofre-normal',.25,2],['cuerno-dragon',.25,1],['cofre-oro',.05,1]]},
  musgolimo:{"nombre": "Slime de musgo", "nivel": 1, "hp": 42, "ataque": 7, "defensa": 2, "velocidad": 6, "xp": 26, "extra": 4, "botin": [["bellota",1,2],["gel-musgoso",0.25,1],["cofre-normal",0.05,1]]},
  escarabajo:{"nombre": "Escarabajo cobrizo", "nivel": 3, "hp": 54, "ataque": 9, "defensa": 8, "velocidad": 6, "xp": 44, "extra": 5, "botin": [["bellota",1,2],["caparazon-cobrizo",0.25,1],["cofre-normal",0.05,1]]},
  murcielago:{"nombre": "Murciélago del brezal", "nivel": 5, "hp": 58, "ataque": 12, "defensa": 4, "velocidad": 15, "xp": 55, "extra": 6, "botin": [["bellota",1,2],["membrana-brezal",0.25,1],["cofre-normal",0.05,1]]},
  mandragora:{"nombre": "Mandrágora", "nivel": 8, "hp": 82, "ataque": 13, "defensa": 6, "velocidad": 9, "xp": 71, "extra": 7, "botin": [["bellota",1,3],["raiz-chillona",0.25,1],["cofre-normal",0.05,1]]},
  sapo:{"nombre": "Sapo del pantano", "nivel": 10, "hp": 98, "ataque": 14, "defensa": 7, "velocidad": 6, "xp": 88, "extra": 7, "botin": [["bellota",1,3],["gota-cieno",0.25,1],["cofre-normal",0.05,1]]},
  manticora:{nombre:'Mantícora de zarzas',nivel:12,hp:92,ataque:18,defensa:7,velocidad:15,xp:110,extra:8,botin:[["bellota",1,3],["aguijon-zarzas",0.25,1],["cofre-normal",0.05,1]]},
  espantapajaros:{"nombre": "Espantapájaros", "nivel": 14, "hp": 107, "ataque": 18, "defensa": 9, "velocidad": 10, "xp": 125, "extra": 8, "botin": [["bellota",1,3],["paja-embrujada",0.25,1],["cofre-normal",0.05,1]]},
  arana:{"nombre": "Araña del umbral", "nivel": 18, "hp": 125, "ataque": 24, "defensa": 9, "velocidad": 16, "xp": 184, "extra": 10, "botin": [["bellota",1,3],["hilo-umbral",0.25,1],["cofre-normal",0.05,1]]},
  golem:{"nombre": "Gólem de piedra", "nivel": 21, "hp": 151, "ataque": 23, "defensa": 16, "velocidad": 5, "xp": 230, "extra": 11, "botin": [["espada-rota",1,1],["nucleo-piedra",0.25,1],["cofre-normal",0.05,1]]},
  espectro:{"nombre": "Espectro del bosque", "nivel": 24, "hp": 142, "ataque": 27, "defensa": 12, "velocidad": 18, "xp": 295, "extra": 12, "botin": [["espada-rota",1,1],["velo-espectral",0.25,1],["cofre-normal",0.05,1]]},
  hidra:{"nombre": "Hidra del pantano", "nivel": 29, "hp": 186, "ataque": 29, "defensa": 16, "velocidad": 13, "xp": 460, "extra": 14, "botin": [["espada-rota",1,1],["escama-hidra",0.25,1],["cofre-oro",0.05,1]]},
 };
 const criaturas={
  carnalia:{nombre:'Carnalia',base:[150,22,18,8],crecimiento:[.042,.033,.04,.005],ataques:['Mordisco carnívoro','Prensa carnívora'],potencia:1.225,def:1.15,extra:0},
  floralia:{nombre:'Floralia',base:[100,25,9,18],crecimiento:[.033,.04,.028,.012],ataques:['Látigo floral','Tormenta de pétalos'],potencia:1.225,def:1,extra:.08}
 };
 const grupos=[];
 const nombres=Object.keys(enemigos);
 function combinar(restantes,desde=0,grupo=[]){
  if(restantes===0){grupos.push(grupo);return}
  for(let i=desde;i<nombres.length;i++)combinar(restantes-1,i,[...grupo,nombres[i]]);
 }
 for(let i=1;i<=3;i++)combinar(i);
 function puntuacion(g){
  const lista=g.map(id=>enemigos[id]).sort((a,b)=>b.nivel-a.nivel);
  return lista[0].nivel+lista.slice(1).reduce((s,e)=>s+e.extra+2,0);
 }
 const nivelGrupo=g=>Math.min(MAX,puntuacion(g));
 function elegir(nivel,i,usados,rng){
  const apta=g=>nivelGrupo(g)<=nivel && puntuacion(g)<34;
  const cerca=g=>nivelGrupo(g)>nivel && nivelGrupo(g)<=nivel+8;
  const dura=g=>nivelGrupo(g)>nivel+5 || puntuacion(g)>=34;
  const preferidos=grupos.filter(i<2?apta:i===2?g=>g.length===1&&cerca(g):i===3?g=>g.length>1&&cerca(g):g=>g.length===1&&dura(g));
  const alternativa=grupos.filter(i<2?apta:i===4?dura:cerca);
  const base=preferidos.length?preferidos:alternativa.length?alternativa:grupos.filter(apta);
  const unicos=base.filter(g=>!usados.has(g.join(',')));
  const pool=unicos.length?unicos:base;
  const objetivo=i<2?nivel:i<4?Math.min(MAX,nivel+(i===2?3:6)):Math.min(MAX,nivel+19);
  const pesos=pool.map(g=>1/(Math.abs(nivelGrupo(g)-objetivo)+1)**1.5);
  let p=rng()*pesos.reduce((a,b)=>a+b,0);let j=pesos.findIndex(w=>(p-=w)<0);
  return pool[j<0?pool.length-1:j].slice();
 }
 function estadisticas(s){
  const c=criaturas[s.tipo];
  return c.base.map((a,i)=>a*(1+c.crecimiento[i]*(s.nivel-1))*(1+(s.entreno[i]??0)*.03)*(s.factores?.[i]??1));
 }
 function inicial(tipo='carnalia',rng=Math.random,nivel=1){
  nivel=Math.max(1,Math.min(MAX,Math.floor(nivel)));
  const usados=new Set();
  const encuentros=Array.from({length:5},(_,i)=>{const rivales=elegir(nivel,i,usados,rng);usados.add(rivales.join(','));return{rivales,hasta:0,version:0}});
  return {catalogo:4,tipo,nivel,xp:0,vida:criaturas[tipo].base[0]*(1+criaturas[tipo].crecimiento[0]*(nivel-1)),energia:100,felicidad:100,entreno:[0,0,0,0],dormida:false,encuentros,inventario:{},ultimo:null};
 }
 function revisarCatalogo(s,rng=Math.random){
  if(s.catalogo===4)return s;
  const q=structuredClone(s);
  q.catalogo=4;
  q.encuentros=q.encuentros.map(e=>e.rivales.includes('tejon')?{...e,rivales:e.rivales.map(id=>id==='tejon'?'manticora':id),version:e.version+1}:e);
  if(s.catalogo===3)return q;
  const usados=new Set(q.encuentros.filter(e=>e.hasta).map(e=>e.rivales.join(',')));
  q.encuentros=q.encuentros.map((e,i)=>{
   if(e.hasta)return e;
   const rivales=elegir(q.nivel,i,usados,rng);usados.add(rivales.join(','));
   return {...e,rivales,version:e.version+1};
  });
  return q;
 }
 function actualizar(s,ahora,rng=Math.random){
  if(!s.encuentros.some(e=>e.hasta&&e.hasta<=ahora))return s;
  const q=structuredClone(s);
  for(let i=0;i<q.encuentros.length;i++){
   const e=q.encuentros[i];if(!e.hasta||e.hasta>ahora)continue;
   const usados=new Set(q.encuentros.filter((_,k)=>k!==i).map(x=>x.rivales.join(',')));
   if(s.nivel>1)usados.add(e.rivales.join(','));
   q.encuentros[i]={rivales:elegir(s.nivel,i,usados,rng),hasta:0,version:e.version+1};
  }
  return q;
 }
 // A duel is a temporary skirmish. Wounds here never alter the care HP.
 const LIMITE_RONDAS=45,COSTE=10;
 const rasgos={
  escarabajo:{guardia:1.55},golem:{guardia:1.45},
  arana:{veneno:3},manticora:{veneno:4},hidra:{veneno:6},
  bear:{carga:1.45},dragon:{carga:1.48}
 };
 const comparar=(a,b)=>a-b;
 function simular(s,rivales,variacion=1,conRegistro=true){
  const c=criaturas[s.tipo];
  const [maxVida,ataque,defensa,velocidad]=estadisticas(s);
  const animo=s.felicidad<=0?.7:1;
  let vida=Math.max(0,Math.min(maxVida,s.vida)),inicio=vida,mitigado=0;
  let rondas=0,turnoPet=0,proteccion=false,desgaste=0,remate='';
  const huestes=rivales.map((id,i)=>({...enemigos[id],id,i,restante:enemigos[id].hp,turnos:0,rasgo:rasgos[id]??{}}));
  const registro=[];
  const log=(tipo,actor,accion,objeto,valor)=>{
   if(conRegistro)registro.push({ronda:rondas,tipo,actor,accion,objeto,valor});
  };
  const enPie=()=>huestes.filter(e=>e.restante>0);
  while(vida>0&&enPie().length&&rondas<LIMITE_RONDAS){
   rondas++;
   const orden=[{pet:true,velocidad,i:-1},...enPie()].sort((a,b)=>b.velocidad-a.velocidad||comparar(a.i,b.i));
   if(desgaste){
    const d=Math.min(vida,desgaste);vida-=d;
    log('rival','Veneno','daño residual',c.nombre,d);remate='el veneno';
    desgaste=0;if(!vida)break;
   }
   for(const actor of orden){
    if(vida<=0||!enPie().length)break;
    if(actor.pet){
     turnoPet++;
     const usandoFuerte=turnoPet%2===0;
     const flor=s.tipo==='floralia';
     const accion=c.ataques[usandoFuerte?1:0];
     const vivos=enPie().sort((a,b)=>a.restante-b.restante||comparar(a.i,b.i));
     const objetivos=flor&&usandoFuerte?vivos:vivos.slice(0,1);
     if(!flor&&usandoFuerte)proteccion=true;
     for(const [i,x] of objetivos.entries()){
      const mult=flor?(usandoFuerte?(i?0.68:1.30):1.15):(usandoFuerte?1.35:1.10);
      const armadura=x.defensa*((rondas%3===1&&x.rasgo.guardia)||1);
      const fuerza=ataque*mult*animo*variacion;
      const dano=Math.min(x.restante,Math.max(1,Math.round(Math.max(fuerza-armadura,fuerza*.22))));
      x.restante-=dano;
      log(x.restante===0?'abatido':'pet',c.nombre,accion,x.nombre,dano);
      if(!enPie().length)remate=accion;
     }
    }else if(actor.restante>0){
     actor.turnos++;
     const nVivos=enPie().length;
     const armado=actor.rasgo.carga&&actor.turnos%3===0;
     const accion=armado?(actor.id==='dragon'?'Aliento ígneo':'Zarpazo cargado'):actor.rasgo.veneno&&actor.turnos%3===0?'Golpe venenoso':'Ataca';
     const a=actor.ataque*(armado?actor.rasgo.carga:1);
     const bruto=Math.max(1,Math.round(Math.max(a-(defensa*c.def)/nVivos,a*.28)));
     const golpe=proteccion?Math.max(1,Math.round(bruto*.66)):bruto;
     if(proteccion){mitigado+=bruto-golpe;proteccion=false}
     const dano=Math.min(vida,golpe);vida-=dano;
     log('rival',actor.nombre,accion,c.nombre,dano);
     if(accion==='Golpe venenoso'&&vida>0)desgaste=Math.max(desgaste,actor.rasgo.veneno);
     remate=actor.nombre;
    }
   }
  }
  const abatidos=huestes.filter(e=>e.restante===0).length;
  return {gano:abatidos===huestes.length,rondas,vidaInicial:Math.round(inicio),vidaFinal:Math.round(vida),abatidos,total:huestes.length,mitigado,
   razon:abatidos===huestes.length?remate:vida<=0?remate:'límite de rondas',registro};
 }
 function estimar(s,rivales){
  const a=simular(s,rivales,.95,false), m=simular(s,rivales,1,false), b=simular(s,rivales,1.05,false);
  const posibles=[a,m,b].filter(x=>x.gano).length;
  const margen=Math.min(a.vidaFinal,m.vidaFinal,b.vidaFinal)/Math.max(1,m.vidaInicial);
  return posibles===0?'Muy difícil':posibles<3||margen<.25?'Reñido':'Favorable';
 }
 function combatir(s,adulto,ahora,i,version,rng=Math.random){
  const q=actualizar(s,ahora,rng),e=q.encuentros[i];
  const no=mensaje=>({ok:false,estado:q,mensaje});
  if(!adulto)return no('Necesitas una criatura adulta.');
  if(q.vida<=0||q.dormida)return no('La criatura no puede combatir ahora.');
  if(q.energia<COSTE)return no('Necesitas '+COSTE+' de energía para combatir.');
  if(!e||e.hasta||e.version!==version)return no('Ese encuentro no está disponible.');
  const r=e.rivales.map(id=>enemigos[id]),[vida]=estadisticas(q);
  const combate=simular(q,e.rivales,.95+.1*rng(),false);
  const gano=combate.gano;
  const sum=k=>r.reduce((n,x)=>n+x[k],0);
  const fin=structuredClone(q), caido=[];
  let xp=0;
  if(gano){
   xp=sum('xp');fin.xp+=xp;
   for(const a of r)for(const [id,p,max] of a.botin)if(rng()<p){
    const n=1+Math.floor(rng()*max);fin.inventario[id]=(fin.inventario[id]??0)+n;caido.push({id,n});
   }
   while(fin.nivel<MAX&&fin.xp>=fin.nivel*100){fin.xp-=fin.nivel*100;fin.nivel++}
   if(fin.nivel===MAX)fin.xp=0;
   fin.vida=Math.min(estadisticas(fin)[0],fin.vida/vida*estadisticas(fin)[0]);
  }
  fin.energia-=COSTE;fin.encuentros[i].hasta=ahora+HORA;
  fin.ultimo={gano,xp,caido,subio:fin.nivel!==q.nivel,rondas:combate.rondas};
  const agrupado=Object.entries(caido.reduce((m,{id,n})=>({...m,[id]:(m[id]??0)+n}),{})).map(([id,n])=>n+' '+botin[id][0]).join(', ');
  const mensaje=gano?'Victoria · +'+xp+' EXP'+(agrupado?' · '+agrupado:'')+(fin.ultimo.subio?' · Nv. '+fin.nivel:''):'Derrota. Sin EXP ni botín.';
  fin.ultimo.mensaje=mensaje;return {ok:true,estado:fin,mensaje};
 }
 function vender(s,id){
  if(!Object.hasOwn(botin,id)||!(s.inventario[id]>0))return null;
  const q=structuredClone(s);q.inventario[id]--;return{estado:q,chatarra:botin[id][1]};
 }
 return {HORA,MAX,COSTE,botin,enemigos,criaturas,estadisticas,puntuacion,nivelGrupo,inicial,revisarCatalogo,actualizar,simular,estimar,combatir,vender};
});
