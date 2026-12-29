'use strict';
// Catálogo del remake local. El combate será quien llame a registrar al terminar.
globalThis.BotinJefes=(()=>{
 const cangrosio=Object.freeze({
  jefe:'rey-cangrosio-iv', id:'boss-reward-royal-claw',
  nombre:'Pinza Real', icono:'pinza-real.webp',
  detalle:'Trofeo del Rey Cangrosio IV. No se vende aquí.'
 });
 function registrar(estado,resultado){
  if(resultado?.jefe!==cangrosio.jefe||resultado?.resultado!=='victory')return null;
  const id=resultado.encuentro;
  if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(id))return null;
  const clave=cangrosio.jefe+'|'+id;
  if(estado.trofeos?.[clave]||((estado.items[cangrosio.id]??0)>=99))return null;
  return {...estado,items:{...estado.items,[cangrosio.id]:(estado.items[cangrosio.id]??0)+1},
          trofeos:{...estado.trofeos,[clave]:true}};
 }
 return {cangrosio,registrar};
})();
