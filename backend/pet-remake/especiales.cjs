const {vida,nivel}=require('./estadisticas.cjs');
function especial(p,k,n){
 if(!p||p.hasActiveCreature===false)return null;
 const reinicio={angry:false,angerDamageMs:0,starvationMs:0,healingMs:0,injuryHappinessMs:0,sleepStartedAt:null,sleepUntil:null,updatedAt:n};
 if(k==='revivirPet'&&p.hp===0&&vida(p))return {...p,...reinicio,hp:vida(p)};
 if(k==='incubadoraMejorada'&&p.stage==='egg'&&p.eggHatchesAt>n)return {...p,...reinicio,stage:'baby',hp:100,hunger:100,happiness:100,energy:100,starvationHappinessMs:0,eggHatchesAt:0};
 if(k==='gemaExperiencia'&&['adult1','adult2'].includes(p.stage)&&p.hp>0&&nivel(p)<30){
  let l=nivel(p),xp=Math.max(0,Math.trunc(Number(p.experience)||0))+500;
  while(l<30&&xp>=l*100){xp-=l*100;l++}
  return {...p,level:l,experience:l===30?0:xp,updatedAt:n};
 }
 return null;
}
module.exports={especial};
