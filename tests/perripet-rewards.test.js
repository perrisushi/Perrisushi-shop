import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createGames} from '../backend/games.mjs';
import {sessionKey} from '../backend/security.mjs';

process.env.SUPABASE_URL='https://only-local.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY='LOCAL-TEST-NOT-A-CREDENTIAL';
const {default:legacy}=await import('../backend/games-original.cjs');
const actor={nick:'DuelOwner',token:'a'.repeat(43)};
const other={nick:'OtherPlayer',token:'b'.repeat(43)};

async function fixture(t){
 const db=new PGlite();
 t.after(()=>db.close());
 await db.exec('create role anon;create role authenticated;create role service_role;');
 await db.exec((await readFile('tests/fixtures/game-schema.sql','utf8')).replace('create extension if not exists pgcrypto;',''));
 for(const f of ['tests/fixtures/game-rpg.sql','tests/fixtures/game-pet.sql','sql/017-perripet-remake-catalogo.sql']){
  await db.exec(await readFile(f,'utf8'));
 }
 for(const user of [actor,other]){
  await db.query('insert into shop_players(nick) values ($1)',[user.nick]);
  await db.query("insert into shop_access(nick,code_hash,active) values($1,'test',true)",[user.nick]);
  await db.query('insert into shop_inventories(nick,pc,polvo_gema,chatarra,revivir_pet) values($1,123,456,50,2)',[user.nick]);
  await db.query("insert into shop_sessions(token,nick,expires_at) values($1,$2,now()+interval '1 day')",[sessionKey(user.token),user.nick]);
  await db.query("insert into shop_perripet_inventory(nick,item_id,quantity) values($1,'food-normal',4),($1,'loot-gel-musgoso',1)",[user.nick]);
  await db.query("insert into shop_rpg_inventory(nick,item_id,quantity) values($1,'potion-weak',3)",[user.nick]);
 }
 const pool={connect:async()=>({query:(...args)=>db.query(...args),release:()=>{}})};
 const restart=()=>createGames({pool,legacy,enabled:true});
 return {db,restart,games:restart()};
}

const allOwned=async(db,nick)=>Promise.all([
 db.query('select * from shop_inventories where nick=$1',[nick]),
 db.query('select * from shop_perripet_inventory where nick=$1 order by item_id',[nick]),
 db.query('select * from shop_rpg_inventory where nick=$1 order by item_id',[nick])
]).then(results=>results.map(x=>x.rows));
const syncBase=s=>({revision:s.shared.revision,coins:s.shared.gems,perriCoins:s.shared.perriCoins,scrap:s.shared.scrap,perriPetInventory:s.shared.perriPetInventory,rpgInventory:s.shared.rpgInventory});
const classicSave=(snapshot)=>({action:'publicShopPerriPetSave',snapshot,idempotencyKey:randomUUID()});
const state=(games,user,saveEdition)=>games.execute(user,{action:'publicShopPerriPetState',...(saveEdition===undefined?{}:{saveEdition}),idempotencyKey:randomUUID()});
const petOp=(petAction)=>({action:'publicShopPerriPetRemake',petAction,idempotencyKey:randomUUID()});
function seededAdult(properties={}){
 return {remakeSaveVersion:2,hasActiveCreature:true,stage:'adult1',hp:180,
  hunger:100,energy:100,happiness:100,level:12,experience:0,serverRevision:randomUUID(),...properties};
}
async function seedState(db,pet,{encounters=[],farm={},nick=actor.nick}={}){
 await db.query('insert into shop_perripet_states(nick,pet_state,encounters_state,farm_state) values($1,$2,$3,$4)',
  [nick,JSON.stringify(pet),JSON.stringify(encounters),JSON.stringify(farm)]);
}
const fixedEncounters=()=>['musgolimo','goblin','escarabajo','sapo','murcielago'].map((id,i)=>({
 slotId:i+1,enemies:[id],status:'ready',cooldownEnd:0,remakeVersion:5
}));

