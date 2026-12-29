'use strict';
window.RpgOnline=(()=>{
 const nombres={
   session_expired:'Vuelve a iniciar sesión.',
   rpg_prepare_weapon:'Prepara al menos un arma en el menú antes de entrar.',
   rpg_item_unavailable:'Ese objeto no está preparado o ya no te quedan unidades.',
   rpg_invalid_turn:'Esa combinación no cabe en este turno.',
   rpg_stale_turn:'El turno cambió. Vuelve a abrir el combate.',
   insufficient_pg:'No tienes suficiente Polvo de Gema.',
   rpg_undead_no_shield:'En estado Undead no puedes usar escudos.',
   game_failed:'No se pudo completar la acción.'
 };
 const error=e=>nombres[e?.code]||'No se pudo completar la acción. Inténtalo otra vez.';
 async function api(action,args={},keepalive=false){
  if(typeof window.pw2GameContext!=='function')throw Object.assign(new Error('Abre PerriRPG desde PerriWeb.'),{code:'session_expired'});
  const r=await fetch('./shop-api',{method:'POST',headers:{'Content-Type':'application/json'},keepalive,body:JSON.stringify({action,...args})});
  const data=await r.json();
  if(!data?.ok)throw Object.assign(new Error(error({code:data?.error})),{code:data?.error});
  return data;
 }
 let actual=null;
 const cargar=async()=>actual=await api('publicShopRpgState');
 const iconos={'weapon':'espada-desgastada.png','shield':'escudo-roto.png','potion':'pocion-chica.png'};
 const slots={helmet:'Casco',torso:'Torso',hands:'Manos',pants:'Pantalones',boots:'Botas',amulet:'Amuleto'};
 const familia={Espadas:'espada-desgastada.png',Mandobles:'mandoble-oxidado.png',Artilugios:'varita-quebrada.png',Proyectiles:'flecha-madera.png'};
 const armaduras={helmet:'icono-casco.png',torso:'icono-coraza.png',hands:'icono-guantes.png',pants:'icono-pantalones.png',boots:'icono-botas.png',amulet:'icono-amuleto.png'};
 const icono=i=>i.id==='boss-reward-royal-claw'?'pinza-real.webp':armaduras[i.slot]??familia[i.family]??iconos[i.kind];
 function item(i){
  const armor=i.kind==='armor';
  return {id:i.id,nombre:i.name,tipo:armor?'armadura':i.kind==='reward'?'botin':'suministro',familia:armor?slots[i.slot]:i.family,conjunto:i.setName,precio:i.price,limite:i.maxQuantity,detalle:i.effect,icono:icono(i),original:i};
 }
 return {api,error,cargar,snapshot:()=>actual,item,icono,slots};
})();
