'use strict';
const GEMS = Object.freeze(['amarilla', 'azul', 'morada', 'naranja', 'rosa']);
const emptyRecord = () => ({ gems: {}, history: [], wonAt: null });
const newState = () => ({ version: 1, users: {}, records: {}, selectedUser: '', wheelRotation: 0, roundPrize: '' });
const wheelSlices = () => GEMS.map((kind, index) => ({ kind, chance: 20, start: -126 + index * 72, span: 72, center: -90 + index * 72 }));
const normalize = angle => ((angle % 360) + 360) % 360;
// Punta del marco v2: píxel inferior entre x=615 y 616, y=290; centro 627,627.
const POINTER_ANGLE = Math.atan2(290 - 627, 615.5 - 627) * 180 / Math.PI;
function gemAtRotation(angle) {
  if (!Number.isFinite(angle)) throw new Error('Ángulo de giro inválido');
  const pointer = normalize(POINTER_ANGLE - angle);
  return wheelSlices().find(slice => normalize(pointer - slice.start) < 72)?.kind || GEMS[4];
}
function validRecord(value) {
  const record = { ...emptyRecord(), ...value };
  if (!record.gems || typeof record.gems !== 'object' || Array.isArray(record.gems) || !Array.isArray(record.history)) throw new Error('Colección inválida');
  for (const [kind, count] of Object.entries(record.gems)) {
    if (!GEMS.includes(kind) || !Number.isSafeInteger(count) || count < 0) throw new Error('Colección inválida');
  }
  return record;
}
const getRecord = (state, userId) => validRecord(state.records[userId] || emptyRecord());
const winnerId = state => Object.keys(state.records).find(userId => validRecord(state.records[userId]).wonAt) || null;
function addGem(record, kind, now = new Date().toISOString()) {
  if (!GEMS.includes(kind)) throw new Error('Gema inválida');
  const before = validRecord(record);
  if (before.wonAt) throw new Error('Este usuario ya ha ganado');
  const gems = { ...before.gems, [kind]: (before.gems[kind] || 0) + 1 };
  const wonAt = GEMS.every(gem => gems[gem] > 0) ? now : null;
  return validRecord({ gems, history: [...before.history, { kind, at: now }], wonAt });
}
function awardSpin(state, userId, kind, now = new Date().toISOString()) {
  if (!state.users[userId]) throw new Error('Selecciona un usuario');
  if (winnerId(state)) throw new Error('La ronda ya tiene ganador');
  const record = addGem(getRecord(state, userId), kind, now);
  state.records[userId] = record;
  return record;
}
const PerruletaClassicCore = { GEMS, POINTER_ANGLE, emptyRecord, newState, wheelSlices, gemAtRotation, validRecord, getRecord, winnerId, addGem, awardSpin };
if (typeof module !== 'undefined') module.exports = PerruletaClassicCore;
if (typeof window !== 'undefined') window.PerruletaClassicCore = PerruletaClassicCore;