test('el botín del Slime de musgo se guarda solo en su dueño y se vende por chatarra una sola vez',async t=>{
 const {db,games,restart}=await fixture(t);
 await seedState(db,seededAdult(),{encounters:fixedEncounters()});
 const beforeOther=await allOwned(db,other.nick);
 const attack=petOp({accion:'duelo',i:0,version:5});
 // A deterministic successful drop, with real PostgreSQL transactions and no production services.
 const rng=t.mock.method(Math,'random',()=>.1);
 let win;
 try{ win=await games.execute(actor,attack); }finally{ rng.mock.restore(); }
 assert.equal(win.ok,true,JSON.stringify(win));
 assert.equal(win.estado.duelo.ultimo.gano,true);
 assert.match(win.mensaje,/Gel musgoso/);
 assert.equal(win.shared.perriPetInventory['loot-gel-musgoso'],2);
 assert.ok(win.estado.duelo.encuentros[0].hasta>Date.now());
 assert.equal(win.estado.duelo.energia,90);
 assert.deepEqual(await games.execute(actor,attack),win);
 const stale=await games.execute(actor,petOp(attack.petAction));
 assert.equal(stale.ok,false,JSON.stringify(stale));
 const loaded=await state(restart(),actor);
 assert.equal(loaded.ok,true,JSON.stringify(loaded));
 assert.equal(loaded.shared.perriPetInventory['loot-gel-musgoso'],2);
 assert.equal(loaded.snapshot.pet.lootInventory['gel-musgoso'],2);
 // A normal care autosave serializes the original seven loot keys. The new
 // drop stays in the server inventory even if that UI doesn't list it.
 const snapshot=structuredClone(loaded.snapshot);
 delete snapshot.pet.lootInventory['gel-musgoso'];
 const care=await restart().execute(actor,classicSave({...snapshot,remake:true,syncBase:syncBase(loaded)}));
 assert.equal(care.ok,true,JSON.stringify(care));
 assert.equal(care.shared.perriPetInventory['loot-gel-musgoso'],2);
 const sale=petOp({accion:'vender-botin',tipo:'gel-musgoso'});
 const sold=await restart().execute(actor,sale);
 assert.equal(sold.ok,true,JSON.stringify(sold));
 assert.equal(sold.shared.perriPetInventory['loot-gel-musgoso'],1);
 assert.equal(sold.shared.scrap,58);assert.equal(sold.shared.perriCoins,123);
 assert.deepEqual(await restart().execute(actor,sale),sold);
 const after=await allOwned(db,actor.nick);
 assert.equal(after[0][0].chatarra,58);
 assert.equal(after[1].find(i=>i.item_id==='loot-gel-musgoso').quantity,1);
 assert.deepEqual(await allOwned(db,other.nick),beforeOther);
});

test('Revivir Pet usa una unidad del dueño y conserva sus otros objetos',async t=>{
 const {db,games,restart}=await fixture(t);
 await seedState(db,seededAdult({hp:0}));
 const before=await allOwned(db,actor.nick),beforeOther=await allOwned(db,other.nick);
 const revive=petOp({accion:'especial',tipo:'revivirPet'});
 const result=await games.execute(actor,revive);
 assert.equal(result.ok,true,JSON.stringify(result));assert.ok(result.snapshot.pet.hp>0);
 assert.equal(result.inventory.revivirPet,1);
 assert.deepEqual(await restart().execute(actor,revive),result);
 const alreadyAlive=await restart().execute(actor,petOp(revive.petAction));
 assert.equal(alreadyAlive.ok,false,JSON.stringify(alreadyAlive));
 const after=await allOwned(db,actor.nick);
 assert.deepEqual(after.slice(1),before.slice(1));
 const comparable=(row)=>Object.fromEntries(Object.entries(row).filter(([k])=>k!=='updated_at'&&k!=='revivir_pet'));
 assert.deepEqual(comparable(after[0][0]),comparable(before[0][0]));
 assert.equal(after[0][0].revivir_pet,1);
 assert.deepEqual(await allOwned(db,other.nick),beforeOther);
});

test('el reinicio único deja atrás la mascota muerta sin reescribir los inventarios existentes',async t=>{
 const {db,games,restart}=await fixture(t);
 const old=seededAdult({remakeSaveVersion:undefined,name:'Criatura anterior',hp:0,experience:83});
 await seedState(db,old,{encounters:fixedEncounters(),farm:{plots:[{unlocked:true,planted:true,cropType:'green',growthMs:1000,water:85}]}});
 const before=await allOwned(db,actor.nick),beforeOther=await allOwned(db,other.nick);
 const oldBoot=await state(games,actor); assert.equal(oldBoot.snapshot.pet.name,'Criatura anterior');
 const first=await state(games,actor,2);
 assert.equal(first.ok,true,JSON.stringify(first));
 assert.equal(first.snapshot.pet.remakeSaveVersion,2,JSON.stringify(first.snapshot.pet));
 assert.notEqual(first.snapshot.pet.name,'Criatura anterior');
 assert.equal(first.snapshot.pet.stage,'egg');
 assert.ok(first.snapshot.pet.eggHatchesAt>Date.now());
 assert.ok(!first.snapshot.farm.plots?.some(plot=>plot.planted));
 assert.ok(!first.snapshot.encounters.length);
 assert.equal(first.shared.perriPetInventory['food-normal'],4);
 assert.equal(first.shared.perriPetInventory['loot-gel-musgoso'],1);
 assert.equal(first.shared.rpgInventory.smallRedPotion,3);
 assert.deepEqual(await allOwned(db,actor.nick),before);
 assert.deepEqual(await allOwned(db,other.nick),beforeOther);
 // An already open previous build may submit its old autosave; it ought
 // not undo the reset or rewrite any of the owner's inventories.
 const oldAutosave=await games.execute(actor,classicSave({...oldBoot.snapshot,syncBase:syncBase(oldBoot)}));
 assert.equal(oldAutosave.ok,false);assert.equal(oldAutosave.error,'perripet_state_conflict');
 assert.equal(oldAutosave.snapshot.pet.stage,'egg');
 assert.deepEqual(await allOwned(db,actor.nick),before);
 // A later game boot preserves new progress once the reset version is recorded.
 const newPet=seededAdult({name:'Criatura nueva',hp:111});
 await db.query('update shop_perripet_states set pet_state=$2 where nick=$1',[actor.nick,JSON.stringify(newPet)]);
 const again=await state(restart(),actor,2);
 assert.equal(again.snapshot.pet.name,'Criatura nueva');
 assert.equal(again.snapshot.pet.hp,111);
 assert.equal(again.snapshot.pet.remakeSaveVersion,2);
 assert.deepEqual(await allOwned(db,actor.nick),before);
});


