const rpgRemake = require('./rpg-remake/combate.cjs');
const petRemake = require('./pet-remake/acciones.cjs');
const petShop = require('./pet-remake/tienda.cjs');
const petStats = require('./pet-remake/estadisticas.cjs');
const petSpecial = require('./pet-remake/especiales.cjs');
const crypto = require("node:crypto");

const SUPABASE_URL = String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
const SUPABASE_SERVICE_ROLE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "");
const SESSION_TTL_MS = Number(process.env.SHOP_SESSION_TTL_MS || 30 * 24 * 60 * 60 * 1000);
const PERRI_CHEST_LINK_BASE_URL = String(process.env.PERRI_CHEST_LINK_BASE_URL || "https://www.perrisushi.com").trim().replace(/\/+$/, "");
const ACCOUNT_ACTIVATION_LINK_BASE_URL = String(process.env.ACCOUNT_ACTIVATION_LINK_BASE_URL || "https://www.perrisushi.com").trim().replace(/\/+$/, "");
const REQUEST_PANEL_SECRET = String(process.env.REQUEST_PANEL_SECRET || process.env.PANEL_SOLICITUDES_KEY || "").trim();
const REQUEST_PANEL_OWNER_NICK = "Perrisushi";
const DEFAULT_LOGO_ID = "logo-pelusa-1";
const DEFAULT_LOGO_ASSET_PATH = "./assets/logos-usuario/logo-pelusa-1.png";
const APP_TIMEZONE = "Europe/Madrid";
const DAILY_PASS_START_DAY = "2026-05-05";
const DAILY_PASS_END_DAY = "2026-06-15";
const ACCESS_REQUEST_STATUS = {
  pending: "pending",
  approved: "approved",
  rejected: "rejected"
};

const INVENTORY_KEYS = [
  "monedas",
  "llaves",
  "polvoGema",
  "fragmentoKey",
  "perriCofres",
  "perriCofresMinijuego",
  "duelo",
  "perricita",
  "pc",
  "chatarra",
  "espada",
  "espadaLv2",
  "espadaLv3",
  "espadaLegendaria",
  "escudo",
  "escudoMadera",
  "escudoMetal",
  "escudoLegendario",
  "cuchillo",
  "collar",
  "randomKey",
  "cascoSushi",
  "guantesSushi",
  "pecheraSushi",
  "pantalonesSushi",
  "botasSushi",
  "boletoSorteo2",
  "miniSorteo",
  "pinzaReal",
  "aguaDivina",
  "espadaSagrada",
  "gemaExperiencia",
  "incubadoraMejorada",
  "pocionDivina",
  "relojCronotiempo",
  "bolsaGemas",
  "bolsaEspecial",
  "bolsaChatarra",
  "cajitaArmas",
  "revivirPet"
];

const SPECIAL_ITEM_KEYS = new Set([
  "aguaDivina",
  "espadaSagrada",
  "gemaExperiencia",
  "incubadoraMejorada",
  "pocionDivina",
  "relojCronotiempo"
]);

const SPECIAL_REWARD_ITEMS = [
  { key: "aguaDivina", label: "Agua divina", image: "./assets/objetos-especiales/agua-divina.png" },
  { key: "espadaSagrada", label: "Espada sagrada", image: "./assets/objetos-especiales/espada-sagrada.png" },
  { key: "gemaExperiencia", label: "Gema de experiencia", image: "./assets/objetos-especiales/gema-experiencia.png" },
  { key: "incubadoraMejorada", label: "Incubadora mejorada", image: "./assets/objetos-especiales/incubadora-mejorada.png" },
  { key: "pocionDivina", label: "Poción divina", image: "./assets/objetos-especiales/pocion-divina.png" },
  { key: "relojCronotiempo", label: "Reloj Cronotiempo", image: "./assets/objetos-especiales/reloj-cronotiempo.png" }
];

const PERRIPET_REVIVE_REWARD = { key: "revivirPet", label: "Revivir Pet", image: "./assets/objetos-especiales/revivir-pet.png" };

const REWARD_CONTAINER_ITEMS = {
  bolsaGemas: { label: "Bolsa de Gemas", image: "./assets/objetos-especiales/bolsa-gemas.png" },
  bolsaEspecial: { label: "Bolsa Especial", image: "./assets/objetos-especiales/bolsa-especial.png" },
  bolsaChatarra: { label: "Bolsa de Chatarra", image: "./assets/objetos-especiales/saco-chatarra.png" },
  cajitaArmas: { label: "Cajita de Armas", image: "./assets/objetos-especiales/cajita-armas.png" }
};

const WEAPON_BOX_REWARDS = [
  { itemId: "sword-worn", label: "10 Espadas desgastadas" },
  { itemId: "projectile-wood-arrow", label: "10 Flechas de madera" },
  { itemId: "greatsword-rusted", label: "10 Mandobles oxidados" },
  { itemId: "device-broken-wand", label: "10 Varitas quebradas" }
];

const PERRIRPG_GLOBAL_ITEM_KEYS = {
  "sword-sacred": "espadaSagrada",
  "potion-divine": "pocionDivina"
};

const SHOP_ITEMS = {
  espada: { label: "Espada", price: 1500, currencyKey: "pc", currencyLabel: "PC" },
  escudo: { label: "Escudo", price: 1500, currencyKey: "pc", currencyLabel: "PC" },
  cascoSushi: { label: "Casco de Sushi", price: 2000, currencyKey: "pc", currencyLabel: "PC" },
  guantesSushi: { label: "Guantes de Sushi", price: 3000, currencyKey: "pc", currencyLabel: "PC" },
  pecheraSushi: { label: "Pechera de Sushi", price: 2000, currencyKey: "pc", currencyLabel: "PC" },
  pantalonesSushi: { label: "Pantalones de Sushi", price: 2000, currencyKey: "pc", currencyLabel: "PC" },
  botasSushi: { label: "Botas de Sushi", price: 2000, currencyKey: "pc", currencyLabel: "PC" },
  boletoSorteo2: { label: "Boleto de Sorteo 2", price: 3500, currencyKey: "pc", currencyLabel: "PC", maxPerUser: 3 }
};

const PUBLIC_SHOP_ITEMS = [
  { key: "escudo", label: "Escudo", price: 1500, category: "equipment", currencyKey: "pc", currencyLabel: "PC", effect: "Defensa base para el minijuego de ataque" },
  { key: "espada", label: "Espada", price: 1500, category: "equipment", currencyKey: "pc", currencyLabel: "PC", effect: "Arma base para el minijuego de ataque" },
  { key: "cascoSushi", label: "Casco de Sushi", price: 2000, category: "equipment", currencyKey: "pc", currencyLabel: "PC", effect: "+2% proteccion contra ataque" },
  { key: "guantesSushi", label: "Guantes de Sushi", price: 3000, category: "equipment", currencyKey: "pc", currencyLabel: "PC", effect: "+5% acierto de ataque" },
  { key: "pecheraSushi", label: "Pechera de Sushi", price: 2000, category: "equipment", currencyKey: "pc", currencyLabel: "PC", effect: "+2% proteccion contra ataque" },
  { key: "pantalonesSushi", label: "Pantalones de Sushi", price: 2000, category: "equipment", currencyKey: "pc", currencyLabel: "PC", effect: "+2% proteccion contra ataque" },
  { key: "botasSushi", label: "Botas de Sushi", price: 2000, category: "equipment", currencyKey: "pc", currencyLabel: "PC", effect: "+2% proteccion contra ataque" },
  { key: "boletoSorteo2", label: "Boleto de Sorteo 2", price: 3500, category: "special", currencyKey: "pc", currencyLabel: "PC", effect: "Boleto de sorteo acumulable. Maximo 3 por usuario.", maxPerUser: 3 }
];

const UPGRADE_PATHS = {
  espada: [
    { currentKey: "espada", currentLabel: "Espada Lv 1", nextKey: "espadaLv2", nextLabel: "Espada Lv 2", cost: 2000, baseChance: 35, perricitaBonus: 50 },
    { currentKey: "espadaLv2", currentLabel: "Espada Lv 2", nextKey: "espadaLv3", nextLabel: "Espada Lv 3", cost: 3000, baseChance: 20, perricitaBonus: 15 },
    { currentKey: "espadaLv3", currentLabel: "Espada Lv 3", nextKey: "espadaLegendaria", nextLabel: "Espada Legendaria", cost: 5000, baseChance: 10, perricitaBonus: 5 },
    { currentKey: "espadaLegendaria", currentLabel: "Espada Legendaria", nextKey: "", nextLabel: "", cost: 0, baseChance: 0, perricitaBonus: 0, isMax: true }
  ],
  escudo: [
    { currentKey: "escudo", currentLabel: "Escudo Lv 1", nextKey: "escudoMadera", nextLabel: "Escudo Lv 2", cost: 2000, baseChance: 35, perricitaBonus: 50 },
    { currentKey: "escudoMadera", currentLabel: "Escudo Lv 2", nextKey: "escudoMetal", nextLabel: "Escudo Lv 3", cost: 3000, baseChance: 20, perricitaBonus: 15 },
    { currentKey: "escudoMetal", currentLabel: "Escudo Lv 3", nextKey: "escudoLegendario", nextLabel: "Escudo Legendario", cost: 5000, baseChance: 10, perricitaBonus: 5 },
    { currentKey: "escudoLegendario", currentLabel: "Escudo Legendario", nextKey: "", nextLabel: "", cost: 0, baseChance: 0, perricitaBonus: 0, isMax: true }
  ]
};

const LOGO_CATALOG_SEED = [
  { id: "logo-pelusa-1", name: "Pelusa", src: "./assets/logos-usuario/logo-pelusa-1.png", sortOrder: 10, isDefault: true },
  { id: "logo-abeja-1", name: "Abeja", src: "./assets/logos-usuario/logo-abeja-1.png", sortOrder: 20, isDefault: false },
  { id: "logo-abuela-1", name: "Abuela", src: "./assets/logos-usuario/logo-abuela-1.png", sortOrder: 30, isDefault: false },
  { id: "logo-amparo-1", name: "Amparo", src: "./assets/logos-usuario/logo-amparo-1.png", sortOrder: 40, isDefault: false },
  { id: "logo-buho-1", name: "Buho", src: "./assets/logos-usuario/logo-buho-1.png", sortOrder: 50, isDefault: false },
  { id: "logo-cabra-1", name: "Cabra", src: "./assets/logos-usuario/logo-cabra-1.png", sortOrder: 60, isDefault: false },
  { id: "logo-cami-1", name: "Cami", src: "./assets/logos-usuario/logo-cami-1.png", sortOrder: 70, isDefault: false },
  { id: "logo-croqueta-1", name: "Croqueta", src: "./assets/logos-usuario/logo-croqueta-1.png", sortOrder: 80, isDefault: false },
  { id: "logo-esq-1", name: "Esqueleto", src: "./assets/logos-usuario/logo-esq-1.png", sortOrder: 90, isDefault: false },
  { id: "logo-estresario-1", name: "Estresario", src: "./assets/logos-usuario/logo-estresario-1.png", sortOrder: 100, isDefault: false },
  { id: "logo-gato-1", name: "Gato", src: "./assets/logos-usuario/logo-gato-1.png", sortOrder: 110, isDefault: false },
  { id: "logo-panda-1", name: "Panda", src: "./assets/logos-usuario/logo-panda-1.png", sortOrder: 120, isDefault: false },
  { id: "logo-slime-1", name: "Slime 1", src: "./assets/logos-usuario/logo-slime-1.png", sortOrder: 130, isDefault: false },
  { id: "logo-slime-2", name: "Slime 2", src: "./assets/logos-usuario/logo-slime-2.png", sortOrder: 140, isDefault: false },
  { id: "logo-perriweb1", name: "Perriweb 1", src: "./assets/logos-usuario/logo-perriweb1.png", sortOrder: 150, isDefault: false }
];
const FALLBACK_LOGO_ID_SET = new Set(LOGO_CATALOG_SEED.map((entry) => entry.id));
let logoCatalogSeedAttempted = false;
let logoCatalogCache = [];
let logoCatalogCacheAt = 0;

const CHEST_REWARD_CONFIG = [
  {
    variant: "purple",
    label: "Cofre morado",
    weight: 60,
    rewards: [
      { label: "1000 Gemas", weight: 50, inventoryDelta: { polvoGema: 1000 } },
      { label: "2000 Gemas", weight: 25, inventoryDelta: { polvoGema: 2000 } },
      { label: "5000 Gemas", weight: 2, inventoryDelta: { polvoGema: 5000 } },
      { label: "Perricita", weight: 23, inventoryDelta: { perricita: 1 } }
    ]
  },
  {
    variant: "red",
    label: "Cofre rojo",
    weight: 5,
    rewards: [
      { label: "Random Key", weight: 100, inventoryDelta: { randomKey: 1 } }
    ]
  }
];

const RANDOM_KEY_CONFIG = {
  availableStatus: "Disponible",
  deliveredStatus: "Entregada",
  ticketActiveStatus: "Activa",
  ticketRedeemedStatus: "Canjeada",
  ticketExpiredStatus: "Expirada",
  ticketLifetimeDays: 30
};

const PERRI_CHEST_STATUS = {
  issued: "issued",
  opening: "opening",
  redeemed: "redeemed",
  revoked: "revoked",
  expired: "expired"
};

const INVENTORY_CHEST_STATUS = {
  available: "available",
  opened: "opened",
  expired: "expired",
  revoked: "revoked"
};

const INVENTORY_CHEST_CONFIG = {
  perriCofres: {
    key: "perriCofres",
    label: "Perricofre",
    lifetimeDays: 30
  },
  perriCofresMinijuego: {
    key: "perriCofresMinijuego",
    label: "Perricofre de minijuego",
    lifetimeDays: 30
  }
};

const PERRI_CASILLAS_COST = 1;
const PERRI_CASILLAS_BOARD_VERSION = 6;
const PERRI_CASILLAS_MAX_GAMES = 2;
const PERRI_CASILLAS_WINDOW_MS = 60 * 60 * 1000;
const PERRIPET_RPG_ITEM_IDS = {
  mageRing: "device-mage-ring",
  arcaneStaff: "device-arcane-staff",
  metalShield: "shield-metal",
  oakShield: "shield-oak",
  royalSword: "sword-royal",
  shiningSword: "sword-shining",
  goldenSpear: "projectile-golden-spear",
  worldbreaker: "greatsword-worldbreaker",
  executionerGreatsword: "greatsword-executioner",
  shuriken: "projectile-shuriken",
  smallRedPotion: "potion-weak",
  mediumRedPotion: "potion-standard",
  largeRedPotion: "potion-potent",
  armorPotion: "potion-armor",
  criticalPotion: "potion-critical",
  masteryPotion: "potion-master"
};
const PERRIPET_LOOT_SALE_PRICES = {
  "loot-acorn": 5,
  "loot-broken-sword": 8,
  "loot-normal-chest": 10,
  "loot-bear-claw": 30,
  "loot-bear-hide": 15,
  "loot-dragon-horn": 50,
  "loot-gold-chest": 100
};
const PERRIPET_RPG_SHOP_PRICES = {
  mageRing: 25,
  arcaneStaff: 100,
  metalShield: 100,
  oakShield: 25,
  royalSword: 100,
  shiningSword: 25,
  goldenSpear: 100,
  worldbreaker: 100,
  executionerGreatsword: 25,
  shuriken: 25,
  mediumRedPotion: 20,
  largeRedPotion: 100,
  armorPotion: 20,
  criticalPotion: 20,
  masteryPotion: 20
};
const PERRIPET_FARM_GROWTH_MS = 24 * 60 * 60 * 1000;
const PERRIPET_FARM_WATER_MS = 30 * 60 * 1000;
const PERRIPET_ENEMY_MAX_LOOT = {
  goblin: { "loot-acorn": 2, "loot-broken-sword": 1, "loot-normal-chest": 1 },
  bear: { "loot-acorn": 3, "loot-bear-claw": 1, "loot-bear-hide": 1 },
  dragon: { "loot-broken-sword": 1, "loot-normal-chest": 2, "loot-dragon-horn": 1, "loot-gold-chest": 1 }
};
const PERRIRPG_DIRECT_SHOP_ITEM_IDS = new Set([
  "sword-worn",
  "greatsword-rusted",
  "device-broken-wand",
  "projectile-wood-arrow",
  "shield-broken",
  "potion-weak"
]);
const PERRIPET_ITEM_IDS = [
  "food-normal",
  "food-prime",
  "egg-green",
  "capsule-g",
  "seed-green",
  "seed-red",
  "fruit-purple",
  "fruit-yellow",
  "plot-unlock",
  "watering-can-normal",
  "watering-can-gold",
  "loot-acorn",
  "loot-broken-sword",
  "loot-normal-chest",
  "loot-bear-claw",
  "loot-bear-hide",
  "loot-dragon-horn",
  "loot-gold-chest"
];
const PERRI_CASILLAS_REWARDS = [
  { count: 1, label: "1 Perricofre de minijuego", kind: "perriCofresMinijuego", amount: 1, image: "./assets/perricofres-minijuego-cerrado.png", inventoryDelta: { perriCofresMinijuego: 1 } },
  { count: 6, label: "1 Perricofre de minijuego", kind: "perriCofresMinijuego", amount: 1, image: "./assets/perricofres-minijuego-cerrado.png", inventoryDelta: { perriCofresMinijuego: 1 } },
  { count: 3, label: "1 Bolsa de Gemas", kind: "bolsaGemas", amount: 1, image: "./assets/objetos-especiales/bolsa-gemas.png", inventoryDelta: { bolsaGemas: 1 } },
  { count: 5, label: "1 Bolsa de Chatarra", kind: "bolsaChatarra", amount: 1, image: "./assets/objetos-especiales/saco-chatarra.png", inventoryDelta: { bolsaChatarra: 1 } },
  { count: 5, label: "Ítem especial", kind: "specialRandom", amount: 1, image: "", inventoryDelta: {} },
  { count: 3, label: "1 Cajita de Armas", kind: "cajitaArmas", amount: 1, image: "./assets/objetos-especiales/cajita-armas.png", inventoryDelta: { cajitaArmas: 1 } },
  { count: 6, label: "50 Gemas", kind: "polvoGema", amount: 50, image: "./assets/gemas-moneda.png", inventoryDelta: { polvoGema: 50 } },
  { count: 3, label: "100 Gemas", kind: "polvoGema", amount: 100, image: "./assets/gemas-moneda.png", inventoryDelta: { polvoGema: 100 } },
  { count: 2, label: "1 Perricita", kind: "perricita", amount: 1, image: "./assets/perricita.png", inventoryDelta: { perricita: 1 } },
  { count: 2, label: "2 Perricitas", kind: "perricita", amount: 2, image: "./assets/perricita.png", inventoryDelta: { perricita: 2 } }
];
const PERRI_CASILLAS_TOTAL = PERRI_CASILLAS_REWARDS.reduce((total, reward) => total + reward.count, 0);

const DAILY_PASS_REWARDS = [
  { day: 1, items: [{ type: "perriCofres", qty: 1 }, { type: "perriCofresMinijuego", qty: 1 }] },
  { day: 2, items: [{ type: "perricita", qty: 2 }] },
  { day: 3, items: [{ type: "duelo", qty: 1 }] },
  { day: 4, items: [{ type: "monedas", qty: 2 }] },
  { day: 5, items: [{ type: "polvoGema", qty: 300 }] },
  { day: 6, items: [{ type: "perriCofres", qty: 1 }] },
  { day: 7, items: [{ type: "perricita", qty: 1 }] },
  { day: 8, items: [{ type: "monedas", qty: 3 }] },
  { day: 9, items: [{ type: "polvoGema", qty: 400 }] },
  { day: 10, items: [{ type: "perriCofresMinijuego", qty: 2 }] },
  { day: 11, items: [{ type: "duelo", qty: 1 }] },
  { day: 12, items: [{ type: "perricita", qty: 1 }] },
  { day: 13, items: [{ type: "monedas", qty: 4 }] },
  { day: 14, items: [{ type: "perricita", qty: 1 }] },
  { day: 15, items: [{ type: "duelo", qty: 1 }] },
  { day: 16, items: [{ type: "polvoGema", qty: 500 }] },
  { day: 17, items: [{ type: "perriCofres", qty: 2 }] },
  { day: 18, items: [{ type: "perricita", qty: 1 }] },
  { day: 19, items: [{ type: "monedas", qty: 5 }] },
  { day: 20, items: [{ type: "duelo", qty: 2 }] },
  { day: 21, items: [{ type: "specialLogo", qty: 1 }] },
  { day: 22, items: [{ type: "perriCofres", qty: 1 }] },
  { day: 23, items: [{ type: "polvoGema", qty: 700 }] },
  { day: 24, items: [{ type: "perricita", qty: 2 }] },
  { day: 25, items: [{ type: "duelo", qty: 1 }] },
  { day: 26, items: [{ type: "monedas", qty: 6 }] },
  { day: 27, items: [{ type: "perriCofres", qty: 1 }, { type: "perriCofresMinijuego", qty: 1 }] },
  { day: 28, items: [{ type: "duelo", qty: 2 }] },
  { day: 29, items: [{ type: "polvoGema", qty: 800 }] },
  { day: 30, items: [{ type: "specialFrame", qty: 1 }] }
];

const ACCOUNT_ACTIVATION_STATUS = {
  issued: "issued",
  used: "used",
  revoked: "revoked",
  expired: "expired"
};

const NOTIFICATION_KINDS = {
  fragmento: "fragmento",
  ticket: "ticket",
  monedas: "monedas",
  llaves: "llaves",
  perri_cofres: "perri_cofres",
  perri_cofres_minijuego: "perri_cofres_minijuego",
  random_key: "random_key",
  welcome: "welcome",
  twitch: "twitch",
  youtube: "youtube"
};

const PERRI_CHEST_LOGO_CHANCE = 30;
const CHAT_MESSAGE_MAX_LENGTH = 220;
const CHAT_MESSAGE_COOLDOWN_MS = 5000;
const CHAT_MESSAGE_LIST_LIMIT = 40;
const CHAT_REACTION_KEYS = ["corazon", "khe", "like", "llorar", "nolike", "risa", "saludo"];
const CHAT_PRESENCE_TTL_MS = 20000;
const PERRI_CHEST_GUARANTEED_REWARDS = {
  monedas: [
    { quantity: 1, weight: 95 },
    { quantity: 2, weight: 5 }
  ]
};

const PUBLIC_DUEL_COMBAT_RULES = {
  espadaLv1: { "": 0.6, escudo: 0.4, escudoMadera: 0.15, escudoMetal: 0, escudoLegendario: 0 },
  espadaLv2: { "": 0.65, escudo: 0.55, escudoMadera: 0.35, escudoMetal: 0.1, escudoLegendario: 0 },
  espadaLv3: { "": 0.7, escudo: 0.65, escudoMadera: 0.45, escudoMetal: 0.35, escudoLegendario: 0 },
  espadaLegendaria: { "": 0.8, escudo: 0.8, escudoMadera: 0.75, escudoMetal: 0.6, escudoLegendario: 0.3 }
};

const ACHIEVEMENT_CATALOG = [
  { id: "me_gusta_el_marisco", name: "Me gusta el marisco", description: "Derrota a Rey Cangrosio IV en PerriRPG.", icon: "🦀", title: "Me gusta el marisco", metric: "rpgBossWins", target: 1 },
  { id: "classic_coleccionista_amarilla", name: "Coleccionista de Gemas Amarillas", description: "Consigue 10 gemas amarillas en una misma ronda de Perruleta Classic.", icon: "💛", title: "Coleccionista de Gemas Amarillas", metric: "external", target: 1 },
  { id: "classic_coleccionista_naranja", name: "Coleccionista de Gemas Naranjas", description: "Consigue 10 gemas naranjas en una misma ronda de Perruleta Classic.", icon: "🧡", title: "Coleccionista de Gemas Naranjas", metric: "external", target: 1 },
  { id: "classic_coleccionista_morada", name: "Coleccionista de Gemas Moradas", description: "Consigue 10 gemas moradas en una misma ronda de Perruleta Classic.", icon: "💜", title: "Coleccionista de Gemas Moradas", metric: "external", target: 1 },
  { id: "classic_coleccionista_rosa", name: "Coleccionista de Gemas Rosas", description: "Consigue 10 gemas rosas en una misma ronda de Perruleta Classic.", icon: "🩷", title: "Coleccionista de Gemas Rosas", metric: "external", target: 1 },
  { id: "classic_coleccionista_azul", name: "Coleccionista de Gemas Azules", description: "Consigue 10 gemas azules en una misma ronda de Perruleta Classic.", icon: "💙", title: "Coleccionista de Gemas Azules", metric: "external", target: 1 },
  { id: "classic_senor_gemas", name: "El señor de las Gemas", description: "Gana una ronda de Perruleta Classic.", icon: "💎", title: "El señor de las Gemas", metric: "external", target: 1 },
  { id: "classic_arcoiris_gemantico", name: "Arcoíris Gemántico", description: "Obtén los cinco logros de coleccionista de gemas.", icon: "🌈", title: "Arcoíris Gemántico", metric: "external", target: 1 },
  { id: "v4_fan_perruleta", name: "Fan de la Perruleta", description: "Haz girar 500 veces la Perruleta 4.0.", icon: "🎡", title: "Fan de la Perruleta", metric: "external", target: 1 },
  { id: "v4_suertudo", name: "Suertudo", description: "Gana tres sorteos consecutivos de Perruleta 4.0.", icon: "🍀", title: "Suertudo", metric: "external", target: 1 },
  { id: "v4_ganador_perruleta", name: "Ganador de Perruleta", description: "Gana una vez el sorteo de Perruleta 4.0.", icon: "🏆", title: "Ganador de Perruleta", metric: "external", target: 1 },
  { id: "v4_triganador", name: "Triganador", description: "Gana tres sorteos de Perruleta 4.0 en total.", icon: "🏅", title: "Triganador", metric: "external", target: 1 },
  { id: "v4_me_gustan_arcades", name: "Me gustan las arcades", description: "Consigue 100 monedas en la Perruleta 4.0.", icon: "🪙", title: "Me gustan las arcades", metric: "external", target: 1 }
];
const ACHIEVEMENT_ID_SET = new Set(ACHIEVEMENT_CATALOG.map((entry) => entry.id));

const loginStateByNick = new Map();
const nickLocks = new Map();

function getSupabaseUrl() {
  return SUPABASE_URL;
}

function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
}

function nowIso() {
  return new Date().toISOString();
}

function addDaysIso(days) {
  return new Date(Date.now() + (days * 24 * 60 * 60 * 1000)).toISOString();
}

function toNumber(value) {
  const numberValue = Number(value || 0);
  return Number.isFinite(numberValue) ? Math.max(0, Math.floor(numberValue)) : 0;
}

function normalizeNick(value) {
  return String(value || "").trim();
}

function normalizeNickKey(value) {
  return normalizeNick(value).toLowerCase();
}

function toSnakeCase(key) {
  return String(key || "").replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`);
}

function getAppDayKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function getDailyPassRewardDefinition(dayNumber) {
  const normalizedDayNumber = Math.max(1, Math.floor(Number(dayNumber) || 0));
  return DAILY_PASS_REWARDS.find((entry) => entry.day === normalizedDayNumber) || null;
}

function mapDailyPassRewardItemForClient(item) {
  const normalizedType = String(item?.type || "").trim();
  const qty = Math.max(1, Math.floor(Number(item?.qty || 1)));
  switch (normalizedType) {
    case "perriCofres":
      return { type: "perriCofres", qty, label: "Perricofre", icon: "./assets/perricofre1-cerrado.png" };
    case "perriCofresMinijuego":
      return { type: "perriCofresMinijuego", qty, label: "Perricofre de minijuego", icon: "./assets/perricofres-minijuego-cerrado.png" };
    case "duelo":
      return { type: "duelo", qty, label: "Ticket Duelo", icon: "./assets/duelo.png" };
    case "monedas":
      return { type: "monedas", qty, label: "Monedas", icon: "./assets/moneda.webp" };
    case "polvoGema":
      return { type: "polvoGema", qty, label: "Gemas", icon: "./assets/gemas-moneda.png" };
    case "perricita":
      return { type: "perricita", qty, label: "Perricita", icon: "./assets/perricita.png" };
    case "specialLogo":
      return { type: "specialLogo", qty, label: "Logo especial", icon: "./assets/logos-usuario/logo-perriweb1.png" };
    case "specialFrame":
      return { type: "specialFrame", qty, label: "Marco especial", icon: "./assets/marco-logo-2026.png" };
    default:
      return { type: normalizedType || "unknown", qty, label: normalizedType || "Premio", icon: "" };
  }
}

function inventoryToRow(nick, inventory) {
  const row = {
    nick,
    updated_at: nowIso()
  };

  INVENTORY_KEYS.forEach((key) => {
    row[toSnakeCase(key)] = toNumber(inventory[key]);
  });

  return row;
}

function defaultInventory() {
  return INVENTORY_KEYS.reduce((acc, key) => {
    acc[key] = 0;
    return acc;
  }, {});
}

function rowToInventory(row) {
  const inventory = defaultInventory();
  if (!row || typeof row !== "object") {
    return inventory;
  }

  INVENTORY_KEYS.forEach((key) => {
    inventory[key] = toNumber(row[toSnakeCase(key)]);
  });

  return inventory;
}

function getInventoryChestConfig(chestType) {
  const normalizedChestType = String(chestType || "").trim();
  if (!normalizedChestType) {
    return INVENTORY_CHEST_CONFIG.perriCofres;
  }
  return INVENTORY_CHEST_CONFIG[normalizedChestType] || null;
}

function getTrackedInventoryChestKeys() {
  return Object.keys(INVENTORY_CHEST_CONFIG);
}

function normalizePublicLogoId(logoId, knownLogoIds = FALLBACK_LOGO_ID_SET) {
  const normalizedLogoId = String(logoId || "").trim();
  if (!normalizedLogoId) {
    return "";
  }
  if (knownLogoIds instanceof Set) {
    return knownLogoIds.has(normalizedLogoId) ? normalizedLogoId : "";
  }
  if (Array.isArray(knownLogoIds)) {
    return knownLogoIds.includes(normalizedLogoId) ? normalizedLogoId : "";
  }
  return normalizedLogoId;
}

function normalizeOwnedLogoIds(logoIds, knownLogoIds = FALLBACK_LOGO_ID_SET) {
  const seen = new Set();
  const normalized = [];
  const values = Array.isArray(logoIds) ? logoIds : [];

  values.forEach((logoId) => {
    const normalizedLogoId = normalizePublicLogoId(logoId, knownLogoIds);
    if (!normalizedLogoId || seen.has(normalizedLogoId)) {
      return;
    }
    seen.add(normalizedLogoId);
    normalized.push(normalizedLogoId);
  });

  if (!seen.has(DEFAULT_LOGO_ID)) {
    normalized.unshift(DEFAULT_LOGO_ID);
  }

  return normalized;
}

function defaultProfile(nick) {
  return {
    nick,
    selectedLogoId: DEFAULT_LOGO_ID,
    ownedLogoIds: [DEFAULT_LOGO_ID],
    karma: "",
    achievements: [],
    selectedTitleId: ""
  };
}

function rowToProfile(nick, row, knownLogoIds = FALLBACK_LOGO_ID_SET) {
  const fallback = defaultProfile(nick);
  if (!row || typeof row !== "object") {
    return fallback;
  }

  const ownedLogoIds = normalizeOwnedLogoIds(Array.isArray(row.owned_logo_ids) ? row.owned_logo_ids : [], knownLogoIds);
  const selectedLogoId = normalizePublicLogoId(row.selected_logo_id, knownLogoIds) || ownedLogoIds[0] || DEFAULT_LOGO_ID;

  return {
    nick,
    selectedLogoId,
    ownedLogoIds,
    karma: String(row.karma || "").trim(),
    achievements: Array.isArray(row.achievements) ? row.achievements.map((entry) => String(entry || "").trim()).filter(Boolean) : [],
    selectedTitleId: String(row.selected_title_id || row.selectedTitleId || "").trim()
  };
}

function profileToRow(nick, profile, knownLogoIds = FALLBACK_LOGO_ID_SET) {
  const normalizedProfile = profile && typeof profile === "object" ? profile : defaultProfile(nick);
  const ownedLogoIds = normalizeOwnedLogoIds(normalizedProfile.ownedLogoIds || [], knownLogoIds);
  const selectedLogoId = normalizePublicLogoId(normalizedProfile.selectedLogoId, knownLogoIds) || ownedLogoIds[0] || DEFAULT_LOGO_ID;

  return {
    nick,
    selected_logo_id: selectedLogoId,
    owned_logo_ids: ownedLogoIds,
    karma: String(normalizedProfile.karma || "").trim(),
    achievements: Array.isArray(normalizedProfile.achievements) ? normalizedProfile.achievements.map((entry) => String(entry || "").trim()).filter(Boolean) : [],
    selected_title_id: String(normalizedProfile.selectedTitleId || "").trim(),
    updated_at: nowIso()
  };
}

function normalizeLogoCatalogEntry(row, index = 0) {
  const logoId = String(row?.logo_id || row?.id || "").trim();
  if (!logoId) {
    return null;
  }

  const name = String(row?.name || logoId).trim() || logoId;
  const src = String(row?.asset_path || row?.src || `./assets/logos-usuario/${logoId}.png`).trim() || `./assets/logos-usuario/${logoId}.png`;
  const enabled = row?.enabled !== false;
  if (!enabled) {
    return null;
  }

  const numericSortOrder = Number(row?.sort_order);
  const sortOrder = Number.isFinite(numericSortOrder) ? numericSortOrder : ((index + 1) * 10);
  const isDefault = Boolean(row?.is_default) || logoId === DEFAULT_LOGO_ID;

  return {
    id: logoId,
    name,
    src,
    sortOrder,
    isDefault
  };
}

async function ensureLogoCatalogSeed() {
  if (logoCatalogSeedAttempted) {
    return;
  }
  logoCatalogSeedAttempted = true;

  try {
    for (const logo of LOGO_CATALOG_SEED) {
      await upsertRow("shop_logo_catalog", {
        logo_id: logo.id,
        name: logo.name,
        asset_path: logo.src,
        sort_order: logo.sortOrder,
        enabled: true,
        is_default: Boolean(logo.isDefault),
        updated_at: nowIso()
      }, "logo_id", { returning: "minimal" });
    }
  } catch (error) {
    // Fallback silently when the table has not been migrated yet.
  }
}

async function listLogoCatalog() {
  const now = Date.now();
  if (logoCatalogCache.length && (now - logoCatalogCacheAt) < 30000) {
    return logoCatalogCache;
  }

  await ensureLogoCatalogSeed();

  let catalogRows = [];
  try {
    catalogRows = await fetchRows("shop_logo_catalog", {
      select: "logo_id,name,asset_path,sort_order,enabled,is_default",
      filters: {
        enabled: "eq.true"
      },
      orderBy: "sort_order.asc,logo_id.asc"
    });
  } catch (error) {
    catalogRows = [];
  }

  const normalizedCatalog = (catalogRows.length ? catalogRows : LOGO_CATALOG_SEED)
    .map((row, index) => normalizeLogoCatalogEntry(row, index))
    .filter(Boolean);

  const defaultEntry = normalizedCatalog.find((entry) => entry.isDefault) || normalizedCatalog.find((entry) => entry.id === DEFAULT_LOGO_ID) || normalizedCatalog[0] || {
    id: DEFAULT_LOGO_ID,
    name: "Pelusa",
    src: DEFAULT_LOGO_ASSET_PATH,
    sortOrder: 10,
    isDefault: true
  };

  if (!normalizedCatalog.some((entry) => entry.id === defaultEntry.id)) {
    normalizedCatalog.unshift(defaultEntry);
  }

  logoCatalogCache = normalizedCatalog.slice().sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) {
      return a.sortOrder - b.sortOrder;
    }
    return a.id.localeCompare(b.id, "es");
  });
  logoCatalogCacheAt = now;
  return logoCatalogCache;
}

function sha256(text) {
  return crypto.createHash("sha256").update(String(text || ""), "utf8").digest("hex");
}

function createSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}

async function supabaseRequest(pathname, options = {}) {
  const response = await require('./game-transport.cjs').fetch(`${SUPABASE_URL}/rest/v1/${pathname}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const text = await response.text();
  const body = text ? safeJsonParse(text) : null;
  if (!response.ok) {
    const detail = body && typeof body === "object" ? JSON.stringify(body) : text;
    throw new Error(`supabase_${response.status}_${detail.slice(0, 300)}`);
  }

  return body;
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
}

