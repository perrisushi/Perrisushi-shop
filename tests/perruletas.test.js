import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {randomUUID} from 'node:crypto';
import {createPerruletas} from '../backend/perruletas.mjs';
import {sessionKey} from '../backend/security.mjs';

test('los dos overlays reutilizan el menú visual de la vista de juego', async () => {
  for (const kind of ['v4','classic']) {
    const base=new URL('../games/perruletas/'+kind+'/',import.meta.url);
    const editor=await readFile(new URL('index.html',base),'utf8');
    const overlay=await readFile(new URL('obs.html',base),'utf8');
    const menu=html=>html.match(/<aside class="panel simple-panel">[\s\S]*?<\/aside>/)?.[0];
    assert.ok(menu(editor));
    assert.equal(menu(overlay),menu(editor));
    assert.ok(overlay.includes('id="spinReveal"'));
    assert.ok(!overlay.includes('broadcast-panel'));
  }
});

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
    for (let i = 0; i < 3; i++) await db.exec("BEGIN; UPDATE public.shop_inventories SET boleto_sorteo2=boleto_sorteo2+1 WHERE nick='pepe'; INSERT INTO public.shop_operations VALUES ('pepe','raffle-buy'); COMMIT;");
    await assert.rejects(db.exec("BEGIN; UPDATE public.shop_inventories SET boleto_sorteo2=boleto_sorteo2+1 WHERE nick='pepe'; INSERT INTO public.shop_operations VALUES ('pepe','raffle-buy'); COMMIT;"), /ticket_limit/);
    await db.exec('ROLLBACK');
    const row = (await db.query('SELECT pc_tickets FROM public.pw2_perruleta_progress')).rows[0];
    assert.equal(row.pc_tickets, 3);
    assert.equal((await db.query("SELECT boleto_sorteo2 FROM public.shop_inventories WHERE nick='pepe'")).rows[0].boleto_sorteo2,3);
  } finally { await db.close(); }
});

test('la migración rechaza saldos que no puede representar sin alterarlos', async () => {
  const db=new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.shop_players(nick text PRIMARY KEY);
      CREATE TABLE public.shop_inventories(nick text PRIMARY KEY,boleto_sorteo1 integer NOT NULL DEFAULT 0,boleto_sorteo2 integer NOT NULL DEFAULT 0,mini_sorteo integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE public.shop_operations(nick text,action text);
      INSERT INTO public.shop_players VALUES ('pepe');
      INSERT INTO public.shop_inventories(nick,boleto_sorteo2) VALUES ('pepe',4);`);
    await assert.rejects(db.exec(await readFile(new URL('../sql/007-perruletas.sql',import.meta.url),'utf8')),/perruleta_legacy_balance_review/);
    await db.exec('ROLLBACK');
    assert.equal((await db.query("SELECT boleto_sorteo2 FROM public.shop_inventories WHERE nick='pepe'")).rows[0].boleto_sorteo2,4);
  } finally { await db.close(); }
});

test('ninguna actualización aislada puede separar inventario y progreso', async () => {
  const db=new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.shop_players(nick text PRIMARY KEY);
      CREATE TABLE public.shop_inventories(nick text PRIMARY KEY,boleto_sorteo1 integer NOT NULL DEFAULT 0,boleto_sorteo2 integer NOT NULL DEFAULT 0,mini_sorteo integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE public.shop_operations(nick text,action text);
      INSERT INTO public.shop_players VALUES ('pepe'); INSERT INTO public.shop_inventories(nick) VALUES ('pepe');`);
    await db.exec(await readFile(new URL('../sql/007-perruletas.sql',import.meta.url),'utf8'));
    await assert.rejects(db.exec("UPDATE public.shop_inventories SET mini_sorteo=1 WHERE nick='pepe'"),/perruleta_balance_mismatch/);
    await assert.rejects(db.exec("UPDATE public.pw2_perruleta_progress SET pc_tickets=1"),/perruleta_balance_mismatch/);
    assert.equal((await db.query("SELECT mini_sorteo,boleto_sorteo2 FROM public.shop_inventories WHERE nick='pepe'")).rows[0].mini_sorteo,0);
  } finally { await db.close(); }
});

