'use strict';
const Core=require('./puente.cjs');
const Duelo=require('./duelo.cjs');
const keys={bellota:['acorn','loot-acorn'],'espada-rota':['brokenSword','loot-broken-sword'],'cofre-normal':['normalChest','loot-normal-chest'],'garra-oso':['bearClaw','loot-bear-claw'],'piel-oso':['bearHide','loot-bear-hide'],'cuerno-dragon':['dragonHorn','loot-dragon-horn'],'cofre-oro':['goldChest','loot-gold-chest']};
const itemList=Object.entries(Duelo.botin).map(([id,[nombre,precio]])=>{
 const [saveKey,itemId]=keys[id]??[id,'loot-'+id];
 return Object.freeze({id,saveKey,itemId,nombre,precio,nuevo:!keys[id]});
});
const itemFields={
 'seed-green':'seeds','seed-red':'redSeeds','fruit-purple':'purpleFruits',
 'fruit-yellow':'yellowFruits','plot-unlock':'plotUnlockItems',
 'watering-can-normal':'normalWateringCans','watering-can-gold':'goldenWateringCans'
};
const obtener=(o,k)=>Number.isSafeInteger(o?.[k])&&o[k]>=0?o[k]:0;
const group=d=>d.slice(0,3).every(i=>Object.hasOwn(Duelo.enemigos,i));
const isSlot=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
const actions=new Set(['ver','duelo','cronotiempo','vender-botin','comprar','desbloquear','sembrar','regar','cosechar','vender']);
/** Logic only. Call within the authenticated inventory transaction, passing database rows,
 * a server clock and the legacy stat calculator. Do not write anything on a failed action.
 * The return deltas deliberately omit untouched inventory columns / item rows. */
function resolver({snapshot,owned,balances,input,now,stats,rng=Math.random}) {
 const fail=(error='invalid_perripet_action')=>({ok:false,error});
 if(!snapshot?.pet||!Number.isSafeInteger(now)||!input||typeof input!=='object'||Array.isArray(input)||
    Object.keys(input).some(k=>!['accion','i','version','tipo'].includes(k))||!actions.has(input.accion))return fail();
 const {accion,i,version,tipo}=input;
 if(['duelo','cronotiempo'].includes(accion)&&(!isSlot(i,5)||!Number.isSafeInteger(version)||version<0))return fail();
 if(['desbloquear','sembrar','regar','cosechar'].includes(accion)&&!isSlot(i,9))return fail();
 const p=snapshot.pet;
 const farm={...snapshot.farm};
 for(const [id,k] of Object.entries(itemFields))farm[k]=obtener(owned,id);
 const loot=Object.fromEntries(itemList.map(({saveKey,itemId})=>[saveKey,obtener(owned,itemId)]));
 const pet={...p,remakeLocal:undefined,lootInventory:loot,perriCoins:obtener(balances,'pc'),scrap:obtener(balances,'chatarra'),
  specialInventory:{aguaDivina:obtener(balances,'aguaDivina'),relojCronotiempo:obtener(balances,'relojCronotiempo')}};
 // The authoritative cooldowns and awarded loot stay in the current account snapshot.
 const history=Array.isArray(snapshot.encounters)?snapshot.encounters.filter(e=>isSlot(e?.slotId-1,5)&&Array.isArray(e.enemies)&&e.enemies.length&&group(e.enemies)):null;
 const versioned=history?.length===5&&new Set(history.map(e=>e.slotId)).size===5&&history.every(e=>Number.isSafeInteger(e.remakeVersion));
 if(versioned){
  pet.remakeLocal={duelo:{catalogo:4,ultimo:null,encuentros:[...history].sort((a,b)=>a.slotId-b.slotId).map(e=>({rivales:e.enemies.slice(0,3),hasta:obtener(e,'cooldownEnd'),version:e.remakeVersion}))}};
 }
 const state=Core.proyectar(pet,now,{farm,encuentros:history,stats,rng});
 const ready=Duelo.actualizar(state.duelo,now,rng);
 state.duelo=ready;
 const r=accion==='ver'?{ok:true,estado:state,mensaje:''}:Core.hacer(pet,state,now,input,rng);
 if(!r.ok)return {ok:false,error:'perripet_action_unavailable',mensaje:r.mensaje};
 const s=r.estado;
 s.gemas=obtener(balances,'polvoGema');
 const e=r.pet??pet;
 const after={...farm,seeds:s.semillas.verde,redSeeds:s.semillas.roja,purpleFruits:s.frutos.verde,yellowFruits:s.frutos.roja,
  plotUnlockItems:s.parcelasGuardadas,goldenWateringCans:s.dorada,plots:s.parcelas.map(a=>({
   unlocked:a.abierta,planted:!!a.tipo,cropType:a.tipo==='roja'?'red':a.tipo==='verde'?'green':null,
   growthMs:a.progreso,water:100*a.agua/1800000,updatedAt:a.t
  }))};
 const itemChanges={};
 for(const [id,k] of Object.entries(itemFields))if(id!=='watering-can-normal'&&after[k]!==obtener(owned,id))itemChanges[id]=after[k];
 for(const {id,itemId} of itemList)if(s.duelo.inventario[id]!==obtener(owned,itemId))itemChanges[itemId]=s.duelo.inventario[id];
 const balanceChanges={};
 for(const [key,newValue] of Object.entries({pc:s.pc,chatarra:s.chatarra,aguaDivina:s.divina,relojCronotiempo:s.relojes}))
  if(newValue!==obtener(balances,key))balanceChanges[key]=newValue;
 // Keep all classic pet fields. Only duel owns these four numbers.
 const savedPet={...p};
 if(accion==='duelo')for(const k of ['hp','energy','level','experience'])savedPet[k]=e[k];
 const encounters=s.duelo.encuentros.map((x,j)=>({slotId:j+1,enemies:x.rivales,status:x.hasta?'cooldown':'ready',cooldownEnd:x.hasta,remakeVersion:x.version}));
 return {ok:true,estado:s,mensaje:r.mensaje,itemChanges,balanceChanges,snapshot:{...snapshot,pet:savedPet,farm:after,encounters}};
}
module.exports={itemList,resolver};