function buildFilterParams(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null) {
      return;
    }
    params.set(key, value);
  });
  return params;
}

async function fetchRows(tableName, { select = "*", filters = {}, orderBy = "", limit = 0 } = {}) {
  const params = buildFilterParams(filters);
  params.set("select", select);
  if (orderBy) {
    params.set("order", orderBy);
  }
  if (limit > 0) {
    params.set("limit", String(limit));
  }
  const rows = await supabaseRequest(`${tableName}?${params.toString()}`);
  return Array.isArray(rows) ? rows : [];
}

async function fetchRow(tableName, options) {
  const rows = await fetchRows(tableName, { ...options, limit: 1 });
  return rows[0] || null;
}

async function fetchNickRowCaseInsensitive(tableName, nick, options = {}) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return null;
  }

  const baseFilters = options.filters || {};
  const exactRow = await fetchRow(tableName, {
    ...options,
    filters: {
      ...baseFilters,
      nick: `eq.${normalizedNick}`
    }
  });
  if (exactRow) {
    return exactRow;
  }

  const normalizedKey = normalizeNickKey(normalizedNick);
  const candidateRows = await fetchRows(tableName, {
    ...options,
    filters: {
      ...baseFilters,
      nick: `ilike.${normalizedNick}`
    },
    limit: Math.max(Number(options.limit || 0), 50)
  });

  return candidateRows.find((row) => normalizeNickKey(row?.nick) === normalizedKey) || null;
}

async function insertRow(tableName, row, { returning = "representation" } = {}) {
  const params = new URLSearchParams();
  const prefer = returning === "minimal" ? "return=minimal" : "return=representation";
  return supabaseRequest(`${tableName}?${params.toString()}`, {
    method: "POST",
    headers: {
      Prefer: prefer
    },
    body: JSON.stringify(row)
  });
}

async function upsertRow(tableName, row, conflictColumn, { returning = "representation" } = {}) {
  const params = new URLSearchParams();
  if (conflictColumn) {
    params.set("on_conflict", conflictColumn);
  }
  const preferParts = ["resolution=merge-duplicates"];
  preferParts.push(returning === "minimal" ? "return=minimal" : "return=representation");
  return supabaseRequest(`${tableName}?${params.toString()}`, {
    method: "POST",
    headers: {
      Prefer: preferParts.join(",")
    },
    body: JSON.stringify(row)
  });
}

async function updateRows(tableName, patch, filters = {}, { returning = "representation" } = {}) {
  const params = buildFilterParams(filters);
  const prefer = returning === "minimal" ? "return=minimal" : "return=representation";
  return supabaseRequest(`${tableName}?${params.toString()}`, {
    method: "PATCH",
    headers: {
      Prefer: prefer
    },
    body: JSON.stringify(patch)
  });
}

async function deleteRows(tableName, filters = {}, { returning = "representation" } = {}) {
  const params = buildFilterParams(filters);
  const prefer = returning === "minimal" ? "return=minimal" : "return=representation";
  return supabaseRequest(`${tableName}?${params.toString()}`, {
    method: "DELETE",
    headers: {
      Prefer: prefer
    }
  });
}

async function ensurePlayer(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return null;
  }
  await upsertRow("shop_players", { nick: normalizedNick, active: true, updated_at: nowIso() }, "nick", { returning: "minimal" });
  return normalizedNick;
}

async function loadInventoryWithoutChestSync(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return defaultInventory();
  }

  const row = await fetchRow("shop_inventories", {
    filters: {
      nick: `eq.${normalizedNick}`
    }
  });

  if (!row) {
    const inventory = defaultInventory();
    await upsertRow("shop_inventories", inventoryToRow(normalizedNick, inventory), "nick", { returning: "minimal" });
    return inventory;
  }

  return rowToInventory(row);
}

async function persistInventoryRow(nick, inventory, notificationRewards = null) {
  const normalizedNick = await ensurePlayer(nick);
  const persist = () => upsertRow("shop_inventories", inventoryToRow(normalizedNick, inventory), "nick", { returning: "minimal" });
  if (notificationRewards) await require('./game-transport.cjs').withNotificationRewards(normalizedNick, notificationRewards, persist);
  else await persist();
  return rowToInventory(inventoryToRow(normalizedNick, inventory));
}

async function patchInventoryFields(nick, fields) {
  const normalizedNick = await ensurePlayer(nick);
  const patch = {
    updated_at: nowIso()
  };

  Object.entries(fields || {}).forEach(([key, value]) => {
    if (INVENTORY_KEYS.includes(key)) {
      patch[toSnakeCase(key)] = toNumber(value);
    }
  });

  const updatedRows = await updateRows("shop_inventories", patch, {
    nick: `eq.${normalizedNick}`
  }, { returning: "representation" });

  return Array.isArray(updatedRows) && updatedRows[0]
    ? rowToInventory(updatedRows[0])
    : getInventory(normalizedNick);
}

async function expireInventoryChestRows(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return false;
  }

  try {
    await updateRows("shop_inventory_chests", {
      status: INVENTORY_CHEST_STATUS.expired,
      updated_at: nowIso()
    }, {
      nick: `eq.${normalizedNick}`,
      status: `eq.${INVENTORY_CHEST_STATUS.available}`,
      expires_at: `lt.${nowIso()}`
    }, { returning: "minimal" });
    return true;
  } catch (error) {
    return false;
  }
}

async function countAvailableInventoryChests(nick) {
  const normalizedNick = normalizeNick(nick);
  const counts = {
    perriCofres: 0,
    perriCofresMinijuego: 0
  };
  if (!normalizedNick) {
    return counts;
  }

  try {
    await expireInventoryChestRows(normalizedNick);
    const rows = await fetchRows("shop_inventory_chests", {
      select: "chest_type",
      filters: {
        nick: `eq.${normalizedNick}`,
        status: `eq.${INVENTORY_CHEST_STATUS.available}`,
        expires_at: `gte.${nowIso()}`
      },
      orderBy: "expires_at.asc,obtained_at.asc,chest_id.asc",
      limit: 5000
    });
    rows.forEach((row) => {
      const config = getInventoryChestConfig(row?.chest_type);
      if (config) {
        counts[config.key] = toNumber(counts[config.key]) + 1;
      }
    });
    return counts;
  } catch (error) {
    return null;
  }
}

async function syncInventoryChestState(nick, inventory = null) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return {
      inventory: defaultInventory(),
      tracked: false
    };
  }

  const baseInventory = inventory ? rowToInventory(inventoryToRow(normalizedNick, inventory)) : await loadInventoryWithoutChestSync(normalizedNick);
  const chestCounts = await countAvailableInventoryChests(normalizedNick);
  if (!chestCounts) {
    return {
      inventory: baseInventory,
      tracked: false
    };
  }

  const syncedInventory = {
    ...baseInventory,
    perriCofres: toNumber(chestCounts.perriCofres),
    perriCofresMinijuego: toNumber(chestCounts.perriCofresMinijuego)
  };
  const needsResave = getTrackedInventoryChestKeys().some((key) => toNumber(baseInventory[key]) !== toNumber(syncedInventory[key]));
  if (needsResave) {
    await persistInventoryRow(normalizedNick, syncedInventory);
  }

  return {
    inventory: syncedInventory,
    tracked: true
  };
}

async function issueInventoryChestRows(nick, chestType, amount) {
  const normalizedNick = normalizeNick(nick);
  const config = getInventoryChestConfig(chestType);
  const normalizedAmount = Math.max(0, Math.floor(Number(amount) || 0));
  if (!normalizedNick || !config || normalizedAmount <= 0) {
    return false;
  }

  try {
    const obtainedAtIso = nowIso();
    const expiresAtIso = new Date(new Date(obtainedAtIso).getTime() + (config.lifetimeDays * 24 * 60 * 60 * 1000)).toISOString();
    for (let index = 0; index < normalizedAmount; index += 1) {
      await insertRow("shop_inventory_chests", {
        chest_id: crypto.randomUUID(),
        nick: normalizedNick,
        chest_type: config.key,
        status: INVENTORY_CHEST_STATUS.available,
        obtained_at: obtainedAtIso,
        expires_at: expiresAtIso,
        updated_at: obtainedAtIso
      }, { returning: "minimal" });
    }
    return true;
  } catch (error) {
    return false;
  }
}

async function revokeInventoryChestRows(nick, chestType, amount) {
  const normalizedNick = normalizeNick(nick);
  const config = getInventoryChestConfig(chestType);
  const normalizedAmount = Math.max(0, Math.floor(Number(amount) || 0));
  if (!normalizedNick || !config || normalizedAmount <= 0) {
    return false;
  }

  try {
    await expireInventoryChestRows(normalizedNick);
    const rows = await fetchRows("shop_inventory_chests", {
      select: "chest_id",
      filters: {
        nick: `eq.${normalizedNick}`,
        chest_type: `eq.${config.key}`,
        status: `eq.${INVENTORY_CHEST_STATUS.available}`,
        expires_at: `gte.${nowIso()}`
      },
      orderBy: "expires_at.asc,obtained_at.asc,chest_id.asc",
      limit: normalizedAmount
    });

    for (const row of rows) {
      await updateRows("shop_inventory_chests", {
        status: INVENTORY_CHEST_STATUS.revoked,
        updated_at: nowIso()
      }, {
        chest_id: `eq.${row.chest_id}`,
        status: `eq.${INVENTORY_CHEST_STATUS.available}`
      }, { returning: "minimal" });
    }
    return true;
  } catch (error) {
    return false;
  }
}

async function consumeNextInventoryChestRow(nick, chestType) {
  const normalizedNick = normalizeNick(nick);
  const config = getInventoryChestConfig(chestType);
  if (!normalizedNick || !config) {
    return {
      tracked: false,
      consumed: false
    };
  }

  try {
    await expireInventoryChestRows(normalizedNick);
    const nextRow = await fetchRow("shop_inventory_chests", {
      select: "chest_id",
      filters: {
        nick: `eq.${normalizedNick}`,
        chest_type: `eq.${config.key}`,
        status: `eq.${INVENTORY_CHEST_STATUS.available}`,
        expires_at: `gte.${nowIso()}`
      },
      orderBy: "expires_at.asc,obtained_at.asc,chest_id.asc"
    });
    if (!nextRow?.chest_id) {
      return {
        tracked: true,
        consumed: false
      };
    }

    const updatedRows = await updateRows("shop_inventory_chests", {
      status: INVENTORY_CHEST_STATUS.opened,
      opened_at: nowIso(),
      updated_at: nowIso()
    }, {
      chest_id: `eq.${nextRow.chest_id}`,
      status: `eq.${INVENTORY_CHEST_STATUS.available}`
    }, { returning: "representation" });

    return {
      tracked: true,
      consumed: Array.isArray(updatedRows) && updatedRows.length > 0
    };
  } catch (error) {
    return {
      tracked: false,
      consumed: false
    };
  }
}

async function getInventory(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return defaultInventory();
  }
  const inventory = await loadInventoryWithoutChestSync(normalizedNick);
  const syncResult = await syncInventoryChestState(normalizedNick, inventory);
  return syncResult.inventory;
}

async function saveInventory(nick, inventory, notificationRewards = null) {
  const normalizedNick = await ensurePlayer(nick);
  const targetInventory = rowToInventory(inventoryToRow(normalizedNick, inventory));
  const currentInventory = (await syncInventoryChestState(normalizedNick, await loadInventoryWithoutChestSync(normalizedNick))).inventory;

  let trackingWorked = false;
  for (const chestKey of getTrackedInventoryChestKeys()) {
    const delta = toNumber(targetInventory[chestKey]) - toNumber(currentInventory[chestKey]);
    if (delta > 0) {
      trackingWorked = await issueInventoryChestRows(normalizedNick, chestKey, delta) || trackingWorked;
    } else if (delta < 0) {
      trackingWorked = await revokeInventoryChestRows(normalizedNick, chestKey, Math.abs(delta)) || trackingWorked;
    }
  }

  if (trackingWorked) {
    const finalSync = await syncInventoryChestState(normalizedNick, {
      ...targetInventory,
      perriCofres: currentInventory.perriCofres,
      perriCofresMinijuego: currentInventory.perriCofresMinijuego
    });
    return persistInventoryRow(normalizedNick, finalSync.inventory, notificationRewards);
  }

  return persistInventoryRow(normalizedNick, targetInventory, notificationRewards);
}

async function getProfile(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return defaultProfile("");
  }
  const logoCatalog = await listLogoCatalog();
  const knownLogoIds = new Set(logoCatalog.map((entry) => entry.id));

  const row = await fetchRow("shop_profiles", {
    filters: {
      nick: `eq.${normalizedNick}`
    }
  });

  if (!row) {
    const profile = defaultProfile(normalizedNick);
    await upsertRow("shop_profiles", profileToRow(normalizedNick, profile, knownLogoIds), "nick", { returning: "minimal" });
    return profile;
  }

  const profile = rowToProfile(normalizedNick, row, knownLogoIds);
  const normalizedRow = profileToRow(normalizedNick, profile, knownLogoIds);
  const rowOwned = Array.isArray(row.owned_logo_ids) ? row.owned_logo_ids : [];
  const rowSelected = String(row.selected_logo_id || "").trim();
  const shouldResave = rowSelected !== normalizedRow.selected_logo_id || JSON.stringify(rowOwned) !== JSON.stringify(normalizedRow.owned_logo_ids);
  if (shouldResave) {
    await upsertRow("shop_profiles", normalizedRow, "nick", { returning: "minimal" });
  }
  return profile;
}

async function saveProfile(nick, profile) {
  const normalizedNick = await ensurePlayer(nick);
  const logoCatalog = await listLogoCatalog();
  const knownLogoIds = new Set(logoCatalog.map((entry) => entry.id));
  const normalizedProfile = rowToProfile(normalizedNick, profileToRow(normalizedNick, profile, knownLogoIds), knownLogoIds);
  await upsertRow("shop_profiles", profileToRow(normalizedNick, normalizedProfile, knownLogoIds), "nick", { returning: "minimal" });
  return normalizedProfile;
}

async function touchPublicUser(nick, inventory, profile) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return;
  }

  await upsertRow("shop_public_users", {
    nick: normalizedNick,
    pc: toNumber(inventory.pc),
    logo_id: normalizePublicLogoId(profile.selectedLogoId) || DEFAULT_LOGO_ID,
    karma: String(profile.karma || "").trim(),
    achievements: Array.isArray(profile.achievements) ? profile.achievements : [],
    selected_title_id: String(profile.selectedTitleId || "").trim(),
    updated_at: nowIso()
  }, "nick", { returning: "minimal" });
}

async function appendActivity(nick, game, result, details) {
  await insertRow("shop_activity", {
    nick: normalizeNick(nick),
    game: String(game || "").trim(),
    result: String(result || "").trim(),
    details: String(details || "").trim(),
    created_at: nowIso()
  }, { returning: "minimal" });
}

function normalizeChatMessageText(value) {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .trim();
}

function mapChatMessageRow(row) {
  if (!row || typeof row !== "object") {
    return null;
  }
  const id = String(row.id || "").trim();
  const nick = normalizeNick(row.nick);
  const message = normalizeChatMessageText(row.message);
  if (!id || !nick || !message) {
    return null;
  }
  const rawReactions = row.reactions && typeof row.reactions === "object" && !Array.isArray(row.reactions)
    ? row.reactions
    : {};
  const normalizedReactions = {};
  CHAT_REACTION_KEYS.forEach((reactionKey) => {
    const source = Array.isArray(rawReactions[reactionKey])
      ? rawReactions[reactionKey]
      : [];
    normalizedReactions[reactionKey] = source
      .map((entry) => normalizeNick(entry))
      .filter(Boolean);
  });
  if ((!normalizedReactions.like || !normalizedReactions.like.length) && Array.isArray(row.liked_by_nicks)) {
    normalizedReactions.like = row.liked_by_nicks.map((entry) => normalizeNick(entry)).filter(Boolean);
  }
  return {
    id,
    nick,
    logoId: normalizePublicLogoId(row.logo_id) || DEFAULT_LOGO_ID,
    message,
    reactions: normalizedReactions,
    replyToMessageId: String(row.reply_to_message_id || "").trim(),
    createdAt: String(row.created_at || "").trim()
  };
}

function mapChatMessageForClient(message, viewerNick = "") {
  const normalizedViewerNick = normalizeNick(viewerNick);
  const reactions = CHAT_REACTION_KEYS.map((reactionKey) => {
    const reactedBy = Array.isArray(message?.reactions?.[reactionKey]) ? message.reactions[reactionKey] : [];
    return {
      key: reactionKey,
      count: reactedBy.length,
      reactedByMe: Boolean(normalizedViewerNick && reactedBy.includes(normalizedViewerNick))
    };
  }).filter((entry) => entry.count > 0);
  return {
    id: String(message?.id || "").trim(),
    nick: normalizeNick(message?.nick),
    logoId: normalizePublicLogoId(message?.logoId) || DEFAULT_LOGO_ID,
    message: normalizeChatMessageText(message?.message),
    replyToMessageId: String(message?.replyToMessageId || "").trim(),
    createdAt: String(message?.createdAt || "").trim(),
    reactions
  };
}

async function listChatMessages(limit = CHAT_MESSAGE_LIST_LIMIT, viewerNick = "") {
  const normalizedLimit = Math.max(1, Math.min(CHAT_MESSAGE_LIST_LIMIT, Math.floor(Number(limit) || CHAT_MESSAGE_LIST_LIMIT)));
  const rows = await fetchRows("shop_chat_messages", {
    select: "id,nick,logo_id,message,liked_by_nicks,reactions,reply_to_message_id,created_at",
    orderBy: "created_at.desc",
    limit: normalizedLimit
  });
  return rows
    .map((row) => mapChatMessageRow(row))
    .filter(Boolean)
    .reverse()
    .map((entry) => mapChatMessageForClient(entry, viewerNick));
}

async function touchChatPresence(nick, active = true) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return;
  }
  if (!active) {
    await deleteRows("shop_chat_presence", {
      nick: `eq.${normalizedNick}`
    }, { returning: "minimal" });
    return;
  }

  await upsertRow("shop_chat_presence", {
    nick: normalizedNick,
    last_seen_at: nowIso(),
    updated_at: nowIso()
  }, "nick", { returning: "minimal" });
}

async function countActiveChatUsers() {
  const cutoffIso = new Date(Date.now() - CHAT_PRESENCE_TTL_MS).toISOString();
  const rows = await fetchRows("shop_chat_presence", {
    select: "nick",
    filters: {
      last_seen_at: `gte.${cutoffIso}`
    },
    limit: 500
  });
  return rows.length;
}

async function publicShopListChatMessages(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  await touchChatPresence(sessionResult.nick, true);

  return {
    ok: true,
    nick: sessionResult.nick,
    messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick),
    activeChatUsers: await countActiveChatUsers()
  };
}

async function publicShopSendChatMessage(sessionToken, message, replyToMessageId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  await touchChatPresence(sessionResult.nick, true);

  return withNickLock(sessionResult.nick, async () => {
    const text = normalizeChatMessageText(message);
    if (!text) {
      return {
        ok: false,
        error: "missing_chat_message",
        nick: sessionResult.nick,
        messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick)
      };
    }

    if (text.length > CHAT_MESSAGE_MAX_LENGTH) {
      return {
        ok: false,
        error: "chat_message_too_long",
        nick: sessionResult.nick,
        messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick)
      };
    }

    const normalizedReplyToMessageId = String(replyToMessageId || "").trim();
    if (normalizedReplyToMessageId) {
      const replyRow = await fetchRow("shop_chat_messages", {
        select: "id",
        filters: {
          id: `eq.${normalizedReplyToMessageId}`
        }
      });
      if (!replyRow) {
        return {
        ok: false,
        error: "invalid_chat_reply",
        nick: sessionResult.nick,
        messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick)
      };
    }
    }

    const latestOwnMessage = await fetchRow("shop_chat_messages", {
      select: "created_at",
      filters: {
        nick: `eq.${sessionResult.nick}`
      },
      orderBy: "created_at.desc"
    });
    const latestOwnMessageAt = new Date(String(latestOwnMessage?.created_at || 0)).getTime();
    if (latestOwnMessageAt && (Date.now() - latestOwnMessageAt) < CHAT_MESSAGE_COOLDOWN_MS) {
      return {
        ok: false,
        error: "chat_cooldown",
        retryAfterMs: Math.max(1000, CHAT_MESSAGE_COOLDOWN_MS - (Date.now() - latestOwnMessageAt)),
        nick: sessionResult.nick,
        messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick)
      };
    }

    const profile = await getProfile(sessionResult.nick);
    const insertedRows = await insertRow("shop_chat_messages", {
      nick: sessionResult.nick,
      logo_id: normalizePublicLogoId(profile.selectedLogoId) || DEFAULT_LOGO_ID,
      message: text,
      reply_to_message_id: normalizedReplyToMessageId || null,
      created_at: nowIso(),
      updated_at: nowIso()
    });
    const insertedMessage = Array.isArray(insertedRows) ? insertedRows[0] : insertedRows;
    const mappedMessage = mapChatMessageRow(insertedMessage);

    return {
      ok: true,
      nick: sessionResult.nick,
      message: mapChatMessageForClient(mappedMessage, sessionResult.nick),
      messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick),
      activeChatUsers: await countActiveChatUsers()
    };
  });
}

async function publicShopToggleChatLike(sessionToken, messageId) {
  return publicShopToggleChatReaction(sessionToken, messageId, "like");
}

async function publicShopToggleChatReaction(sessionToken, messageId, reactionKey) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  return withNickLock(sessionResult.nick, async () => {
    const normalizedMessageId = String(messageId || "").trim();
    const normalizedReactionKey = String(reactionKey || "").trim().toLowerCase();
    if (!normalizedMessageId) {
        return {
          ok: false,
          error: "missing_chat_message_id",
          nick: sessionResult.nick,
          messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick),
        activeChatUsers: await countActiveChatUsers()
      };
    }
    if (!CHAT_REACTION_KEYS.includes(normalizedReactionKey)) {
      return {
        ok: false,
        error: "invalid_chat_reaction",
        nick: sessionResult.nick,
        messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick),
        activeChatUsers: await countActiveChatUsers()
      };
    }

    await touchChatPresence(sessionResult.nick, true);

    const row = await fetchRow("shop_chat_messages", {
      select: "id,nick,logo_id,message,liked_by_nicks,reactions,reply_to_message_id,created_at",
      filters: {
        id: `eq.${normalizedMessageId}`
      }
    });
    const message = mapChatMessageRow(row);
    if (!message) {
      return {
        ok: false,
        error: "chat_message_not_found",
        nick: sessionResult.nick,
        messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick),
        activeChatUsers: await countActiveChatUsers()
      };
    }

    const nextReactions = {};
    CHAT_REACTION_KEYS.forEach((key) => {
      const source = Array.isArray(message.reactions?.[key]) ? message.reactions[key].slice() : [];
      nextReactions[key] = source.filter((entry) => entry !== sessionResult.nick);
    });
    const hadSameReaction = Array.isArray(message.reactions?.[normalizedReactionKey])
      ? message.reactions[normalizedReactionKey].includes(sessionResult.nick)
      : false;
    let reacted = false;
    if (!hadSameReaction) {
      nextReactions[normalizedReactionKey].push(sessionResult.nick);
      reacted = true;
    }

    await updateRows("shop_chat_messages", {
      liked_by_nicks: normalizedReactionKey === "like" ? nextReactions.like : (Array.isArray(message.reactions?.like) ? message.reactions.like : []),
      reactions: nextReactions,
      updated_at: nowIso()
    }, {
      id: `eq.${normalizedMessageId}`
    }, { returning: "minimal" });

    return {
      ok: true,
      nick: sessionResult.nick,
      reacted,
      reactionKey: normalizedReactionKey,
      messageId: normalizedMessageId,
      messages: await listChatMessages(CHAT_MESSAGE_LIST_LIMIT, sessionResult.nick),
      activeChatUsers: await countActiveChatUsers()
    };
  });
}

async function publicShopLeaveChat(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  await touchChatPresence(sessionResult.nick, false);
  return {
    ok: true,
    nick: sessionResult.nick
  };
}

function normalizeDailyPassClaimedDays(value) {
  return Math.max(0, Math.min(DAILY_PASS_REWARDS.length, Math.floor(Number(value) || 0)));
}

function buildDailyPassState(row) {
  const todayKey = getAppDayKey();
  const claimedDays = normalizeDailyPassClaimedDays(row?.daily_pass_claimed_days);
  const lastClaimedDay = String(row?.daily_pass_last_claim_day || "").trim();
  const active = todayKey >= DAILY_PASS_START_DAY && todayKey <= DAILY_PASS_END_DAY;
  const expired = todayKey > DAILY_PASS_END_DAY;
  const notStarted = todayKey < DAILY_PASS_START_DAY;
  const completed = claimedDays >= DAILY_PASS_REWARDS.length;
  const canClaimToday = active && !completed && lastClaimedDay !== todayKey;
  const currentRewardDay = canClaimToday ? (claimedDays + 1) : 0;
  return {
    startDay: DAILY_PASS_START_DAY,
    endDay: DAILY_PASS_END_DAY,
    todayKey,
    claimedDays,
    lastClaimedDay,
    completed,
    active,
    expired,
    notStarted,
    canClaimToday,
    currentRewardDay,
    rewards: DAILY_PASS_REWARDS.map((entry) => ({
      day: entry.day,
      items: entry.items.map(mapDailyPassRewardItemForClient)
    }))
  };
}

async function getDailyPassState(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return buildDailyPassState(null);
  }
  const accessRow = await fetchRow("shop_access", {
    filters: {
      nick: `eq.${normalizedNick}`
    }
  });
  return buildDailyPassState(accessRow);
}

function buildDailyPassInventoryDelta(items = []) {
  return (Array.isArray(items) ? items : []).reduce((delta, item) => {
    const normalizedType = String(item?.type || "").trim();
    const qty = Math.max(1, Math.floor(Number(item?.qty || 1)));
    if (["perriCofres", "perriCofresMinijuego", "duelo", "monedas", "polvoGema", "perricita"].includes(normalizedType)) {
      return mergeInventoryDelta(delta, { [normalizedType]: qty });
    }
    return delta;
  }, {});
}

function applyDailyPassProfileRewards(profile, items = []) {
  const nextProfile = profile && typeof profile === "object" ? { ...profile } : defaultProfile("");
  const achievements = new Set(Array.isArray(nextProfile.achievements) ? nextProfile.achievements.map((entry) => String(entry || "").trim()).filter(Boolean) : []);
  const ownedLogoIds = new Set(Array.isArray(nextProfile.ownedLogoIds) ? nextProfile.ownedLogoIds.map((entry) => String(entry || "").trim()).filter(Boolean) : []);
  (Array.isArray(items) ? items : []).forEach((item) => {
    const normalizedType = String(item?.type || "").trim();
    if (normalizedType === "specialLogo") {
      achievements.add("Logo especial del pase diario");
      ownedLogoIds.add("logo-perriweb1");
    }
    if (normalizedType === "specialFrame") {
      achievements.add("Marco especial del pase diario");
    }
  });
  nextProfile.achievements = Array.from(achievements);
  nextProfile.ownedLogoIds = Array.from(ownedLogoIds);
  return nextProfile;
}

function formatDailyPassRewardSummary(items = []) {
  return (Array.isArray(items) ? items : [])
    .map((item) => {
      const mapped = mapDailyPassRewardItemForClient(item);
      return `${mapped.qty} ${mapped.label}`;
    })
    .join(" + ");
}

function normalizeFreePlayDay(value) {
  return String(value || "").trim();
}

function mapDailyFreePlayState(row) {
  const todayKey = getAppDayKey();
  const cardsDay = normalizeFreePlayDay(row?.free_cards_day);
  return {
    todayKey,
    cardsAvailable: cardsDay !== todayKey,
    cardsLastUsedDay: cardsDay
  };
}

async function getDailyFreePlayState(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return mapDailyFreePlayState(null);
  }

  const accessRow = await fetchRow("shop_access", {
    filters: {
      nick: `eq.${normalizedNick}`
    }
  });
  return mapDailyFreePlayState(accessRow);
}

async function consumeDailyFreePlay(nick, gameKey) {
  const normalizedNick = normalizeNick(nick);
  const normalizedGameKey = String(gameKey || "").trim();
  const todayKey = getAppDayKey();
  const patch = normalizedGameKey === "cards"
    ? { free_cards_day: todayKey, updated_at: nowIso() }
    : null;
  if (!normalizedNick || !patch) {
    return {
      consumed: false,
      state: mapDailyFreePlayState(null)
    };
  }

  await updateRows("shop_access", patch, {
    nick: `eq.${normalizedNick}`
  }, { returning: "minimal" });

  return {
    consumed: true,
    state: await getDailyFreePlayState(normalizedNick)
  };
}

function mapNotificationRow(row) {
  if (!row || typeof row !== "object") {
    return null;
  }

  return {
    id: String(row.id || "").trim(),
    kind: String(row.kind || "").trim(),
    title: String(row.title || "").trim(),
    message: String(row.message || "").trim(),
    actionUrl: String(row.action_url || "").trim(),
    payload: row.payload && typeof row.payload === "object" && !Array.isArray(row.payload) ? row.payload : {},
    readAt: String(row.read_at || "").trim(),
    createdAt: String(row.created_at || "").trim()
  };
}