test('el reinicio conserva también los objetos de una partida todavía sin inventario migrado',async t=>{
 const {db,games}=await fixture(t);
 await db.query('delete from shop_perripet_inventory where nick=$1',[actor.nick]);
 const legacySnapshot={version:1,pet:seededAdult({remakeSaveVersion:undefined,hp:0,normalFood:7,lootInventory:{'gel-musgoso':3,acorn:2},capsules:[{id:'capsula-existente',creature:{stage:'adult1',hp:97}}]}),farm:{seeds:4},encounters:fixedEncounters()};
 const id='perripet-state-'+createHash('sha256').update(actor.nick.toLowerCase()).digest('hex').slice(0,32);
 await db.query("insert into shop_operations(operation_id,action,nick,response) values ($1,'perripet_state',$2,$3)",[id,actor.nick,JSON.stringify({snapshot:legacySnapshot})]);
 const [globalBefore,,rpgBefore]=await allOwned(db,actor.nick);
 const result=await state(games,actor,2);
 assert.equal(result.ok,true,JSON.stringify(result));
 assert.equal(result.snapshot.pet.stage,'egg');
 assert.equal(result.shared.perriPetInventory['food-normal'],7);
 assert.equal(result.shared.perriPetInventory['loot-gel-musgoso'],3);
 assert.equal(result.shared.perriPetInventory['loot-acorn'],2);
 assert.equal(result.shared.perriPetInventory['seed-green'],4);
 assert.equal(result.shared.perriPetInventory['capsule-g'],1);
 assert.deepEqual(result.snapshot.pet.capsules,legacySnapshot.pet.capsules);
 const [globalAfter,,rpgAfter]=await allOwned(db,actor.nick);
 assert.deepEqual(globalAfter,globalBefore);assert.deepEqual(rpgAfter,rpgBefore);
});

test('la pizarra compra comida y equipo sin cargar otra tienda ni alterar al otro jugador',async t=>{
 const {db,games}=await fixture(t);
 await seedState(db,seededAdult({stage:'baby',level:1,hp:100}));
 const beforeOther=await allOwned(db,other.nick);
 const comida=petOp({accion:'comprar-cuidado',tipo:'food-normal'});
 const bought=await games.execute(actor,comida);
 assert.equal(bought.ok,true,JSON.stringify(bought));
 assert.equal(bought.shared.gems,446);
 assert.equal(bought.shared.perriPetInventory['food-normal'],5);
 assert.equal(bought.snapshot.pet.normalFood,5);
 assert.equal(bought.estado.gemas,446);
 assert.deepEqual(await games.execute(actor,comida),bought);
 const buy=petOp({accion:'comprar-equipo',tipo:'mageRing'});
 const equipo=await games.execute(actor,buy);
 assert.equal(equipo.ok,true,JSON.stringify(equipo));
 assert.equal(equipo.shared.scrap,25);
 assert.equal(equipo.shared.rpgInventory.mageRing,1);
 assert.equal(equipo.shared.gems,446);assert.equal(equipo.shared.perriCoins,123);
 assert.deepEqual(await games.execute(actor,buy),equipo);
 const saved=await state(games,actor,2);assert.equal(saved.shared.rpgInventory.mageRing,1);
 const noFunds=await games.execute(actor,petOp({accion:'comprar-equipo',tipo:'arcaneStaff'}));
 assert.equal(noFunds.ok,false);assert.equal(noFunds.error,'perripet_action_unavailable');
 assert.deepEqual(await allOwned(db,other.nick),beforeOther);
});
