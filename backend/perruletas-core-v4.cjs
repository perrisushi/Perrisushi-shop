'use strict';
const MAX = Object.freeze({ direct: 3, minigames: 3, fragments: 1, total: 7 });
const ODDS = Object.freeze([
  Object.freeze({ ticket: 25, chest: 15, coins: 35, gems: 25 }),
  Object.freeze({ ticket: 15, chest: 25, coins: 35, gems: 25 }),
  Object.freeze({ ticket: 10, chest: 30, coins: 35, gems: 25 }),
  Object.freeze({ ticket: 0, chest: 40, coins: 35, gems: 25 })
]);

const emptyRecord = () => ({ direct: 0, minigames: 0, fragmentTicket: 0, fragments: 0, chests: 0, spins: 0, coins: 0, gemBags: 0, resources: {}, history: [] });
const totalTickets = record => record.direct + record.minigames + record.fragmentTicket;
const oddsFor = record => ODDS[Math.min(MAX.direct, record.direct)];
function wheelSlices(record) {
  const odds = oddsFor(record);
  const kinds = ['ticket', 'chest', 'coins', 'gems'];
  const first = kinds.find(kind => odds[kind] > 0);
  let start = -90 - odds[first] * 1.8;
  return kinds.filter(kind => odds[kind] > 0).map(kind => {
    const span = odds[kind] * 3.6;
    const slice = { kind, chance: odds[kind], start, span, center: start + span / 2 };
    start += span;
    return slice;
  });
}
const normalizeDegrees = angle => ((angle % 360) + 360) % 360;
// Punta del marco 4.0: píxel inferior entre x=636 y 642, y=250; centro 627,627.
const POINTER_ANGLE = Math.atan2(250 - 627, 639 - 627) * 180 / Math.PI;
function prizeAtRotation(record, rotationDegrees) {
  if (!Number.isFinite(rotationDegrees)) throw new Error('Ángulo de giro inválido');
  const pointerOnWheel = normalizeDegrees(POINTER_ANGLE - rotationDegrees);
  const slices = wheelSlices(record);
  return slices.find(slice => normalizeDegrees(pointerOnWheel - slice.start) < slice.span)?.kind || slices.at(-1).kind;
}

function validRecord(value) {
  const record = { ...emptyRecord(), ...value };
  for (const key of ['direct', 'minigames', 'fragmentTicket', 'fragments', 'chests', 'spins', 'coins', 'gemBags']) {
    if (!Number.isSafeInteger(record[key]) || record[key] < 0) throw new Error('Registro local inválido');
  }
  if (record.direct > 3 || record.minigames > 3 || record.fragmentTicket > 1 || totalTickets(record) > 7 || record.spins > 3 || !Array.isArray(record.history) || !record.resources || typeof record.resources !== 'object') throw new Error('Límite de boletos o giros inválido');
  return record;
}

function newState() { return { version: 4, raffles: {}, rafflePrizes: {}, users: {}, records: {}, selectedRaffle: '', selectedUser: '' }; }
function recordKey(raffleId, userId) { return JSON.stringify([raffleId, userId]); }
function getRecord(state, raffleId, userId) { return validRecord(state.records[recordKey(raffleId, userId)] || emptyRecord()); }
function setRecord(state, raffleId, userId, record) { state.records[recordKey(raffleId, userId)] = validRecord(record); }

function pickPrize(record, random = Math.random()) {
  if (!Number.isFinite(random) || random < 0 || random >= 1) throw new Error('Sorteo aleatorio inválido');
  return prizeAtRotation(record, random * 360);
}

function applyPrize(record, kind, now = new Date().toISOString()) {
  const next = validRecord(record);
  if (next.spins < 1) throw new Error('No quedan giros');
  if (!['ticket', 'chest', 'coins', 'gems'].includes(kind)) throw new Error('Premio inválido');
  if (kind === 'ticket' && next.direct >= MAX.direct) throw new Error('Límite de boletos directos');
  const updated = { ...next, spins: next.spins - 1, history: [...next.history, { at: now, kind, source: 'wheel' }] };
  if (kind === 'ticket') updated.direct++;
  if (kind === 'chest') updated.chests++;
  if (kind === 'coins') updated.coins++;
  if (kind === 'gems') updated.gemBags++;
  return validRecord(updated);
}

function spinBatch(record, randoms, now = new Date().toISOString()) {
  let next = validRecord(record);
  const prizes = [];
  for (const random of randoms) {
    const prize = pickPrize(next, random);
    next = applyPrize(next, prize, now);
    prizes.push(prize);
  }
  return { record: next, prizes };
}

function grantRedemption(record) {
  const next = validRecord(record);
  if (next.spins > 0) throw new Error('Termina los giros de esta tanda antes de empezar otra');
  return validRecord({ ...next, spins: 3 });
}
function grantMinigameTicket(record) {
  const next = validRecord(record);
  if (next.minigames >= MAX.minigames) throw new Error('Límite de boletos de minijuegos');
  return validRecord({ ...next, minigames: next.minigames + 1, history: [...next.history, { at: new Date().toISOString(), kind: 'ticket', source: 'minigames' }] });
}
function openChest(record, random = Math.random) {
  const next = validRecord(record);
  if (!next.chests) throw new Error('No hay Perricofres');
  // Reutiliza la tabla de premios garantizados del Perricofre normal de PerriWeb.
  const coins = random() < .95 ? 1 : 2;
  const roll = random();
  const special = ['Agua divina', 'Espada sagrada', 'Gema de experiencia', 'Incubadora mejorada', 'Poción divina', 'Reloj Cronotiempo'];
  const resource = roll < .45 ? 'Bolsa de Gemas' : roll < .70 ? 'Bolsa de Chatarra' : roll < .80 ? 'Cajita de Armas' : special[Math.min(5, Math.floor(random() * special.length))];
  const resources = { ...next.resources, [resource]: (next.resources[resource] || 0) + 1 };
  return validRecord({ ...next, chests: next.chests - 1, fragments: next.fragments + 2, coins: next.coins + coins, resources, history: [...next.history, { at: new Date().toISOString(), kind: 'fragments', quantity: 2, source: 'chest', coins, resource }] });
}
function redeemFragments(record) {
  const next = validRecord(record);
  if (next.fragmentTicket) throw new Error('El boleto de fragmentos ya se canjeó');
  if (next.fragments < 3) throw new Error('Se necesitan 3 fragmentos');
  return validRecord({ ...next, fragments: next.fragments - 3, fragmentTicket: 1, history: [...next.history, { at: new Date().toISOString(), kind: 'ticket', source: 'fragments' }] });
}

const PerruletaCore = { MAX, ODDS, POINTER_ANGLE, emptyRecord, totalTickets, oddsFor, wheelSlices, prizeAtRotation, validRecord, newState, recordKey, getRecord, setRecord, pickPrize, applyPrize, spinBatch, grantRedemption, grantMinigameTicket, openChest, redeemFragments };
if (typeof module !== 'undefined') module.exports = PerruletaCore;
if (typeof window !== 'undefined') window.PerruletaCore = PerruletaCore;