async function appendNotification(nick, kind, title, message, payload = {}, actionUrl = "") {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return;
  }

  await insertRow("shop_notifications", {
    nick: normalizedNick,
    kind: String(kind || "").trim(),
    title: String(title || "").trim(),
    message: String(message || "").trim(),
    action_url: String(actionUrl || "").trim(),
    payload: payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {},
    created_at: nowIso(),
    updated_at: nowIso()
  }, { returning: "minimal" });
}

async function listNotificationsForNick(nick, limit = 20) {
  const rows = await fetchRows("shop_notifications", {
    select: "id,kind,title,message,action_url,payload,read_at,created_at",
    filters: {
      nick: `eq.${normalizeNick(nick)}`
    },
    orderBy: "created_at.desc",
    limit: Math.max(1, Math.min(50, Math.floor(Number(limit || 20))))
  });

  return rows.map(mapNotificationRow).filter(Boolean);
}

async function countUnreadNotificationsForNick(nick) {
  const rows = await fetchRows("shop_notifications", {
    select: "id",
    filters: {
      nick: `eq.${normalizeNick(nick)}`,
      read_at: "is.null"
    },
    limit: 200
  });

  return rows.length;
}

async function markNotificationRead(nick, notificationId) {
  const normalizedNick = normalizeNick(nick);
  const normalizedNotificationId = String(notificationId || "").trim();
  if (!normalizedNick || !normalizedNotificationId) {
    return false;
  }

  await updateRows("shop_notifications", {
    read_at: nowIso(),
    updated_at: nowIso()
  }, {
    nick: `eq.${normalizedNick}`,
    id: `eq.${normalizedNotificationId}`,
    read_at: "is.null"
  }, { returning: "minimal" });

  return true;
}

async function markAllNotificationsRead(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return false;
  }

  await updateRows("shop_notifications", {
    read_at: nowIso(),
    updated_at: nowIso()
  }, {
    nick: `eq.${normalizedNick}`,
    read_at: "is.null"
  }, { returning: "minimal" });

  return true;
}

async function listActivityForNick(nick, limit = 30) {
  const rows = await fetchRows("shop_activity", {
    select: "game,result,details,created_at",
    filters: {
      nick: `eq.${normalizeNick(nick)}`
    },
    orderBy: "created_at.desc",
    limit: Math.max(1, Math.min(100, Math.floor(Number(limit || 30))))
  });

  return rows.map((row) => ({
    game: String(row.game || "").trim(),
    result: String(row.result || "").trim(),
    details: String(row.details || "").trim(),
    createdAt: String(row.created_at || "").trim()
  }));
}

async function buildAchievementSystem(nick, inventory, profile) {
  const normalizedNick = normalizeNick(nick);
  const [rows, rpgCombatState] = await Promise.all([
    fetchRows("shop_activity", {
      select: "game,result,details",
      filters: { nick: `eq.${normalizedNick}` },
      orderBy: "created_at.desc",
      limit: 1000
    }),
    fetchRow("shop_rpg_combat_state", {
      select: "enemy_hp",
      filters: { nick: `eq.${normalizedNick}` }
    })
  ]);
  const normalizedRows = rows.map((row) => ({
    game: String(row.game || "").trim().toLowerCase(),
    result: String(row.result || "").trim().toLowerCase(),
    details: String(row.details || "").trim().toLowerCase()
  }));
  const metrics = {
    activities: normalizedRows.length,
    pc: toNumber(inventory.pc),
    dust: toNumber(inventory.polvoGema),
    purchases: normalizedRows.filter((row) => row.game === "tienda" && row.result.includes("compra")).length,
    chests: normalizedRows.filter((row) => row.game.includes("cofre") || row.game.includes("chest")).length,
    duelWins: normalizedRows.filter((row) => row.game.includes("duelo") && (row.result.includes("victoria") || row.result.includes("ganador") || row.details.includes("victoria"))).length,
    logos: Array.isArray(profile.ownedLogoIds) ? profile.ownedLogoIds.length : 0,
    legendaryGear: toNumber(inventory.espadaLegendaria) + toNumber(inventory.escudoLegendario) > 0 ? 1 : 0,
    rpgBossWins: normalizedRows.some((row) => row.game === "perrirpg" && row.result.includes("rey cangrosio iv derrotado")) || (rpgCombatState && Number(rpgCombatState.enemy_hp) <= 0) ? 1 : 0
  };
  const storedAchievements = Array.isArray(profile.achievements) ? profile.achievements.map((entry) => String(entry || "").trim()).filter(Boolean) : [];
  const unlockedIds = new Set(storedAchievements.filter((entry) => ACHIEVEMENT_ID_SET.has(entry)));
  const newlyUnlockedIds = [];
  ACHIEVEMENT_CATALOG.forEach((achievement) => {
    if (toNumber(metrics[achievement.metric]) >= achievement.target && !unlockedIds.has(achievement.id)) {
      unlockedIds.add(achievement.id);
      newlyUnlockedIds.push(achievement.id);
    }
  });
  const selectedTitleId = unlockedIds.has(String(profile.selectedTitleId || "")) ? String(profile.selectedTitleId || "") : "";
  const legacyAchievements = storedAchievements.filter((entry) => !ACHIEVEMENT_ID_SET.has(entry));
  const nextProfile = {
    ...profile,
    achievements: [...legacyAchievements, ...ACHIEVEMENT_CATALOG.map((entry) => entry.id).filter((id) => unlockedIds.has(id))],
    selectedTitleId
  };
  return {
    profile: nextProfile,
    changed: JSON.stringify(nextProfile.achievements) !== JSON.stringify(storedAchievements) || selectedTitleId !== String(profile.selectedTitleId || ""),
    achievementSystem: {
      catalog: ACHIEVEMENT_CATALOG.map(({ metric, ...entry }) => ({
        ...entry,
        progress: unlockedIds.has(entry.id) ? entry.target : Math.min(entry.target, toNumber(metrics[metric])),
        unlocked: unlockedIds.has(entry.id)
      })),
      unlockedIds: Array.from(unlockedIds),
      selectedTitleId,
      newlyUnlockedIds
    }
  };
}

async function syncAchievementSystem(nick, inventory, profile) {
  const result = await buildAchievementSystem(nick, inventory, profile);
  if (result.changed) {
    result.profile = await saveProfile(nick, result.profile);
  }
  return result;
}

async function getMenuRanking() {
  const rows = await fetchRows("shop_inventories", {
    select: "nick,pc",
    orderBy: "pc.desc,nick.asc",
    limit: 10
  });

  return rows
    .map((row) => ({
      nick: normalizeNick(row.nick),
      pc: toNumber(row.pc)
    }))
    .filter((entry) => entry.nick);
}

async function countAvailableRandomKeys() {
  const rows = await fetchRows("shop_random_key_pool", {
    select: "id",
    filters: {
      status: `eq.${RANDOM_KEY_CONFIG.availableStatus}`
    }
  });
  return rows.length;
}

async function listRandomKeyClaimsForNick(nick) {
  const rows = await fetchRows("shop_random_key_claims", {
    select: "claimed_at,game,key",
    filters: {
      nick: `eq.${normalizeNick(nick)}`
    },
    orderBy: "claimed_at.desc"
  });

  return rows.map((row) => ({
    claimedAt: String(row.claimed_at || ""),
    game: String(row.game || "").trim(),
    key: String(row.key || "").trim()
  }));
}

async function listActiveRandomKeyTicketsForNick(nick) {
  const rows = await fetchRows("shop_random_key_tickets", {
    select: "obtained_at,expires_at",
    filters: {
      nick: `eq.${normalizeNick(nick)}`,
      status: `eq.${RANDOM_KEY_CONFIG.ticketActiveStatus}`
    },
    orderBy: "obtained_at.asc"
  });

  return rows.map((row) => ({
    obtainedAt: String(row.obtained_at || ""),
    expiresAt: String(row.expires_at || "")
  }));
}

async function appendRandomKeyTicket(nick, obtainedAtIso) {
  await insertRow("shop_random_key_tickets", {
    id: crypto.randomUUID(),
    nick: normalizeNick(nick),
    status: RANDOM_KEY_CONFIG.ticketActiveStatus,
    obtained_at: obtainedAtIso,
    expires_at: new Date(new Date(obtainedAtIso).getTime() + (RANDOM_KEY_CONFIG.ticketLifetimeDays * 24 * 60 * 60 * 1000)).toISOString(),
    updated_at: nowIso()
  }, { returning: "minimal" });

}

async function syncRandomKeyState(nick, inventory) {
  const normalizedNick = normalizeNick(nick);
  const now = nowIso();
  const expiredRows = await fetchRows("shop_random_key_tickets", {
    select: "id",
    filters: {
      nick: `eq.${normalizedNick}`,
      status: `eq.${RANDOM_KEY_CONFIG.ticketActiveStatus}`,
      expires_at: `lt.${now}`
    }
  });

  if (expiredRows.length) {
    await Promise.all(expiredRows.map((row) => updateRows("shop_random_key_tickets", {
      status: RANDOM_KEY_CONFIG.ticketExpiredStatus,
      updated_at: nowIso()
    }, {
      id: `eq.${row.id}`
    }, { returning: "minimal" })));
  }

  const activeTickets = await listActiveRandomKeyTicketsForNick(normalizedNick);
  const nextInventory = { ...inventory, randomKey: activeTickets.length };
  if (toNumber(inventory.randomKey) !== activeTickets.length) {
    await saveInventory(normalizedNick, nextInventory);
  }

  return {
    inventory: nextInventory,
    randomKeyTickets: activeTickets
  };
}

async function createSession(nick) {
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await insertRow("shop_sessions", {
    token,
    nick: normalizeNick(nick),
    expires_at: expiresAt,
    created_at: nowIso(),
    updated_at: nowIso()
  }, { returning: "minimal" });
  return token;
}

async function deleteSession(token) {
  await deleteRows("shop_sessions", { token: `eq.${String(token || "").trim()}` }, { returning: "minimal" });
}

async function requireSession(sessionToken) {
  const token = String(sessionToken || "").trim();
  if (!token) {
    return { ok: false, error: "missing_session" };
  }

  const sessionRow = await fetchRow("shop_sessions", {
    filters: {
      token: `eq.${token}`
    }
  });

  if (!sessionRow) {
    return { ok: false, error: "session_expired" };
  }

  if (new Date(String(sessionRow.expires_at || 0)).getTime() <= Date.now()) {
    await deleteSession(token);
    return { ok: false, error: "session_expired" };
  }

  const accessRow = await fetchRow("shop_access", {
    filters: {
      nick: `eq.${normalizeNick(sessionRow.nick)}`
    }
  });

  if (!accessRow) {
    return { ok: false, error: "access_not_configured" };
  }

  if (accessRow.active === false) {
    return { ok: false, error: "access_disabled" };
  }

  await updateRows("shop_sessions", {
    expires_at: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
    updated_at: nowIso()
  }, {
    token: `eq.${token}`
  }, { returning: "minimal" });

  return {
    ok: true,
    token,
    nick: normalizeNick(sessionRow.nick)
  };
}

function getLoginAttemptState(nick) {
  const key = normalizeNickKey(nick);
  if (!key) {
    return { blocked: false, retryAfterSec: 0 };
  }

  const state = loginStateByNick.get(key);
  if (!state) {
    return { blocked: false, retryAfterSec: 0 };
  }

  const now = Date.now();
  if (state.blockedUntil && state.blockedUntil > now) {
    return {
      blocked: true,
      retryAfterSec: Math.max(1, Math.ceil((state.blockedUntil - now) / 1000))
    };
  }

  if (state.windowEndsAt && state.windowEndsAt <= now) {
    loginStateByNick.delete(key);
  } else if (state.blockedUntil && state.blockedUntil <= now) {
    loginStateByNick.set(key, {
      count: 0,
      windowEndsAt: 0,
      blockedUntil: 0
    });
  }

  return { blocked: false, retryAfterSec: 0 };
}

function registerFailedLogin(nick) {
  const key = normalizeNickKey(nick);
  if (!key) {
    return { blocked: false, retryAfterSec: 0 };
  }

  const now = Date.now();
  const state = loginStateByNick.get(key) || { count: 0, windowEndsAt: 0, blockedUntil: 0 };
  if (!state.windowEndsAt || state.windowEndsAt <= now) {
    state.count = 0;
    state.windowEndsAt = now + (15 * 60 * 1000);
  }
  state.count += 1;

  if (state.count >= 8) {
    state.blockedUntil = now + (30 * 60 * 1000);
    state.count = 0;
    loginStateByNick.set(key, state);
    return {
      blocked: true,
      retryAfterSec: 30 * 60
    };
  }

  loginStateByNick.set(key, state);
  return { blocked: false, retryAfterSec: 0 };
}

function clearFailedLogins(nick) {
  loginStateByNick.delete(normalizeNickKey(nick));
}

async function withNickLock(nick, worker) {
  const key = normalizeNickKey(nick);
  const previous = nickLocks.get(key) || Promise.resolve();

  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });

  const queued = previous.finally(() => current);
  nickLocks.set(key, queued);
  await previous;

  try {
    return await worker();
  } finally {
    release();
    if (nickLocks.get(key) === queued) {
      nickLocks.delete(key);
    }
  }
}

async function getStoredOperation(operationId) {
  const row = await fetchRow("shop_operations", {
    filters: {
      operation_id: `eq.${String(operationId || "").trim()}`
    }
  });
  return row && row.response ? row.response : null;
}

async function storeOperation(operationId, action, nick, response) {
  await upsertRow("shop_operations", {
    operation_id: String(operationId || "").trim(),
    action: String(action || "").trim(),
    nick: normalizeNick(nick),
    response,
    created_at: nowIso()
  }, "operation_id", { returning: "minimal" });
}

async function runIdempotentOperation(operationId, action, nick, worker) {
  const normalizedOperationId = String(operationId || "").trim();
  if (!normalizedOperationId) {
    return worker();
  }

  const stored = await getStoredOperation(normalizedOperationId);
  if (stored) {
    return stored;
  }

  const freshResponse = await worker();
  await storeOperation(normalizedOperationId, action, nick, freshResponse);
  return freshResponse;
}

function pickWeightedEntry(pool) {
  const entries = Array.isArray(pool) ? pool : [];
  if (!entries.length) {
    return null;
  }

  const totalWeight = entries.reduce((sum, entry) => sum + Math.max(0, Number(entry.weight || 0)), 0);
  if (totalWeight <= 0) {
    return entries[0];
  }

  let roll = Math.random() * totalWeight;
  for (const entry of entries) {
    roll -= Math.max(0, Number(entry.weight || 0));
    if (roll <= 0) {
      return entry;
    }
  }

  return entries[entries.length - 1];
}

function rollChestReward() {
  const chest = pickWeightedEntry(CHEST_REWARD_CONFIG);
  const reward = chest ? pickWeightedEntry(chest.rewards || []) : null;
  return { chest, reward };
}

function mergeInventoryDelta(baseDelta, extraDelta) {
  const merged = {};
  INVENTORY_KEYS.forEach((key) => {
    const baseValue = Number((baseDelta && baseDelta[key]) || 0);
    const extraValue = Number((extraDelta && extraDelta[key]) || 0);
    const totalValue = baseValue + extraValue;
    if (totalValue !== 0) {
      merged[key] = totalValue;
    }
  });
  return merged;
}

function applyInventoryDelta(inventory, delta) {
  const nextInventory = { ...defaultInventory(), ...inventory };
  INVENTORY_KEYS.forEach((key) => {
    nextInventory[key] = Math.max(0, toNumber(nextInventory[key]) + Number((delta && delta[key]) || 0));
  });
  return nextInventory;
}

function buildCardRewardDelta(reward) {
  const normalizedReward = String(reward || "").trim();
  if (!normalizedReward) {
    return null;
  }

  if (normalizedReward === "+2 Monedas") {
    return { monedas: 2 };
  }
  if (normalizedReward === "+3 Monedas") {
    return { monedas: 3 };
  }
  if (normalizedReward === "+1 Perricofre de minijuego") {
    return { perriCofresMinijuego: 1 };
  }
  if (normalizedReward === "Duelo") {
    return { duelo: 1 };
  }

  return null;
}

function buildRuletaRewardDelta(reward) {
  const normalizedReward = String(reward || "").trim();
  if (!normalizedReward) {
    return null;
  }

  if (normalizedReward === "+1 Perricofre" || normalizedReward === "1 Perricofre") {
    return { perriCofres: 1 };
  }
  if (normalizedReward === "+1 Bolsa de Gemas" || normalizedReward === "1 Bolsa de Gemas") {
    return { bolsaGemas: 1 };
  }
  if (normalizedReward === "+1 Bolsa Especial" || normalizedReward === "1 Bolsa Especial") {
    return { bolsaEspecial: 1 };
  }
  if (normalizedReward === "Sub canal" || normalizedReward === "+1 Sub" || normalizedReward === "1 Sub") {
    return {};
  }
  if (normalizedReward === "1 Moneda") {
    return { monedas: 1 };
  }
  const coinMatch = normalizedReward.match(/^\+(\d+)\s+Monedas?$/i);
  if (coinMatch) {
    return { monedas: Number(coinMatch[1] || 0) };
  }

  return null;
}

function getChestRewardEntryByLabel(rewardLabel) {
  const normalizedRewardLabel = String(rewardLabel || "").trim();
  if (!normalizedRewardLabel) {
    return null;
  }

  for (const chest of CHEST_REWARD_CONFIG) {
    const rewards = Array.isArray(chest.rewards) ? chest.rewards : [];
    const reward = rewards.find((entry) => String(entry.label || "").trim() === normalizedRewardLabel);
    if (reward) {
      return { chest, reward };
    }
  }

  return null;
}

function createPerriChestToken() {
  return crypto.randomBytes(24).toString("hex");
}

function createAccountActivationToken() {
  return crypto.randomBytes(24).toString("hex");
}

function randomInt(min, max) {
  const normalizedMin = Math.min(Number(min || 0), Number(max || 0));
  const normalizedMax = Math.max(Number(min || 0), Number(max || 0));
  return Math.floor(Math.random() * ((normalizedMax - normalizedMin) + 1)) + normalizedMin;
}

function formatRewardLabel(quantity, singularLabel, pluralLabel = `${singularLabel}s`) {
  return `${quantity} ${quantity === 1 ? singularLabel : pluralLabel}`;
}

function buildInventoryReward(kind, quantity) {
  const normalizedQuantity = Math.max(0, toNumber(quantity));
  if (!normalizedQuantity) {
    return null;
  }

  if (kind === "monedas") {
    return {
      kind,
      label: formatRewardLabel(normalizedQuantity, "Moneda"),
      quantity: normalizedQuantity,
      inventoryDelta: { monedas: normalizedQuantity }
    };
  }

  if (kind === "pc") {
    return {
      kind,
      label: `${normalizedQuantity} PC`,
      quantity: normalizedQuantity,
      inventoryDelta: { pc: normalizedQuantity }
    };
  }

  if (kind === "polvoGema") {
    return {
      kind,
      label: `${normalizedQuantity} Gemas`,
      quantity: normalizedQuantity,
      inventoryDelta: { polvoGema: normalizedQuantity }
    };
  }

  if (kind === "llaves") {
    return {
      kind,
      label: formatRewardLabel(normalizedQuantity, "Llave"),
      quantity: normalizedQuantity,
      inventoryDelta: { llaves: normalizedQuantity }
    };
  }

  if (kind === "fragmentoKey") {
    return {
      kind,
      label: formatRewardLabel(normalizedQuantity, "Fragmento de Key"),
      quantity: normalizedQuantity,
      inventoryDelta: { fragmentoKey: normalizedQuantity }
    };
  }

  if (kind === "perricita") {
    return {
      kind,
      label: formatRewardLabel(normalizedQuantity, "Perricita"),
      quantity: normalizedQuantity,
      inventoryDelta: { perricita: normalizedQuantity }
    };
  }

  const containerItem = REWARD_CONTAINER_ITEMS[kind];
  if (containerItem) {
    return {
      kind,
      label: formatRewardLabel(normalizedQuantity, containerItem.label),
      quantity: normalizedQuantity,
      image: containerItem.image,
      inventoryDelta: { [kind]: normalizedQuantity }
    };
  }

  const specialItem = (kind === "revivirPet" ? PERRIPET_REVIVE_REWARD : SPECIAL_REWARD_ITEMS.find((entry) => entry.key === kind));
  if (specialItem) {
    return {
      kind,
      label: formatRewardLabel(normalizedQuantity, specialItem.label),
      quantity: normalizedQuantity,
      image: specialItem.image,
      inventoryDelta: { [kind]: normalizedQuantity }
    };
  }

  return null;
}

function buildRandomSpecialItemReward(includeRevive = false) {
  const pool = includeRevive ? [...SPECIAL_REWARD_ITEMS, PERRIPET_REVIVE_REWARD] : SPECIAL_REWARD_ITEMS;
  const selectedItem = pool[randomInt(0, pool.length - 1)] || pool[0];
  return selectedItem ? buildInventoryReward(selectedItem.key, 1) : null;
}

function listUnknownLogos(profile, logoCatalog) {
  const ownedLogoIds = new Set(Array.isArray(profile?.ownedLogoIds) ? profile.ownedLogoIds : []);
  return (Array.isArray(logoCatalog) ? logoCatalog : []).filter((logo) => logo && logo.id && !['logo-perriweb1','logo-perrisushi-adm'].includes(logo.id) && !ownedLogoIds.has(logo.id));
}

function buildPerriChestGuaranteedRewards() {
  const coinRoll = pickWeightedEntry(PERRI_CHEST_GUARANTEED_REWARDS.monedas);
  const mainRoll = pickWeightedEntry([
    { kind: "bolsaGemas", weight: 45 },
    { kind: "bolsaChatarra", weight: 25 },
    { kind: "cajitaArmas", weight: 10 },
    { kind: "specialRandom", weight: 20 }
  ]);
  const mainReward = mainRoll?.kind === "specialRandom"
    ? buildRandomSpecialItemReward()
    : buildInventoryReward(mainRoll?.kind || "bolsaGemas", 1);

  return [
    buildInventoryReward("monedas", coinRoll?.quantity || 1),
    mainReward
  ].filter(Boolean);
}

function buildPerriChestExtraReward(profile, logoCatalog) {
  const unknownLogos = listUnknownLogos(profile, logoCatalog);
  const extraRoll = Math.random() * 100;
  if (extraRoll < PERRI_CHEST_LOGO_CHANCE && unknownLogos.length > 0) {
    const selectedLogo = unknownLogos[randomInt(0, unknownLogos.length - 1)] || null;
    if (!selectedLogo) {
      return null;
    }

    return {
      kind: "logo",
      label: `Perrilogo: ${selectedLogo.name}`,
      quantity: 1,
      logoId: selectedLogo.id,
      logoName: selectedLogo.name,
      assetPath: selectedLogo.src
    };
  }

  return null;
}

function buildPerriChestRewards(profile, logoCatalog) {
  const guaranteedRewards = buildPerriChestGuaranteedRewards();
  const extraReward = buildPerriChestExtraReward(profile, logoCatalog);
  const rewards = extraReward ? guaranteedRewards.concat(extraReward) : guaranteedRewards.slice();

  return {
    guaranteedRewards,
    extraReward,
    rewards
  };
}

function buildMinigameChestRewards() {
  const mainRoll = pickWeightedEntry([
    { kind: "bolsaGemas", weight: 60 },
    { kind: "bolsaChatarra", weight: 30 },
    { kind: "specialRandom", weight: 10 }
  ]);
  const mainReward = mainRoll?.kind === "specialRandom"
    ? buildRandomSpecialItemReward()
    : buildInventoryReward(mainRoll?.kind || "bolsaGemas", 1);
  const rewards = [
    buildInventoryReward("perricita", 1),
    buildInventoryReward("cajitaArmas", 1),
    mainReward
  ].filter(Boolean);

  return {
    guaranteedRewards: rewards.slice(),
    extraReward: null,
    rewards
  };
}

function getPerriChestInventoryDelta(rewardBundle) {
  return (Array.isArray(rewardBundle?.rewards) ? rewardBundle.rewards : []).reduce((acc, reward) => (
    mergeInventoryDelta(acc, reward && reward.inventoryDelta ? reward.inventoryDelta : {})
  ), {});
}

function applyPerriChestProfileRewards(profile, rewardBundle, knownLogoIds = FALLBACK_LOGO_ID_SET) {
  const nextProfile = profile && typeof profile === "object" ? { ...profile } : defaultProfile("");
  const rewards = Array.isArray(rewardBundle?.rewards) ? rewardBundle.rewards : [];
  const ownedLogoIds = normalizeOwnedLogoIds(nextProfile.ownedLogoIds || [], knownLogoIds);
  const ownedSet = new Set(ownedLogoIds);

  rewards.forEach((reward) => {
    const logoId = String(reward?.logoId || "").trim();
    if (!logoId || ownedSet.has(logoId)) {
      return;
    }
    ownedSet.add(logoId);
    ownedLogoIds.push(logoId);
  });

  nextProfile.ownedLogoIds = normalizeOwnedLogoIds(ownedLogoIds, knownLogoIds);
  nextProfile.selectedLogoId = normalizePublicLogoId(nextProfile.selectedLogoId, knownLogoIds) || nextProfile.ownedLogoIds[0] || DEFAULT_LOGO_ID;
  return nextProfile;
}

function formatPerriChestSummary(rewardBundle) {
  const rewards = Array.isArray(rewardBundle?.rewards) ? rewardBundle.rewards : [];
  return rewards.map((reward) => String(reward?.label || "").trim()).filter(Boolean).join(" | ");
}

function getEquippedAttackWeaponKey(inventory) {
  const source = inventory && typeof inventory === "object" ? inventory : {};
  if (toNumber(source.espadaLegendaria) > 0) {
    return "espadaLegendaria";
  }
  if (toNumber(source.espadaLv3) > 0) {
    return "espadaLv3";
  }
  if (toNumber(source.espadaLv2) > 0) {
    return "espadaLv2";
  }
  if (toNumber(source.espada) > 0) {
    return "espadaLv1";
  }
  return "";
}

function getEquippedDefenseShieldKey(inventory) {
  const source = inventory && typeof inventory === "object" ? inventory : {};
  if (toNumber(source.escudoLegendario) > 0) {
    return "escudoLegendario";
  }
  if (toNumber(source.escudoMetal) > 0) {
    return "escudoMetal";
  }
  if (toNumber(source.escudoMadera) > 0) {
    return "escudoMadera";
  }
  if (toNumber(source.escudo) > 0) {
    return "escudo";
  }
  return "";
}

function hasFullSushiSetInventory(inventory) {
  const source = inventory && typeof inventory === "object" ? inventory : {};
  return toNumber(source.cascoSushi) > 0
    && toNumber(source.guantesSushi) > 0
    && toNumber(source.pecheraSushi) > 0
    && toNumber(source.pantalonesSushi) > 0
    && toNumber(source.botasSushi) > 0;
}

function getAttackSushiBonus(inventory) {
  const source = inventory && typeof inventory === "object" ? inventory : {};
  let bonus = toNumber(source.guantesSushi) > 0 ? 0.05 : 0;
  if (hasFullSushiSetInventory(source)) {
    bonus += 0.03;
  }
  return bonus;
}

function getDefenseSushiBonus(inventory) {
  const source = inventory && typeof inventory === "object" ? inventory : {};
  let bonus = 0;
  if (toNumber(source.cascoSushi) > 0) bonus += 0.02;
  if (toNumber(source.pecheraSushi) > 0) bonus += 0.02;
  if (toNumber(source.pantalonesSushi) > 0) bonus += 0.02;
  if (toNumber(source.botasSushi) > 0) bonus += 0.02;
  if (hasFullSushiSetInventory(source)) {
    bonus += 0.04;
  }
  return bonus;
}

function clampChance(value) {
  return Math.max(0, Math.min(1, Number(value || 0)));
}

function resolvePublicDuelOutcome(attackerInventory, defenderInventory, weaponKey, shieldKey) {
  const normalizedWeaponKey = String(weaponKey || "").trim();
  const normalizedShieldKey = String(shieldKey || "").trim();
  const baseChanceToWin = PUBLIC_DUEL_COMBAT_RULES[normalizedWeaponKey]?.[normalizedShieldKey] ?? 0;
  const ignoreSushiModifiers = normalizedWeaponKey === "espadaLegendaria" || normalizedShieldKey === "escudoLegendario";
  const sushiAttackBonus = ignoreSushiModifiers ? 0 : getAttackSushiBonus(attackerInventory);
  const sushiDefenseBonus = ignoreSushiModifiers ? 0 : getDefenseSushiBonus(defenderInventory);
  const chanceToWin = clampChance(baseChanceToWin + sushiAttackBonus - sushiDefenseBonus);
  const roll = Math.random();
  if (roll < chanceToWin) {
    return "Impacto";
  }
  return normalizedShieldKey ? "Bloqueado" : "Fallo";
}

function mapPerriChestRow(row) {
  if (!row || typeof row !== "object") {
    return null;
  }

  return {
    chestId: String(row.chest_id || "").trim(),
    token: String(row.redeem_token || "").trim(),
    status: String(row.status || "").trim() || PERRI_CHEST_STATUS.issued,
    issuedLabel: String(row.issued_label || "").trim(),
    issuedNote: String(row.issued_note || "").trim(),
    guaranteedRewards: Array.isArray(row.guaranteed_rewards) ? row.guaranteed_rewards : [],
    extraReward: row.extra_reward && typeof row.extra_reward === "object" ? row.extra_reward : null,
    rewards: Array.isArray(row.rewards) ? row.rewards : [],
    redeemedBy: String(row.redeemed_by || "").trim(),
    issuedAt: String(row.issued_at || "").trim(),
    openingAt: String(row.opening_at || "").trim(),
    redeemedAt: String(row.redeemed_at || "").trim(),
    expiresAt: String(row.expires_at || "").trim(),
    updatedAt: String(row.updated_at || "").trim()
  };
}

function buildPerriChestRedeemUrl(token) {
  const normalizedToken = String(token || "").trim();
  return normalizedToken ? `${PERRI_CHEST_LINK_BASE_URL}/?perricofre=${encodeURIComponent(normalizedToken)}` : "";
}

function mapAccountActivationRow(row) {
  if (!row || typeof row !== "object") {
    return null;
  }

  return {
    inviteId: String(row.invite_id || "").trim(),
    nick: normalizeNick(row.nick),
    token: String(row.activation_token || "").trim(),
    status: String(row.status || "").trim() || ACCOUNT_ACTIVATION_STATUS.issued,
    issuedNote: String(row.issued_note || "").trim(),
    createdAt: String(row.created_at || "").trim(),
    expiresAt: String(row.expires_at || "").trim(),
    usedAt: String(row.used_at || "").trim(),
    updatedAt: String(row.updated_at || "").trim()
  };
}

function buildAccountActivationUrl(token) {
  const normalizedToken = String(token || "").trim();
  return normalizedToken ? `${ACCOUNT_ACTIVATION_LINK_BASE_URL}/?activar=${encodeURIComponent(normalizedToken)}` : "";
}

function mapAccessRequestRow(row) {
  if (!row || typeof row !== "object") {
    return null;
  }

  return {
    requestId: String(row.request_id || "").trim(),
    nick: normalizeNick(row.nick),
    status: String(row.status || "").trim() || ACCESS_REQUEST_STATUS.pending,
    requestMessage: String(row.request_message || "").trim(),
    adminNote: String(row.admin_note || "").trim(),
    requestedAt: String(row.requested_at || "").trim(),
    resolvedAt: String(row.resolved_at || "").trim(),
    updatedAt: String(row.updated_at || "").trim()
  };
}

function getOwnedChainCount(snapshot, itemKey) {
  if (itemKey === "espada") {
    return toNumber(snapshot.espada) + toNumber(snapshot.espadaLv2) + toNumber(snapshot.espadaLv3) + toNumber(snapshot.espadaLegendaria);
  }
  if (itemKey === "escudo") {
    return toNumber(snapshot.escudo) + toNumber(snapshot.escudoMadera) + toNumber(snapshot.escudoMetal) + toNumber(snapshot.escudoLegendario);
  }
  return toNumber(snapshot[itemKey]);
}

function getUpgradeStage(snapshot, gearType) {
  const stages = UPGRADE_PATHS[gearType];
  if (!stages) {
    return null;
  }

  for (let index = stages.length - 1; index >= 0; index -= 1) {
    const stage = stages[index];
    if (toNumber(snapshot[stage.currentKey]) > 0) {
      return stage;
    }
  }

  return null;
}

