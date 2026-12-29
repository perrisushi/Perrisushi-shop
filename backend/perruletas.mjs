import {randomInt, randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {BackendError} from './repository.mjs';
import {sessionKey, equalText} from './security.mjs';

const require = createRequire(import.meta.url);
const wheel4 = require('./perruletas-core-v4.cjs');
const classic = require('./perruletas-core-classic.cjs');
const fail = (status, code) => { throw new BackendError(status, code); };
const GAMES = ['v4', 'classic'];
const DURATION_MS = 4600;
const MAX_INT = 2147483647;
const eligibleUsers = 'FROM public.pw2_perruleta_users u JOIN public.shop_players p ON p.nick=u.nick JOIN public.shop_access a ON a.nick=u.nick JOIN public.shop_public_users pu ON pu.nick=u.nick WHERE p.active IS TRUE AND a.active IS TRUE';
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const count = value => {
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_INT) fail(400, 'invalid_request');
  return value;
};
const degrees = value => ((value % 360) + 360) % 360;
const safeText = (value, limit) => {
  if (typeof value !== 'string' || value.length > limit || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value)) fail(400, 'invalid_request');
  return value.trim();
};

export function createPerruletas({pool, moderation, obsKeys = {}, schemaReady = false} = {}) {
  for (const key of Object.values(obsKeys)) if (key && !/^[a-f0-9]{64}$/.test(key)) throw Error('Las claves OBS de las Perruletas deben tener 64 caracteres hexadecimales');
  const configured = Boolean(pool && schemaReady);
  async function transaction(user, write, work, playerAccess = false) {
    if (!configured) fail(503, 'perruletas_unavailable');
    let c;
    try {
      c = await pool.connect();
      await c.query(write ? 'BEGIN' : 'BEGIN READ ONLY');
      await c.query("SELECT set_config('lock_timeout','5s',true),set_config('statement_timeout','12s',true)");
      if (write) await c.query("SELECT pg_advisory_xact_lock(hashtextextended('pw2:shared-games-economy',0))");
      if (user) {
        const row = (await c.query('SELECT a.is_admin FROM public.shop_sessions s JOIN public.shop_access a ON a.nick=s.nick JOIN public.shop_players p ON p.nick=s.nick WHERE s.token=$1 AND s.nick=$2 AND s.expires_at>now() AND a.active IS TRUE AND p.active IS TRUE', [sessionKey(user.token), user.nick])).rows[0];
        if (!row) fail(401, 'session_expired');
        if (!playerAccess && row.is_admin !== true) fail(403, 'admin_required');
        await moderation?.enforceWithClient(c, user.nick);
      }
      const result = await work(c);
      await c.query('COMMIT');
      return result;
    } catch (error) {
      try { await c?.query('ROLLBACK'); } catch {}
      if (error instanceof BackendError) throw error;
      if (error?.message === 'ticket_limit') fail(409, 'ticket_limit');
      fail(503, 'perruletas_unavailable');
    } finally { c?.release(); }
  }

  async function round(c, game, lock = false) {
    const active = (await c.query('SELECT * FROM public.pw2_perruleta_rounds WHERE game=$1 AND status=$2' + (lock ? ' FOR UPDATE' : ''), [game, 'active'])).rows[0];
    if (active) return active;
    const latest = (await c.query('SELECT * FROM public.pw2_perruleta_rounds WHERE game=$1 ORDER BY number DESC LIMIT 1' + (lock ? ' FOR UPDATE' : ''), [game])).rows[0];
    if (!latest) fail(503, 'perruletas_unavailable');
    return latest;
  }
  async function player(c, id) {
    if (!UUID.test(id ?? '')) fail(400, 'invalid_request');
    const row = (await c.query('SELECT u.id,u.nick ' + eligibleUsers + ' AND u.id=$1', [id])).rows[0];
    if (!row) fail(404, 'not_found');
    return row;
  }
  async function syncEligibleUsers(c) {
    await c.query("INSERT INTO public.pw2_perruleta_users(nick) SELECT p.nick FROM public.shop_players p JOIN public.shop_access a ON a.nick=p.nick JOIN public.shop_public_users pu ON pu.nick=p.nick WHERE p.active IS TRUE AND a.active IS TRUE AND NOT EXISTS (SELECT 1 FROM public.pw2_perruleta_users u WHERE u.nick=p.nick) ON CONFLICT(nick) DO NOTHING");
  }
  async function syncEligibleUser(c, nick) {
    await c.query("INSERT INTO public.pw2_perruleta_users(nick) SELECT p.nick FROM public.shop_players p JOIN public.shop_access a ON a.nick=p.nick JOIN public.shop_public_users pu ON pu.nick=p.nick WHERE p.nick=$1 AND p.active IS TRUE AND a.active IS TRUE ON CONFLICT(nick) DO NOTHING", [nick]);
  }
  async function progress(c, roundId, userId, lock = false) {
    await c.query('INSERT INTO public.pw2_perruleta_progress(round_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [roundId, userId]);
    return (await c.query('SELECT * FROM public.pw2_perruleta_progress WHERE round_id=$1 AND user_id=$2' + (lock ? ' FOR UPDATE' : ''), [roundId, userId])).rows[0];
  }
  async function audit(c, r, actor, userId, action, details) {
    await c.query('INSERT INTO public.pw2_perruleta_audit(round_id,actor_nick,user_id,action,details) VALUES($1,$2,$3,$4,$5)', [r.id, actor, userId, action, JSON.stringify(details)]);
  }
  async function settle(c, game) {
    const spin = (await c.query("SELECT * FROM public.pw2_perruleta_spins WHERE game=$1 AND awarded_at IS NULL AND started_at <= clock_timestamp()-interval '4.6 seconds' ORDER BY started_at LIMIT 1 FOR UPDATE", [game])).rows[0];
    if (!spin) return;
    const r = (await c.query('SELECT * FROM public.pw2_perruleta_rounds WHERE id=$1 FOR UPDATE', [spin.round_id])).rows[0];
    if (!r) fail(503, 'perruletas_unavailable');
    const p = await progress(c, r.id, spin.user_id, true);
    const u = (await c.query('SELECT nick FROM public.pw2_perruleta_users WHERE id=$1', [spin.user_id])).rows[0];
    if (!u) fail(503, 'perruletas_unavailable');
    let won = false;
    if (game === 'v4') {
      const record = wheel4.validRecord({...wheel4.emptyRecord(), direct: p.direct_tickets, spins: 1});
      const expected = wheel4.prizeAtRotation(record, spin.final_rotation);
      if (expected !== spin.prize_kind) fail(503, 'perruletas_unavailable');
      const field = {ticket:'boleto_sorteo1', chest:'perri_cofres', coins:'monedas', gems:'bolsa_gemas'}[expected];
      const inventory = (await c.query('SELECT boleto_sorteo1,boleto_sorteo2,monedas,perri_cofres,bolsa_gemas FROM public.shop_inventories WHERE nick=$1 FOR UPDATE', [u.nick])).rows[0];
      if (!inventory) fail(409, 'inventory_missing');
      if (expected === 'ticket' && (p.direct_tickets >= 3 || Number(inventory.boleto_sorteo1) + Number(inventory.boleto_sorteo2) >= 7)) fail(409, 'ticket_limit');
      if (Number(inventory[field]) >= MAX_INT) fail(409, 'invalid_balance');
      await c.query('UPDATE public.shop_inventories SET ' + field + '=' + field + '+1,updated_at=now() WHERE nick=$1', [u.nick]);
      if (expected === 'ticket') await c.query('UPDATE public.pw2_perruleta_progress SET direct_tickets=direct_tickets+1,updated_at=now() WHERE round_id=$1 AND user_id=$2', [r.id, spin.user_id]);
      await c.query('UPDATE public.pw2_perruleta_rounds SET display_direct=$1 WHERE id=$2', [p.direct_tickets + (expected === 'ticket' ? 1 : 0),r.id]);
    } else {
      const expected = classic.gemAtRotation(spin.final_rotation);
      if (expected !== spin.prize_kind || r.winner_user_id) fail(503, 'perruletas_unavailable');
      const gems = {...p.classic_gems, [expected]:(Number(p.classic_gems[expected]) || 0) + 1};
      won = classic.GEMS.every(kind => gems[kind] > 0);
      await c.query('UPDATE public.pw2_perruleta_progress SET classic_gems=$1,won_at=CASE WHEN $2 THEN now() ELSE won_at END,updated_at=now() WHERE round_id=$3 AND user_id=$4', [JSON.stringify(gems), won, r.id, spin.user_id]);
      if (won) await c.query("UPDATE public.pw2_perruleta_rounds SET winner_user_id=$1,status='closed',closed_at=now() WHERE id=$2", [spin.user_id, r.id]);
    }
    await c.query('UPDATE public.pw2_perruleta_spins SET finished_at=started_at+interval \'4.6 seconds\',awarded_at=now() WHERE id=$1 AND awarded_at IS NULL', [spin.id]);
    await audit(c, r, u.nick, spin.user_id, 'spin-result', {spinId:spin.id, prize:spin.prize_kind, won});
  }

  async function snapshot(c, game, overlay = false) {
    const r = await round(c, game);
    if (!overlay) await syncEligibleUsers(c);
    const users = overlay ? [] : (await c.query('SELECT u.id,u.nick ' + eligibleUsers + ' ORDER BY lower(u.nick)')).rows;
    const records = overlay ? [] : (await c.query('SELECT user_id,direct_tickets,pc_tickets,fragment_ticket,fragments_obtained,spins_remaining,classic_gems,won_at FROM public.pw2_perruleta_progress WHERE round_id=$1', [r.id])).rows;
    const selected = r.selected_user_id ? (await c.query('SELECT u.id,u.nick,g.direct_tickets,g.pc_tickets,g.fragment_ticket,g.fragments_obtained,g.spins_remaining,g.classic_gems,g.won_at FROM (SELECT u.id,u.nick ' + eligibleUsers + ') u LEFT JOIN public.pw2_perruleta_progress g ON g.user_id=u.id AND g.round_id=$1 WHERE u.id=$2', [r.id,r.selected_user_id])).rows[0] : null;
    const pending = (await c.query('SELECT s.id,s.user_id,u.nick,s.start_rotation,s.final_rotation,s.direct_before,s.started_at,s.awarded_at,s.prize_kind FROM public.pw2_perruleta_spins s JOIN public.pw2_perruleta_users u ON u.id=s.user_id WHERE s.round_id=$1 ORDER BY s.started_at DESC LIMIT 1', [r.id])).rows[0];
      const safeSpin = pending ? {id:pending.id,userId:pending.user_id,user:pending.nick,startRotation:pending.start_rotation,finalRotation:pending.final_rotation,directBefore:pending.direct_before,startedAt:pending.started_at,complete:Boolean(pending.awarded_at),...(pending.awarded_at?{prize:pending.prize_kind}:{})} : null;
    return {game,round:{id:r.id,number:r.number,title:r.title,prize:r.prize,rotation:r.wheel_rotation,displayDirect:r.display_direct,status:r.status,winnerUserId:r.winner_user_id},selectedUser:selected?{id:selected.id,nick:selected.nick}:null,selectedRecord:selected?{user_id:selected.id,direct_tickets:selected.direct_tickets??0,pc_tickets:selected.pc_tickets??0,fragment_ticket:selected.fragment_ticket??false,fragments_obtained:selected.fragments_obtained??0,spins_remaining:selected.spins_remaining??0,classic_gems:selected.classic_gems??{},won_at:selected.won_at}:null,users,records,spin:safeSpin,serverTime:new Date().toISOString()};
  }

  async function readAdmin(user, game) {
    if (!GAMES.includes(game)) fail(400, 'invalid_request');
    return transaction(user, true, async c => { await settle(c, game); return snapshot(c, game); });
  }
  async function readObs(game, key) {
    if (!configured) fail(503, 'perruletas_unavailable');
    if (!GAMES.includes(game) || !obsKeys[game] || typeof key !== 'string' || !equalText(key, obsKeys[game])) fail(403, 'overlay_key_invalid');
    return transaction(null, true, async c => { await settle(c, game); return snapshot(c, game, true); });
  }
  async function readPlayer(user) {
    return transaction(user, false, async c => {
      const r = await round(c, 'v4');
      const progress = (await c.query('SELECT p.pc_tickets,p.fragment_ticket,p.fragments_obtained FROM public.pw2_perruleta_progress p JOIN public.pw2_perruleta_users u ON u.id=p.user_id WHERE p.round_id=$1 AND u.nick=$2', [r.id,user.nick])).rows[0];
      return {active:r.status==='active',purchased:progress?.pc_tickets??0,fragmentTicket:progress?.fragment_ticket??false,fragmentsObtained:progress?.fragments_obtained??0};
    }, true);
  }
  async function redeemForUser(user, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key=>key!=='operationId') || !UUID.test(body.operationId??'')) fail(400, 'invalid_request');
    return transaction(user, true, async c => {
      const prior=(await c.query("SELECT details FROM public.pw2_perruleta_audit WHERE action='redeem-fragments' AND actor_nick=$1 AND details->>'operationId'=$2 ORDER BY id DESC LIMIT 1", [user.nick,body.operationId])).rows[0];
      if (prior) return prior.details.result;
      const r=await round(c,'v4',true);
      if (r.status!=='active') fail(409,'raffle_state');
      await syncEligibleUser(c,user.nick);
      const u=(await c.query('SELECT u.id,u.nick '+eligibleUsers+' AND u.nick=$1',[user.nick])).rows[0];
      if (!u) fail(403,'account_inactive');
      const p=await progress(c,r.id,u.id,true);
      if (p.fragment_ticket || p.direct_tickets+p.pc_tickets+1>7) fail(409,'ticket_limit');
      const inventory=(await c.query('SELECT mini_sorteo,boleto_sorteo2 FROM public.shop_inventories WHERE nick=$1 FOR UPDATE',[u.nick])).rows[0];
      if (!inventory) fail(409,'inventory_missing');
      if (p.fragments_obtained<3 || inventory.mini_sorteo<3) fail(409,'insufficient_tickets');
      if (inventory.boleto_sorteo2>=4) fail(409,'ticket_limit');
      await c.query('UPDATE public.shop_inventories SET mini_sorteo=mini_sorteo-3,boleto_sorteo2=boleto_sorteo2+1,updated_at=now() WHERE nick=$1',[u.nick]);
      await c.query('UPDATE public.pw2_perruleta_progress SET fragment_ticket=true,updated_at=now() WHERE round_id=$1 AND user_id=$2',[r.id,u.id]);
      const result={ok:true,fragmentTicket:true,tickets:Number(inventory.boleto_sorteo2)+1,fragments:Number(inventory.mini_sorteo)-3};
      await audit(c,r,user.nick,u.id,'redeem-fragments',{operationId:body.operationId,result});
      return result;
    }, true);
  }
  async function roomPhase(c, r) {
    const row=(await c.query("SELECT action FROM public.pw2_perruleta_audit WHERE round_id=$1 AND action IN ('room-open','room-close') ORDER BY id DESC LIMIT 1",[r.id])).rows[0];
    return row?.action==='room-open'?'open':row?.action==='room-close'?'closed':'standby';
  }
  async function roomParticipants(c,r){
    return (await c.query(`WITH latest AS (
      SELECT DISTINCT ON (user_id) user_id,(details->>'tickets')::int AS entered
      FROM public.pw2_perruleta_audit WHERE round_id=$1 AND action='room-entry' ORDER BY user_id,id DESC
    ), eligible AS (SELECT u.id,u.nick `+eligibleUsers+`)
    SELECT u.id AS user_id,u.nick,least(l.entered,p.direct_tickets+p.pc_tickets+p.fragment_ticket::int) AS tickets
    FROM latest l JOIN eligible u ON u.id=l.user_id
      JOIN public.pw2_perruleta_progress p ON p.round_id=$1 AND p.user_id=u.id
    WHERE l.entered>0 AND p.direct_tickets+p.pc_tickets+p.fragment_ticket::int>0 ORDER BY lower(u.nick),u.id`,[r.id])).rows;
  }
  async function roomView(user,includeDisplay=false) {
    return transaction(user,false,async c=>{
      const r=await round(c,'v4'),phase=await roomPhase(c,r);
      const admin=(await c.query('SELECT is_admin FROM public.shop_access WHERE nick=$1',[user.nick])).rows[0]?.is_admin===true;
      const own=(await c.query(`SELECT coalesce(p.direct_tickets+p.pc_tickets+p.fragment_ticket::int,0) available,
        coalesce((e.details->>'tickets')::int,0) entered,coalesce((e.details->>'removed')::boolean,false) removed
        FROM public.pw2_perruleta_users u
        LEFT JOIN public.pw2_perruleta_progress p ON p.user_id=u.id AND p.round_id=$1
        LEFT JOIN LATERAL (SELECT details FROM public.pw2_perruleta_audit WHERE round_id=$1 AND user_id=u.id AND action='room-entry' ORDER BY id DESC LIMIT 1) e ON true
        WHERE u.nick=$2`,[r.id,user.nick])).rows[0]??{available:0,entered:0,removed:false};
      const participants=phase==='standby'?[]:await roomParticipants(c,r);
      const winner=r.winner_user_id?(await c.query('SELECT nick FROM public.pw2_perruleta_users WHERE id=$1',[r.winner_user_id])).rows[0]?.nick:null;
      const winnerTicket=includeDisplay&&winner?(await c.query("SELECT (details->'result'->>'winnerTicket')::int AS ticket FROM public.pw2_perruleta_audit WHERE round_id=$1 AND action='draw' ORDER BY id DESC LIMIT 1",[r.id])).rows[0]?.ticket??null:null;
      return {id:r.id,title:r.title,prize:r.prize,phase:r.status==='active'?phase:'finished',admin,own:{...own,entered:Math.min(own.entered,own.available)},count:participants.length,total:participants.reduce((n,x)=>n+x.tickets,0),winner: winner??null,...(includeDisplay?{drawAt:winner?r.closed_at:null,winnerTicket,entrants:participants.map(({nick,tickets})=>({nick,tickets:Number(tickets)}))}:{}),...(admin?{participants}:{})};
    },true);
  }
  async function roomChange(user,body){
    if(!body||Array.isArray(body)||!UUID.test(body.id??'')||!UUID.test(body.operationId??'')||
      !['open','close','self','assign','remove'].includes(body.op))fail(400,'invalid_request');
    const {op,id,operationId}=body, self=op==='self', adminEntry=['assign','remove'].includes(op);
    const fields=['id','op','operationId',...(adminEntry?['nick']:[]),...(['self','assign'].includes(op)?['tickets']:[])];
    if(Object.keys(body).some(k=>!fields.includes(k)))fail(400,'invalid_request');
    const tickets=op==='remove'?0:['self','assign'].includes(op)?count(body.tickets):null;
    if(tickets!==null&&(tickets>7||op==='assign'&&tickets<1))fail(400,'invalid_request');
    const target=adminEntry?safeText(body.nick,100):user.nick;
    return transaction(user,true,async c=>{
      await moderation?.serviceWithClient(c,'raffles');
      const r=await round(c,'v4',true);
      if(r.id!==id||r.status!=='active')fail(409,'raffle_state');
      const key=tickets===null?'room-'+op:'room-entry';
      const prior=(await c.query("SELECT details FROM public.pw2_perruleta_audit WHERE round_id=$1 AND actor_nick=$2 AND action=$3 AND details->>'operationId'=$4 ORDER BY id DESC LIMIT 1",[id,user.nick,key,operationId])).rows[0];
      if(prior){
        if(prior.details.op!==op||prior.details.target!==target||prior.details.tickets!==tickets)fail(409,'operation_conflict');
        return {ok:true};
      }
      const phase=await roomPhase(c,r);
      if(tickets===null){
        if(op==='close'&&phase!=='open')fail(409,'raffle_closed');
        if(op==='open'&&phase==='open')return {ok:true};
        await audit(c,r,user.nick,null,key,{op,target,tickets,operationId});return {ok:true};
      }
      if(phase!=='open')fail(409,'raffle_closed');
      const n=(await c.query("SELECT nick FROM public.shop_players WHERE lower(nick)=lower($1) AND active IS TRUE LIMIT 2",[target])).rows;
      if(n.length!==1)fail(404,'not_found');
      await syncEligibleUser(c,n[0].nick);
      const u=(await c.query('SELECT u.id '+eligibleUsers+' AND u.nick=$1',[n[0].nick])).rows[0];
      if(!u)fail(404,'not_found');
      const p=await progress(c,r.id,u.id,true);
      if(tickets>p.direct_tickets+p.pc_tickets+Number(p.fragment_ticket))fail(409,'insufficient_tickets');
      const last=(await c.query("SELECT details FROM public.pw2_perruleta_audit WHERE round_id=$1 AND user_id=$2 AND action='room-entry' ORDER BY id DESC LIMIT 1",[r.id,u.id])).rows[0];
      if(self&&last?.details.removed===true)fail(403,'room_removed');
      await audit(c,r,user.nick,u.id,key,{op,target,tickets,removed:op==='remove',operationId});
      return {ok:true};
    },self);
  }
  async function searchUsers(user, search) {
    const term = safeText(search ?? '', 100);
    return transaction(user, true, async c => { await syncEligibleUsers(c); return {items:(await c.query('SELECT u.id,u.nick ' + eligibleUsers + ' AND strpos(lower(u.nick),lower($1))>0 ORDER BY lower(u.nick) LIMIT 30', [term])).rows}; });
  }
  async function execute(user, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body) || !GAMES.includes(body.game) || !UUID.test(body.operationId ?? '')) fail(400, 'invalid_request');
    const {game, action, operationId} = body;
    if (!['spin','grantSpins','redeemFragments','setPrize','draw','newRound','correct','selectUser'].includes(action)) fail(400, 'invalid_request');
    return transaction(user, true, async c => {
      await settle(c, game);
      const prior = (await c.query('SELECT details FROM public.pw2_perruleta_audit WHERE action=$1 AND details->>\'operationId\'=$2 ORDER BY id DESC LIMIT 1', [action, operationId])).rows[0];
      if (prior) return prior.details.result;
      const r = await round(c, game, true);
      if (action !== 'newRound' && r.status !== 'active') fail(409, 'raffle_state');
      let result;
      if (action === 'selectUser') {
        const selected = body.userId ? await player(c,body.userId) : null;
        await c.query('UPDATE public.pw2_perruleta_rounds SET selected_user_id=$1 WHERE id=$2', [selected?.id??null,r.id]);
        result={ok:true,selectedUserId:selected?.id??null};
      } else if (action === 'draw') {
        if (game !== 'v4' || body.confirmed !== true || (body.expectedRoundId!==undefined&&!UUID.test(body.expectedRoundId))) fail(400, 'invalid_request');
        if(body.expectedRoundId!==undefined&&body.expectedRoundId!==r.id)fail(409,'raffle_state');
        const pending = (await c.query('SELECT 1 FROM public.pw2_perruleta_spins WHERE game=$1 AND awarded_at IS NULL', [game])).rows[0];
        if (pending) fail(409, 'spin_pending');
        const phase=await roomPhase(c,r);
        if(phase==='open'||body.expectedRoundId!==undefined&&phase!=='closed')fail(409,'room_still_open');
        const participants=phase==='closed'?await roomParticipants(c,r):(await c.query('SELECT user_id,direct_tickets+pc_tickets+fragment_ticket::int AS tickets FROM public.pw2_perruleta_progress WHERE round_id=$1 AND direct_tickets+pc_tickets+fragment_ticket::int>0 ORDER BY user_id', [r.id])).rows;
        const total = participants.reduce((sum,entry)=>sum+Number(entry.tickets),0);
        if (!total) fail(409, 'no_participants');
        let ticket = randomInt(total),winner = null,winnerTicket=null;
        for (const entry of participants) { const owned=Number(entry.tickets);ticket-=owned;if(ticket<0){winner=entry.user_id;winnerTicket=owned+ticket+1;break;} }
        await c.query("UPDATE public.pw2_perruleta_rounds SET winner_user_id=$1,status='closed',closed_at=now() WHERE id=$2", [winner,r.id]);
        result={ok:true,winnerUserId:winner,winnerTicket,totalTickets:total};
      } else if (action === 'newRound') {
        if (body.confirmed !== true) fail(400, 'invalid_request');
        const pending = (await c.query('SELECT 1 FROM public.pw2_perruleta_spins WHERE game=$1 AND awarded_at IS NULL', [game])).rows[0];
        if (pending) fail(409, 'spin_pending');
        if (game === 'v4') await c.query('UPDATE public.shop_inventories SET boleto_sorteo1=0,boleto_sorteo2=0,mini_sorteo=0,updated_at=now() WHERE boleto_sorteo1<>0 OR boleto_sorteo2<>0 OR mini_sorteo<>0');
        if (r.status === 'active') await c.query("UPDATE public.pw2_perruleta_rounds SET status='closed',closed_at=now() WHERE id=$1", [r.id]);
        const next = (await c.query('INSERT INTO public.pw2_perruleta_rounds(game,number,title) VALUES($1,$2,$3) RETURNING id,number', [game, r.number + 1, game === 'v4' ? 'Sorteo ' + (r.number + 1) : 'Ronda ' + (r.number + 1)])).rows[0];
        result = {ok:true,roundId:next.id,number:next.number};
      } else if (action === 'setPrize') {
        const prize = safeText(body.prize, 1000);
        await c.query('UPDATE public.pw2_perruleta_rounds SET prize=$1 WHERE id=$2', [prize, r.id]);
        result = {ok:true,prize};
      } else {
        const u = await player(c, body.userId);
        const p = await progress(c, r.id, u.id, true);
        if (action === 'grantSpins') {
          if (game !== 'v4' || p.spins_remaining !== 0) fail(409, 'spin_pending');
          await c.query('UPDATE public.pw2_perruleta_progress SET spins_remaining=3,updated_at=now() WHERE round_id=$1 AND user_id=$2', [r.id, u.id]);
          result = {ok:true,spins:3};
        } else if (action === 'redeemFragments') {
          if (game !== 'v4' || p.fragment_ticket || p.pc_tickets + 1 > 4 || p.direct_tickets + p.pc_tickets + 1 > 7) fail(409, 'ticket_limit');
          const inventory = (await c.query('SELECT mini_sorteo,boleto_sorteo2 FROM public.shop_inventories WHERE nick=$1 FOR UPDATE', [u.nick])).rows[0];
          if (!inventory || inventory.mini_sorteo < 3 || inventory.boleto_sorteo2 >= 4) fail(409, 'insufficient_tickets');
          await c.query('UPDATE public.shop_inventories SET mini_sorteo=mini_sorteo-3,boleto_sorteo2=boleto_sorteo2+1,updated_at=now() WHERE nick=$1', [u.nick]);
          await c.query('UPDATE public.pw2_perruleta_progress SET fragment_ticket=true,updated_at=now() WHERE round_id=$1 AND user_id=$2', [r.id, u.id]);
          result = {ok:true,fragmentsUsed:3};
        } else if (action === 'spin') {
          if (game === 'v4' && p.spins_remaining < 1) fail(409, 'no_spins');
          if (game === 'v4' && p.direct_tickets < 3) {
            const balances = (await c.query('SELECT boleto_sorteo1,boleto_sorteo2 FROM public.shop_inventories WHERE nick=$1 FOR UPDATE', [u.nick])).rows[0];
            if (!balances || Number(balances.boleto_sorteo1) + Number(balances.boleto_sorteo2) >= 7) fail(409, 'ticket_limit');
          }
          const active = (await c.query('SELECT 1 FROM public.pw2_perruleta_spins WHERE game=$1 AND awarded_at IS NULL', [game])).rows[0];
          if (active) fail(409, 'spin_pending');
          const start = Number(r.wheel_rotation) || 0;
          const landing = 360 * (randomInt(0x100000000) + .5) / 0x100000000;
          const final = start + 5 * 360 + degrees(landing - degrees(start));
          const prize = game === 'v4' ? wheel4.prizeAtRotation({...wheel4.emptyRecord(),direct:p.direct_tickets,spins:1}, final) : classic.gemAtRotation(final);
          const spinId = operationId;
          await c.query('INSERT INTO public.pw2_perruleta_spins(id,round_id,user_id,game,start_rotation,final_rotation,prize_kind,direct_before) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [spinId,r.id,u.id,game,start,final,prize,game === 'v4' ? p.direct_tickets : null]);
          if (game === 'v4') await c.query('UPDATE public.pw2_perruleta_progress SET spins_remaining=spins_remaining-1,updated_at=now() WHERE round_id=$1 AND user_id=$2', [r.id,u.id]);
          await c.query('UPDATE public.pw2_perruleta_rounds SET wheel_rotation=$1 WHERE id=$2', [degrees(final),r.id]);
          result = {ok:true,spin:{id:spinId,userId:u.id,user:u.nick,startRotation:start,finalRotation:final,startedAt:new Date().toISOString(),durationMs:DURATION_MS}};
        } else if (action === 'correct') {
          if (body.confirmed !== true) fail(400, 'invalid_request');
          const pending = (await c.query('SELECT 1 FROM public.pw2_perruleta_spins WHERE game=$1 AND awarded_at IS NULL', [game])).rows[0];
          if (pending) fail(409, 'spin_pending');
          const allowed = game === 'v4' ? ['spins_remaining','direct_tickets','pc_tickets'] : classic.GEMS;
          if (!allowed.includes(body.field)) fail(400, 'invalid_request');
          const value = count(body.value);
          if (game === 'v4') {
            if (value > 3 || body.field === 'direct_tickets' && value + p.pc_tickets + Number(p.fragment_ticket) > 7 || body.field === 'pc_tickets' && value + p.direct_tickets + Number(p.fragment_ticket) > 7) fail(409, 'ticket_limit');
            if (body.field !== 'spins_remaining') {
              const inventory = (await c.query('SELECT boleto_sorteo1,boleto_sorteo2 FROM public.shop_inventories WHERE nick=$1 FOR UPDATE', [u.nick])).rows[0];
              if (!inventory) fail(409, 'inventory_missing');
              const column = body.field === 'direct_tickets' ? 'boleto_sorteo1' : 'boleto_sorteo2';
              const next = body.field === 'pc_tickets' ? value + Number(p.fragment_ticket) : value;
              const other = Number(inventory[column === 'boleto_sorteo1' ? 'boleto_sorteo2' : 'boleto_sorteo1']);
              if (next + other > 7 || (column === 'boleto_sorteo2' && next > 4)) fail(409, 'ticket_limit');
              await c.query('UPDATE public.shop_inventories SET ' + column + '=$1,updated_at=now() WHERE nick=$2', [next,u.nick]);
            }
            await c.query('UPDATE public.pw2_perruleta_progress SET ' + body.field + '=$1,updated_at=now() WHERE round_id=$2 AND user_id=$3', [value,r.id,u.id]);
          } else {
            const gems = {...p.classic_gems,[body.field]:value};
            await c.query('UPDATE public.pw2_perruleta_progress SET classic_gems=$1,updated_at=now() WHERE round_id=$2 AND user_id=$3', [JSON.stringify(gems),r.id,u.id]);
          }
          result = {ok:true};
        }
      }
      await audit(c,r,user.nick,body.userId ?? null,action,{operationId,result});
      return result;
    });
  }
  return {configured,readAdmin,readObs,readPlayer,redeemForUser,searchUsers,execute,roomView,roomChange,DURATION_MS};
}
