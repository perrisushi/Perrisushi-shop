'use strict';
window.Comercio=(()=>{
 const remote=RpgOnline,info=id=>CatalogoTienda.find(i=>i.id===id)??SetMigajas.find(i=>i.id===id);
 const venta=Object.freeze({id:'',nombre:'',precio:0});
 const guardados=Object.create(null);
 function estado(){
  const s=remote.snapshot();
  return {pg:s?.pg??0,items:{...(s?.inventory??{})}};
 }
 async function refrescar(){
  const s=await remote.cargar();
  const todos=s.catalog.map(remote.item);
  window.SetMigajas=todos.filter(i=>i.original.starter);
  window.CatalogoTienda=todos.filter(i=>['suministro','armadura'].includes(i.tipo)&&!i.original.starter);
  for(const i of todos.filter(i=>i.tipo==='botin'))guardados[i.id]=i;
  return s;
 }
 async function operar(accion,id,n){
  if(accion!=='compra')return {ok:false,mensaje:'No se ha fijado un precio para este botín.'};
  const i=info(id);if(!i?.original.purchasable||i.precio===null)return {ok:false,mensaje:'Este objeto no está a la venta.'};
  try{
   await remote.api('publicShopRpgPurchase',{itemId:id,quantity:n});
   await refrescar();
   return {ok:true,mensaje:'Compra registrada.'};
  }catch(e){return {ok:false,mensaje:remote.error(e)}}
 }
 return {estado,operar,refrescar,venta,guardados,info};
})();