async function buildShopState(nick) {
  const inventory = await getInventory(nick);
  const syncResult = await syncRandomKeyState(nick, inventory);
  let profile = await getProfile(nick);
  const achievementResult = await syncAchievementSystem(nick, syncResult.inventory, profile);
  profile = achievementResult.profile;
  const logoCatalog = await listLogoCatalog();
  await touchPublicUser(nick, syncResult.inventory, profile);

  const [
    menuRanking,
    randomKeyClaims,
    availableRandomKeys,
    notifications,
    unreadNotificationCount,
    dailyFreePlays,
    dailyPass
  ] = await Promise.all([
    getMenuRanking(),
    listRandomKeyClaimsForNick(nick),
    countAvailableRandomKeys(),
    listNotificationsForNick(nick),
    countUnreadNotificationsForNick(nick),
    getDailyFreePlayState(nick),
    getDailyPassState(nick)
  ]);

  return {
    nick: normalizeNick(nick),
    inventory: syncResult.inventory,
    profile,
    achievementSystem: achievementResult.achievementSystem,
    logoCatalog,
    menuRanking,
    randomKeyTickets: syncResult.randomKeyTickets,
    randomKeyClaims,
    availableRandomKeys,
    notifications,
    unreadNotificationCount,
    dailyFreePlays,
    dailyPass,
    items: PUBLIC_SHOP_ITEMS
  };
}

async function buildProfileState(nick) {
  const normalizedNick = normalizeNick(nick);
  const inventory = await getInventory(normalizedNick);
  let profile = await getProfile(normalizedNick);
  const achievementResult = await syncAchievementSystem(normalizedNick, inventory, profile);
  profile = achievementResult.profile;
  const logoCatalog = await listLogoCatalog();
  await touchPublicUser(normalizedNick, inventory, profile);

  const [activityHistory, notifications, unreadNotificationCount, dailyFreePlays, dailyPass] = await Promise.all([
    listActivityForNick(normalizedNick),
    listNotificationsForNick(normalizedNick),
    countUnreadNotificationsForNick(normalizedNick),
    getDailyFreePlayState(normalizedNick),
    getDailyPassState(normalizedNick)
  ]);

  return {
    nick: normalizedNick,
    inventory,
    profile,
    achievementSystem: achievementResult.achievementSystem,
    logoCatalog,
    activityHistory,
    notifications,
    unreadNotificationCount,
    dailyFreePlays,
    dailyPass
  };
}

async function playerExists(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return false;
  }
  const row = await fetchRow("shop_players", {
    filters: {
      nick: `eq.${normalizedNick}`
    }
  });
  return Boolean(row);
}

async function hasActiveWebAccess(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return false;
  }
  const row = await fetchRow("shop_access", {
    filters: {
      nick: `eq.${normalizedNick}`
    }
  });
  return Boolean(row && row.active !== false && String(row.code_hash || "").trim());
}

async function getWebAccessRow(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return null;
  }
  return fetchNickRowCaseInsensitive("shop_access", normalizedNick);
}

async function getPendingAccessRequestByNick(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return null;
  }
  const row = await fetchNickRowCaseInsensitive("shop_access_requests", normalizedNick, {
    filters: {
      status: `eq.${ACCESS_REQUEST_STATUS.pending}`
    },
    orderBy: "requested_at.desc"
  });
  return mapAccessRequestRow(row);
}

async function getAccessRequestById(requestId) {
  const normalizedRequestId = String(requestId || "").trim();
  if (!normalizedRequestId) {
    return null;
  }
  const row = await fetchRow("shop_access_requests", {
    filters: {
      request_id: `eq.${normalizedRequestId}`
    }
  });
  return mapAccessRequestRow(row);
}

async function getAccountActivationByToken(token) {
  const normalizedToken = String(token || "").trim();
  if (!normalizedToken) {
    return null;
  }
  const row = await fetchRow("shop_account_activation_links", {
    filters: {
      activation_token: `eq.${normalizedToken}`
    }
  });
  return mapAccountActivationRow(row);
}

async function markAccountActivationExpiredIfNeeded(link) {
  if (!link || !link.expiresAt) {
    return link;
  }
  if (link.status !== ACCOUNT_ACTIVATION_STATUS.issued) {
    return link;
  }
  const expiresAtMs = new Date(link.expiresAt).getTime();
  if (!Number.isFinite(expiresAtMs) || expiresAtMs > Date.now()) {
    return link;
  }
  await updateRows("shop_account_activation_links", {
    status: ACCOUNT_ACTIVATION_STATUS.expired,
    updated_at: nowIso()
  }, {
    invite_id: `eq.${link.inviteId}`
  }, { returning: "minimal" });
  return {
    ...link,
    status: ACCOUNT_ACTIVATION_STATUS.expired
  };
}

async function getPerriChestByToken(chestToken) {
  const normalizedToken = String(chestToken || "").trim();
  if (!normalizedToken) {
    return null;
  }

  const row = await fetchRow("shop_perri_chests", {
    filters: {
      redeem_token: `eq.${normalizedToken}`
    }
  });

  return mapPerriChestRow(row);
}

async function markPerriChestExpiredIfNeeded(perriChest) {
  if (!perriChest || !perriChest.expiresAt) {
    return perriChest;
  }

  if (perriChest.status !== PERRI_CHEST_STATUS.issued && perriChest.status !== PERRI_CHEST_STATUS.opening) {
    return perriChest;
  }

  const expiresAtMs = new Date(perriChest.expiresAt).getTime();
  if (!Number.isFinite(expiresAtMs) || expiresAtMs > Date.now()) {
    return perriChest;
  }

  await updateRows("shop_perri_chests", {
    status: PERRI_CHEST_STATUS.expired,
    updated_at: nowIso()
  }, {
    chest_id: `eq.${perriChest.chestId}`
  }, { returning: "minimal" });

  return {
    ...perriChest,
    status: PERRI_CHEST_STATUS.expired
  };
}

async function adminCreatePerriChests(quantity, issuedLabel = "", issuedNote = "", expiresAt = "") {
  const total = Math.max(1, Math.min(200, Math.floor(Number(quantity || 1))));
  const normalizedLabel = String(issuedLabel || "").trim();
  const normalizedNote = String(issuedNote || "").trim();
  const normalizedExpiresAt = String(expiresAt || "").trim();
  const created = [];

  for (let index = 0; index < total; index += 1) {
    const token = createPerriChestToken();
    const row = {
      chest_id: crypto.randomUUID(),
      redeem_token: token,
      status: PERRI_CHEST_STATUS.issued,
      issued_label: normalizedLabel,
      issued_note: normalizedNote,
      guaranteed_rewards: [],
      extra_reward: null,
      rewards: [],
      issued_at: nowIso(),
      expires_at: normalizedExpiresAt || null,
      updated_at: nowIso()
    };

    await insertRow("shop_perri_chests", row, { returning: "minimal" });
    created.push({
      chestId: row.chest_id,
      token,
      redeemUrl: buildPerriChestRedeemUrl(token),
      status: row.status,
      issuedLabel: normalizedLabel,
      issuedNote: normalizedNote,
      expiresAt: normalizedExpiresAt
    });
  }

  return {
    ok: true,
    quantity: created.length,
    perriChests: created
  };
}

async function adminListPerriChests(limit = 50) {
  const rows = await fetchRows("shop_perri_chests", {
    select: "*",
    orderBy: "issued_at.desc",
    limit: Math.max(1, Math.min(200, Math.floor(Number(limit || 50))))
  });

  return {
    ok: true,
    perriChests: rows
      .map((row) => mapPerriChestRow(row))
      .filter(Boolean)
      .map((row) => ({
        ...row,
        redeemUrl: buildPerriChestRedeemUrl(row.token)
      }))
  };
}

async function adminCreateAccountActivationLink(nick, expiresAt = "", issuedNote = "") {
  const normalizedNick = normalizeNick(nick);
  const normalizedExpiresAt = String(expiresAt || "").trim();
  const normalizedNote = String(issuedNote || "").trim();

  if (!normalizedNick) {
    return { ok: false, error: "missing_nick" };
  }
  if (!(await playerExists(normalizedNick))) {
    return { ok: false, error: "nick_not_found", nick: normalizedNick };
  }

  await updateRows("shop_account_activation_links", {
    status: ACCOUNT_ACTIVATION_STATUS.revoked,
    updated_at: nowIso()
  }, {
    nick: `eq.${normalizedNick}`,
    status: `eq.${ACCOUNT_ACTIVATION_STATUS.issued}`
  }, { returning: "minimal" });

  const token = createAccountActivationToken();
  const row = {
    invite_id: crypto.randomUUID(),
    nick: normalizedNick,
    activation_token: token,
    status: ACCOUNT_ACTIVATION_STATUS.issued,
    issued_note: normalizedNote,
    created_at: nowIso(),
    expires_at: normalizedExpiresAt || null,
    used_at: null,
    updated_at: nowIso()
  };

  await insertRow("shop_account_activation_links", row, { returning: "minimal" });
  return {
    ok: true,
    activationLink: {
      inviteId: row.invite_id,
      nick: normalizedNick,
      token,
      status: row.status,
      issuedNote: normalizedNote,
      expiresAt: normalizedExpiresAt,
      activationUrl: buildAccountActivationUrl(token)
    }
  };
}

async function adminListAccountActivationLinks(limit = 50) {
  const rows = await fetchRows("shop_account_activation_links", {
    select: "*",
    orderBy: "created_at.desc",
    limit: Math.max(1, Math.min(200, Math.floor(Number(limit || 50))))
  });

  return {
    ok: true,
    activationLinks: rows
      .map((row) => mapAccountActivationRow(row))
      .filter(Boolean)
      .map((row) => ({
        ...row,
        activationUrl: buildAccountActivationUrl(row.token)
      }))
  };
}

async function publicShopGetActivationLink(token) {
  let activationLink = await getAccountActivationByToken(token);
  if (!activationLink) {
    return { ok: false, error: "invalid_activation_link" };
  }

  activationLink = await markAccountActivationExpiredIfNeeded(activationLink);
  if (activationLink.status === ACCOUNT_ACTIVATION_STATUS.revoked) {
    return { ok: false, error: "activation_link_revoked", nick: activationLink.nick };
  }
  if (activationLink.status === ACCOUNT_ACTIVATION_STATUS.expired) {
    return { ok: false, error: "activation_link_expired", nick: activationLink.nick };
  }
  if (activationLink.status === ACCOUNT_ACTIVATION_STATUS.used) {
    return { ok: false, error: "activation_link_used", nick: activationLink.nick };
  }
  if (await hasActiveWebAccess(activationLink.nick)) {
    return { ok: false, error: "account_already_active", nick: activationLink.nick };
  }

  return {
    ok: true,
    activationLink: {
      inviteId: activationLink.inviteId,
      nick: activationLink.nick,
      status: activationLink.status,
      expiresAt: activationLink.expiresAt,
      issuedNote: activationLink.issuedNote
    }
  };
}

async function publicShopActivateAccount(token, password) {
  const normalizedPassword = String(password || "").trim();
  if (!normalizedPassword) {
    return { ok: false, error: "missing_password" };
  }
  if (normalizedPassword.length < 6) {
    return { ok: false, error: "password_too_short" };
  }

  let activationLink = await getAccountActivationByToken(token);
  if (!activationLink) {
    return { ok: false, error: "invalid_activation_link" };
  }

  activationLink = await markAccountActivationExpiredIfNeeded(activationLink);
  if (activationLink.status === ACCOUNT_ACTIVATION_STATUS.revoked) {
    return { ok: false, error: "activation_link_revoked", nick: activationLink.nick };
  }
  if (activationLink.status === ACCOUNT_ACTIVATION_STATUS.expired) {
    return { ok: false, error: "activation_link_expired", nick: activationLink.nick };
  }
  if (activationLink.status === ACCOUNT_ACTIVATION_STATUS.used) {
    return { ok: false, error: "activation_link_used", nick: activationLink.nick };
  }
  if (!(await playerExists(activationLink.nick))) {
    return { ok: false, error: "nick_not_found", nick: activationLink.nick };
  }
  if (await hasActiveWebAccess(activationLink.nick)) {
    return { ok: false, error: "account_already_active", nick: activationLink.nick };
  }

  return withNickLock(activationLink.nick, async () => {
    await ensurePlayer(activationLink.nick);
    const inventory = await getInventory(activationLink.nick);
    const profile = await getProfile(activationLink.nick);

    await upsertRow("shop_access", {
      nick: activationLink.nick,
      code_hash: sha256(normalizedPassword),
      active: true,
      last_access_at: nowIso(),
      created_at: nowIso(),
      updated_at: nowIso()
    }, "nick", { returning: "minimal" });

    await updateRows("shop_account_activation_links", {
      status: ACCOUNT_ACTIVATION_STATUS.used,
      used_at: nowIso(),
      updated_at: nowIso()
    }, {
      invite_id: `eq.${activationLink.inviteId}`,
      status: `eq.${ACCOUNT_ACTIVATION_STATUS.issued}`
    }, { returning: "minimal" });

    await touchPublicUser(activationLink.nick, inventory, profile);
    await appendNotification(
      activationLink.nick,
      NOTIFICATION_KINDS.welcome,
      "Cuenta activada",
      "Bienvenido a Perrisushi World."
    );
    const sessionToken = await createSession(activationLink.nick);
    const state = await buildShopState(activationLink.nick);
    return {
      ok: true,
      activated: true,
      nick: activationLink.nick,
      sessionToken,
      ...state
    };
  });
}

async function publicShopGetPerriChest(sessionToken, chestToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  let perriChest = await getPerriChestByToken(chestToken);
  if (!perriChest) {
    return {
      ok: false,
      error: "invalid_perri_chest",
      nick: sessionResult.nick
    };
  }

  perriChest = await markPerriChestExpiredIfNeeded(perriChest);
  if (perriChest.status === PERRI_CHEST_STATUS.revoked) {
    return {
      ok: false,
      error: "perri_chest_revoked",
      nick: sessionResult.nick
    };
  }

  if (perriChest.status === PERRI_CHEST_STATUS.expired) {
    return {
      ok: false,
      error: "perri_chest_expired",
      nick: sessionResult.nick
    };
  }

  if (perriChest.status === PERRI_CHEST_STATUS.redeemed && perriChest.redeemedBy && perriChest.redeemedBy !== sessionResult.nick) {
    return {
      ok: false,
      error: "perri_chest_already_redeemed",
      nick: sessionResult.nick
    };
  }

  return {
    ok: true,
    nick: sessionResult.nick,
    perriChest: {
      chestId: perriChest.chestId,
      token: perriChest.token,
      status: perriChest.status,
      issuedLabel: perriChest.issuedLabel,
      issuedNote: perriChest.issuedNote,
      rewards: perriChest.rewards,
      guaranteedRewards: perriChest.guaranteedRewards,
      extraReward: perriChest.extraReward,
      redeemedBy: perriChest.redeemedBy,
      redeemedAt: perriChest.redeemedAt,
      expiresAt: perriChest.expiresAt
    }
  };
}

async function publicShopRequestAccess(nick, password, requestMessage = "") {
  const normalizedNick = normalizeNick(nick);
  const normalizedPassword = String(password || "").trim();
  const normalizedMessage = String(requestMessage || "").trim();

  if (!normalizedNick) {
    return { ok: false, error: "missing_nick" };
  }
  if (!normalizedPassword) {
    return { ok: false, error: "missing_password" };
  }
  if (normalizedPassword.length < 6) {
    return { ok: false, error: "password_too_short" };
  }
  if (await hasActiveWebAccess(normalizedNick)) {
    return { ok: false, error: "account_already_active", nick: normalizedNick };
  }

  const existingAccess = await getWebAccessRow(normalizedNick);
  if (existingAccess && String(existingAccess.code_hash || "").trim()) {
    return {
      ok: false,
      error: existingAccess.active === false ? "access_exists_inactive" : "access_already_exists",
      nick: normalizedNick
    };
  }

  const pendingRequest = await getPendingAccessRequestByNick(normalizedNick);
  if (pendingRequest) {
    return {
      ok: false,
      error: "request_already_pending",
      nick: normalizedNick,
      accessRequest: pendingRequest
    };
  }

  await ensurePlayer(normalizedNick);

  const row = {
    request_id: crypto.randomUUID(),
    nick: normalizedNick,
    password_hash: sha256(normalizedPassword),
    status: ACCESS_REQUEST_STATUS.pending,
    request_message: normalizedMessage,
    admin_note: "",
    requested_at: nowIso(),
    resolved_at: null,
    updated_at: nowIso()
  };

  await insertRow("shop_access_requests", row, { returning: "minimal" });
  return {
    ok: true,
    nick: normalizedNick,
    accessRequest: mapAccessRequestRow(row)
  };
}

async function adminListAccessRequests(limit = 50, status = "") {
  const normalizedStatus = String(status || "").trim().toLowerCase();
  const filters = {};
  if (normalizedStatus && Object.values(ACCESS_REQUEST_STATUS).includes(normalizedStatus)) {
    filters.status = `eq.${normalizedStatus}`;
  }

  const rows = await fetchRows("shop_access_requests", {
    select: "*",
    filters,
    orderBy: "requested_at.desc",
    limit: Math.max(1, Math.min(200, Math.floor(Number(limit || 50))))
  });

  return {
    ok: true,
    accessRequests: rows.map((row) => mapAccessRequestRow(row)).filter(Boolean)
  };
}

async function adminResolveAccessRequest(requestId, decision, adminNote = "") {
  const normalizedRequestId = String(requestId || "").trim();
  const normalizedDecision = String(decision || "").trim().toLowerCase();
  const normalizedAdminNote = String(adminNote || "").trim();

  if (!normalizedRequestId) {
    return { ok: false, error: "missing_request_id" };
  }
  if (normalizedDecision !== ACCESS_REQUEST_STATUS.approved && normalizedDecision !== ACCESS_REQUEST_STATUS.rejected) {
    return { ok: false, error: "invalid_decision" };
  }

  const accessRequest = await getAccessRequestById(normalizedRequestId);
  if (!accessRequest) {
    return { ok: false, error: "request_not_found" };
  }
  if (accessRequest.status !== ACCESS_REQUEST_STATUS.pending) {
    return {
      ok: false,
      error: "request_already_resolved",
      accessRequest
    };
  }

  if (normalizedDecision === ACCESS_REQUEST_STATUS.approved) {
    const requestRow = await fetchRow("shop_access_requests", {
      filters: {
        request_id: `eq.${normalizedRequestId}`
      }
    });
    const passwordHash = String(requestRow?.password_hash || "").trim();
    if (!passwordHash) {
      return { ok: false, error: "missing_password_hash", accessRequest };
    }

    await ensurePlayer(accessRequest.nick);
    await upsertRow("shop_access", {
      nick: accessRequest.nick,
      code_hash: passwordHash,
      active: true,
      updated_at: nowIso()
    }, "nick", { returning: "minimal" });
  }

  await updateRows("shop_access_requests", {
    status: normalizedDecision,
    admin_note: normalizedAdminNote,
    resolved_at: nowIso(),
    updated_at: nowIso()
  }, {
    request_id: `eq.${normalizedRequestId}`,
    status: `eq.${ACCESS_REQUEST_STATUS.pending}`
  }, { returning: "minimal" });

  const resolvedRequest = await getAccessRequestById(normalizedRequestId);
  return {
    ok: true,
    decision: normalizedDecision,
    accessRequest: resolvedRequest
  };
}

async function authorizeAccessRequestPanel(sessionToken, panelKey) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  if (normalizeNick(sessionResult.nick) !== normalizeNick(REQUEST_PANEL_OWNER_NICK)) {
    return {
      ok: false,
      error: "forbidden_panel_user",
      nick: sessionResult.nick
    };
  }

  if (!REQUEST_PANEL_SECRET) {
    return {
      ok: false,
      error: "panel_not_configured",
      nick: sessionResult.nick
    };
  }

  if (String(panelKey || "").trim() !== REQUEST_PANEL_SECRET) {
    return {
      ok: false,
      error: "invalid_panel_key",
      nick: sessionResult.nick
    };
  }

  return {
    ok: true,
    nick: sessionResult.nick
  };
}

async function publicShopListAccessRequestsPanel(sessionToken, panelKey, status = "", limit = 50) {
  const authResult = await authorizeAccessRequestPanel(sessionToken, panelKey);
  if (!authResult.ok) {
    return authResult;
  }
  return adminListAccessRequests(limit, status);
}

async function publicShopResolveAccessRequestPanel(sessionToken, panelKey, requestId, decision, adminNote = "") {
  const authResult = await authorizeAccessRequestPanel(sessionToken, panelKey);
  if (!authResult.ok) {
    return authResult;
  }
  return adminResolveAccessRequest(requestId, decision, adminNote);
}

function normalizePublishedUiLayouts(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const layoutVersion = Number(source.layoutVersion) || 3;
  const normalized = {
    layoutVersion,
    editorImplementation: source.editorImplementation || "native-layout-editor-v1",
    baseLayoutId: source.baseLayoutId || null,
    coordinateSystem: source.coordinateSystem || (layoutVersion >= 4 ? "absolute-canvas-ratios" : "native-offset-ratios"),
    desktop: source.desktop && typeof source.desktop === "object" && !Array.isArray(source.desktop) ? source.desktop : {},
    mobile: source.mobile && typeof source.mobile === "object" && !Array.isArray(source.mobile) ? source.mobile : {}
  };
  const serialized = JSON.stringify(normalized);
  if (serialized.length > 500000) {
    return null;
  }
  return normalized;
}

async function publicShopGetUiLayouts() {
  try {
    const row = await fetchRow("shop_ui_layouts", {
      select: "layouts,updated_at",
      filters: {
        layout_key: "eq.published"
      }
    });
    return {
      ok: true,
      layouts: normalizePublishedUiLayouts(row?.layouts) || normalizePublishedUiLayouts({}),
      updatedAt: row?.updated_at || null
    };
  } catch (error) {
    return {
      ok: true,
      layouts: normalizePublishedUiLayouts({}),
      updatedAt: null,
      storageReady: false
    };
  }
}

async function publicShopSaveUiLayouts(sessionToken, panelKey, layouts) {
  const authResult = await authorizeAccessRequestPanel(sessionToken, panelKey);
  if (!authResult.ok) {
    return authResult;
  }
  const normalizedLayouts = normalizePublishedUiLayouts(layouts);
  if (!normalizedLayouts) {
    return {
      ok: false,
      error: "ui_layout_too_large"
    };
  }
  const updatedAt = nowIso();
  try {
    await upsertRow("shop_ui_layouts", {
      layout_key: "published",
      layouts: normalizedLayouts,
      updated_at: updatedAt
    }, "layout_key", { returning: "minimal" });
  } catch (error) {
    return {
      ok: false,
      error: "ui_layout_storage_not_ready"
    };
  }
  return {
    ok: true,
    layouts: normalizedLayouts,
    updatedAt
  };
}

async function publicShopRedeemPerriChest(sessionToken, chestToken, redeemId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  const normalizedToken = String(chestToken || "").trim();
  if (!normalizedToken) {
    return {
      ok: false,
      error: "missing_perri_chest_token",
      nick: sessionResult.nick
    };
  }

  return withNickLock(sessionResult.nick, async () => runIdempotentOperation(redeemId, "publicShopRedeemPerriChest", sessionResult.nick, async () => {
    let perriChest = await getPerriChestByToken(normalizedToken);
    if (!perriChest) {
      return {
        ok: false,
        error: "invalid_perri_chest",
        nick: sessionResult.nick
      };
    }

    perriChest = await markPerriChestExpiredIfNeeded(perriChest);
    if (perriChest.status === PERRI_CHEST_STATUS.revoked) {
      return {
        ok: false,
        error: "perri_chest_revoked",
        nick: sessionResult.nick
      };
    }

    if (perriChest.status === PERRI_CHEST_STATUS.expired) {
      return {
        ok: false,
        error: "perri_chest_expired",
        nick: sessionResult.nick
      };
    }

    if (perriChest.status === PERRI_CHEST_STATUS.redeemed) {
      const inventory = await getInventory(sessionResult.nick);
      const profile = await getProfile(sessionResult.nick);
      if (perriChest.redeemedBy && perriChest.redeemedBy !== sessionResult.nick) {
        return {
          ok: false,
          error: "perri_chest_already_redeemed",
          nick: sessionResult.nick,
          inventory,
          profile
        };
      }

      return {
        ok: true,
        alreadyRedeemed: true,
        nick: sessionResult.nick,
        inventory,
        profile,
        perriChest
      };
    }

    const openingRows = await updateRows("shop_perri_chests", {
      status: PERRI_CHEST_STATUS.opening,
      redeemed_by: sessionResult.nick,
      opening_at: nowIso(),
      updated_at: nowIso()
    }, {
      chest_id: `eq.${perriChest.chestId}`,
      status: `eq.${PERRI_CHEST_STATUS.issued}`
    });

    if (!Array.isArray(openingRows) || !openingRows.length) {
      const latestChest = await getPerriChestByToken(normalizedToken);
      if (latestChest && latestChest.status === PERRI_CHEST_STATUS.redeemed) {
        return {
          ok: false,
          error: latestChest.redeemedBy === sessionResult.nick ? "perri_chest_already_redeemed" : "perri_chest_claimed_by_other_user",
          nick: sessionResult.nick
        };
      }

      return {
        ok: false,
        error: "perri_chest_unavailable",
        nick: sessionResult.nick
      };
    }

    let inventory = await getInventory(sessionResult.nick);
    const logoCatalog = await listLogoCatalog();
    const knownLogoIds = new Set(logoCatalog.map((entry) => entry.id));
    const profile = await getProfile(sessionResult.nick);
    const rewardBundle = buildPerriChestRewards(profile, logoCatalog);
    const nextInventory = applyInventoryDelta(inventory, getPerriChestInventoryDelta(rewardBundle));
    const nextProfile = applyPerriChestProfileRewards(profile, rewardBundle, knownLogoIds);
    const savedInventory = await saveInventory(sessionResult.nick, nextInventory);
    const savedProfile = await saveProfile(sessionResult.nick, nextProfile);
    await touchPublicUser(sessionResult.nick, savedInventory, savedProfile);

    const finalizedRows = await updateRows("shop_perri_chests", {
      status: PERRI_CHEST_STATUS.redeemed,
      guaranteed_rewards: rewardBundle.guaranteedRewards,
      extra_reward: rewardBundle.extraReward,
      rewards: rewardBundle.rewards,
      redeemed_at: nowIso(),
      updated_at: nowIso()
    }, {
      chest_id: `eq.${perriChest.chestId}`,
      status: `eq.${PERRI_CHEST_STATUS.opening}`,
      redeemed_by: `eq.${sessionResult.nick}`
    });

    const finalizedChest = mapPerriChestRow(Array.isArray(finalizedRows) && finalizedRows.length ? finalizedRows[0] : null) || {
      ...perriChest,
      status: PERRI_CHEST_STATUS.redeemed,
      redeemedBy: sessionResult.nick,
      guaranteedRewards: rewardBundle.guaranteedRewards,
      extraReward: rewardBundle.extraReward,
      rewards: rewardBundle.rewards,
      redeemedAt: nowIso()
    };

    await appendActivity(
      sessionResult.nick,
      "Perricofre",
      finalizedChest.issuedLabel || "Apertura",
      formatPerriChestSummary(rewardBundle)
    );

    return {
      ok: true,
      nick: sessionResult.nick,
      inventory: savedInventory,
      profile: savedProfile,
      perriChest: finalizedChest
    };
  }));
}

async function listPublicShopUsers() {
  const accessRows = await fetchRows("shop_access", {
    select: "nick,active",
    filters: {
      active: "eq.true"
    },
    orderBy: "nick.asc"
  });
  const inventories = await fetchRows("shop_inventories", {
    select: "nick,pc"
  });
  const profiles = await fetchRows("shop_profiles", {
    select: "nick,selected_logo_id,karma,achievements,selected_title_id"
  });

  const inventoryByNick = new Map(inventories.map((row) => [normalizeNickKey(row.nick), row]));
  const profileByNick = new Map(profiles.map((row) => [normalizeNickKey(row.nick), row]));

  return accessRows
    .map((row) => {
      const nick = normalizeNick(row.nick);
      if (!nick) {
        return null;
      }
      const inventoryRow = inventoryByNick.get(normalizeNickKey(nick)) || null;
      const profileRow = profileByNick.get(normalizeNickKey(nick)) || null;
      return {
        nick,
        pc: toNumber(inventoryRow ? inventoryRow.pc : 0),
        achievements: profileRow && Array.isArray(profileRow.achievements)
          ? profileRow.achievements.map((id) => ACHIEVEMENT_CATALOG.find((entry) => entry.id === id)?.name || id)
          : [],
        title: ACHIEVEMENT_CATALOG.find((entry) => entry.id === String(profileRow?.selected_title_id || ""))?.title || "",
        logoId: normalizePublicLogoId(profileRow ? profileRow.selected_logo_id : "", null) || DEFAULT_LOGO_ID,
        karma: String(profileRow && profileRow.karma ? profileRow.karma : "").trim()
      };
    })
    .filter(Boolean)
    .sort((left, right) => (right.pc - left.pc) || left.nick.localeCompare(right.nick, "es", { sensitivity: "base" }));
}

async function publicShopLogin(nick, accessCode) {
  const normalizedNick = normalizeNick(nick);
  const normalizedCode = String(accessCode || "").trim();
  const blockState = getLoginAttemptState(normalizedNick);
  if (blockState.blocked) {
    return {
      ok: false,
      error: "too_many_attempts",
      retryAfterSec: blockState.retryAfterSec
    };
  }

  if (!normalizedNick || !normalizedCode) {
    return {
      ok: false,
      error: "missing_credentials"
    };
  }

  const accessRow = await fetchNickRowCaseInsensitive("shop_access", normalizedNick);

  if (!accessRow) {
    registerFailedLogin(normalizedNick);
    return {
      ok: false,
      error: "access_not_configured"
    };
  }

  if (accessRow.active === false) {
    return {
      ok: false,
      error: "access_disabled"
    };
  }

  if (String(accessRow.code_hash || "").trim() !== sha256(normalizedCode)) {
    const failedState = registerFailedLogin(normalizedNick);
    return failedState.blocked
      ? { ok: false, error: "too_many_attempts", retryAfterSec: failedState.retryAfterSec }
      : { ok: false, error: "invalid_code" };
  }

  const canonicalNick = normalizeNick(accessRow.nick) || normalizedNick;

  clearFailedLogins(canonicalNick);
  await ensurePlayer(canonicalNick);
  await updateRows("shop_access", {
    last_access_at: nowIso(),
    updated_at: nowIso()
  }, {
    nick: `eq.${canonicalNick}`
  }, { returning: "minimal" });

  const sessionToken = await createSession(canonicalNick);
  const state = await buildShopState(canonicalNick);
  return {
    ok: true,
    ...state,
    sessionToken
  };
}

async function publicShopRefresh(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  return {
    ok: true,
    ...(await buildShopState(sessionResult.nick))
  };
}

async function publicShopGetProfile(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  const state = await buildProfileState(sessionResult.nick);
  return {
    ok: true,
    nick: state.nick,
    inventory: state.inventory,
    profile: state.profile,
    achievementSystem: state.achievementSystem,
    logoCatalog: state.logoCatalog,
    activityHistory: state.activityHistory,
    notifications: state.notifications,
    unreadNotificationCount: state.unreadNotificationCount,
    dailyFreePlays: state.dailyFreePlays,
    dailyPass: state.dailyPass
  };
}

async function buildRpgState(nick) {
  const normalizedNick = normalizeNick(nick);
  await supabaseRequest("rpc/shop_rpg_ensure_starter_set", {
    method: "POST",
    body: JSON.stringify({ p_nick: normalizedNick })
  });
  const [catalogRows, inventoryRows, equipmentRows, loadoutRows, combatState, shopInventory] = await Promise.all([
    fetchRows("shop_rpg_catalog", {
      filters: { enabled: "eq.true" },
      orderBy: "sort_order.asc"
    }),
    fetchRows("shop_rpg_inventory", {
      filters: { nick: `eq.${normalizedNick}`, quantity: "gt.0" },
      orderBy: "item_id.asc"
    }),
    fetchRows("shop_rpg_equipment", {
      filters: { nick: `eq.${normalizedNick}` },
      orderBy: "slot.asc"
    }),
    fetchRows("shop_rpg_loadout", {
      filters: { nick: `eq.${normalizedNick}`, enabled: "eq.true" },
      orderBy: "item_id.asc"
    }),
    fetchRow("shop_rpg_combat_state", {
      filters: { nick: `eq.${normalizedNick}` }
    }),
    getInventory(normalizedNick)
  ]);

  const rpgInventory = Object.fromEntries(inventoryRows.map((row) => [String(row.item_id || ""), Math.max(0, toNumber(row.quantity))]));
  Object.entries(PERRIRPG_GLOBAL_ITEM_KEYS).forEach(([itemId, inventoryKey]) => {
    rpgInventory[itemId] = Math.max(0, toNumber(shopInventory[inventoryKey]));
  });
  rpgInventory["boss-reward-royal-claw"] = Math.max(0,toNumber(shopInventory.pinzaReal));

  return {
    nick: normalizedNick,
    pg: toNumber(shopInventory.polvoGema),
    catalog: catalogRows.map((row) => ({
      id: String(row.item_id || ""),
      name: String(row.name || ""),
      kind: String(row.kind || ""),
      family: String(row.family || ""),
      slot: row.slot ? String(row.slot) : null,
      setName: row.set_name ? String(row.set_name) : null,
      price: row.price_pg === null || row.price_pg === undefined ? null : toNumber(row.price_pg),
      maxQuantity: Math.max(1, toNumber(row.max_quantity)),
      stats: row.stats && typeof row.stats === "object" ? row.stats : {},
      effect: String(row.effect || ""),
      starter: Boolean(row.starter),
      purchasable: String(row.kind || "") === "armor" || PERRIRPG_DIRECT_SHOP_ITEM_IDS.has(String(row.item_id || ""))
    })),
    inventory: rpgInventory,
    equipment: Object.fromEntries(equipmentRows.map((row) => [String(row.slot || ""), String(row.item_id || "")])),
    loadout: loadoutRows.map((row) => String(row.item_id || "")).filter(Boolean),
    combat: combatState ? {
      round: Math.max(1, toNumber(combatState.round_number)),
      playerHp: Number(combatState.player_hp || 0),
      playerMaxHp: Number(combatState.player_max_hp || 0),
      enemyHp: Number(combatState.enemy_hp ?? 5000),
      enemyMaxHp: Number(combatState.enemy_max_hp || 5000),
      undead: Boolean(combatState.is_undead),
      playerStatuses: Array.isArray(combatState.player_statuses) ? combatState.player_statuses : [],
      enemyStatuses: Array.isArray(combatState.enemy_statuses) ? combatState.enemy_statuses : [],
      log: Array.isArray(combatState.combat_log) ? combatState.combat_log : []
    } : null
  };
}

