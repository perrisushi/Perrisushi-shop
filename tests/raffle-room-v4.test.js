import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {adminFixture} from './helpers/admin-fixture.mjs';
import {createCommunity} from '../backend/community.mjs';
import {createPerruletas} from '../backend/perruletas.mjs';
import {renderRaffleEvents} from '../src/services/live-ui.js';

test('Sala V4 muestra los mismos 7 boletos que cuenta la Perruleta, sin volver a inscribir',async()=>{
 const f=await adminFixture({extended:true});
 try {
  const community=createCommunity({pool:f.pool,moderation:f.moderation});
  assert.equal((await community.read(f.user,'raffles')).mode,undefined);
  await f.db.exec('ALTER TABLE public.shop_inventories ADD COLUMN boleto_sorteo1 integer NOT NULL DEFAULT 0');
  await f.db.exec(await readFile(new URL('../sql/007-perruletas.sql',import.meta.url),'utf8'));
  const empty=await community.read(f.user,'raffles');
  assert.equal(empty.mode,'v4');
  assert.deepEqual(empty.wheelRound,{title:'Sorteo 1',status:'active',direct:0,purchased:0,chest:0});
  assert.match(renderRaffleEvents(empty),/0 \/ 7/);
  await f.db.exec('BEGIN');
  await f.db.query(`UPDATE public.pw2_perruleta_progress SET direct_tickets=3,pc_tickets=3,fragment_ticket=true,fragments_obtained=3
   WHERE user_id=(SELECT id FROM public.pw2_perruleta_users WHERE nick=$1)
    AND round_id=(SELECT id FROM public.pw2_perruleta_rounds WHERE game='v4' AND status='active')`,[f.user.nick]);
  await f.db.query('UPDATE public.shop_inventories SET boleto_sorteo1=3,boleto_sorteo2=4,mini_sorteo=0 WHERE nick=$1',[f.user.nick]);
  await f.db.exec('COMMIT');
  const active=await community.read(f.user,'raffles'),html=renderRaffleEvents(active);
  assert.deepEqual(active.wheelRound,{title:'Sorteo 1',status:'active',direct:3,purchased:3,chest:1});
  assert.match(html,/7 \/ 7/);
  assert.doesNotMatch(html,/data-raffle-register|Inscribirme/);
  assert.match(renderRaffleEvents(await community.read(f.admin,'raffles')),/0 \/ 7/);
  assert.equal((await f.repository.inventory(f.user.nick)).boleto_sorteo1,3);
  assert.equal((await f.repository.inventory(f.user.nick)).boleto_sorteo2,4);
  const perruletas=createPerruletas({pool:f.pool,moderation:f.moderation,schemaReady:true});
  // Execute exclusively against the ephemeral fixture; no shared or production draw.
  const drawn=await perruletas.execute(f.admin,{game:'v4',action:'draw',confirmed:true,operationId:randomUUID()});
  assert.equal(drawn.totalTickets,7);
  const closed=await community.read(f.user,'raffles');
  assert.equal(closed.wheelRound.status,'closed');
  assert.match(renderRaffleEvents(closed),/7 \/ 7/);
  await perruletas.execute(f.admin,{game:'v4',action:'newRound',confirmed:true,operationId:randomUUID()});
  const next=await community.read(f.user,'raffles');
  assert.equal(next.wheelRound.title,'Sorteo 2');
  assert.match(renderRaffleEvents(next),/0 \/ 7/);
 }finally{await f.db.close()}
});
