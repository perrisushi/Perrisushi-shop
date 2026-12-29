'use strict';

const BOSS=Object.freeze({hp:2500,physicalAttack:20,spiritualAttack:10,physicalDefense:60,spiritualDefense:30,shieldHp:750,shieldThreshold:.30,shieldDefenseMultiplier:1.25});
const fail=error=>({ok:false,error});
const round=x=>Math.round(x);
const damage=(raw,def)=>Math.max(1,round(raw*100/(100+Math.max(0,def))));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const num=x=>Number(x)||0;

function personaje(catalog,equipment,inventory){
 const base={hp:100,physicalAttack:10,spiritualAttack:10,physicalDefense:10,spiritualDefense:10,dexterity:0,critical:0,karma:0};
 for(const [slot,id] of Object.entries(equipment||{})){
  const item=catalog.find(i=>i.id===id&&i.kind==='armor'&&i.slot===slot);
  if(!item||!(inventory[id]>0))continue;
  for(const key of Object.keys(base))base[key]+=num(item.stats?.[key]);
 }
 const k=base.karma,n=Math.abs(k)-1;
 const pv=k>0?10+n*2.5:k<0?-(20+n*5):0,def=k>0?5+n*2:k<0?-(10+n*2.5):0;
 const hp=round(base.hp*(1+pv/100)),undead=hp<=0;
 return {...base,hp,maxHp:undead?round(base.hp*1.5):hp,
  physicalDefense:undead?0:Math.max(0,round(base.physicalDefense*(1+def/100))),
  spiritualDefense:Math.max(0,round(base.spiritualDefense*(1+def/100))),
  critical:clamp(base.critical+(k<0?10+n*2.5:0),0,100),physicalBonus:(k<0?15+n*2.5:0)+(undead?15:0),
  spiritualBonus:k<0?20+n*4:0,undead,buffs:{}};
}
function nueva({catalog,equipment,inventory,id}){
 return {id,round:1,result:null,player:personaje(catalog,equipment,inventory),enemy:{hp:BOSS.hp,maxHp:BOSS.hp,shield:0,shieldMax:BOSS.shieldHp,used:false},events:[]};
}
function validar(state,ids,catalog,inventory,loadout){
 if(!state||state.result)return fail('rpg_no_combat');
 if(!Array.isArray(ids)||ids.length<1||ids.length>2)return fail('rpg_invalid_turn');
 let cost=0;
 const counts=new Map(),items=[];
 for(const id of ids){
  const item=typeof id==='string'?catalog.find(i=>i.id===id):null;
  if(!item||!['weapon','potion','shield'].includes(item.kind)||!loadout.includes(item.id))return fail('rpg_item_unavailable');
  counts.set(id,(counts.get(id)||0)+1);
  if(counts.get(id)>num(inventory[id]))return fail('rpg_item_unavailable');
  let actionCost=item.kind==='weapon'&&item.family==='Mandobles'?2:1;
  if(item.kind==='shield'){
   if(state.player.undead)return fail('rpg_undead_no_shield');
   if(!items.length)actionCost=2;
   else if(items.length!==1||items[0].item.family!=='Espadas'||cost!==1)return fail('rpg_invalid_turn');
  }
  cost+=actionCost;
  if(cost>2)return fail('rpg_invalid_turn');
  items.push({item,cost:actionCost});
 }
 return {ok:true,items};
}
function resolver(state,plan,random=Math.random){
 const next=structuredClone(state),p=next.player,e=next.enemy,used=[];
 const events=next.events=[];
 const emit=(type,message,more={})=>events.push({type,message,...more,playerHp:p.hp,enemyHp:e.hp,shield:e.shield});
 const buff=id=>p.buffs[id]?.strength||0;
 let stun=false,guard=null,spent=0;
 for(const {item,cost} of plan.items){
  const stats=item.stats??{};
  used.push(item.id);spent+=cost;
  if(item.kind==='weapon'){
   const spirit=stats.damageType==='spiritual',hits=clamp(num(stats.hits)||1,1,3);
   const big=item.family==='Mandobles',extra=big?0.5*e.hp/e.maxHp:0;
   let total=0,crits=0,absorbed=0;
   for(let i=0;i<hits&&e.hp>0;i++){
    let raw=(num(stats.damage)*(1+(p.dexterity+buff('potion-master'))/100)+(spirit?p.spiritualAttack:p.physicalAttack))*(1+(spirit?p.spiritualBonus:p.physicalBonus)/100)*(1+extra);
    if(!spirit&&random()*100<p.critical+buff('potion-critical')+num(stats.criticalBonus)){raw*=1.5;crits++}
    const defense=(spirit?BOSS.spiritualDefense:BOSS.physicalDefense)*(e.shield>0?BOSS.shieldDefenseMultiplier:1);
    let hit=damage(raw,defense);
    if(e.shield>0){const block=Math.min(e.shield,hit);e.shield-=block;hit-=block;absorbed+=block}
    total+=Math.min(e.hp,hit);e.hp=Math.max(0,e.hp-hit);
   }
   if(p.undead&&total>0)p.hp=Math.min(p.maxHp,p.hp+Math.max(1,Math.floor(total*(spirit?.05:.10))));
   if(big&&e.hp>0&&random()<num(stats.stunChance||20)/100)stun=true;
   emit('ataque',item.name+': '+total+' de daño'+(crits?' · crítico':'')+(absorbed?' · '+absorbed+' al escudo':''),{absorbed,damage:total});
   if(!e.used&&e.hp>0&&e.hp<=e.maxHp*BOSS.shieldThreshold){e.used=true;e.shield=e.shieldMax;emit('escudo','Cangrosio proyecta el Caparazón Real.')}
  }else if(item.kind==='shield'){
   guard=stats;emit('defensa',item.name+' preparado.');
  }else if(stats.healFull||stats.heal){
   const before=p.hp;p.hp=stats.healFull?p.maxHp:Math.min(p.maxHp,p.hp+num(stats.heal));
   emit('cura',item.name+': +'+round(p.hp-before)+' PV.');
  }else{
   const strength={'potion-armor':num(stats.physicalDefense),'potion-critical':num(stats.critical),'potion-master':num(stats.dexterity)}[item.id];
   if(strength)p.buffs[item.id]={strength,turns:num(stats.turns)||3};
   emit('pocion',item.name+'.');
  }
  if(e.hp<=0)break;
 }
 if(e.hp>0){
  const replies=plan.items[0].item.kind==='shield'?1:spent;
  for(let i=0;i<replies;i++){
   if(stun){stun=false;emit('aturdido','Cangrosio pierde una acción por aturdimiento.');continue}
   const spirit=(next.round+i)%3===0;
   const reduction=num(guard?.allReduction)||num(spirit?guard?.spiritualReduction:guard?.physicalReduction);
   let hit=damage(spirit?BOSS.spiritualAttack:BOSS.physicalAttack,(spirit?p.spiritualDefense:p.physicalDefense)+buff('potion-armor'));
   if(reduction)hit=Math.max(1,round(hit*(1-reduction/100)));
   p.hp-=hit;
   if(spirit){
    const heal=Math.min(e.maxHp-e.hp,round(15+e.hp*.05));
    e.hp+=heal;
    emit('eco','Eco vacío: −'+hit+' PV.'+(heal?' Cangrosio recupera '+heal+' PV.':''),{damage:hit,heal});
   }else{
    emit('zarpazo','Zarpazo de piedra: −'+hit+' PV.',{damage:hit});
    if(p.hp>0&&random()<.15){
     const extra=Math.max(1,round(hit*.5));
     p.hp-=extra;
     emit('zarpazo','Segundo zarpazo: −'+extra+' PV.',{damage:extra,followUp:true});
    }
   }
   if(p.hp<=0&&!(p.undead&&next.round===1))break;
  }
 }
 if(p.undead&&p.hp>0){const loss=Math.max(1,Math.ceil(p.hp*.05));p.hp-=loss;emit('undead','Undead: −'+loss+' PV.')}
 for(const [id,b] of Object.entries(p.buffs))if(--b.turns<=0)delete p.buffs[id];
 if(e.hp<=0)next.result='victory';else if(p.hp<=0)next.result='defeat';else next.round++;
 return {next,used};
}
module.exports={BOSS,nueva,validar,resolver};