async function publicShopRpgState(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  return { ok: true, ...(await buildRpgState(sessionResult.nick)) };
}

function getPerriPetOperationId(nick) {
  return `perripet-state-${sha256(normalizeNickKey(nick)).slice(0, 32)}`;
}

async function getPerriPetStoredState(nick) {
  const normalizedNick = normalizeNick(nick);
  const stateRow = await fetchRow("shop_perripet_states", {
    filters: {
      nick: `eq.${normalizedNick}`
    }
  });
  if (stateRow) {
    return {
      legacy: false,
      snapshot: {
        version: Math.max(1, toNumber(stateRow.version) || 1),
        pet: stateRow.pet_state && typeof stateRow.pet_state === "object" ? stateRow.pet_state : {},
        farm: stateRow.farm_state && typeof stateRow.farm_state === "object" ? stateRow.farm_state : {},
        encounters: Array.isArray(stateRow.encounters_state) ? stateRow.encounters_state : [],
        savedAt: new Date(String(stateRow.updated_at || 0)).getTime() || 0
      }
    };
  }

  const legacyRow = await fetchRow("shop_operations", {
    filters: {
      operation_id: `eq.${getPerriPetOperationId(normalizedNick)}`,
      action: "eq.perripet_state"
    }
  });
  return {
    legacy: Boolean(legacyRow?.response?.snapshot),
    snapshot: legacyRow?.response?.snapshot && typeof legacyRow.response.snapshot === "object"
      ? legacyRow.response.snapshot
      : null
  };
}

function emptyPerriPetInventory() {
  return {
    ...Object.fromEntries([...PERRIPET_ITEM_IDS, ...petRemake.itemList.filter(x => x.nuevo).map(x => x.itemId)].map((itemId) => [itemId, 0])),
    "watering-can-normal": 1
  };
}

function perriPetInventoryFromSnapshot(snapshot) {
  const pet = snapshot?.pet && typeof snapshot.pet === "object" ? snapshot.pet : {};
  const farm = snapshot?.farm && typeof snapshot.farm === "object" ? snapshot.farm : {};
  const loot = pet.lootInventory && typeof pet.lootInventory === "object" ? pet.lootInventory : {};
  return {
    ...emptyPerriPetInventory(),
    "food-normal": toNumber(pet.normalFood),
    "food-prime": toNumber(pet.primeFood),
    "egg-green": toNumber(pet.greenEggs),
    "capsule-g": Array.isArray(pet.capsules) ? pet.capsules.length : 0,
    "seed-green": toNumber(farm.seeds),
    "seed-red": toNumber(farm.redSeeds),
    "fruit-purple": toNumber(farm.purpleFruits),
    "fruit-yellow": toNumber(farm.yellowFruits),
    "plot-unlock": toNumber(farm.plotUnlockItems),
    "watering-can-normal": toNumber(farm.normalWateringCans),
    "watering-can-gold": toNumber(farm.goldenWateringCans),
    "loot-acorn": toNumber(loot.acorn),
    "loot-broken-sword": toNumber(loot.brokenSword),
    "loot-normal-chest": toNumber(loot.normalChest),
    "loot-bear-claw": toNumber(loot.bearClaw),
    "loot-bear-hide": toNumber(loot.bearHide),
    "loot-dragon-horn": toNumber(loot.dragonHorn),
    "loot-gold-chest": toNumber(loot.goldChest),
    ...Object.fromEntries(petRemake.itemList.filter(x => x.nuevo).map(x => [x.itemId, toNumber(loot[x.saveKey])]))
  };
}

function applyPerriPetInventoryToSnapshot(snapshot, inventory) {
  const safeSnapshot = snapshot && typeof snapshot === "object" ? snapshot : {};
  const pet = safeSnapshot.pet && typeof safeSnapshot.pet === "object" ? safeSnapshot.pet : {};
  const farm = safeSnapshot.farm && typeof safeSnapshot.farm === "object" ? safeSnapshot.farm : {};
  const existingCapsules = Array.isArray(pet.capsules) ? pet.capsules : [];
  const capsuleQuantity = Math.max(toNumber(inventory["capsule-g"]), existingCapsules.filter((slot) => slot?.creature).length);
  const capsules = existingCapsules.slice(0, capsuleQuantity);
  while (capsules.length < capsuleQuantity) {
    capsules.push({ id: crypto.randomUUID(), creature: null });
  }
  const lootInventory = {
    acorn: toNumber(inventory["loot-acorn"]),
    brokenSword: toNumber(inventory["loot-broken-sword"]),
    normalChest: toNumber(inventory["loot-normal-chest"]),
    bearClaw: toNumber(inventory["loot-bear-claw"]),
    bearHide: toNumber(inventory["loot-bear-hide"]),
    dragonHorn: toNumber(inventory["loot-dragon-horn"]),
    goldChest: toNumber(inventory["loot-gold-chest"]),
    ...Object.fromEntries(petRemake.itemList.filter(x => x.nuevo).map(x => [x.saveKey, toNumber(inventory[x.itemId])]))
  };
  safeSnapshot.pet = {
    ...pet,
    normalFood: toNumber(inventory["food-normal"]),
    primeFood: toNumber(inventory["food-prime"]),
    greenEggs: toNumber(inventory["egg-green"]),
    capsules,
    lootInventory,
    combatItems: Object.values(lootInventory).reduce((total, quantity) => total + quantity, 0)
  };
  safeSnapshot.farm = {
    ...farm,
    seeds: toNumber(inventory["seed-green"]),
    redSeeds: toNumber(inventory["seed-red"]),
    purpleFruits: toNumber(inventory["fruit-purple"]),
    yellowFruits: toNumber(inventory["fruit-yellow"]),
    plotUnlockItems: toNumber(inventory["plot-unlock"]),
    normalWateringCans: toNumber(inventory["watering-can-normal"]),
    goldenWateringCans: toNumber(inventory["watering-can-gold"])
  };
  return safeSnapshot;
}

async function getPerriPetInventory(nick) {
  const rows = await fetchRows("shop_perripet_inventory", {
    filters: { nick: `eq.${normalizeNick(nick)}` },
    orderBy: "item_id.asc"
  });
  const inventory = emptyPerriPetInventory();
  rows.forEach((row) => {
    const itemId = String(row.item_id || "");
    if (itemId in inventory) inventory[itemId] = toNumber(row.quantity);
  });
  return { inventory, hasRows: rows.length > 0 };
}

async function savePerriPetInventory(nick, inventory) {
  const extraOwned = petRemake.itemList.filter(x => x.nuevo && toNumber(inventory[x.itemId]) > 0).map(x => x.itemId);
  const rows = [...PERRIPET_ITEM_IDS, ...extraOwned].map((itemId) => ({
      nick: normalizeNick(nick),
      item_id: itemId,
      quantity: Math.min(999999999, toNumber(inventory[itemId])),
      updated_at: nowIso()
    }));
  await upsertRow("shop_perripet_inventory", rows, "nick,item_id", { returning: "minimal" });
  return Object.fromEntries(Object.keys(emptyPerriPetInventory()).map((itemId) => [itemId, toNumber(inventory[itemId])]));
}

async function savePerriPetStateRow(nick, snapshot) {
  await upsertRow("shop_perripet_states", {
    nick: normalizeNick(nick),
    version: Math.max(1, toNumber(snapshot?.version) || 1),
    pet_state: snapshot?.pet && typeof snapshot.pet === "object" ? snapshot.pet : {},
    farm_state: snapshot?.farm && typeof snapshot.farm === "object" ? snapshot.farm : {},
    encounters_state: Array.isArray(snapshot?.encounters) ? snapshot.encounters : [],
    updated_at: nowIso()
  }, "nick", { returning: "minimal" });
}

async function getPerriPetRpgInventory(nick) {
  const rows = await fetchRows("shop_rpg_inventory", {
    filters: { nick: `eq.${normalizeNick(nick)}`, quantity: "gt.0" },
    orderBy: "item_id.asc"
  });
  const byCatalogId = Object.fromEntries(rows.map((row) => [String(row.item_id || ""), Math.max(0, toNumber(row.quantity))]));
  return Object.fromEntries(
    Object.entries(PERRIPET_RPG_ITEM_IDS).map(([perriPetId, catalogId]) => [perriPetId, byCatalogId[catalogId] || 0])
  );
}

async function publicShopPerriPetState(sessionToken, saveEdition) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  return withNickLock(sessionResult.nick, async () => {
  const [storedState, inventory, rpgInventory, storedPerriPetInventory] = await Promise.all([
    getPerriPetStoredState(sessionResult.nick),
    getInventory(sessionResult.nick),
    getPerriPetRpgInventory(sessionResult.nick),
    getPerriPetInventory(sessionResult.nick)
  ]);
  let perriPetInventory = storedPerriPetInventory.inventory;
  if (!storedPerriPetInventory.hasRows && storedState.snapshot) {
    perriPetInventory = await savePerriPetInventory(sessionResult.nick, perriPetInventoryFromSnapshot(storedState.snapshot));
  }
  const restart = saveEdition === 2 && storedState.snapshot?.pet?.remakeSaveVersion !== 2;
  if (storedState.legacy && !restart) {
    inventory.chatarra = Math.max(toNumber(inventory.chatarra), toNumber(storedState.snapshot?.pet?.scrap));
    await saveInventory(sessionResult.nick, inventory);
  }
  // Reset only the save. Inventory is read (or migrated if it was never
  // separated from the legacy save) before the old progress is replaced.
  const bornAt = Date.now();
  const freshSave = {version: 1, farm: {}, encounters: [], pet: {
    remakeSaveVersion: 2, hasActiveCreature: true, stage: "egg", level: 1,
    experience: 0, hp: null, bornAt, updatedAt: bornAt, eggHatchesAt: bornAt + 3600000,
    capsules: storedState.snapshot?.pet?.capsules
  }};
  const snapshot = applyPerriPetInventoryToSnapshot(restart ? freshSave :
    (storedState.snapshot || { version: 1, pet: {}, farm: {}, encounters: [] }), perriPetInventory);
  const serverRevision = String(snapshot.pet?.serverRevision || crypto.randomUUID());
  snapshot.pet = {
    ...snapshot.pet,
    serverRevision,
    coins: Math.max(0, toNumber(inventory.polvoGema)),
    perriCoins: Math.max(0, toNumber(inventory.pc)),
    scrap: Math.max(0, toNumber(inventory.chatarra)),
    rpgInventory,
    testFundsGrantVersion: 1
  };
  if (restart || storedState.legacy || storedState.snapshot?.pet?.serverRevision !== serverRevision) {
    await savePerriPetStateRow(sessionResult.nick, snapshot);
  }
  return {
    ok: true,
    nick: sessionResult.nick,
    snapshot,
    inventory,
    shared: {
      gems: Math.max(0, toNumber(inventory.polvoGema)),
      polvoGema: Math.max(0, toNumber(inventory.polvoGema)),
      perriCoins: Math.max(0, toNumber(inventory.pc)),
      scrap: Math.max(0, toNumber(inventory.chatarra)),
      revision: serverRevision,
      perriPetInventory,
      rpgInventory
    }
  };
  });
}

// Entered through createGames, inside the existing authenticated PostgreSQL transaction,
 // with the shared economy advisory lock and this player's inventory row locked.
async function publicShopPerriPetRemake(sessionToken, petAction) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  return withNickLock(sessionResult.nick, async () => {
    const nick = sessionResult.nick;
    const [stored, sharedInventory, stock] = await Promise.all([
      getPerriPetStoredState(nick), getInventory(nick), getPerriPetInventory(nick)
    ]);
    if (!stored.snapshot || stored.legacy || !stock.hasRows) {
      return {ok:false,error:"perripet_state_not_ready"};
    }
    if (petAction?.accion === 'especial') {
      const k = petAction.tipo;
      if (!['revivirPet','incubadoraMejorada','gemaExperiencia'].includes(k)
          || Object.keys(petAction).some(x => !['accion','tipo'].includes(x))) {
        return {ok:false,error:'invalid_perripet_action'};
      }
      if (toNumber(sharedInventory[k]) < 1) return {ok:false,error:'item_not_owned'};
      const pet = petSpecial.especial(stored.snapshot.pet,k,Date.now());
      if (!pet) return {ok:false,error:'perripet_action_unavailable'};
      const inventory = await patchInventoryFields(nick,{[k]:toNumber(sharedInventory[k])-1});
      const revision = crypto.randomUUID();
      const snapshot = {...stored.snapshot,pet:{...pet,serverRevision:revision}};
      await savePerriPetStateRow(nick,snapshot);
      return {ok:true,snapshot,inventory,shared:{
        gems:toNumber(inventory.polvoGema),polvoGema:toNumber(inventory.polvoGema),
        perriCoins:toNumber(inventory.pc),scrap:toNumber(inventory.chatarra),
        revision,perriPetInventory:stock.inventory,rpgInventory:await getPerriPetRpgInventory(nick)
      }};
    }
    if (['comprar-cuidado','comprar-equipo'].includes(petAction?.accion)) {
      const equipment = await getPerriPetRpgInventory(nick);
      const purchase = petShop.compra({input:petAction,items:stock.inventory,balances:sharedInventory,
        equipo:equipment,preciosRpg:PERRIPET_RPG_SHOP_PRICES,idsRpg:PERRIPET_RPG_ITEM_IDS});
      if (!purchase.ok) return purchase;
      const isEquipment = purchase.moneda === 'chatarra';
      const inventory = await patchInventoryFields(nick,{[purchase.moneda]:purchase.saldo});
      await upsertRow(isEquipment?'shop_rpg_inventory':'shop_perripet_inventory',{
        nick,item_id:purchase.id,quantity:purchase.cantidad,updated_at:nowIso()
      },"nick,item_id",{returning:"minimal"});
      const owned = {...stock.inventory};
      if (isEquipment) equipment[purchase.clave]=purchase.cantidad;
      else owned[purchase.id]=purchase.cantidad;
      const revision=crypto.randomUUID();
      const resolved=petRemake.resolver({snapshot:stored.snapshot,owned,balances:inventory,input:{accion:'ver'},
        now:Date.now(),stats:petStats.estadisticas(stored.snapshot.pet)});
      if (!resolved.ok) return resolved;
      const snapshot=applyPerriPetInventoryToSnapshot(resolved.snapshot,owned);
      Object.assign(snapshot.pet,{serverRevision:revision,coins:toNumber(inventory.polvoGema),
        perriCoins:toNumber(inventory.pc),scrap:toNumber(inventory.chatarra),rpgInventory:equipment});
      await savePerriPetStateRow(nick,snapshot);
      return {ok:true,estado:resolved.estado,snapshot,inventory,mensaje:purchase.mensaje,shared:{
        gems:toNumber(inventory.polvoGema),perriCoins:toNumber(inventory.pc),scrap:toNumber(inventory.chatarra),
        revision,perriPetInventory:owned,rpgInventory:equipment
      }};
    }
    const result = petRemake.resolver({
      snapshot: stored.snapshot, owned: stock.inventory, balances: sharedInventory,
      input: petAction, now: Date.now(), stats:petStats.estadisticas(stored.snapshot.pet)
    });
    if (!result.ok) return result;
    const changes = Object.entries(result.itemChanges).map(([itemId,quantity]) => ({
      nick, item_id:itemId, quantity, updated_at:nowIso()
    }));
    if (changes.length) await upsertRow("shop_perripet_inventory",changes,"nick,item_id",{returning:"minimal"});
    const inventory = Object.keys(result.balanceChanges).length
      ? await patchInventoryFields(nick,result.balanceChanges) : sharedInventory;
    const perriPetInventory = {...stock.inventory,...result.itemChanges};
    const revision = crypto.randomUUID();
    applyPerriPetInventoryToSnapshot(result.snapshot,perriPetInventory);
    Object.assign(result.snapshot.pet,{
      serverRevision:revision,
      coins:toNumber(inventory.polvoGema),perriCoins:toNumber(inventory.pc),scrap:toNumber(inventory.chatarra)
    });
    await savePerriPetStateRow(nick,result.snapshot);
    return {ok:true,estado:result.estado,mensaje:result.mensaje,snapshot:result.snapshot,
      inventory,shared:{
        gems:toNumber(inventory.polvoGema),polvoGema:toNumber(inventory.polvoGema),
        perriCoins:toNumber(inventory.pc),scrap:toNumber(inventory.chatarra),
        revision,perriPetInventory,rpgInventory:await getPerriPetRpgInventory(nick)
      }};
  });
}

function getVerifiedPerriPetHarvests(previousSnapshot, incomingSnapshot) {
  const previousPlots = Array.isArray(previousSnapshot?.farm?.plots) ? previousSnapshot.farm.plots : [];
  const incomingPlots = Array.isArray(incomingSnapshot?.farm?.plots) ? incomingSnapshot.farm.plots : [];
  const harvests = { "fruit-purple": 0, "fruit-yellow": 0 };
  previousPlots.forEach((previousPlot, index) => {
    const incomingPlot = incomingPlots[index];
    if (!previousPlot?.planted || incomingPlot?.planted) return;
    const elapsedMs = Math.max(0, Date.now() - Number(previousPlot.updatedAt || Date.now()));
    const wateredMs = (Math.max(0, Math.min(100, Number(previousPlot.water || 0))) / 100) * PERRIPET_FARM_WATER_MS;
    const verifiedGrowth = Math.min(
      PERRIPET_FARM_GROWTH_MS,
      Math.max(0, Number(previousPlot.growthMs || 0)) + Math.min(elapsedMs, wateredMs)
    );
    if (verifiedGrowth < PERRIPET_FARM_GROWTH_MS) return;
    const rewardKey = previousPlot.cropType === "red" ? "fruit-yellow" : "fruit-purple";
    harvests[rewardKey] += 1;
  });
  return harvests;
}

function getVerifiedPerriPetLoot(previousSnapshot, incomingSnapshot) {
  const previousEncounters = Array.isArray(previousSnapshot?.encounters) ? previousSnapshot.encounters : [];
  const incomingEncounters = Array.isArray(incomingSnapshot?.encounters) ? incomingSnapshot.encounters : [];
  const allowedLoot = Object.fromEntries(Object.keys(PERRIPET_LOOT_SALE_PRICES).map((itemId) => [itemId, 0]));
  previousEncounters.forEach((previousEncounter) => {
    const incomingEncounter = incomingEncounters.find((entry) => Number(entry?.slotId) === Number(previousEncounter?.slotId));
    if (previousEncounter?.status !== "ready" || incomingEncounter?.status !== "cooldown") return;
    const enemies = Array.isArray(previousEncounter.enemies) ? previousEncounter.enemies.slice(0, 3) : [];
    enemies.forEach((enemyId) => {
      const loot = PERRIPET_ENEMY_MAX_LOOT[String(enemyId || "")] || {};
      Object.entries(loot).forEach(([itemId, amount]) => {
        allowedLoot[itemId] = toNumber(allowedLoot[itemId]) + toNumber(amount);
      });
    });
  });
  return allowedLoot;
}

async function publicShopPerriPetSave(sessionToken, snapshot) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    return { ok: false, error: "invalid_perripet_state" };
  }

  let safeSnapshot;
  try {
    const encoded = JSON.stringify(snapshot);
    if (encoded.length > 750000) return { ok: false, error: "perripet_state_too_large" };
    safeSnapshot = JSON.parse(encoded);
  } catch {
    return { ok: false, error: "invalid_perripet_state" };
  }

  return withNickLock(sessionResult.nick, async () => {
  const previousState = await getPerriPetStoredState(sessionResult.nick);
  const previousSnapshot = previousState.snapshot;
  const inventory = await getInventory(sessionResult.nick);
  const economyBefore = {
    polvoGema: toNumber(inventory.polvoGema),
    pc: toNumber(inventory.pc),
    chatarra: toNumber(inventory.chatarra)
  };
  const currentPerriPetState = await getPerriPetInventory(sessionResult.nick);
  const currentPerriPetInventory = currentPerriPetState.inventory;
  // Farm and duel have exactly one writer. A stale/partial autosave cannot sell
  // items or turn an absent field into a zero balance on initial hydration.
  if (safeSnapshot.remake === true || previousSnapshot?.encounters?.some(e => Number.isSafeInteger(e?.remakeVersion))) {
    safeSnapshot.farm = previousSnapshot?.farm ?? {};
    safeSnapshot.encounters = previousSnapshot?.encounters ?? [];
    const existingItems = applyPerriPetInventoryToSnapshot({
      pet: {...previousSnapshot?.pet}, farm:{...safeSnapshot.farm}
    },currentPerriPetInventory);
    safeSnapshot.pet = {...safeSnapshot.pet,lootInventory:existingItems.pet.lootInventory};
    safeSnapshot.farm=existingItems.farm;
    if (safeSnapshot.syncBase?.perriPetInventory) {
      for (const id of PERRIPET_ITEM_IDS)
        if (/^(?:loot|seed|fruit|plot|watering)-/.test(id))
          safeSnapshot.syncBase.perriPetInventory[id]=toNumber(currentPerriPetInventory[id]);
    }
  }
  const incomingPet = safeSnapshot.pet && typeof safeSnapshot.pet === "object" ? safeSnapshot.pet : {};
  const previousPet = previousSnapshot?.pet && typeof previousSnapshot.pet === "object" ? previousSnapshot.pet : null;
  const syncBase = safeSnapshot.syncBase && typeof safeSnapshot.syncBase === "object" ? safeSnapshot.syncBase : null;
  const basePet = syncBase || previousPet;
  const currentRevision = String(previousPet?.serverRevision || "");
  const baseRevision = String(syncBase?.revision || "");

  if (currentRevision && baseRevision !== currentRevision) {
    const syncedRpgInventory = await getPerriPetRpgInventory(sessionResult.nick);
    const authoritativeSnapshot = applyPerriPetInventoryToSnapshot(
      previousSnapshot || { version: 1, pet: {}, farm: {}, encounters: [] },
      currentPerriPetInventory
    );
    authoritativeSnapshot.pet = {
      ...(authoritativeSnapshot.pet || {}),
      serverRevision: currentRevision,
      coins: Math.max(0, toNumber(inventory.polvoGema)),
      perriCoins: Math.max(0, toNumber(inventory.pc)),
      scrap: Math.max(0, toNumber(inventory.chatarra)),
      rpgInventory: syncedRpgInventory,
      testFundsGrantVersion: 1
    };
    return {
      ok: false,
      error: "perripet_state_conflict",
      snapshot: authoritativeSnapshot,
      shared: {
        gems: authoritativeSnapshot.pet.coins,
        perriCoins: authoritativeSnapshot.pet.perriCoins,
        scrap: authoritativeSnapshot.pet.scrap,
        revision: currentRevision,
        perriPetInventory: currentPerriPetInventory,
        rpgInventory: syncedRpgInventory
      }
    };
  }

  if (basePet) {
    const previousPerriPetInventory = syncBase?.perriPetInventory && typeof syncBase.perriPetInventory === "object"
      ? syncBase.perriPetInventory
      : perriPetInventoryFromSnapshot(previousSnapshot);
    const incomingPerriPetInventory = perriPetInventoryFromSnapshot(safeSnapshot);
    // El inventario compartido puede cambiar desde PerriRPG, otra pestaña o una
    // recompensa sin que cambie la revision del estado visual de PerriPet. En ese
    // caso no debemos volver a aplicar (ni rechazar) la parte del cambio que ya
    // existe en Supabase. Solo procesamos la diferencia que sigue pendiente.
    const pendingInventoryDelta = (itemId) => {
      const baseAmount = toNumber(previousPerriPetInventory[itemId]);
      const incomingDelta = toNumber(incomingPerriPetInventory[itemId]) - baseAmount;
      const authoritativeDelta = toNumber(currentPerriPetInventory[itemId]) - baseAmount;
      if (incomingDelta > 0 && authoritativeDelta > 0) {
        return Math.max(0, incomingDelta - authoritativeDelta);
      }
      if (incomingDelta < 0 && authoritativeDelta < 0) {
        return Math.min(0, incomingDelta - authoritativeDelta);
      }
      return incomingDelta;
    };
    const positiveDelta = (itemId) => Math.max(0, pendingInventoryDelta(itemId));
    const spentDelta = (itemId) => Math.max(0, -pendingInventoryDelta(itemId));
    const verifiedHarvests = getVerifiedPerriPetHarvests(previousSnapshot, safeSnapshot);
    const verifiedLoot = getVerifiedPerriPetLoot(previousSnapshot, safeSnapshot);
    const unverifiedHarvest = ["fruit-purple", "fruit-yellow"]
      .some((itemId) => positiveDelta(itemId) > toNumber(verifiedHarvests[itemId]));
    const unverifiedLoot = Object.keys(PERRIPET_LOOT_SALE_PRICES)
      .some((itemId) => positiveDelta(itemId) > toNumber(verifiedLoot[itemId]));
    const requiredGemSpend = (positiveDelta("capsule-g") * 500)
      + (positiveDelta("egg-green") * 500)
      + (positiveDelta("food-normal") * 10)
      + (positiveDelta("food-prime") * 100);
    const reviveGemSpend = previousPet
      && previousPet.hasActiveCreature !== false
      && previousPet.stage !== "egg"
      && previousPet.hp !== null
      && previousPet.hp !== undefined
      && Number(previousPet.hp) <= 0
      && Number(incomingPet.hp) > 0
      ? 5000
      : 0;
    const totalGemSpend = requiredGemSpend + reviveGemSpend;
    if (unverifiedHarvest || unverifiedLoot || totalGemSpend > toNumber(inventory.polvoGema)) {
      return {
        ok: false,
        error: "invalid_perripet_economy",
        reason: unverifiedHarvest
          ? "unverified_harvest"
          : unverifiedLoot
            ? "unverified_loot"
            : "insufficient_gems"
      };
    }
    inventory.polvoGema = toNumber(inventory.polvoGema) - totalGemSpend;
    inventory.pc = Math.max(
      0,
      toNumber(inventory.pc) + ((spentDelta("fruit-purple") + spentDelta("fruit-yellow")) * 100)
    );
    const lootSaleRevenue = Object.entries(PERRIPET_LOOT_SALE_PRICES)
      .reduce((total, [itemId, price]) => total + (spentDelta(itemId) * price), 0);
    const farmPurchaseCost = ((positiveDelta("seed-green") + positiveDelta("seed-red")) * 10)
      + (positiveDelta("plot-unlock") * 1000)
      + (positiveDelta("watering-can-gold") * 100);
    for (const itemId of PERRIPET_ITEM_IDS) {
      const delta = Math.trunc(pendingInventoryDelta(itemId));
      currentPerriPetInventory[itemId] = Math.max(0, toNumber(currentPerriPetInventory[itemId]) + delta);
    }

    const previousRpg = syncBase?.rpgInventory && typeof syncBase.rpgInventory === "object"
      ? syncBase.rpgInventory
      : previousPet?.rpgInventory && typeof previousPet.rpgInventory === "object" ? previousPet.rpgInventory : {};
    const incomingRpg = incomingPet.rpgInventory && typeof incomingPet.rpgInventory === "object" ? incomingPet.rpgInventory : {};
    const currentRpg = await getPerriPetRpgInventory(sessionResult.nick);
    let rpgPurchaseCost = 0;
    for (const [perriPetId, catalogId] of Object.entries(PERRIPET_RPG_ITEM_IDS)) {
      const increase = Math.max(0, Math.trunc(toNumber(incomingRpg[perriPetId]) - toNumber(previousRpg[perriPetId])));
      if (increase <= 0) continue;
      rpgPurchaseCost += increase * Math.max(0, Number(PERRIPET_RPG_SHOP_PRICES[perriPetId] || 0));
    }
    const availableScrap = toNumber(inventory.chatarra) + lootSaleRevenue;
    if (farmPurchaseCost + rpgPurchaseCost > availableScrap) {
      return { ok: false, error: "invalid_perripet_economy", reason: "insufficient_scrap" };
    }
    for (const [perriPetId, catalogId] of Object.entries(PERRIPET_RPG_ITEM_IDS)) {
      const increase = Math.max(0, Math.trunc(toNumber(incomingRpg[perriPetId]) - toNumber(previousRpg[perriPetId])));
      if (increase <= 0) continue;
      await upsertRow("shop_rpg_inventory", {
        nick: sessionResult.nick,
        item_id: catalogId,
        quantity: Math.min(9999, toNumber(currentRpg[perriPetId]) + increase),
        updated_at: nowIso()
      }, "nick,item_id", { returning: "minimal" });
    }
    inventory.chatarra = availableScrap - farmPurchaseCost - rpgPurchaseCost;
  }

  let savedInventory = inventory;
  if (basePet) {
    // PerriPet guarda su estado con frecuencia. Solo debe escribir las monedas que
    // realmente hayan cambiado; regrabar la fila completa borraba premios o ajustes
    // realizados simultáneamente por otros minijuegos o desde Supabase.
    const economyPatch = {};
    if (toNumber(inventory.polvoGema) !== economyBefore.polvoGema) economyPatch.polvo_gema = toNumber(inventory.polvoGema);
    if (toNumber(inventory.pc) !== economyBefore.pc) economyPatch.pc = toNumber(inventory.pc);
    if (toNumber(inventory.chatarra) !== economyBefore.chatarra) economyPatch.chatarra = toNumber(inventory.chatarra);
    if (Object.keys(economyPatch).length) {
      economyPatch.updated_at = nowIso();
      const updatedRows = await updateRows("shop_inventories", economyPatch, {
        nick: `eq.${sessionResult.nick}`
      }, { returning: "representation" });
      savedInventory = Array.isArray(updatedRows) && updatedRows[0]
        ? rowToInventory(updatedRows[0])
        : await getInventory(sessionResult.nick);
    }
  }
  const syncedPerriPetInventory = await savePerriPetInventory(sessionResult.nick, currentPerriPetInventory);
  const syncedRpgInventory = await getPerriPetRpgInventory(sessionResult.nick);
  applyPerriPetInventoryToSnapshot(safeSnapshot, syncedPerriPetInventory);
  const serverRevision = crypto.randomUUID();
  safeSnapshot.pet = {
    ...safeSnapshot.pet,
    serverRevision,
    coins: Math.max(0, toNumber(savedInventory.polvoGema)),
    perriCoins: Math.max(0, toNumber(savedInventory.pc)),
    scrap: Math.max(0, toNumber(savedInventory.chatarra)),
    rpgInventory: syncedRpgInventory,
    testFundsGrantVersion: 1
  };
  // The edition is server-owned; an older tab must not unset it.
  delete safeSnapshot.pet.remakeSaveVersion;
  if (previousPet?.remakeSaveVersion === 2) safeSnapshot.pet.remakeSaveVersion = 2;
  safeSnapshot.savedAt = Date.now();
  delete safeSnapshot.syncBase;

  await savePerriPetStateRow(sessionResult.nick, safeSnapshot);

  return {
    ok: true,
    inventory: savedInventory,
    shared: {
      gems: safeSnapshot.pet.coins,
      polvoGema: safeSnapshot.pet.coins,
      perriCoins: safeSnapshot.pet.perriCoins,
      scrap: safeSnapshot.pet.scrap,
      revision: serverRevision,
      perriPetInventory: syncedPerriPetInventory,
      rpgInventory: syncedRpgInventory
    }
  };
  });
}

async function publicShopRpgPurchase(sessionToken, itemId, quantity) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  const requestedQuantity = [1, 5, 30].includes(Number(quantity)) ? Number(quantity) : 1;
  const result = await supabaseRequest("rpc/shop_rpg_purchase_items", {
    method: "POST",
    body: JSON.stringify({ p_nick: sessionResult.nick, p_item_id: String(itemId || "").trim(), p_quantity: requestedQuantity })
  });
  if (!result?.ok) return result || { ok: false, error: "rpg_purchase_failed" };
  return { ok: true, purchase: result, ...(await buildRpgState(sessionResult.nick)) };
}

