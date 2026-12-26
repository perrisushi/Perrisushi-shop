'use strict';
// Same goods and prices as the original farmer, now sold on the board.
const cuidado=Object.freeze({
 'food-normal':['Comida',10], 'food-prime':['Comida Prime',100],
 'egg-green':['Huevo verde',500], 'capsule-g':['Cápsula G',500]
});
function compra({input,items,balances,equipo,preciosRpg,idsRpg}){
 const no=mensaje=>({ok:false,error:'perripet_action_unavailable',mensaje});
 if(!input||Object.keys(input).some(k=>!['accion','tipo'].includes(k))||typeof input.tipo!=='string')return no('Artículo no disponible.');
 const {tipo:id,accion}=input;
 if(accion==='comprar-cuidado'&&Object.hasOwn(cuidado,id)){
  const [nombre,precio]=cuidado[id], saldo=Number(balances.polvoGema)||0, cantidad=Number(items[id])||0;
  if(saldo<precio)return no('No tienes gemas suficientes.');
  if(cantidad>=999999999)return no('No cabe más en el inventario.');
  return {ok:true,id,cantidad:cantidad+1,moneda:'polvoGema',saldo:saldo-precio,mensaje:nombre+' comprado.'};
 }
 if(accion==='comprar-equipo'&&Object.hasOwn(preciosRpg,id)&&Object.hasOwn(idsRpg,id)){
  const precio=preciosRpg[id], saldo=Number(balances.chatarra)||0, cantidad=Number(equipo[id])||0;
  if(saldo<precio)return no('No tienes chatarra suficiente.');
  if(cantidad>=9999)return no('No cabe más en el inventario.');
  return {ok:true,id:idsRpg[id],clave:id,cantidad:cantidad+1,moneda:'chatarra',saldo:saldo-precio,mensaje:'Compra registrada en tu inventario de PerriRPG.'};
 }
 return no('Artículo no disponible.');
}
module.exports={compra,cuidado};
