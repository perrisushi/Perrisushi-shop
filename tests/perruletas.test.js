import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {randomUUID} from 'node:crypto';
import {createPerruletas} from '../backend/perruletas.mjs';
import {sessionKey} from '../backend/security.mjs';

test('la compra con PC se limita a tres por usuario y sorteo', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.shop_players(nick text PRIMARY KEY);
      CREATE TABLE public.shop_inventories(nick text PRIMARY KEY,
        boleto_sorteo1 integer NOT NULL DEFAULT 0,
        boleto_sorteo2 integer NOT NULL DEFAULT 0,
        mini_sorteo integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE public.shop_operations(nick text, action text);
      INSERT INTO public.shop_players(nick) VALUES ('pepe');
      INSERT INTO public.shop_inventories(nick) VALUES ('pepe');
    `);
    await db.exec(await readFile(new URL('../sql/007-perruletas.sql', import.meta.url), 'utf8'));
    for (let i = 0; i < 3; i++) await db.exec("INSERT INTO public.shop_operations VALUES ('pepe','raffle-buy')");
    await assert.rejects(db.exec("INSERT INTO public.shop_operations VALUES ('pepe','raffle-buy')"), /ticket_limit/);
    const row = (await db.query('SELECT pc_tickets FROM public.pw2_perruleta_progress')).rows[0];
    assert.equal(row.pc_tickets, 3);
  } finally { await db.close(); }
});

test('tres fragmentos dan un único boleto y la renovación reinicia los tres recursos', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.shop_players(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true);
      CREATE TABLE public.shop_access(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true,is_admin boolean NOT NULL DEFAULT false);
      CREATE TABLE public.shop_sessions(token text PRIMARY KEY,nick text,expires_at timestamptz);
      CREATE TABLE public.shop_inventories(nick text PRIMARY KEY,
        boleto_sorteo1 integer NOT NULL DEFAULT 0,
        boleto_sorteo2 integer NOT NULL DEFAULT 0,
        mini_sorteo integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE public.shop_operations(nick text,action text);
      INSERT INTO public.shop_players(nick) VALUES ('admin'),('pepe');
      INSERT INTO public.shop_access(nick,is_admin) VALUES ('admin',true),('pepe',false);
      INSERT INTO public.shop_inventories(nick,mini_sorteo) VALUES ('admin',0),('pepe',3);
    `);
    const admin={nick:'admin',token:'x'.repeat(43)};
    await db.query("INSERT INTO public.shop_sessions(token,nick,expires_at) VALUES($1,'admin',now()+interval '1 day')",[sessionKey(admin.token)]);
    await db.exec(await readFile(new URL('../sql/007-perruletas.sql', import.meta.url), 'utf8'));
    const userId=(await db.query("SELECT id FROM public.pw2_perruleta_users WHERE nick='pepe'")).rows[0].id;
    const pool={connect:async()=>({query:(...args)=>db.query(...args),release(){}})};
    const service=createPerruletas({pool,schemaReady:true});
    const command=(action,extra={})=>service.execute(admin,{game:'v4',action,operationId:randomUUID(),...extra});
    await command('redeemFragments',{userId});
    await assert.rejects(command('redeemFragments',{userId}),error=>error.code==='ticket_limit');
    let balances=(await db.query("SELECT boleto_sorteo1,boleto_sorteo2,mini_sorteo FROM public.shop_inventories WHERE nick='pepe'")).rows[0];
    assert.deepEqual(balances,{boleto_sorteo1:0,boleto_sorteo2:1,mini_sorteo:0});
    await command('newRound',{confirmed:true});
    balances=(await db.query("SELECT boleto_sorteo1,boleto_sorteo2,mini_sorteo FROM public.shop_inventories WHERE nick='pepe'")).rows[0];
    assert.deepEqual(balances,{boleto_sorteo1:0,boleto_sorteo2:0,mini_sorteo:0});
    const round=(await db.query("SELECT number FROM public.pw2_perruleta_rounds WHERE game='v4' AND status='active'")).rows[0];
    assert.equal(round.number,2);
  } finally { await db.close(); }
});