async function publicShopRpgEquipArmor(sessionToken, slot, itemId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  const result = await supabaseRequest("rpc/shop_rpg_equip_armor", {
    method: "POST",
    body: JSON.stringify({
      p_nick: sessionResult.nick,
      p_slot: String(slot || "").trim(),
      p_item_id: String(itemId || "").trim()
    })
  });
  if (!result?.ok) return result || { ok: false, error: "rpg_equip_failed" };
  return { ok: true, equipment: result, ...(await buildRpgState(sessionResult.nick)) };
}

async function publicShopRpgSetLoadout(sessionToken, itemId, enabled) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  const normalizedItemId = String(itemId || "").trim();
  const globalInventoryKey = PERRIRPG_GLOBAL_ITEM_KEYS[normalizedItemId];
  if (globalInventoryKey) {
    return withNickLock(sessionResult.nick, async () => {
      if (enabled) {
        const inventory = await getInventory(sessionResult.nick);
        if (toNumber(inventory[globalInventoryKey]) <= 0) {
          return { ok: false, error: "item_not_owned" };
        }
        await upsertRow("shop_rpg_loadout", {
          nick: sessionResult.nick,
          item_id: normalizedItemId,
          enabled: true,
          updated_at: nowIso()
        }, "nick,item_id", { returning: "minimal" });
      } else {
        await deleteRows("shop_rpg_loadout", {
          nick: `eq.${sessionResult.nick}`,
          item_id: `eq.${normalizedItemId}`
        }, { returning: "minimal" });
      }
      return { ok: true, ...(await buildRpgState(sessionResult.nick)) };
    });
  }
  const result = await supabaseRequest("rpc/shop_rpg_set_loadout", {
    method: "POST",
    body: JSON.stringify({
      p_nick: sessionResult.nick,
      p_item_id: String(itemId || "").trim(),
      p_enabled: Boolean(enabled)
    })
  });
  if (!result?.ok) return result || { ok: false, error: "rpg_loadout_failed" };
  return { ok: true, loadoutChange: result, ...(await buildRpgState(sessionResult.nick)) };
}

async function publicShopRpgConsume(sessionToken, itemId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  return withNickLock(`rpg-combat:${sessionResult.nick}`, async () => {
  const catalogItem = await fetchRow("shop_rpg_catalog", {
    filters: { item_id: `eq.${String(itemId || "").trim()}`, enabled: "eq.true" }
  });
  if (!catalogItem || !["weapon","shield","potion"].includes(catalogItem.kind)) return { ok: false, error: "invalid_item" };
  const globalInventoryKey = PERRIRPG_GLOBAL_ITEM_KEYS[String(catalogItem.item_id || "")];
  if (globalInventoryKey) {
    return withNickLock(sessionResult.nick, async () => {
      const inventory = await getInventory(sessionResult.nick);
      const currentQuantity = toNumber(inventory[globalInventoryKey]);
      if (currentQuantity <= 0) return { ok: false, error: "item_not_owned" };
      const savedInventory = await patchInventoryFields(sessionResult.nick, {
        [globalInventoryKey]: currentQuantity - 1
      });
      await insertRow("shop_rpg_ledger", {
        nick: sessionResult.nick,
        action: "consume",
        item_id: catalogItem.item_id,
        quantity_delta: -1,
        details: { source: "shop_inventories" }
      }, { returning: "minimal" });
      if (toNumber(savedInventory[globalInventoryKey]) <= 0) {
        await deleteRows("shop_rpg_loadout", {
          nick: `eq.${sessionResult.nick}`,
          item_id: `eq.${catalogItem.item_id}`
        }, { returning: "minimal" });
      }
      return {
        ok: true,
        consumption: {
          itemId: catalogItem.item_id,
          quantity: Math.max(0, toNumber(savedInventory[globalInventoryKey]))
        }
      };
    });
  }
  const result = await supabaseRequest("rpc/shop_rpg_consume_item", {
    method: "POST",
    body: JSON.stringify({ p_nick: sessionResult.nick, p_item_id: catalogItem.item_id, p_quantity: 1 })
  });
  if (!result?.ok) return result || { ok: false, error: "rpg_consume_failed" };
  return { ok: true, consumption: result };
  });
}

async function publicShopConsumeSpecialItem(sessionToken, itemKey) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  const normalizedItemKey = String(itemKey || "").trim();
  if (!SPECIAL_ITEM_KEYS.has(normalizedItemKey)) {
    return { ok: false, error: "invalid_special_item" };
  }

  return withNickLock(sessionResult.nick, async () => {
    const inventory = await getInventory(sessionResult.nick);
    const currentQuantity = toNumber(inventory[normalizedItemKey]);
    if (currentQuantity <= 0) {
      return { ok: false, error: "item_not_owned", inventory };
    }
    const fields = {
      [normalizedItemKey]: currentQuantity - 1
    };
    const savedInventory = await patchInventoryFields(sessionResult.nick, fields);
    await appendActivity(
      sessionResult.nick,
      "Objeto especial",
      `${normalizedItemKey} usado`,
      "Consumo: 1"
    );
    return { ok: true, itemKey: normalizedItemKey, inventory: savedInventory };
  });
}

async function publicShopOpenRewardContainer(sessionToken, itemKey, openId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  const normalizedItemKey = String(itemKey || "").trim();
  if (!Object.prototype.hasOwnProperty.call(REWARD_CONTAINER_ITEMS, normalizedItemKey)) {
    return { ok: false, error: "invalid_reward_container" };
  }
  const normalizedOpenId = String(openId || "").trim();
  if (!normalizedOpenId) return { ok: false, error: "missing_container_open_id" };

  return withNickLock(sessionResult.nick, async () => runIdempotentOperation(
    normalizedOpenId,
    "publicShopOpenRewardContainer",
    sessionResult.nick,
    async () => {
      const inventory = await getInventory(sessionResult.nick);
      const currentQuantity = toNumber(inventory[normalizedItemKey]);
      if (currentQuantity <= 0) {
        return { ok: false, error: "item_not_owned", inventory };
      }

      if (normalizedItemKey === "bolsaGemas") {
        const roll = pickWeightedEntry([
          { quantity: 100, weight: 60 },
          { quantity: 200, weight: 30 },
          { quantity: 300, weight: 10 }
        ]);
        const amount = toNumber(roll?.quantity || 100);
        const savedInventory = await patchInventoryFields(sessionResult.nick, {
          bolsaGemas: currentQuantity - 1,
          polvoGema: toNumber(inventory.polvoGema) + amount
        });
        const reward = buildInventoryReward("polvoGema", amount);
        await appendActivity(sessionResult.nick, "Bolsa de Gemas", reward.label, "Consumo: 1 bolsa");
        return { ok: true, itemKey: normalizedItemKey, inventory: savedInventory, reward };
      }

      if (normalizedItemKey === "bolsaChatarra") {
        const roll = pickWeightedEntry([
          { quantity: 35, weight: 60 },
          { quantity: 70, weight: 30 },
          { quantity: 120, weight: 10 }
        ]);
        const amount = toNumber(roll?.quantity || 35);
        const savedInventory = await patchInventoryFields(sessionResult.nick, {
          bolsaChatarra: currentQuantity - 1,
          chatarra: toNumber(inventory.chatarra) + amount
        });
        const reward = {
          kind: "chatarra",
          label: `${amount} Chatarra`,
          quantity: amount,
          image: "./assets/icono-chatarra.png",
          inventoryDelta: { chatarra: amount }
        };
        await appendActivity(sessionResult.nick, "Bolsa de Chatarra", reward.label, "Consumo: 1 bolsa");
        return { ok: true, itemKey: normalizedItemKey, inventory: savedInventory, reward };
      }

      if (normalizedItemKey === "bolsaEspecial") {
        const reward = buildRandomSpecialItemReward(true);
        const rewardEntry = Object.entries(reward?.inventoryDelta || {})[0];
        if (!reward || !rewardEntry || !INVENTORY_KEYS.includes(rewardEntry[0])) {
          return { ok: false, error: "special_reward_unavailable", inventory };
        }
        const [rewardKey, rewardQuantity] = rewardEntry;
        const savedInventory = await patchInventoryFields(sessionResult.nick, {
          bolsaEspecial: currentQuantity - 1,
          [rewardKey]: toNumber(inventory[rewardKey]) + toNumber(rewardQuantity)
        });
        await appendActivity(sessionResult.nick, "Bolsa Especial", reward.label, "Consumo: 1 bolsa");
        return { ok: true, itemKey: normalizedItemKey, inventory: savedInventory, reward };
      }

      const selectedWeapon = WEAPON_BOX_REWARDS[randomInt(0, WEAPON_BOX_REWARDS.length - 1)] || WEAPON_BOX_REWARDS[0];
      const existingRow = await fetchRow("shop_rpg_inventory", {
        filters: {
          nick: `eq.${sessionResult.nick}`,
          item_id: `eq.${selectedWeapon.itemId}`
        }
      });
      const savedInventory = await patchInventoryFields(sessionResult.nick, {
        cajitaArmas: currentQuantity - 1
      });
      try {
        await upsertRow("shop_rpg_inventory", {
          nick: sessionResult.nick,
          item_id: selectedWeapon.itemId,
          quantity: Math.min(999999999, toNumber(existingRow?.quantity) + 10),
          updated_at: nowIso()
        }, "nick,item_id", { returning: "minimal" });
        await insertRow("shop_rpg_ledger", {
          nick: sessionResult.nick,
          action: "reward",
          item_id: selectedWeapon.itemId,
          quantity_delta: 10,
          details: { source: "cajita_armas" }
        }, { returning: "minimal" });
      } catch (error) {
        await upsertRow("shop_rpg_inventory", {
          nick: sessionResult.nick,
          item_id: selectedWeapon.itemId,
          quantity: Math.max(0, toNumber(existingRow?.quantity)),
          updated_at: nowIso()
        }, "nick,item_id", { returning: "minimal" }).catch(() => null);
        await patchInventoryFields(sessionResult.nick, { cajitaArmas: currentQuantity });
        throw error;
      }
      const reward = {
        kind: "rpgItem",
        label: selectedWeapon.label,
        quantity: 10,
        itemId: selectedWeapon.itemId,
        image: REWARD_CONTAINER_ITEMS.cajitaArmas.image,
        inventoryDelta: {}
      };
      await appendActivity(sessionResult.nick, "Cajita de Armas", reward.label, "Consumo: 1 cajita");
      return { ok: true, itemKey: normalizedItemKey, inventory: savedInventory, reward };
    }
  ));
}

function boundedNumber(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function maximumVerifiedRpgWeaponDamage(catalogItem) {
  if (!catalogItem || String(catalogItem.kind || "") !== "weapon") return 0;
  const stats = catalogItem.stats && typeof catalogItem.stats === "object" ? catalogItem.stats : {};
  const baseDamage = Math.max(0, Number(stats.damage || 0));
  const hits = Math.max(1, Math.min(10, Number(stats.hits || 1)));
  return Math.ceil((baseDamage + 250) * hits * 3);
}

const RPG_SERVER_MARK = 'perrirpg-remake-server-v1';
function rpgServerSnapshot(row){
 return Array.isArray(row?.enemy_statuses)?row.enemy_statuses.find(entry=>entry?.id===RPG_SERVER_MARK)?.snapshot??null:null;
}
async function publicShopRpgRemake(sessionToken,action){
 const who=await requireSession(sessionToken);
 if(!who.ok)return who;
 if(!action||!['start','turn','leave'].includes(action.op)||
    Object.keys(action).some(k=>!['op','id','round','items'].includes(k)))return {ok:false,error:'invalid_request'};
 const nick=who.nick;
 const filter={nick:`eq.${nick}`};
 const row=await fetchRow('shop_rpg_combat_state',{filters:filter});
 const active=rpgServerSnapshot(row);
 if(action.op==='leave'){
  if(!active||active.id!==action.id)return {ok:false,error:'rpg_stale_turn'};
  await deleteRows('shop_rpg_combat_state',filter,{returning:'minimal'});
  return {ok:true};
 }
 const data=await buildRpgState(nick);
 const payload=async(state,reset)=>{
  await upsertRow('shop_rpg_combat_state',{
   nick,round_number:state.round,player_hp:state.player.hp,player_max_hp:state.player.maxHp,
   enemy_hp:state.enemy.hp,enemy_max_hp:state.enemy.maxHp,is_undead:state.player.undead,
   player_statuses:[],enemy_statuses:[{id:RPG_SERVER_MARK,snapshot:state}],
   combat_log:state.events.map(e=>e.message).slice(-20),updated_at:nowIso(),
   ...(reset?{reward_claimed:false}:{})
  },'nick',{returning:'minimal'});
 };
 const result=(state,current,reward=null)=>({
  ok:true,state,nick,catalog:current.catalog,inventory:current.inventory,loadout:current.loadout,reward
 });
 if(action.op==='start'){
  if(active&&!active.result)return result(active,data);
  if(!data.loadout.some(id=>data.inventory[id]>0&&data.catalog.some(i=>i.id===id&&i.kind==='weapon')))return {ok:false,error:'rpg_prepare_weapon'};
  const created=rpgRemake.nueva({...data,id:crypto.randomUUID()});
  await payload(created,true);
  return result(created,data);
 }
 if(!active||action.id!==active.id||action.round!==active.round||active.result)return {ok:false,error:'rpg_stale_turn'};
 const plan=rpgRemake.validar(active,action.items,data.catalog,data.inventory,data.loadout);
 if(!plan.ok)return plan;
 const {next,used}=rpgRemake.resolver(active,plan);
 for(const id of used){
  const consume=await publicShopRpgConsume(sessionToken,id);
  if(!consume.ok)return consume;
 }
 await payload(next,false);
 let reward=null;
 if(next.result==='victory'){
  reward=await supabaseRequest('rpc/shop_rpg_claim_boss_reward',{method:'POST',body:JSON.stringify({p_nick:nick})});
  if(!reward?.ok||!reward.granted)return {ok:false,error:'rpg_reward_failed'};
  await appendActivity(nick,'PerriRPG','Rey Cangrosio IV derrotado',`Victoria en la ronda ${next.round}`);
  const inventory=await getInventory(nick),profile=await getProfile(nick);
  const a=await syncAchievementSystem(nick,inventory,profile);
  await touchPublicUser(nick,inventory,a.profile);
 }
 return result(next,await buildRpgState(nick),reward);
}

async function publicShopRpgSaveCombat(sessionToken, combat) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  const safeCombat = combat && typeof combat === "object" ? combat : {};
  return withNickLock(`rpg-combat:${sessionResult.nick}`, async () => {
  const previousCombat = await fetchRow("shop_rpg_combat_state", {
    select: "enemy_hp,enemy_max_hp,player_hp,player_max_hp,round_number,updated_at,enemy_statuses",
    filters: { nick: `eq.${sessionResult.nick}` }
  });
  if (rpgServerSnapshot(previousCombat) || (Array.isArray(safeCombat.enemyStatuses)&&safeCombat.enemyStatuses.some(s => s?.id === RPG_SERVER_MARK))) return {ok:false,error:"rpg_server_managed"};
  const row = {
    nick: sessionResult.nick,
    round_number: Math.floor(boundedNumber(safeCombat.round, 1, 10000, 1)),
    player_hp: boundedNumber(safeCombat.playerHp, -100000, 1000000, 0),
    player_max_hp: boundedNumber(safeCombat.playerMaxHp, 1, 1000000, 100),
    enemy_hp: boundedNumber(safeCombat.enemyHp, 0, 1000000, 5000),
    enemy_max_hp: boundedNumber(safeCombat.enemyMaxHp, 1, 1000000, 5000),
    is_undead: Boolean(safeCombat.undead),
    player_statuses: Array.isArray(safeCombat.playerStatuses) ? safeCombat.playerStatuses.slice(0, 20) : [],
    enemy_statuses: Array.isArray(safeCombat.enemyStatuses) ? safeCombat.enemyStatuses.slice(0, 20) : [],
    combat_log: Array.isArray(safeCombat.log) ? safeCombat.log.slice(-20).map((entry) => String(entry).slice(0, 500)) : [],
    updated_at: nowIso()
  };
  if (!previousCombat && (row.enemy_max_hp !== 5000 || row.enemy_hp !== 5000 || row.player_max_hp > 5000 || row.player_hp > row.player_max_hp)) {
    return { ok: false, error: "invalid_rpg_combat_state" };
  }
  if (previousCombat) {
    const previousRound = Math.max(1, Math.floor(Number(previousCombat.round_number || 1)));
    const previousEnemyHp = Math.max(0, Number(previousCombat.enemy_hp || 0));
    const previousEnemyMaxHp = Math.max(1, Number(previousCombat.enemy_max_hp || 5000));
    const previousPlayerHp = Number(previousCombat.player_hp || 0);
    const previousPlayerMaxHp = Math.max(1, Number(previousCombat.player_max_hp || 1));
    if (row.round_number < previousRound || row.round_number > previousRound + 1
      || row.enemy_max_hp !== previousEnemyMaxHp || row.enemy_hp > previousEnemyHp
      || row.player_max_hp !== previousPlayerMaxHp || row.player_hp > row.player_max_hp) {
      return { ok: false, error: "invalid_rpg_combat_state" };
    }
    const consumedRows = await fetchRows("shop_rpg_ledger", {
      filters: {
        nick: `eq.${sessionResult.nick}`,
        action: "eq.consume",
        created_at: `gt.${String(previousCombat.updated_at || "")}`
      },
      orderBy: "created_at.asc",
      limit: 20
    });
    const catalogRows = await fetchRows("shop_rpg_catalog", { filters: { enabled: "eq.true" } });
    const catalogById = Object.fromEntries(catalogRows.map((item) => [String(item.item_id || ""), item]));
    const maximumDamage = consumedRows.reduce(
      (total, entry) => total + maximumVerifiedRpgWeaponDamage(catalogById[String(entry.item_id || "")]),
      0
    );
    const maximumHealing = consumedRows.reduce((total, entry) => {
      const item = catalogById[String(entry.item_id || "")];
      if (String(item?.kind || "") !== "potion") return total;
      return total + (item?.stats?.healFull
        ? previousPlayerMaxHp
        : Math.max(0, Number(item?.stats?.heal || 0)));
    }, 0);
    if (previousEnemyHp - row.enemy_hp > maximumDamage
      || row.player_hp > Math.min(row.player_max_hp, previousPlayerHp + maximumHealing + Math.ceil(maximumDamage * 0.1))) {
      return { ok: false, error: "unverified_rpg_combat_result" };
    }
  }
  await upsertRow("shop_rpg_combat_state", row, "nick", { returning: "minimal" });
  const bossDefeatedNow = Boolean(previousCombat) && Number(previousCombat.enemy_hp || 0) > 0 && row.enemy_hp <= 0;
  if (!bossDefeatedNow) return { ok: true };

  const bossReward = await supabaseRequest("rpc/shop_rpg_claim_boss_reward", {
    method: "POST",
    body: JSON.stringify({ p_nick: sessionResult.nick })
  });
  await appendActivity(sessionResult.nick, "PerriRPG", "Rey Cangrosio IV derrotado", `Victoria en la ronda ${row.round_number}`);
  const inventory = await getInventory(sessionResult.nick);
  const profile = await getProfile(sessionResult.nick);
  const achievementResult = await syncAchievementSystem(sessionResult.nick, inventory, profile);
  await touchPublicUser(sessionResult.nick, inventory, achievementResult.profile);
  return {
    ok: true,
    bossDefeated: true,
    bossReward,
    inventory,
    profile: achievementResult.profile,
    achievementSystem: achievementResult.achievementSystem
  };
  });
}

async function publicShopRpgClearCombat(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  return withNickLock(`rpg-combat:${sessionResult.nick}`, async () => {
    const filter={nick:`eq.${sessionResult.nick}`};
    if(rpgServerSnapshot(await fetchRow("shop_rpg_combat_state",{filters:filter})))return {ok:false,error:"rpg_server_managed"};
    await deleteRows("shop_rpg_combat_state",filter,{ returning: "minimal" });
    return { ok: true };
  });
}

async function publicShopSetLogo(sessionToken, logoId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  const logoCatalog = await listLogoCatalog();
  const knownLogoIds = new Set(logoCatalog.map((entry) => entry.id));

  const normalizedLogoId = normalizePublicLogoId(logoId, knownLogoIds);
  if (!normalizedLogoId) {
    return {
      ok: false,
      error: "invalid_logo"
    };
  }

  return withNickLock(sessionResult.nick, async () => {
    const profile = await getProfile(sessionResult.nick);
    if (!profile.ownedLogoIds.includes(normalizedLogoId)) {
      return {
        ok: false,
        error: "logo_not_owned",
        profile
      };
    }

    const nextProfile = {
      ...profile,
      selectedLogoId: normalizedLogoId
    };
    const savedProfile = await saveProfile(sessionResult.nick, nextProfile);
    const inventory = await getInventory(sessionResult.nick);
    await touchPublicUser(sessionResult.nick, inventory, savedProfile);
    return {
      ok: true,
      nick: sessionResult.nick,
      profile: savedProfile,
      logoCatalog
    };
  });
}

async function publicShopSetTitle(sessionToken, achievementId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  const normalizedAchievementId = String(achievementId || "").trim();
  if (normalizedAchievementId && !ACHIEVEMENT_ID_SET.has(normalizedAchievementId)) {
    return { ok: false, error: "invalid_title" };
  }
  return withNickLock(sessionResult.nick, async () => {
    const inventory = await getInventory(sessionResult.nick);
    let profile = await getProfile(sessionResult.nick);
    const achievementResult = await syncAchievementSystem(sessionResult.nick, inventory, profile);
    profile = achievementResult.profile;
    if (normalizedAchievementId && !achievementResult.achievementSystem.unlockedIds.includes(normalizedAchievementId)) {
      return { ok: false, error: "title_locked", profile, achievementSystem: achievementResult.achievementSystem };
    }
    const savedProfile = await saveProfile(sessionResult.nick, { ...profile, selectedTitleId: normalizedAchievementId });
    await touchPublicUser(sessionResult.nick, inventory, savedProfile);
    return {
      ok: true,
      profile: savedProfile,
      achievementSystem: { ...achievementResult.achievementSystem, selectedTitleId: normalizedAchievementId }
    };
  });
}

async function adminListLogoCatalog() {
  return {
    ok: true,
    logoCatalog: await listLogoCatalog()
  };
}

async function adminGrantLogo(nick, logoId) {
  const normalizedNick = await ensurePlayer(nick);
  if (!normalizedNick) {
    return { ok: false, error: "missing_nick" };
  }

  const logoCatalog = await listLogoCatalog();
  const knownLogoIds = new Set(logoCatalog.map((entry) => entry.id));
  const normalizedLogoId = normalizePublicLogoId(logoId, knownLogoIds);
  if (!normalizedLogoId) {
    return { ok: false, error: "invalid_logo", logoCatalog };
  }

  const profile = await getProfile(normalizedNick);
  const nextOwnedLogoIds = profile.ownedLogoIds.includes(normalizedLogoId)
    ? profile.ownedLogoIds.slice()
    : [...profile.ownedLogoIds, normalizedLogoId];
  const savedProfile = await saveProfile(normalizedNick, {
    ...profile,
    ownedLogoIds: nextOwnedLogoIds
  });
  const inventory = await getInventory(normalizedNick);
  await touchPublicUser(normalizedNick, inventory, savedProfile);

  return {
    ok: true,
    nick: normalizedNick,
    profile: savedProfile,
    logoCatalog
  };
}

async function adminRevokeLogo(nick, logoId) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return { ok: false, error: "missing_nick" };
  }

  const logoCatalog = await listLogoCatalog();
  const knownLogoIds = new Set(logoCatalog.map((entry) => entry.id));
  const normalizedLogoId = normalizePublicLogoId(logoId, knownLogoIds);
  if (!normalizedLogoId) {
    return { ok: false, error: "invalid_logo", logoCatalog };
  }
  if (normalizedLogoId === DEFAULT_LOGO_ID) {
    return { ok: false, error: "cannot_revoke_default", logoCatalog };
  }

  const profile = await getProfile(normalizedNick);
  const nextOwnedLogoIds = profile.ownedLogoIds.filter((entry) => entry !== normalizedLogoId);
  const savedProfile = await saveProfile(normalizedNick, {
    ...profile,
    ownedLogoIds: nextOwnedLogoIds,
    selectedLogoId: profile.selectedLogoId === normalizedLogoId ? DEFAULT_LOGO_ID : profile.selectedLogoId
  });
  const inventory = await getInventory(normalizedNick);
  await touchPublicUser(normalizedNick, inventory, savedProfile);

  return {
    ok: true,
    nick: normalizedNick,
    profile: savedProfile,
    logoCatalog
  };
}

async function publicShopListUsers(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  return {
    ok: true,
    users: await listPublicShopUsers()
  };
}

async function publicShopPurchase(sessionToken, itemKey, amount) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  return withNickLock(sessionResult.nick, async () => {
    const normalizedItemKey = String(itemKey || "").trim();
    let normalizedAmount = Math.max(1, Math.floor(Number(amount || 1)));
    const item = SHOP_ITEMS[normalizedItemKey];
    const inventory = await getInventory(sessionResult.nick);
    if (!item) {
      return {
        ok: false,
        error: "invalid_item",
        nick: sessionResult.nick,
        inventory
      };
    }

    const currencyKey = String(item.currencyKey || "pc");
    const currencyLabel = String(item.currencyLabel || (currencyKey === "polvoGema" ? "Gemas" : "PC"));
    const totalPrice = item.price * normalizedAmount;
    if (toNumber(inventory[currencyKey]) < totalPrice) {
      return {
        ok: false,
        error: `not_enough_${currencyKey}`,
        nick: sessionResult.nick,
        inventory,
        price: totalPrice,
        currencyKey,
        currencyLabel
      };
    }

    if (normalizedItemKey !== "llaves" && !item.maxPerUser) {
      normalizedAmount = 1;
      if (getOwnedChainCount(inventory, normalizedItemKey) > 0) {
        return {
          ok: false,
          error: "already_owned",
          nick: sessionResult.nick,
          inventory,
          price: totalPrice,
          currencyKey,
          currencyLabel
        };
      }
    }
    if (item.maxPerUser) {
      normalizedAmount = 1;
      const ownedAmount = Math.max(0, toNumber(inventory[normalizedItemKey]));
      if (ownedAmount >= item.maxPerUser) {
        return {
          ok: false,
          error: "max_owned_reached",
          nick: sessionResult.nick,
          inventory,
          price: totalPrice,
          currencyKey,
          currencyLabel,
          maxPerUser: item.maxPerUser
        };
      }
    }

    const nextInventory = { ...inventory };
    nextInventory[currencyKey] = Math.max(0, toNumber(nextInventory[currencyKey]) - (item.price * normalizedAmount));
    nextInventory[normalizedItemKey] = toNumber(nextInventory[normalizedItemKey]) + normalizedAmount;

    const savedInventory = await saveInventory(sessionResult.nick, nextInventory);
    const profile = await getProfile(sessionResult.nick);
    await touchPublicUser(sessionResult.nick, savedInventory, profile);
    await updateRows("shop_access", {
      last_purchase_at: nowIso(),
      updated_at: nowIso()
    }, {
      nick: `eq.${sessionResult.nick}`
    }, { returning: "minimal" });
    await appendActivity(sessionResult.nick, "Tienda", `Compra ${item.label}`, `Compra de ${normalizedAmount} ${item.label} por ${item.price * normalizedAmount} ${currencyLabel}`);

    return {
      ok: true,
      nick: sessionResult.nick,
      itemKey: normalizedItemKey,
      amount: normalizedAmount,
      price: item.price * normalizedAmount,
      currencyKey,
      currencyLabel,
      inventory: savedInventory
    };
  });
}

async function publicShopUpgradeEquipment(sessionToken, gearType, usePerricita) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  return withNickLock(sessionResult.nick, async () => {
    const normalizedGearType = String(gearType || "").trim();
    if (!UPGRADE_PATHS[normalizedGearType]) {
      return {
        ok: false,
        error: "invalid_gear_type",
        nick: sessionResult.nick,
        inventory: await getInventory(sessionResult.nick)
      };
    }

    const inventory = await getInventory(sessionResult.nick);
    const currentStage = getUpgradeStage(inventory, normalizedGearType);
    if (!currentStage) {
      return {
        ok: false,
        error: "gear_not_owned",
        nick: sessionResult.nick,
        inventory
      };
    }

    if (currentStage.isMax) {
      return {
        ok: false,
        error: "already_max_tier",
        nick: sessionResult.nick,
        inventory,
        currentTier: currentStage.currentLabel
      };
    }

    if (toNumber(inventory.polvoGema) < currentStage.cost) {
      return {
        ok: false,
        error: "not_enough_polvoGema",
        nick: sessionResult.nick,
        inventory,
        currentTier: currentStage.currentLabel,
        nextTier: currentStage.nextLabel,
        requiredDust: currentStage.cost
      };
    }

    if (usePerricita && toNumber(inventory.perricita) <= 0) {
      return {
        ok: false,
        error: "not_enough_perricita",
        nick: sessionResult.nick,
        inventory,
        currentTier: currentStage.currentLabel,
        nextTier: currentStage.nextLabel
      };
    }

    const effectiveChance = Math.min(100, currentStage.baseChance + (usePerricita ? currentStage.perricitaBonus : 0));
    const success = Math.random() * 100 < effectiveChance;
    const nextInventory = { ...inventory };
    nextInventory.polvoGema = Math.max(0, toNumber(nextInventory.polvoGema) - currentStage.cost);
    if (usePerricita) {
      nextInventory.perricita = Math.max(0, toNumber(nextInventory.perricita) - 1);
    }
    if (success) {
      nextInventory[currentStage.currentKey] = Math.max(0, toNumber(nextInventory[currentStage.currentKey]) - 1);
      nextInventory[currentStage.nextKey] = toNumber(nextInventory[currentStage.nextKey]) + 1;
    }

    const savedInventory = await saveInventory(sessionResult.nick, nextInventory);
    const profile = await getProfile(sessionResult.nick);
    await touchPublicUser(sessionResult.nick, savedInventory, profile);
    await appendActivity(
      sessionResult.nick,
      "Equipamiento",
      success ? `Upgrade completado (${currentStage.nextLabel})` : `Upgrade fallido (${currentStage.currentLabel})`,
      `${currentStage.currentLabel} -> ${currentStage.nextLabel} | Coste: ${currentStage.cost} Gemas | Exito: ${effectiveChance}%${usePerricita ? " | Perricita: si" : " | Perricita: no"}`
    );

    return {
      ok: true,
      nick: sessionResult.nick,
      success,
      inventory: savedInventory,
      currentTier: currentStage.currentLabel,
      nextTier: currentStage.nextLabel,
      requiredDust: currentStage.cost,
      successChance: effectiveChance,
      usedPerricita: Boolean(usePerricita)
    };
  });
}

function createPerriCasillasBoard() {
  const shuffledSpecialItems = SPECIAL_REWARD_ITEMS.slice();
  for (let index = shuffledSpecialItems.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(0, index);
    [shuffledSpecialItems[index], shuffledSpecialItems[swapIndex]] = [shuffledSpecialItems[swapIndex], shuffledSpecialItems[index]];
  }
  const specialItemsForBoard = shuffledSpecialItems.slice(0, 5).map((item) => buildInventoryReward(item.key, 1));
  let specialItemIndex = 0;
  const cells = PERRI_CASILLAS_REWARDS.flatMap((reward) => (
    Array.from({ length: reward.count }, () => {
      const selectedReward = reward.kind === "specialRandom"
        ? specialItemsForBoard[specialItemIndex++] || buildRandomSpecialItemReward()
        : null;
      return {
        opened: false,
        reward: selectedReward
          ? {
              label: selectedReward.label,
              kind: selectedReward.kind,
              amount: selectedReward.quantity,
              image: selectedReward.image,
              inventoryDelta: selectedReward.inventoryDelta
            }
          : {
              label: reward.label,
              kind: reward.kind,
              amount: reward.amount,
              image: reward.image,
              inventoryDelta: reward.inventoryDelta
            }
      };
    })
  ));
  for (let index = cells.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(0, index);
    [cells[index], cells[swapIndex]] = [cells[swapIndex], cells[index]];
  }
  return cells;
}