test('tres fragmentos dan un único boleto y la renovación reinicia los tres recursos', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.shop_players(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true);
      CREATE TABLE public.shop_access(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true,is_admin boolean NOT NULL DEFAULT false);
      CREATE TABLE public.shop_public_users(nick text PRIMARY KEY);
      CREATE TABLE public.shop_sessions(token text PRIMARY KEY,nick text,expires_at timestamptz);
      CREATE TABLE public.shop_inventories(nick text PRIMARY KEY,
        boleto_sorteo1 integer NOT NULL DEFAULT 0,
        boleto_sorteo2 integer NOT NULL DEFAULT 0,
        mini_sorteo integer NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE public.shop_operations(nick text,action text);
      INSERT INTO public.shop_players(nick) VALUES ('admin'),('pepe');
      INSERT INTO public.shop_access(nick,is_admin) VALUES ('admin',true),('pepe',false);
      INSERT INTO public.shop_public_users(nick) VALUES ('admin'),('pepe');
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

test('un usuario puede unir sus fragmentos una vez sin permisos de administrador', async () => {
  const db=new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.shop_players(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true);
      CREATE TABLE public.shop_access(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true,is_admin boolean NOT NULL DEFAULT false);
      CREATE TABLE public.shop_public_users(nick text PRIMARY KEY);
      CREATE TABLE public.shop_sessions(token text PRIMARY KEY,nick text,expires_at timestamptz);
      CREATE TABLE public.shop_inventories(nick text PRIMARY KEY,boleto_sorteo1 integer NOT NULL DEFAULT 0,boleto_sorteo2 integer NOT NULL DEFAULT 0,mini_sorteo integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE public.shop_operations(nick text,action text);
      INSERT INTO public.shop_players VALUES ('pepe',true);
      INSERT INTO public.shop_access(nick) VALUES ('pepe');
      INSERT INTO public.shop_public_users(nick) VALUES ('pepe');
      INSERT INTO public.shop_inventories(nick,mini_sorteo) VALUES ('pepe',3);`);
    const user={nick:'pepe',token:'p'.repeat(43)};
    await db.query("INSERT INTO public.shop_sessions(token,nick,expires_at) VALUES($1,'pepe',now()+interval '1 day')",[sessionKey(user.token)]);
    await db.exec(await readFile(new URL('../sql/007-perruletas.sql',import.meta.url),'utf8'));
    const pool={connect:async()=>({query:(...args)=>db.query(...args),release(){}})};
    const service=createPerruletas({pool,schemaReady:true});
    await assert.rejects(service.readAdmin(user,'v4'),error=>error.code==='admin_required');
    assert.equal((await service.readPlayer(user)).active,true);
    for(let i=0;i<3;i++)await db.exec("BEGIN; UPDATE public.shop_inventories SET boleto_sorteo2=boleto_sorteo2+1 WHERE nick='pepe'; INSERT INTO public.shop_operations VALUES ('pepe','raffle-buy'); COMMIT;");
    const operationId=randomUUID();
    const result=await service.redeemForUser(user,{operationId});
    assert.deepEqual(result,{ok:true,fragmentTicket:true,tickets:4,fragments:0});
    assert.deepEqual(await service.redeemForUser(user,{operationId}),result);
    await assert.rejects(service.redeemForUser(user,{operationId:randomUUID()}),error=>error.code==='ticket_limit');
    assert.deepEqual((await db.query("SELECT boleto_sorteo2,mini_sorteo FROM public.shop_inventories WHERE nick='pepe'")).rows[0],{boleto_sorteo2:4,mini_sorteo:0});
  } finally { await db.close(); }
});

test('OBS refleja el usuario elegido y su progreso sin exponer la lista completa', async () => {
  const db=new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.shop_players(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true);
      CREATE TABLE public.shop_access(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true,is_admin boolean NOT NULL DEFAULT false);
      CREATE TABLE public.shop_public_users(nick text PRIMARY KEY);
      CREATE TABLE public.shop_sessions(token text PRIMARY KEY,nick text,expires_at timestamptz);
      CREATE TABLE public.shop_inventories(nick text PRIMARY KEY,boleto_sorteo1 integer NOT NULL DEFAULT 0,boleto_sorteo2 integer NOT NULL DEFAULT 0,mini_sorteo integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE public.shop_operations(nick text,action text);
      INSERT INTO public.shop_players VALUES ('admin',true),('pepe',true);
      INSERT INTO public.shop_access(nick,is_admin) VALUES ('admin',true),('pepe',false);
      INSERT INTO public.shop_public_users(nick) VALUES ('admin'),('pepe');
      INSERT INTO public.shop_inventories(nick) VALUES ('admin'),('pepe');`);
    const admin={nick:'admin',token:'x'.repeat(43)},key='a'.repeat(64);
    await db.query("INSERT INTO public.shop_sessions(token,nick,expires_at) VALUES($1,'admin',now()+interval '1 day')",[sessionKey(admin.token)]);
    await db.exec(await readFile(new URL('../sql/007-perruletas.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../sql/008-perruletas-obs-seleccion.sql',import.meta.url),'utf8'));
    const userId=(await db.query("SELECT id FROM public.pw2_perruleta_users WHERE nick='pepe'")).rows[0].id;
    const pool={connect:async()=>({query:(...args)=>db.query(...args),release(){}})};
    const service=createPerruletas({pool,schemaReady:true,obsKeys:{v4:key,classic:key}});
    await service.execute(admin,{game:'classic',action:'selectUser',operationId:randomUUID(),userId});
    const classic=await service.readObs('classic',key);
    assert.deepEqual(classic.selectedUser,{id:userId,nick:'pepe'});
    assert.deepEqual(classic.selectedRecord.classic_gems,{});
    assert.deepEqual(classic.users,[]);
    assert.deepEqual(classic.records,[]);
    assert.equal((await service.readObs('v4',key)).selectedUser,null);
    await service.execute(admin,{game:'classic',action:'selectUser',operationId:randomUUID(),userId:null});
    assert.equal((await service.readObs('classic',key)).selectedUser,null);
  } finally { await db.close(); }
});

test('Classic incorpora cuentas activas ausentes y oculta jugadores sin acceso web', async () => {
  const db=new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.shop_players(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true);
      CREATE TABLE public.shop_access(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true,is_admin boolean NOT NULL DEFAULT false);
      CREATE TABLE public.shop_public_users(nick text PRIMARY KEY);
      CREATE TABLE public.shop_sessions(token text PRIMARY KEY,nick text,expires_at timestamptz);
      CREATE TABLE public.shop_inventories(nick text PRIMARY KEY,boleto_sorteo1 integer NOT NULL DEFAULT 0,boleto_sorteo2 integer NOT NULL DEFAULT 0,mini_sorteo integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE public.shop_operations(nick text,action text);
      INSERT INTO public.shop_players(nick,active) VALUES ('admin',true),('Soul',true),('ghost',true),('disabled',false),('incomplete',true);
      INSERT INTO public.shop_access(nick,active,is_admin) VALUES ('admin',true,true),('Soul',true,false),('ghost',false,false),('disabled',true,false),('incomplete',true,false);
      INSERT INTO public.shop_public_users(nick) VALUES ('admin'),('Soul'),('ghost'),('disabled');
      INSERT INTO public.shop_inventories(nick) VALUES ('admin'),('Soul'),('ghost'),('disabled'),('incomplete');`);
    const admin={nick:'admin',token:'x'.repeat(43)};
    await db.query("INSERT INTO public.shop_sessions(token,nick,expires_at) VALUES($1,'admin',now()+interval '1 day')",[sessionKey(admin.token)]);
    await db.exec(await readFile(new URL('../sql/007-perruletas.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../sql/008-perruletas-obs-seleccion.sql',import.meta.url),'utf8'));
    await db.exec("DELETE FROM public.pw2_perruleta_progress WHERE user_id=(SELECT id FROM public.pw2_perruleta_users WHERE nick='Soul'); DELETE FROM public.pw2_perruleta_users WHERE nick='Soul'");
    const pool={connect:async()=>({query:(...args)=>db.query(...args),release(){}})};
    const service=createPerruletas({pool,schemaReady:true});
    const state=await service.readAdmin(admin,'classic');
    assert.deepEqual(state.users.map(row=>row.nick),['admin','Soul']);
    const soul=state.users.find(row=>row.nick==='Soul');
    assert.deepEqual((await service.searchUsers(admin,'soul')).items,[soul]);
    const selected=await service.execute(admin,{game:'classic',action:'selectUser',operationId:randomUUID(),userId:soul.id});
    assert.equal(selected.selectedUserId,soul.id);
    assert.deepEqual((await service.readAdmin(admin,'classic')).selectedUser,soul);
  } finally { await db.close(); }
});
