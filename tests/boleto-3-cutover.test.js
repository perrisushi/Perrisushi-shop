import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {adminFixture} from './helpers/admin-fixture.mjs';
import {createPerruletas} from '../backend/perruletas.mjs';
import {createEconomy} from '../backend/economy.mjs';
const sql=name=>readFile(new URL('../sql/'+name,import.meta.url),'utf8');

test('Boleto 3: corte único, conserva otros recursos e historial y permite los tres orígenes',async()=>{
 const f=await adminFixture({extended:true});
 try {
  await f.db.exec('ALTER TABLE public.shop_inventories ADD COLUMN boleto_sorteo1 integer NOT NULL DEFAULT 0');
  await f.db.exec(await sql('007-perruletas.sql'));
  const u=(await f.db.query('SELECT id FROM public.pw2_perruleta_users WHERE nick=$1',[f.user.nick])).rows[0].id;
  const r=(await f.db.query("SELECT id FROM public.pw2_perruleta_rounds WHERE game='v4' AND status='active'")).rows[0].id;
  await f.db.exec('BEGIN');
  await f.db.query('UPDATE public.pw2_perruleta_progress SET direct_tickets=2,pc_tickets=1,fragments_obtained=2,spins_remaining=2 WHERE round_id=$1 AND user_id=$2',[r,u]);
  await f.db.query('UPDATE public.shop_inventories SET boleto_sorteo1=2,boleto_sorteo2=1,mini_sorteo=2 WHERE nick=$1',[f.user.nick]);
  await f.db.query("INSERT INTO public.pw2_perruleta_audit(round_id,actor_nick,user_id,action,details) VALUES($1,$2,$3,'room-entry','{\"tickets\":3,\"removed\":true}')",[r,f.admin.nick,u]);
  await f.db.exec('COMMIT');
  const cutover=await sql('018-boleto-3.sql');
  await f.db.exec(cutover);
  const inv=async()=> (await f.db.query('SELECT pc,boleto_sorteo1,boleto_sorteo2,boleto_sorteo3,mini_sorteo FROM public.shop_inventories WHERE nick=$1',[f.user.nick])).rows[0];
  assert.deepEqual(await inv(),{pc:100,boleto_sorteo1:0,boleto_sorteo2:0,boleto_sorteo3:0,mini_sorteo:2});
  assert.equal((await f.db.query('SELECT old_ticket1,old_ticket2 FROM public.pw2_ticket_v3_backup WHERE nick=$1',[f.user.nick])).rows[0].old_ticket1,2);
  const service=createPerruletas({pool:f.pool,moderation:f.moderation,schemaReady:true});
  assert.equal((await service.roomView(f.user)).own.entered,0,'inscripción antigua no revive');
  assert.equal((await service.roomView(f.user)).own.removed,false);
  // Tres compras reales en la RPC aislada; cada una cobra una sola vez.
  const buy=()=>f.db.query("SELECT public.pw2_economy_operation($1,$2,'raffle-buy',10,3) AS result",[f.user.nick,randomUUID()]);
  await buy();await buy();await buy();
  await assert.rejects(buy(),/ticket_limit/);
  assert.equal((await inv()).pc,70);
  await f.db.exec('BEGIN');
  await f.db.query('UPDATE public.pw2_perruleta_progress SET direct_tickets=3,fragments_obtained=3 WHERE round_id=$1 AND user_id=$2',[r,u]);
  await f.db.query('UPDATE public.shop_inventories SET boleto_sorteo3=boleto_sorteo3+3,mini_sorteo=3 WHERE nick=$1',[f.user.nick]);
  await f.db.exec('COMMIT');
  const op={operationId:randomUUID()};
  assert.deepEqual(await service.redeemForUser(f.user,op),{ok:true,fragmentTicket:true,tickets:7,fragments:0});
  assert.equal((await inv()).boleto_sorteo3,7);
  await assert.rejects(service.redeemForUser(f.user,{operationId:randomUUID()}),e=>e.code==='ticket_limit');
  await f.db.exec(cutover);
  assert.equal((await inv()).boleto_sorteo3,7,'repetir el SQL no borra los nuevos');
  assert.equal((await f.db.query('SELECT count(*)::int AS n FROM public.pw2_perruleta_audit WHERE round_id=$1 AND action=\'room-entry\'',[r])).rows[0].n,1);
 } finally {await f.db.close()}
});