function publicPerriCasillasGame(game) {
  const windowStartedMs = Date.parse(String(game.windowStartedAt || ""));
  const storedPlays = Math.max(0, Math.min(PERRI_CASILLAS_MAX_GAMES, Number(game.playsInWindow || 0)));
  const windowActive = storedPlays >= PERRI_CASILLAS_MAX_GAMES && Number.isFinite(windowStartedMs) && Date.now() - windowStartedMs < PERRI_CASILLAS_WINDOW_MS;
  const playsUsed = storedPlays >= PERRI_CASILLAS_MAX_GAMES ? (windowActive ? storedPlays : 0) : storedPlays;
  return {
    roundId: String(game.roundId || ""),
    playsUsed,
    playsRemaining: Math.max(0, PERRI_CASILLAS_MAX_GAMES - playsUsed),
    cooldownUntil: playsUsed >= PERRI_CASILLAS_MAX_GAMES
      ? new Date(windowStartedMs + PERRI_CASILLAS_WINDOW_MS).toISOString()
      : "",
    cells: game.cells.map((cell) => cell.opened
      ? {
          opened: true,
          reward: {
            label: cell.reward.label,
            kind: cell.reward.kind,
            amount: cell.reward.amount,
            image: cell.reward.image
          }
        }
      : { opened: false, reward: null })
  };
}

async function getOrCreatePerriCasillasGame(nick) {
  const row = await fetchRow("perri_casillas_games", {
    filters: { nick: `eq.${normalizeNick(nick)}` }
  });
  const storedCells = row && Array.isArray(row.cells) ? row.cells : [];
  if (row) {
    const storedGame = {
      roundId: String(row.round_id || ""),
      cells: storedCells,
      boardVersion: Math.max(0, Number(row.board_version || 0)),
      playsInWindow: Math.max(0, Number(row.plays_in_window || 0)),
      windowStartedAt: String(row.window_started_at || "")
    };
    const originalPlaysInWindow = storedGame.playsInWindow;
    const originalWindowStartedAt = storedGame.windowStartedAt;
    const needsBoardReset = storedCells.length !== PERRI_CASILLAS_TOTAL || storedGame.boardVersion !== PERRI_CASILLAS_BOARD_VERSION;
    const game = !needsBoardReset
      ? storedGame
      : {
          ...storedGame,
          roundId: crypto.randomUUID(),
          cells: createPerriCasillasBoard(),
          boardVersion: PERRI_CASILLAS_BOARD_VERSION,
          playsInWindow: 0,
          windowStartedAt: ""
        };
    const windowStartedMs = Date.parse(game.windowStartedAt);
    if (game.playsInWindow >= PERRI_CASILLAS_MAX_GAMES && (!Number.isFinite(windowStartedMs) || Date.now() - windowStartedMs >= PERRI_CASILLAS_WINDOW_MS)) {
      game.playsInWindow = 0;
      game.windowStartedAt = "";
    } else if (game.playsInWindow < PERRI_CASILLAS_MAX_GAMES) {
      game.windowStartedAt = "";
    }
    if (needsBoardReset || game.playsInWindow !== originalPlaysInWindow || game.windowStartedAt !== originalWindowStartedAt) {
      await savePerriCasillasGame(nick, game);
    }
    return game;
  }

  const game = {
    roundId: crypto.randomUUID(),
    cells: createPerriCasillasBoard(),
    boardVersion: PERRI_CASILLAS_BOARD_VERSION,
    playsInWindow: 0,
    windowStartedAt: ""
  };
  await upsertRow("perri_casillas_games", {
    nick: normalizeNick(nick),
    round_id: game.roundId,
    cells: game.cells,
    board_version: PERRI_CASILLAS_BOARD_VERSION,
    plays_in_window: game.playsInWindow,
    window_started_at: game.windowStartedAt || null,
    updated_at: nowIso()
  }, "nick", { returning: "minimal" });
  return game;
}

async function savePerriCasillasGame(nick, game) {
  await upsertRow("perri_casillas_games", {
    nick: normalizeNick(nick),
    round_id: game.roundId,
    cells: game.cells,
    board_version: PERRI_CASILLAS_BOARD_VERSION,
    plays_in_window: Math.max(0, Number(game.playsInWindow || 0)),
    window_started_at: game.windowStartedAt || null,
    updated_at: nowIso()
  }, "nick", { returning: "minimal" });
}

async function publicShopGetPerriCasillas(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  const game = await getOrCreatePerriCasillasGame(sessionResult.nick);
  return {
    ok: true,
    nick: sessionResult.nick,
    cost: PERRI_CASILLAS_COST,
    game: publicPerriCasillasGame(game),
    inventory: await getInventory(sessionResult.nick)
  };
}

async function publicShopResetPerriCasillas(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  const game = await getOrCreatePerriCasillasGame(sessionResult.nick);
  return {
    ok: false,
    error: "perri_casillas_round_locked",
    nick: sessionResult.nick,
    cost: PERRI_CASILLAS_COST,
    game: publicPerriCasillasGame(game),
    inventory: await getInventory(sessionResult.nick)
  };
}

async function publicShopOpenPerriCasilla(sessionToken, openId, cellIndex) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  const normalizedOpenId = String(openId || "").trim();
  const normalizedCellIndex = Math.floor(Number(cellIndex));
  if (!normalizedOpenId) {
    return {
      ok: false,
      error: "missing_open_id",
      nick: sessionResult.nick,
      inventory: await getInventory(sessionResult.nick)
    };
  }
  if (!Number.isInteger(normalizedCellIndex) || normalizedCellIndex < 0 || normalizedCellIndex >= PERRI_CASILLAS_TOTAL) {
    return {
      ok: false,
      error: "invalid_cell",
      nick: sessionResult.nick,
      inventory: await getInventory(sessionResult.nick)
    };
  }

  return withNickLock(sessionResult.nick, async () => runIdempotentOperation(
    normalizedOpenId,
    "publicShopOpenPerriCasilla",
    sessionResult.nick,
    async () => {
      const inventory = await getInventory(sessionResult.nick);
      const game = await getOrCreatePerriCasillasGame(sessionResult.nick);
      const cell = game.cells[normalizedCellIndex];
      if (cell.opened) {
        return {
          ok: true,
          nick: sessionResult.nick,
          cost: 0,
          alreadyOpened: true,
          reward: {
            label: cell.reward.label,
            kind: cell.reward.kind,
            amount: cell.reward.amount,
            image: cell.reward.image
          },
          game: publicPerriCasillasGame(game),
          inventory
        };
      }
      if (game.playsInWindow >= PERRI_CASILLAS_MAX_GAMES) {
        const gameForClient = publicPerriCasillasGame(game);
        return {
          ok: false,
          error: "perri_casillas_cooldown",
          nick: sessionResult.nick,
          cost: PERRI_CASILLAS_COST,
          cooldownUntil: gameForClient.cooldownUntil,
          game: gameForClient,
          inventory
        };
      }
      if (toNumber(inventory.monedas) < PERRI_CASILLAS_COST) {
        return {
          ok: false,
          error: "no_monedas",
          nick: sessionResult.nick,
          cost: PERRI_CASILLAS_COST,
          game: publicPerriCasillasGame(game),
          inventory
        };
      }

      // Tableros guardados antes del cambio pueden conservar el boleto antiguo.
      // El boleto_sorteo2 solo se obtiene con PC o canjeando fragmentos.
      const reward = cell.reward.kind === "boletoSorteo2"
        ? { label: "1 Perricofre de minijuego", kind: "perriCofresMinijuego", amount: 1, image: "./assets/perricofres-minijuego-cerrado.png", inventoryDelta: { perriCofresMinijuego: 1 } }
        : { ...cell.reward };
      let profile = await getProfile(sessionResult.nick);
      if (reward.kind === "logoRandom") {
        const logoCatalog = await listLogoCatalog();
        const unknownLogos = listUnknownLogos(profile, logoCatalog);
        const availableLogos = unknownLogos.length ? unknownLogos : logoCatalog;
        const selectedLogo = availableLogos[randomInt(0, Math.max(0, availableLogos.length - 1))] || null;
        if (selectedLogo) {
          reward.label = `Perrilogo: ${selectedLogo.name}`;
          reward.image = selectedLogo.src;
          reward.logoId = selectedLogo.id;
          profile = await saveProfile(sessionResult.nick, {
            ...profile,
            ownedLogoIds: profile.ownedLogoIds.includes(selectedLogo.id)
              ? profile.ownedLogoIds.slice()
              : [...profile.ownedLogoIds, selectedLogo.id]
          });
        }
      }
      cell.reward = reward;
      const inventoryDelta = mergeInventoryDelta({ monedas: -PERRI_CASILLAS_COST }, reward.inventoryDelta || {});
      const savedInventory = await saveInventory(sessionResult.nick, applyInventoryDelta(inventory, inventoryDelta), reward.inventoryDelta);
      cell.opened = true;
      game.playsInWindow += 1;
      if (game.playsInWindow >= PERRI_CASILLAS_MAX_GAMES) {
        game.windowStartedAt = nowIso();
      }
      await savePerriCasillasGame(sessionResult.nick, game);
      await touchPublicUser(sessionResult.nick, savedInventory, profile);
      await appendActivity(
        sessionResult.nick,
        "PerriCasillas",
        reward.label,
        `Coste: ${PERRI_CASILLAS_COST} moneda | Premio: ${reward.label}`
      );

      return {
        ok: true,
        nick: sessionResult.nick,
        cost: PERRI_CASILLAS_COST,
        reward: {
          label: reward.label,
          kind: reward.kind,
          amount: reward.amount,
          image: reward.image,
          logoId: reward.logoId || ""
        },
        game: publicPerriCasillasGame(game),
        inventory: savedInventory,
        profile
      };
    }
  ));
}

async function publicShopPlayCard(sessionToken, reward, cardNumber, forced, playId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  return withNickLock(sessionResult.nick, async () => runIdempotentOperation(playId, "publicShopPlayCard", sessionResult.nick, async () => {
    const rewardDelta = buildCardRewardDelta(reward);
    let inventory = await getInventory(sessionResult.nick);
    let dailyFreePlays = await getDailyFreePlayState(sessionResult.nick);
    const useFreePlay = !forced && Boolean(dailyFreePlays.cardsAvailable);
    if (!rewardDelta) {
      return {
        ok: false,
        error: "invalid_reward",
        nick: sessionResult.nick,
        inventory,
        dailyFreePlays
      };
    }

    if (!forced && !useFreePlay && toNumber(inventory.monedas) <= 0) {
      return {
        ok: false,
        error: "no_monedas",
        nick: sessionResult.nick,
        inventory,
        dailyFreePlays
      };
    }

    if (useFreePlay) {
      const freePlayResult = await consumeDailyFreePlay(sessionResult.nick, "cards");
      dailyFreePlays = freePlayResult.state;
    }

    inventory = applyInventoryDelta(inventory, mergeInventoryDelta((forced || useFreePlay) ? {} : { monedas: -1 }, rewardDelta));
    const savedInventory = await saveInventory(sessionResult.nick, inventory, rewardDelta);
    const profile = await getProfile(sessionResult.nick);
    await touchPublicUser(sessionResult.nick, savedInventory, profile);
    await appendActivity(sessionResult.nick, "Cartas", String(reward || "").trim(), `Carta ${Number(cardNumber || 0) || "?"}${useFreePlay ? " | Tirada gratis diaria: si" : ""}`);

    return {
      ok: true,
      nick: sessionResult.nick,
      reward: String(reward || "").trim(),
      inventory: savedInventory,
      freePlayUsed: useFreePlay,
      dailyFreePlays
    };
  }));
}

async function publicShopOpenChest(sessionToken, chestOpenId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  if (!String(chestOpenId || "").trim()) {
    return {
      ok: false,
      error: "missing_chest_open_id",
      nick: sessionResult.nick,
      items: PUBLIC_SHOP_ITEMS
    };
  }

  return withNickLock(sessionResult.nick, async () => runIdempotentOperation(chestOpenId, "publicShopOpenChest", sessionResult.nick, async () => {
    let inventory = await getInventory(sessionResult.nick);
    const syncResult = await syncRandomKeyState(sessionResult.nick, inventory);
    inventory = syncResult.inventory;
    const rolledChest = rollChestReward();
    const timestamp = nowIso();
    let nextInventory = applyInventoryDelta(inventory, rolledChest.reward.inventoryDelta);

    if (rolledChest.reward.label === "Random Key") {
      await appendRandomKeyTicket(sessionResult.nick, timestamp);
      nextInventory = { ...nextInventory, randomKey: toNumber(nextInventory.randomKey) + 1 };
    }

    const savedInventory = await saveInventory(sessionResult.nick, nextInventory);
    const finalSync = await syncRandomKeyState(sessionResult.nick, savedInventory);
    const profile = await getProfile(sessionResult.nick);
    await touchPublicUser(sessionResult.nick, finalSync.inventory, profile);
    await updateRows("shop_access", {
      last_purchase_at: nowIso(),
      updated_at: nowIso()
    }, {
      nick: `eq.${sessionResult.nick}`
    }, { returning: "minimal" });
    await appendActivity(sessionResult.nick, "Cofre", rolledChest.reward.label, rolledChest.chest.label);

    return {
      ok: true,
      nick: sessionResult.nick,
      chestVariant: rolledChest.chest.variant,
      chestLabel: rolledChest.chest.label,
      reward: rolledChest.reward.label,
      inventory: finalSync.inventory,
      randomKeyTickets: finalSync.randomKeyTickets,
      randomKeyClaims: await listRandomKeyClaimsForNick(sessionResult.nick),
      availableRandomKeys: await countAvailableRandomKeys(),
      items: PUBLIC_SHOP_ITEMS
    };
  }));
}

async function publicShopOpenInventoryChest(sessionToken, chestOpenId, chestType) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  if (!String(chestOpenId || "").trim()) {
    return {
      ok: false,
      error: "missing_chest_open_id",
      nick: sessionResult.nick,
      items: PUBLIC_SHOP_ITEMS
    };
  }

  return withNickLock(sessionResult.nick, async () => runIdempotentOperation(chestOpenId, "publicShopOpenInventoryChest", sessionResult.nick, async () => {
    const normalizedChestType = String(chestType || "perriCofres").trim() || "perriCofres";
    const isMinigameChest = normalizedChestType === "perriCofresMinijuego";
    const chestInventoryKey = isMinigameChest ? "perriCofresMinijuego" : "perriCofres";
    const noChestError = isMinigameChest ? "no_minigame_chests" : "no_perri_chests";
    const inventory = await getInventory(sessionResult.nick);
    if (toNumber(inventory[chestInventoryKey]) <= 0) {
      return {
        ok: false,
        error: noChestError,
        nick: sessionResult.nick,
        inventory,
        items: PUBLIC_SHOP_ITEMS
      };
    }
    const consumeResult = await consumeNextInventoryChestRow(sessionResult.nick, chestInventoryKey);
    if (consumeResult.tracked && !consumeResult.consumed) {
      const syncedInventory = (await syncInventoryChestState(sessionResult.nick, inventory)).inventory;
      return {
        ok: false,
        error: noChestError,
        nick: sessionResult.nick,
        inventory: syncedInventory,
        items: PUBLIC_SHOP_ITEMS
      };
    }

    const openingInventory = consumeResult.tracked
      ? (await syncInventoryChestState(sessionResult.nick, inventory)).inventory
      : inventory;
    const logoCatalog = await listLogoCatalog();
    const profileRow = await fetchRow("shop_profiles", { filters: { nick: `eq.${sessionResult.nick}` } });
    const ownedLogos = Array.isArray(profileRow?.owned_logo_ids) ? profileRow.owned_logo_ids : [];
    const knownLogoIds = new Set([...logoCatalog.map((entry) => entry.id), ...ownedLogos]);
    const profile = profileRow ? rowToProfile(sessionResult.nick, profileRow, knownLogoIds) : await getProfile(sessionResult.nick);
    const rewardBundle = isMinigameChest ? buildMinigameChestRewards() : buildPerriChestRewards(profile, logoCatalog);
    const nextInventory = applyInventoryDelta(
      openingInventory,
      mergeInventoryDelta(consumeResult.tracked ? {} : { [chestInventoryKey]: -1 }, getPerriChestInventoryDelta(rewardBundle))
    );
    const savedInventory = await saveInventory(sessionResult.nick, nextInventory);
    let savedProfile = profile;
    if (rewardBundle.extraReward?.kind === "logo") {
      // Un UPSERT dispara la protección de altas aun cuando el logo de evento ya estaba en el perfil.
      const updatedProfiles = await updateRows("shop_profiles", {
        owned_logo_ids: [...new Set([...ownedLogos, ...profile.ownedLogoIds, rewardBundle.extraReward.logoId])],
        updated_at: nowIso()
      }, { nick: `eq.${sessionResult.nick}` });
      if (updatedProfiles.length !== 1) throw new Error("chest_profile_update_failed");
      savedProfile = rowToProfile(sessionResult.nick, updatedProfiles[0], knownLogoIds);
    }
    await touchPublicUser(sessionResult.nick, savedInventory, savedProfile);
    await updateRows("shop_access", {
      last_purchase_at: nowIso(),
      updated_at: nowIso()
    }, {
      nick: `eq.${sessionResult.nick}`
    }, { returning: "minimal" });
    await appendActivity(
      sessionResult.nick,
      isMinigameChest ? "Perricofre minijuego" : "Perricofre",
      "Apertura desde inventario",
      formatPerriChestSummary(rewardBundle)
    );

    return {
      ok: true,
      nick: sessionResult.nick,
      inventory: savedInventory,
      profile: savedProfile,
      rewardBundle,
      chestType: chestInventoryKey,
      notifications: await listNotificationsForNick(sessionResult.nick),
      unreadNotificationCount: await countUnreadNotificationsForNick(sessionResult.nick)
    };
  }));
}

function createDuelTargetToken(attackerNick, defenderNick) {
  const payload = Buffer.from(JSON.stringify({
    attacker: normalizeNickKey(attackerNick),
    defender: normalizeNick(defenderNick),
    nonce: crypto.randomBytes(8).toString("hex")
  })).toString("base64url");
  const signature = crypto.createHmac("sha256", SUPABASE_SERVICE_ROLE_KEY).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

function readDuelTargetTokenPayload(token, attackerNick) {
  const [payload, signature] = String(token || "").trim().split(".");
  if (!payload || !signature) return null;
  const expectedSignature = crypto.createHmac("sha256", SUPABASE_SERVICE_ROLE_KEY).update(payload).digest("base64url");
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);
  if (signatureBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.attacker !== normalizeNickKey(attackerNick)) return null;
    const defender = normalizeNick(data.defender);
    if (!defender || normalizeNickKey(defender) === normalizeNickKey(attackerNick)) return null;
    return { ...data, defender };
  } catch (error) {
    return null;
  }
}

function readDuelTargetToken(token, attackerNick) {
  const data = readDuelTargetTokenPayload(token, attackerNick);
  return data ? data.defender : null;
}

function getActiveDuelTargetOperationId(attackerNick) {
  return `duel_active_${sha256(normalizeNickKey(attackerNick))}`;
}

async function getActiveDuelTarget(attackerNick) {
  const stored = await getStoredOperation(getActiveDuelTargetOperationId(attackerNick));
  return stored && stored.targetToken ? stored : null;
}

async function saveActiveDuelTarget(attackerNick, target = null) {
  const response = target && target.targetToken
    ? {
        targetToken: String(target.targetToken),
        defenderNick: normalizeNick(target.defenderNick),
        expiresAt: Number(target.expiresAt || 0)
      }
    : { targetToken: "", defenderNick: "", expiresAt: 0 };
  await storeOperation(
    getActiveDuelTargetOperationId(attackerNick),
    "duel_active_target",
    attackerNick,
    response
  );
  return response;
}

async function selectRandomDuelOpponent(attackerNick) {
  const accessRows = await fetchRows("shop_access", {
    select: "nick"
  });
  const attackerKey = normalizeNickKey(attackerNick);
  const candidates = accessRows.map((row) => normalizeNick(row.nick)).filter((nick) => nick && normalizeNickKey(nick) !== attackerKey);
  return candidates.length ? candidates[crypto.randomInt(candidates.length)] : "";
}

async function publicShopGetDuelTarget(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }
  return withNickLock(`duel-target:${sessionResult.nick}`, async () => {
    const activeTarget = await getActiveDuelTarget(sessionResult.nick);
    if (activeTarget) {
      const activePayload = readDuelTargetTokenPayload(activeTarget.targetToken, sessionResult.nick);
      if (activePayload) {
        const attackerInventory = await getInventory(sessionResult.nick);
        return {
          ok: true,
          nick: sessionResult.nick,
          attackerNick: sessionResult.nick,
          defenderNick: activePayload.defender,
          targetToken: activeTarget.targetToken,
          attackerInventory,
          defenderInventory: await getInventory(activePayload.defender),
          duelCount: toNumber(attackerInventory.duelo),
          dailyFreePlays: await getDailyFreePlayState(sessionResult.nick),
          resumed: true
        };
      }
      await saveActiveDuelTarget(sessionResult.nick, null);
    }

    const normalizedDefenderNick = await selectRandomDuelOpponent(sessionResult.nick);
    if (!normalizedDefenderNick) {
      return {
        ok: false,
        error: "no_duel_opponents",
        nick: sessionResult.nick,
        attackerInventory: await getInventory(sessionResult.nick),
        dailyFreePlays: await getDailyFreePlayState(sessionResult.nick)
      };
    }

    const targetToken = createDuelTargetToken(sessionResult.nick, normalizedDefenderNick);
    await saveActiveDuelTarget(sessionResult.nick, {
      targetToken,
      defenderNick: normalizedDefenderNick,
      expiresAt: 0
    });
    const attackerInventory = await getInventory(sessionResult.nick);
    return {
      ok: true,
      nick: sessionResult.nick,
      attackerNick: sessionResult.nick,
      defenderNick: normalizedDefenderNick,
      targetToken,
      attackerInventory,
      defenderInventory: await getInventory(normalizedDefenderNick),
      duelCount: toNumber(attackerInventory.duelo),
      dailyFreePlays: await getDailyFreePlayState(sessionResult.nick)
    };
  });
}

async function publicShopExpireDuelTarget(sessionToken, targetToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) return sessionResult;
  return {
    ok: true,
    expired: false,
    disabled: true,
    attackerInventory: await getInventory(sessionResult.nick)
  };
}

async function publicShopPerformAttack(sessionToken, targetToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }
  const operationId = `duel_${sha256(String(targetToken || ""))}`;
  const storedResult = await getStoredOperation(operationId);
  if (storedResult) {
    return storedResult.expired
      ? { ok: false, error: "invalid_duel_target", expired: true, attackerInventory: storedResult.attackerInventory }
      : storedResult;
  }
  return withNickLock(`duel-target:${sessionResult.nick}`, async () => {
    const activeTarget = await getActiveDuelTarget(sessionResult.nick);
    if (!activeTarget || activeTarget.targetToken !== String(targetToken || "")) {
      return {
        ok: false,
        error: "invalid_duel_target",
        nick: sessionResult.nick,
        attackerInventory: await getInventory(sessionResult.nick)
      };
    }
    const normalizedDefenderNick = readDuelTargetToken(targetToken, sessionResult.nick);
    if (!normalizedDefenderNick) {
      return {
        ok: false,
        error: "invalid_duel_target",
        nick: sessionResult.nick,
        attackerInventory: await getInventory(sessionResult.nick)
      };
    }
    const response = await runIdempotentOperation(operationId, "publicShopPerformAttack", sessionResult.nick, async () => {

  if (normalizeNickKey(normalizedDefenderNick) === normalizeNickKey(sessionResult.nick)) {
    return {
      ok: false,
      error: "same_target",
      nick: sessionResult.nick,
      attackerInventory: await getInventory(sessionResult.nick)
    };
  }

  if (!await playerExists(normalizedDefenderNick)) {
    return {
      ok: false,
      error: "defender_not_found",
      nick: sessionResult.nick,
      attackerInventory: await getInventory(sessionResult.nick),
      dailyFreePlays: await getDailyFreePlayState(sessionResult.nick)
    };
  }

  const attackerInventory = await getInventory(sessionResult.nick);
  const dailyFreePlays = await getDailyFreePlayState(sessionResult.nick);
  if (toNumber(attackerInventory.duelo) <= 0) {
    return {
      ok: false,
      error: "no_duelo",
      nick: sessionResult.nick,
      attackerInventory,
      dailyFreePlays
    };
  }

  const defenderInventory = await getInventory(normalizedDefenderNick);
  const weaponKey = getEquippedAttackWeaponKey(attackerInventory);
  const shieldKey = getEquippedDefenseShieldKey(defenderInventory);
  const outcome = resolvePublicDuelOutcome(attackerInventory, defenderInventory, weaponKey, shieldKey);
  const result = await adminPerformAttack(sessionResult.nick, normalizedDefenderNick, weaponKey, shieldKey, outcome, false);
  const notificationsState = result?.ok
    ? await Promise.all([
        listNotificationsForNick(sessionResult.nick),
        countUnreadNotificationsForNick(sessionResult.nick)
      ])
    : [null, null];
  return {
    ...result,
    attackerNick: sessionResult.nick,
    defenderNick: normalizedDefenderNick,
    weapon: weaponKey,
    shieldType: shieldKey,
    outcome: result?.outcome || outcome,
    dailyFreePlays,
    notifications: notificationsState[0] || undefined,
    unreadNotificationCount: notificationsState[1] || undefined
  };
    });
    if (response?.ok) await saveActiveDuelTarget(sessionResult.nick, null);
    return response;
  });
}

async function publicShopRedeemRandomKey(sessionToken, redeemId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  if (!String(redeemId || "").trim()) {
    return {
      ok: false,
      error: "missing_redeem_id",
      nick: sessionResult.nick,
      items: PUBLIC_SHOP_ITEMS
    };
  }

  return withNickLock(sessionResult.nick, async () => runIdempotentOperation(redeemId, "publicShopRedeemRandomKey", sessionResult.nick, async () => {
    let inventory = await getInventory(sessionResult.nick);
    const syncResult = await syncRandomKeyState(sessionResult.nick, inventory);
    inventory = syncResult.inventory;
    if (toNumber(inventory.randomKey) <= 0) {
      return {
        ok: false,
        error: "no_random_key",
        nick: sessionResult.nick,
        inventory,
        randomKeyTickets: syncResult.randomKeyTickets,
        randomKeyClaims: await listRandomKeyClaimsForNick(sessionResult.nick),
        availableRandomKeys: await countAvailableRandomKeys(),
        items: PUBLIC_SHOP_ITEMS
      };
    }

    const availableEntries = await fetchRows("shop_random_key_pool", {
      select: "id,game,key",
      filters: {
        status: `eq.${RANDOM_KEY_CONFIG.availableStatus}`
      }
    });

    if (!availableEntries.length) {
      return {
        ok: false,
        error: "no_random_keys_available",
        nick: sessionResult.nick,
        inventory,
        randomKeyTickets: syncResult.randomKeyTickets,
        randomKeyClaims: await listRandomKeyClaimsForNick(sessionResult.nick),
        availableRandomKeys: 0,
        items: PUBLIC_SHOP_ITEMS
      };
    }

    const selectedEntry = availableEntries[Math.floor(Math.random() * availableEntries.length)];
    const activeTicketRows = await fetchRows("shop_random_key_tickets", {
      select: "id,obtained_at",
      filters: {
        nick: `eq.${sessionResult.nick}`,
        status: `eq.${RANDOM_KEY_CONFIG.ticketActiveStatus}`
      },
      orderBy: "obtained_at.asc",
      limit: 1
    });
    const oldestTicket = activeTicketRows[0] || null;
    if (oldestTicket) {
      await updateRows("shop_random_key_tickets", {
        status: RANDOM_KEY_CONFIG.ticketRedeemedStatus,
        updated_at: nowIso()
      }, {
        id: `eq.${oldestTicket.id}`
      }, { returning: "minimal" });
    }

    await updateRows("shop_random_key_pool", {
      status: RANDOM_KEY_CONFIG.deliveredStatus,
      assigned_to: sessionResult.nick,
      delivered_at: nowIso()
    }, {
      id: `eq.${selectedEntry.id}`
    }, { returning: "minimal" });

    await insertRow("shop_random_key_claims", {
      id: crypto.randomUUID(),
      nick: sessionResult.nick,
      game: String(selectedEntry.game || "").trim(),
      key: String(selectedEntry.key || "").trim(),
      claimed_at: nowIso()
    }, { returning: "minimal" });

    const finalSync = await syncRandomKeyState(sessionResult.nick, inventory);
    const profile = await getProfile(sessionResult.nick);
    await touchPublicUser(sessionResult.nick, finalSync.inventory, profile);
    await updateRows("shop_access", {
      last_purchase_at: nowIso(),
      updated_at: nowIso()
    }, {
      nick: `eq.${sessionResult.nick}`
    }, { returning: "minimal" });
    await appendActivity(sessionResult.nick, "Random Key", `Canje ${selectedEntry.game}`, `Juego: ${selectedEntry.game}`);

    return {
      ok: true,
      nick: sessionResult.nick,
      inventory: finalSync.inventory,
      redeemedRandomKey: {
        game: String(selectedEntry.game || "").trim(),
        key: String(selectedEntry.key || "").trim(),
        claimedAt: nowIso()
      },
      randomKeyTickets: finalSync.randomKeyTickets,
      randomKeyClaims: await listRandomKeyClaimsForNick(sessionResult.nick),
      availableRandomKeys: await countAvailableRandomKeys(),
      items: PUBLIC_SHOP_ITEMS
    };
  }));
}

async function publicShopClearRandomKeyClaims(sessionToken, clearId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  if (!String(clearId || "").trim()) {
    return {
      ok: false,
      error: "missing_clear_id",
      nick: sessionResult.nick,
      items: PUBLIC_SHOP_ITEMS
    };
  }

  return withNickLock(sessionResult.nick, async () => runIdempotentOperation(clearId, "publicShopClearRandomKeyClaims", sessionResult.nick, async () => {
    const deletedRows = await deleteRows("shop_random_key_claims", {
      nick: `eq.${sessionResult.nick}`
    });
    const inventory = await getInventory(sessionResult.nick);
    const syncResult = await syncRandomKeyState(sessionResult.nick, inventory);
    return {
      ok: true,
      nick: sessionResult.nick,
      removedCount: Array.isArray(deletedRows) ? deletedRows.length : 0,
      inventory: syncResult.inventory,
      randomKeyTickets: syncResult.randomKeyTickets,
      randomKeyClaims: [],
      availableRandomKeys: await countAvailableRandomKeys(),
      items: PUBLIC_SHOP_ITEMS
    };
  }));
}

async function publicShopCraftKey(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  return {
    ok: false,
    error: "keys_disabled",
    nick: sessionResult.nick,
    inventory: await getInventory(sessionResult.nick),
    items: PUBLIC_SHOP_ITEMS
  };
}

async function publicShopClaimDailyPass(sessionToken, claimId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  if (!String(claimId || "").trim()) {
    return {
      ok: false,
      error: "missing_claim_id",
      nick: sessionResult.nick,
      dailyPass: await getDailyPassState(sessionResult.nick)
    };
  }

  return withNickLock(sessionResult.nick, async () => runIdempotentOperation(claimId, "publicShopClaimDailyPass", sessionResult.nick, async () => {
    const currentState = await getDailyPassState(sessionResult.nick);
    if (currentState.notStarted) {
      return {
        ok: false,
        error: "daily_pass_not_started",
        nick: sessionResult.nick,
        dailyPass: currentState
      };
    }
    if (currentState.expired) {
      return {
        ok: false,
        error: "daily_pass_expired",
        nick: sessionResult.nick,
        dailyPass: currentState
      };
    }
    if (currentState.completed) {
      return {
        ok: false,
        error: "daily_pass_completed",
        nick: sessionResult.nick,
        dailyPass: currentState
      };
    }
    if (!currentState.canClaimToday) {
      return {
        ok: false,
        error: "daily_pass_already_claimed_today",
        nick: sessionResult.nick,
        dailyPass: currentState
      };
    }

    const rewardDefinition = getDailyPassRewardDefinition(currentState.currentRewardDay);
    if (!rewardDefinition) {
      return {
        ok: false,
        error: "daily_pass_reward_missing",
        nick: sessionResult.nick,
        dailyPass: currentState
      };
    }

    const inventory = await getInventory(sessionResult.nick);
    const profile = await getProfile(sessionResult.nick);
    const nextInventory = applyInventoryDelta(inventory, buildDailyPassInventoryDelta(rewardDefinition.items));
    const nextProfile = applyDailyPassProfileRewards(profile, rewardDefinition.items);
    const savedInventory = await saveInventory(sessionResult.nick, nextInventory);
    const savedProfile = await saveProfile(sessionResult.nick, nextProfile);
    await touchPublicUser(sessionResult.nick, savedInventory, savedProfile);
    await updateRows("shop_access", {
      daily_pass_claimed_days: currentState.claimedDays + 1,
      daily_pass_last_claim_day: currentState.todayKey,
      updated_at: nowIso()
    }, {
      nick: `eq.${sessionResult.nick}`
    }, { returning: "minimal" });
    await appendActivity(
      sessionResult.nick,
      "Pase diario",
      `Dia ${rewardDefinition.day}`,
      formatDailyPassRewardSummary(rewardDefinition.items)
    );

    return {
      ok: true,
      nick: sessionResult.nick,
      inventory: savedInventory,
      profile: savedProfile,
      dailyPass: await getDailyPassState(sessionResult.nick),
      claimedReward: {
        day: rewardDefinition.day,
        items: rewardDefinition.items.map(mapDailyPassRewardItemForClient)
      }
    };
  }));
}

