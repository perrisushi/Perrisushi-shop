import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {installedAdminSchema} from '../backend/moderation.mjs';
test('admin guard verifies the exact economy before and after Boleto 3',async()=>{
 const db=new PGlite();const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
 const pool={connect:async()=>({query:(...args)=>db.query(...args),release(){}})};
 try{
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
  await db.exec((await read('tests/fixtures/game-schema.sql')).replace('create extension if not exists pgcrypto;',''));
  await db.exec('ALTER TABLE shop_access ADD COLUMN is_admin boolean NOT NULL DEFAULT false; ALTER TABLE shop_inventories ADD COLUMN boleto_sorteo1 integer NOT NULL DEFAULT 0;');
  for(const f of ['sql/001-economia-atomica.sql','tests/fixtures/economy-supabase-real.sql','sql/004-administracion-ampliada.sql','sql/007-perruletas.sql']) await db.exec(await read(f));
  assert.equal(await installedAdminSchema(pool),true);
  await db.exec(await read('sql/018-boleto-3.sql'));
  assert.equal(await installedAdminSchema(pool),true);
  const def=(await db.query("SELECT pg_get_functiondef('public.pw2_economy_operation(text,uuid,text,integer,integer)'::regprocedure) AS def")).rows[0].def;
  assert.ok(def.includes('Compra Boleto 3'));await db.exec(def.replace('Compra Boleto 3','Compra alterada'));
  await assert.rejects(installedAdminSchema(pool),/No se pudo verificar el esquema administrativo/);
 }finally{await db.close()}
});