async function adminGetInventory(nick) {
  const normalizedNick = normalizeNick(nick);
  if (!normalizedNick) {
    return {
      ok: true,
      nick: "",
      inventory: defaultInventory(),
      randomKeyTickets: []
    };
  }

  const row = await fetchRow("shop_inventories", {
    filters: {
      nick: `eq.${normalizedNick}`
    }
  });

  if (!row) {
    return {
      ok: true,
      nick: normalizedNick,
      inventory: defaultInventory(),
      randomKeyTickets: []
    };
  }

  const inventory = rowToInventory(row);
  const syncResult = await syncRandomKeyState(normalizedNick, inventory);
  return {
    ok: true,
    nick: normalizedNick,
    inventory: syncResult.inventory,
    randomKeyTickets: syncResult.randomKeyTickets
  };
}

async function adminListInventory() {
  const rows = await fetchRows("shop_inventories", {
    select: "*",
    orderBy: "nick.asc"
  });

  return {
    ok: true,
    players: rows
      .map((row) => ({
        nick: normalizeNick(row.nick),
        inventory: rowToInventory(row),
        updatedAt: String(row.updated_at || "")
      }))
      .filter((entry) => entry.nick)
  };
}

async function adminAddInventoryItem(nick, resourceKey, amount) {
  const normalizedNick = await ensurePlayer(nick);
  const normalizedKey = String(resourceKey || "").trim();
  const normalizedAmount = Math.max(1, Math.floor(Number(amount || 1)));
  if (!INVENTORY_KEYS.includes(normalizedKey)) {
    return {
      ok: false,
      error: "invalid_resource",
      nick: normalizedNick
    };
  }

  const inventory = await getInventory(normalizedNick);
  const nextInventory = { ...inventory, [normalizedKey]: toNumber(inventory[normalizedKey]) + normalizedAmount };
  const savedInventory = await saveInventory(normalizedNick, nextInventory);
  const profile = await getProfile(normalizedNick);
  await touchPublicUser(normalizedNick, savedInventory, profile);
  await appendActivity(normalizedNick, "Panel OBS", `+${normalizedAmount} ${normalizedKey}`, "Incremento manual desde overlay OBS");

  return {
    ok: true,
    nick: normalizedNick,
    inventory: savedInventory
  };
}

async function adminConsumeResource(nick, resourceKey, amount, activity = null) {
  const normalizedNick = await ensurePlayer(nick);
  const normalizedKey = String(resourceKey || "").trim();
  const normalizedAmount = Math.max(1, Math.floor(Number(amount || 1)));
  if (!INVENTORY_KEYS.includes(normalizedKey)) {
    return {
      ok: false,
      error: "invalid_resource",
      nick: normalizedNick
    };
  }

  const inventory = await getInventory(normalizedNick);
  if (toNumber(inventory[normalizedKey]) < normalizedAmount) {
    return {
      ok: false,
      error: `no_${normalizedKey}`,
      nick: normalizedNick,
      inventory
    };
  }

  const nextInventory = { ...inventory, [normalizedKey]: Math.max(0, toNumber(inventory[normalizedKey]) - normalizedAmount) };
  const savedInventory = await saveInventory(normalizedNick, nextInventory);
  const profile = await getProfile(normalizedNick);
  await touchPublicUser(normalizedNick, savedInventory, profile);
  if (activity && activity.game) {
    await appendActivity(normalizedNick, activity.game, activity.result || "", activity.details || "");
  }

  return {
    ok: true,
    nick: normalizedNick,
    inventory: savedInventory
  };
}

async function adminConsumeCoin(nick, operationId) {
  return withNickLock(nick, async () => runIdempotentOperation(operationId, "adminConsumeCoin", nick, async () => (
    adminConsumeResource(nick, "monedas", 1, {
      game: "Cartas",
      result: "Uso moneda",
      details: "Consumo de 1 moneda para jugar a Cartas"
    })
  )));
}

async function adminConsumeKey(nick) {
  return withNickLock(nick, async () => adminConsumeResource(nick, "llaves", 1));
}

async function adminActivatePremium(nick) {
  const normalizedNick = await ensurePlayer(nick);
  return withNickLock(normalizedNick, async () => {
    const inventory = await getInventory(normalizedNick);
    if (toNumber(inventory.polvoGema) < 500) {
      return {
        ok: false,
        error: "not_enough_polvoGema",
        nick: normalizedNick,
        inventory
      };
    }

    const nextInventory = applyInventoryDelta(inventory, { polvoGema: -500 });
    const savedInventory = await saveInventory(normalizedNick, nextInventory);
    const profile = await getProfile(normalizedNick);
    await touchPublicUser(normalizedNick, savedInventory, profile);
    await appendActivity(normalizedNick, "Ruleta", "Activacion Premium", "Coste: 500 Gemas | Tirada: 1");
    return {
      ok: true,
      nick: normalizedNick,
      inventory: savedInventory
    };
  });
}

async function adminPlayCard(nick, reward, cardNumber, forced, playId) {
  const normalizedNick = await ensurePlayer(nick);
  return withNickLock(normalizedNick, async () => runIdempotentOperation(playId, "adminPlayCard", normalizedNick, async () => {
    const rewardDelta = buildCardRewardDelta(reward);
    let inventory = await getInventory(normalizedNick);
    if (!rewardDelta) {
      return {
        ok: false,
        error: "invalid_reward",
        nick: normalizedNick,
        inventory
      };
    }
    if (!forced && toNumber(inventory.monedas) <= 0) {
      return {
        ok: false,
        error: "no_monedas",
        nick: normalizedNick,
        inventory
      };
    }

    inventory = applyInventoryDelta(inventory, mergeInventoryDelta(forced ? {} : { monedas: -1 }, rewardDelta));
    const savedInventory = await saveInventory(normalizedNick, inventory, rewardDelta);
    const profile = await getProfile(normalizedNick);
    await touchPublicUser(normalizedNick, savedInventory, profile);
    await appendActivity(normalizedNick, "Cartas", String(reward || "").trim(), `Carta ${Number(cardNumber || 0) || "?"}${forced ? " | Tirada gratis" : ""}`);
    return {
      ok: true,
      nick: normalizedNick,
      reward: String(reward || "").trim(),
      inventory: savedInventory
    };
  }));
}

async function adminSpinRuleta(nick, reward, premiumMode, spinId) {
  const normalizedNick = await ensurePlayer(nick);
  return withNickLock(normalizedNick, async () => runIdempotentOperation(spinId, "adminSpinRuleta", normalizedNick, async () => {
    const rewardDelta = buildRuletaRewardDelta(reward);
    let inventory = await getInventory(normalizedNick);
    if (!rewardDelta) {
      return {
        ok: false,
        error: "invalid_reward",
        nick: normalizedNick,
        inventory
      };
    }

    inventory = applyInventoryDelta(inventory, rewardDelta);
    const savedInventory = await saveInventory(normalizedNick, inventory);
    const profile = await getProfile(normalizedNick);
    await touchPublicUser(normalizedNick, savedInventory, profile);
    await appendActivity(
      normalizedNick,
      "Ruleta",
      String(reward || "").trim(),
      premiumMode ? "Modo premium" : ""
    );
    return {
      ok: true,
      nick: normalizedNick,
      reward: String(reward || "").trim(),
      inventory: savedInventory
    };
  }));
}

async function adminOpenChest(nick, reward, forced, chestVariant, chestLabel, openId) {
  const normalizedNick = await ensurePlayer(nick);
  return withNickLock(normalizedNick, async () => runIdempotentOperation(openId, "adminOpenChest", normalizedNick, async () => {
    const rewardEntry = getChestRewardEntryByLabel(reward);
    let inventory = await getInventory(normalizedNick);
    if (!rewardEntry || !rewardEntry.reward) {
      return {
        ok: false,
        error: "invalid_reward",
        nick: normalizedNick,
        inventory
      };
    }
    if (!forced && toNumber(inventory.llaves) <= 0) {
      return {
        ok: false,
        error: "no_llaves",
        nick: normalizedNick,
        inventory
      };
    }

    const resolvedChestVariant = String(chestVariant || rewardEntry.chest.variant || "").trim();
    const resolvedChestLabel = String(chestLabel || rewardEntry.chest.label || "").trim();
    const rewardDelta = rewardEntry.reward.inventoryDelta || {};
    const timestamp = nowIso();
    let nextInventory = applyInventoryDelta(inventory, mergeInventoryDelta(forced ? {} : { llaves: -1 }, rewardDelta));

    if (String(rewardEntry.reward.label || "").trim() === "Random Key") {
      await appendRandomKeyTicket(normalizedNick, timestamp);
      nextInventory = { ...nextInventory, randomKey: toNumber(nextInventory.randomKey) + 1 };
    }

    const savedInventory = await saveInventory(normalizedNick, nextInventory);
    const finalSync = await syncRandomKeyState(normalizedNick, savedInventory);
    const profile = await getProfile(normalizedNick);
    await touchPublicUser(normalizedNick, finalSync.inventory, profile);
    await appendActivity(normalizedNick, "Cofre", String(reward || "").trim(), resolvedChestLabel + (forced ? " | Tirada gratis" : ""));
    return {
      ok: true,
      nick: normalizedNick,
      chestVariant: resolvedChestVariant,
      chestLabel: resolvedChestLabel,
      reward: String(reward || "").trim(),
      inventory: finalSync.inventory,
      randomKeyTickets: finalSync.randomKeyTickets
    };
  }));
}

async function adminApplyLog(nick, game, result, details, inventoryDelta = {}) {
  const normalizedNick = await ensurePlayer(nick);
  return withNickLock(normalizedNick, async () => {
    const inventory = await getInventory(normalizedNick);
    const nextInventory = applyInventoryDelta(inventory, inventoryDelta || {});
    const savedInventory = await saveInventory(normalizedNick, nextInventory);
    const profile = await getProfile(normalizedNick);
    await touchPublicUser(normalizedNick, savedInventory, profile);
    await appendActivity(normalizedNick, String(game || "").trim(), String(result || "").trim(), String(details || "").trim());
    return {
      ok: true,
      nick: normalizedNick,
      inventory: savedInventory
    };
  });
}

async function adminPurchaseShopItem(nick, itemKey, amount) {
  const normalizedNick = await ensurePlayer(nick);
  return withNickLock(normalizedNick, async () => {
    const normalizedItemKey = String(itemKey || "").trim();
    let normalizedAmount = Math.max(1, Math.floor(Number(amount || 1)));
    const item = SHOP_ITEMS[normalizedItemKey];
    const inventory = await getInventory(normalizedNick);
    if (!item) {
      return {
        ok: false,
        error: "invalid_item",
        nick: normalizedNick,
        inventory
      };
    }

    const currencyKey = String(item.currencyKey || "pc");
    const currencyLabel = String(item.currencyLabel || (currencyKey === "polvoGema" ? "Gemas" : "PC"));
    const totalPrice = item.price * normalizedAmount;
    if (toNumber(inventory[currencyKey]) < totalPrice) {
      return {
        ok: false,
        error: `not_enough_${currencyKey}`,
        nick: normalizedNick,
        inventory,
        price: totalPrice,
        currencyKey,
        currencyLabel
      };
    }

    if (normalizedItemKey !== "llaves") {
      normalizedAmount = 1;
      if (getOwnedChainCount(inventory, normalizedItemKey) > 0) {
        return {
          ok: false,
          error: "already_owned",
          nick: normalizedNick,
          inventory,
          price: totalPrice,
          currencyKey,
          currencyLabel
        };
      }
    }

    const nextInventory = { ...inventory };
    nextInventory[currencyKey] = Math.max(0, toNumber(nextInventory[currencyKey]) - (item.price * normalizedAmount));
    nextInventory[normalizedItemKey] = toNumber(nextInventory[normalizedItemKey]) + normalizedAmount;
    const savedInventory = await saveInventory(normalizedNick, nextInventory);
    const profile = await getProfile(normalizedNick);
    await touchPublicUser(normalizedNick, savedInventory, profile);
    await appendActivity(normalizedNick, "Tienda", `Compra ${item.label}`, `Compra de ${normalizedAmount} ${item.label} por ${item.price * normalizedAmount} ${currencyLabel}`);
    return {
      ok: true,
      nick: normalizedNick,
      itemKey: normalizedItemKey,
      amount: normalizedAmount,
      price: item.price * normalizedAmount,
      currencyKey,
      currencyLabel,
      inventory: savedInventory
    };
  });
}

async function adminUpgradeEquipment(nick, gearType, usePerricita) {
  const normalizedNick = await ensurePlayer(nick);
  return withNickLock(normalizedNick, async () => {
    const normalizedGearType = String(gearType || "").trim();
    if (!UPGRADE_PATHS[normalizedGearType]) {
      return {
        ok: false,
        error: "invalid_gear_type",
        nick: normalizedNick,
        inventory: await getInventory(normalizedNick)
      };
    }

    const inventory = await getInventory(normalizedNick);
    const currentStage = getUpgradeStage(inventory, normalizedGearType);
    if (!currentStage) {
      return {
        ok: false,
        error: "gear_not_owned",
        nick: normalizedNick,
        inventory
      };
    }

    if (currentStage.isMax) {
      return {
        ok: false,
        error: "already_max_tier",
        nick: normalizedNick,
        inventory,
        currentTier: currentStage.currentLabel
      };
    }

    if (toNumber(inventory.polvoGema) < currentStage.cost) {
      return {
        ok: false,
        error: "not_enough_polvoGema",
        nick: normalizedNick,
        inventory,
        currentTier: currentStage.currentLabel,
        nextTier: currentStage.nextLabel,
        requiredDust: currentStage.cost
      };
    }

    if (usePerricita && toNumber(inventory.perricita) <= 0) {
      return {
        ok: false,
        error: "not_enough_perricita",
        nick: normalizedNick,
        inventory,
        currentTier: currentStage.currentLabel,
        nextTier: currentStage.nextLabel
      };
    }

    const effectiveChance = Math.min(100, currentStage.baseChance + (usePerricita ? currentStage.perricitaBonus : 0));
    const success = Math.random() * 100 < effectiveChance;
    const nextInventory = { ...inventory };
    nextInventory.polvoGema = Math.max(0, toNumber(nextInventory.polvoGema) - currentStage.cost);
    if (usePerricita) {
      nextInventory.perricita = Math.max(0, toNumber(nextInventory.perricita) - 1);
    }
    if (success) {
      nextInventory[currentStage.currentKey] = Math.max(0, toNumber(nextInventory[currentStage.currentKey]) - 1);
      nextInventory[currentStage.nextKey] = toNumber(nextInventory[currentStage.nextKey]) + 1;
    }

    const savedInventory = await saveInventory(normalizedNick, nextInventory);
    const profile = await getProfile(normalizedNick);
    await touchPublicUser(normalizedNick, savedInventory, profile);
    await appendActivity(
      normalizedNick,
      "Equipamiento",
      success ? `Upgrade completado (${currentStage.nextLabel})` : `Upgrade fallido (${currentStage.currentLabel})`,
      `${currentStage.currentLabel} -> ${currentStage.nextLabel} | Coste: ${currentStage.cost} Gemas | Exito: ${effectiveChance}%${usePerricita ? " | Perricita: si" : " | Perricita: no"}`
    );
    return {
      ok: true,
      nick: normalizedNick,
      success,
      inventory: savedInventory,
      currentTier: currentStage.currentLabel,
      nextTier: currentStage.nextLabel,
      requiredDust: currentStage.cost,
      successChance: effectiveChance,
      usedPerricita: Boolean(usePerricita)
    };
  });
}

async function withAttackLock(attackerNick, defenderNick, worker) {
  const keys = [...new Set([normalizeNickKey(attackerNick), normalizeNickKey(defenderNick)].filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  const acquireNextLock = (index) => index >= keys.length
    ? worker()
    : withNickLock(keys[index], () => acquireNextLock(index + 1));
  return acquireNextLock(0);
}

async function adminPerformAttack(attackerNick, defenderNick, weapon, shieldType, outcome, force) {
  const normalizedAttackerNick = await ensurePlayer(attackerNick);
  const normalizedDefenderNick = await ensurePlayer(defenderNick);
  const normalizedWeapon = ["espadaLv1", "espadaLv2", "espadaLv3", "espadaLegendaria"].includes(String(weapon || "").trim())
    ? String(weapon || "").trim()
    : (String(weapon || "").trim() === "espada" ? "espadaLv1" : "");
  const normalizedShieldType = ["escudo", "escudoMadera", "escudoMetal", "escudoLegendario"].includes(String(shieldType || "").trim())
    ? String(shieldType || "").trim()
    : "";
  const normalizedOutcome = String(outcome || "-").trim() || "-";

  return withAttackLock(normalizedAttackerNick, normalizedDefenderNick, async () => {
    const attackerInventory = await getInventory(normalizedAttackerNick);
    const defenderInventory = await getInventory(normalizedDefenderNick);
    if (!force && toNumber(attackerInventory.duelo) <= 0) {
      return {
        ok: false,
        error: "no_duelo",
        attackerInventory,
        defenderInventory
      };
    }

    const weaponInventoryKey = normalizedWeapon === "espadaLv1" ? "espada" : normalizedWeapon;
    if (!weaponInventoryKey || toNumber(attackerInventory[weaponInventoryKey]) <= 0) {
      return {
        ok: false,
        error: `no_${normalizedWeapon || "espada"}`,
        attackerInventory,
        defenderInventory
      };
    }

    const shieldInventoryKey = normalizedShieldType === "escudo" ? "escudo" : normalizedShieldType;
    if (shieldInventoryKey && toNumber(defenderInventory[shieldInventoryKey]) <= 0) {
      return {
        ok: false,
        error: `no_${normalizedShieldType}`,
        attackerInventory,
        defenderInventory
      };
    }

    const nextAttackerInventory = { ...attackerInventory };
    const nextDefenderInventory = { ...defenderInventory };
    if (!force) {
      nextAttackerInventory.duelo = Math.max(0, toNumber(nextAttackerInventory.duelo) - 1);
    }

    let transferredPc = 0;
    let duelRewards = [];
    if (normalizedOutcome === "Impacto") {
      transferredPc = Math.max(0, Math.min(toNumber(nextDefenderInventory.pc), 400));
      nextDefenderInventory.pc = Math.max(0, toNumber(nextDefenderInventory.pc) - transferredPc);
      nextAttackerInventory.pc = toNumber(nextAttackerInventory.pc) + transferredPc;
      nextAttackerInventory.perriCofresMinijuego = toNumber(nextAttackerInventory.perriCofresMinijuego) + 1;
      duelRewards = [
        {
          kind: "perriCofresMinijuego",
          label: "Perricofre de minijuego",
          amount: 1,
          image: "./assets/perricofres-minijuego-cerrado.png"
        }
      ];
      if (transferredPc > 0) {
        duelRewards.push({
          kind: "pc",
          label: "PC robados",
          amount: transferredPc
        });
      }
    } else {
      transferredPc = Math.max(0, Math.min(toNumber(nextAttackerInventory.pc), 200));
      nextAttackerInventory.pc = Math.max(0, toNumber(nextAttackerInventory.pc) - transferredPc);
      nextDefenderInventory.pc = toNumber(nextDefenderInventory.pc) + transferredPc;
    }

    if (normalizedOutcome === "Impacto") {
      await issueInventoryChestRows(normalizedAttackerNick, "perriCofresMinijuego", 1);
    }
    const attackerPatch = {
      duelo: nextAttackerInventory.duelo,
      pc: nextAttackerInventory.pc
    };
    if (normalizedOutcome === "Impacto") {
      attackerPatch.perriCofresMinijuego = nextAttackerInventory.perriCofresMinijuego;
    }
    const savedAttackerInventory = await patchInventoryFields(normalizedAttackerNick, attackerPatch);
    const savedDefenderInventory = await patchInventoryFields(normalizedDefenderNick, {
      pc: nextDefenderInventory.pc
    });
    const attackerProfile = await getProfile(normalizedAttackerNick);
    const defenderProfile = await getProfile(normalizedDefenderNick);
    await touchPublicUser(normalizedAttackerNick, savedAttackerInventory, attackerProfile);
    await touchPublicUser(normalizedDefenderNick, savedDefenderInventory, defenderProfile);
    await appendActivity(
      normalizedAttackerNick,
      "Ataque",
      normalizedOutcome,
      `Atacante: ${normalizedAttackerNick} | Victima: ${normalizedDefenderNick} | Arma: ${normalizedWeapon || "sin arma"} | Escudo: ${normalizedShieldType || "ninguno"} | Duelos gastados: ${force ? 0 : 1} | PC transferidos: ${transferredPc}${force ? " | Tirada gratis: si" : ""}`
    );

    return {
      ok: true,
      outcome: normalizedOutcome,
      transferredPc,
      minigameChestGranted: normalizedOutcome === "Impacto",
      duelRewards,
      attackerInventory: savedAttackerInventory,
      defenderInventory: savedDefenderInventory
    };
  });
}

async function adminUpsertWebAccess(nick, password, active) {
  const normalizedNick = normalizeNick(nick);
  const normalizedPassword = String(password || "").trim();
  if (!normalizedNick) {
    return {
      ok: false,
      error: "missing_nick"
    };
  }

  if (!normalizedPassword) {
    return {
      ok: false,
      error: "missing_password"
    };
  }

  const activeValue = active === false ? false : true;
  await ensurePlayer(normalizedNick);
  await upsertRow("shop_access", {
    nick: normalizedNick,
    code_hash: sha256(normalizedPassword),
    active: activeValue,
    updated_at: nowIso()
  }, "nick", { returning: "minimal" });

  return {
    ok: true,
    nick: normalizedNick,
    active: activeValue
  };
}

async function publicShopGetNotifications(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  return {
    ok: true,
    nick: sessionResult.nick,
    notifications: await listNotificationsForNick(sessionResult.nick),
    unreadNotificationCount: await countUnreadNotificationsForNick(sessionResult.nick)
  };
}

async function publicShopReadNotification(sessionToken, notificationId) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  await markNotificationRead(sessionResult.nick, notificationId);
  return {
    ok: true,
    nick: sessionResult.nick,
    notifications: await listNotificationsForNick(sessionResult.nick),
    unreadNotificationCount: await countUnreadNotificationsForNick(sessionResult.nick)
  };
}

async function publicShopReadAllNotifications(sessionToken) {
  const sessionResult = await requireSession(sessionToken);
  if (!sessionResult.ok) {
    return sessionResult;
  }

  await markAllNotificationsRead(sessionResult.nick);
  return {
    ok: true,
    nick: sessionResult.nick,
    notifications: await listNotificationsForNick(sessionResult.nick),
    unreadNotificationCount: await countUnreadNotificationsForNick(sessionResult.nick)
  };
}

async function adminBroadcastNotification(kind, title, message, actionUrl = "") {
  const normalizedKind = String(kind || "").trim();
  const normalizedTitle = String(title || "").trim();
  const normalizedMessage = String(message || "").trim();
  const normalizedActionUrl = String(actionUrl || "").trim();

  if (!normalizedKind || !Object.values(NOTIFICATION_KINDS).includes(normalizedKind)) {
    return {
      ok: false,
      error: "invalid_notification_kind"
    };
  }

  if (!normalizedTitle && !normalizedMessage) {
    return {
      ok: false,
      error: "missing_notification_copy"
    };
  }

  const players = await fetchRows("shop_players", {
    select: "nick",
    filters: {
      active: "eq.true"
    }
  });

  const nicks = players.map((row) => normalizeNick(row.nick)).filter(Boolean);
  await Promise.all(nicks.map((nick) => appendNotification(
    nick,
    normalizedKind,
    normalizedTitle,
    normalizedMessage,
    {},
    normalizedActionUrl
  )));

  return {
    ok: true,
    count: nicks.length
  };
}

async function handleShopAction(payload) {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: "supabase_not_configured"
    };
  }

  const action = String(payload && payload.action ? payload.action : "").trim();
  switch (action) {
    case "publicShopLogin":
      return publicShopLogin(payload.nick, payload.accessCode);
    case "publicShopRefresh":
      return publicShopRefresh(payload.sessionToken);
    case "publicShopGetProfile":
      return publicShopGetProfile(payload.sessionToken);
    case "publicShopRpgState":
      return publicShopRpgState(payload.sessionToken);
    case "publicShopPerriPetRemake":
      return publicShopPerriPetRemake(payload.sessionToken, payload.petAction);
    case "publicShopPerriPetState":
      return publicShopPerriPetState(payload.sessionToken, payload.saveEdition);
    case "publicShopPerriPetSave":
      return publicShopPerriPetSave(payload.sessionToken, payload.snapshot);
    case "publicShopConsumeSpecialItem":
      return publicShopConsumeSpecialItem(payload.sessionToken, payload.itemKey);
    case "publicShopOpenRewardContainer":
      return publicShopOpenRewardContainer(payload.sessionToken, payload.itemKey, payload.openId || payload.operationId);
    case "publicShopRpgPurchase":
      return publicShopRpgPurchase(payload.sessionToken, payload.itemId, payload.quantity);
    case "publicShopRpgEquipArmor":
      return publicShopRpgEquipArmor(payload.sessionToken, payload.slot, payload.itemId);
    case "publicShopRpgSetLoadout":
      return publicShopRpgSetLoadout(payload.sessionToken, payload.itemId, payload.enabled);
    case "publicShopRpgConsume":
      return publicShopRpgConsume(payload.sessionToken, payload.itemId);
    case "publicShopRpgRemake":
      return publicShopRpgRemake(payload.sessionToken,payload.rpgAction);
    case "publicShopRpgSaveCombat":
      return publicShopRpgSaveCombat(payload.sessionToken, payload.combat);
    case "publicShopRpgClearCombat":
      return publicShopRpgClearCombat(payload.sessionToken);
    case "publicShopGetNotifications":
      return publicShopGetNotifications(payload.sessionToken);
    case "publicShopReadNotification":
      return publicShopReadNotification(payload.sessionToken, payload.notificationId);
    case "publicShopReadAllNotifications":
      return publicShopReadAllNotifications(payload.sessionToken);
    case "publicShopGetActivationLink":
      return publicShopGetActivationLink(payload.activationToken);
    case "publicShopActivateAccount":
      return publicShopActivateAccount(payload.activationToken, payload.password);
    case "publicShopRequestAccess":
      return publicShopRequestAccess(payload.nick, payload.password, payload.requestMessage);
    case "publicShopListAccessRequestsPanel":
      return publicShopListAccessRequestsPanel(payload.sessionToken, payload.panelKey, payload.status, payload.limit);
    case "publicShopResolveAccessRequestPanel":
      return publicShopResolveAccessRequestPanel(payload.sessionToken, payload.panelKey, payload.requestId, payload.decision, payload.adminNote);
    case "publicShopGetUiLayouts":
      return publicShopGetUiLayouts();
    case "publicShopSaveUiLayouts":
      return publicShopSaveUiLayouts(payload.sessionToken, payload.panelKey, payload.layouts);
    case "publicShopGetPerriChest":
      return publicShopGetPerriChest(payload.sessionToken, payload.chestToken);
    case "publicShopRedeemPerriChest":
      return publicShopRedeemPerriChest(payload.sessionToken, payload.chestToken, payload.redeemId);
    case "publicShopSetLogo":
      return publicShopSetLogo(payload.sessionToken, payload.logoId);
    case "publicShopSetTitle":
      return publicShopSetTitle(payload.sessionToken, payload.achievementId);
    case "adminListLogoCatalog":
      return adminListLogoCatalog();
    case "adminBroadcastNotification":
      return adminBroadcastNotification(payload.kind, payload.title, payload.message, payload.actionUrl);
    case "adminCreatePerriChests":
      return adminCreatePerriChests(payload.quantity, payload.issuedLabel, payload.issuedNote, payload.expiresAt);
    case "adminCreateAccountActivationLink":
      return adminCreateAccountActivationLink(payload.nick, payload.expiresAt, payload.issuedNote);
    case "adminListAccountActivationLinks":
      return adminListAccountActivationLinks(payload.limit);
    case "adminListAccessRequests":
      return adminListAccessRequests(payload.limit, payload.status);
    case "adminResolveAccessRequest":
      return adminResolveAccessRequest(payload.requestId, payload.decision, payload.adminNote);
    case "adminListPerriChests":
      return adminListPerriChests(payload.limit);
    case "adminGrantLogo":
      return adminGrantLogo(payload.nick, payload.logoId);
    case "adminRevokeLogo":
      return adminRevokeLogo(payload.nick, payload.logoId);
    case "publicShopListUsers":
      return publicShopListUsers(payload.sessionToken);
    case "publicShopPurchase":
      return publicShopPurchase(payload.sessionToken, payload.itemKey, payload.amount);
    case "publicShopUpgradeEquipment":
      return publicShopUpgradeEquipment(payload.sessionToken, payload.gearType, payload.usePerricita);
    case "publicShopGetPerriCasillas":
      return publicShopGetPerriCasillas(payload.sessionToken);
    case "publicShopResetPerriCasillas":
      return publicShopResetPerriCasillas(payload.sessionToken);
    case "publicShopOpenPerriCasilla":
      return publicShopOpenPerriCasilla(payload.sessionToken, payload.openId || payload.operationId, payload.cellIndex);
    case "publicShopCraftKey":
      return publicShopCraftKey(payload.sessionToken);
    case "publicShopClaimDailyPass":
      return publicShopClaimDailyPass(payload.sessionToken, payload.claimId);
    case "publicShopPlayCard":
      return publicShopPlayCard(payload.sessionToken, payload.reward, payload.card, payload.forced, payload.playId);
    case "publicShopOpenChest":
      return publicShopOpenChest(payload.sessionToken, payload.chestOpenId || payload.operationId);
    case "publicShopOpenInventoryChest":
      return publicShopOpenInventoryChest(payload.sessionToken, payload.chestOpenId || payload.operationId, payload.chestType);
    case "publicShopGetDuelTarget":
      return publicShopGetDuelTarget(payload.sessionToken);
    case "publicShopExpireDuelTarget":
      return publicShopExpireDuelTarget(payload.sessionToken, payload.targetToken);
    case "publicShopPerformAttack":
      return publicShopPerformAttack(payload.sessionToken, payload.targetToken);
      case "publicShopListChatMessages":
        return publicShopListChatMessages(payload.sessionToken);
      case "publicShopSendChatMessage":
        return publicShopSendChatMessage(payload.sessionToken, payload.message, payload.replyToMessageId);
      case "publicShopLeaveChat":
        return publicShopLeaveChat(payload.sessionToken);
      case "publicShopToggleChatLike":
        return publicShopToggleChatLike(payload.sessionToken, payload.messageId);
    case "publicShopToggleChatReaction":
      return publicShopToggleChatReaction(payload.sessionToken, payload.messageId, payload.reactionKey);
    case "publicShopRedeemRandomKey":
      return publicShopRedeemRandomKey(payload.sessionToken, payload.redeemId);
    case "publicShopClearRandomKeyClaims":
      return publicShopClearRandomKeyClaims(payload.sessionToken, payload.clearId);
    case "adminUpsertWebAccess":
      return adminUpsertWebAccess(payload.nick, payload.password, payload.active);
    case "adminGetInventory":
      return adminGetInventory(payload.nick);
    case "adminListInventory":
      return adminListInventory();
    case "adminAddInventoryItem":
      return adminAddInventoryItem(payload.nick, payload.resourceKey, payload.amount);
    case "adminConsumeCoin":
      return adminConsumeCoin(payload.nick, payload.operationId);
    case "adminConsumeKey":
      return adminConsumeKey(payload.nick);
    case "adminActivatePremium":
      return adminActivatePremium(payload.nick);
    case "adminPlayCard":
      return adminPlayCard(payload.nick, payload.reward, payload.card, payload.forced, payload.playId);
    case "adminSpinRuleta":
      return adminSpinRuleta(payload.nick, payload.reward, payload.premiumMode, payload.spinId);
    case "adminOpenChest":
      return adminOpenChest(payload.nick, payload.reward, payload.forced, payload.chestVariant, payload.chestLabel, payload.openId);
    case "adminApplyLog":
      return adminApplyLog(payload.nick, payload.game, payload.result, payload.details, payload.inventoryDelta || {});
    case "adminPurchaseShopItem":
      return adminPurchaseShopItem(payload.nick, payload.itemKey, payload.amount);
    case "adminUpgradeEquipment":
      return adminUpgradeEquipment(payload.nick, payload.gearType, payload.usePerricita);
    case "adminPerformAttack":
      return adminPerformAttack(payload.attackerNick, payload.defenderNick, payload.weapon, payload.shieldType, payload.outcome, payload.force);
    default:
      return {
        ok: false,
        error: "unsupported_action"
      };
  }
}

module.exports = {
  validateDuelTarget: readDuelTargetTokenPayload,
  handleShopAction,
  isSupabaseConfigured,
  getSupabaseUrl
};
