'use strict';
// PerriRPG antiguo: games/original and tests/fixtures/game-rpg.sql, c3bf957.
window.CatalogoTienda=Object.freeze([
 {
  "id": "sword-worn",
  "nombre": "Espada desgastada",
  "tipo": "suministro",
  "familia": "Espadas",
  "conjunto": null,
  "precio": 1,
  "limite": 99,
  "detalle": "30 de daño físico; permite usar un escudo después.",
  "icono": "espada-desgastada.png"
 },
 {
  "id": "greatsword-rusted",
  "nombre": "Mandoble oxidado",
  "tipo": "suministro",
  "familia": "Mandobles",
  "conjunto": null,
  "precio": 1,
  "limite": 99,
  "detalle": "50 de daño físico base; ocupa dos acciones.",
  "icono": "mandoble-oxidado.png"
 },
 {
  "id": "device-broken-wand",
  "nombre": "Varita quebrada",
  "tipo": "suministro",
  "familia": "Artilugios",
  "conjunto": null,
  "precio": 1,
  "limite": 99,
  "detalle": "32 de daño espiritual.",
  "icono": "varita-quebrada.png"
 },
 {
  "id": "projectile-wood-arrow",
  "nombre": "Flecha de madera",
  "tipo": "suministro",
  "familia": "Proyectiles",
  "conjunto": null,
  "precio": 1,
  "limite": 99,
  "detalle": "Dos impactos de 12, con crítico adicional.",
  "icono": "flecha-madera.png"
 },
 {
  "id": "shield-broken",
  "nombre": "Escudo roto",
  "tipo": "suministro",
  "familia": "Escudos",
  "conjunto": null,
  "precio": 1,
  "limite": 99,
  "detalle": "Reduce un 20 % el daño físico durante un turno.",
  "icono": "escudo-roto.png"
 },
 {
  "id": "potion-weak",
  "nombre": "Poción débil",
  "tipo": "suministro",
  "familia": "Pociones",
  "conjunto": null,
  "precio": 25,
  "limite": 30,
  "detalle": "Recupera 50 PV.",
  "icono": "pocion-chica.png"
 },
 {
  "id": "turrones-helmet",
  "nombre": "Corona de Almendra",
  "tipo": "armadura",
  "familia": "Casco",
  "conjunto": "Dios de los Turrones",
  "precio": 1200,
  "limite": 1,
  "detalle": "+120 PV · +20 defensa física · +2 karma",
  "icono": "icono-casco.png"
 },
 {
  "id": "turrones-torso",
  "nombre": "Coraza de Mazapán",
  "tipo": "armadura",
  "familia": "Torso",
  "conjunto": "Dios de los Turrones",
  "precio": 1600,
  "limite": 1,
  "detalle": "+200 PV · +15 defensa física · +3 karma",
  "icono": "icono-coraza.png"
 },
 {
  "id": "turrones-hands",
  "nombre": "Guantes de Caramelo",
  "tipo": "armadura",
  "familia": "Manos",
  "conjunto": "Dios de los Turrones",
  "precio": 1800,
  "limite": 1,
  "detalle": "+10 ataque físico · +2 destreza · +4 karma",
  "icono": "icono-guantes.png"
 },
 {
  "id": "turrones-pants",
  "nombre": "Grebas de Miel",
  "tipo": "armadura",
  "familia": "Pantalones",
  "conjunto": "Dios de los Turrones",
  "precio": 1000,
  "limite": 1,
  "detalle": "+15 defensa física · +5 defensa espiritual · +2 karma",
  "icono": "icono-pantalones.png"
 },
 {
  "id": "turrones-boots",
  "nombre": "Botas de Canela",
  "tipo": "armadura",
  "familia": "Botas",
  "conjunto": "Dios de los Turrones",
  "precio": 1100,
  "limite": 1,
  "detalle": "+10 defensa espiritual · +3 crítico · +2 karma",
  "icono": "icono-botas.png"
 },
 {
  "id": "turrones-amulet",
  "nombre": "Estrella de Azúcar",
  "tipo": "armadura",
  "familia": "Amuleto",
  "conjunto": "Dios de los Turrones",
  "precio": 900,
  "limite": 1,
  "detalle": "+5 ataque físico · +3 crítico · +1 karma",
  "icono": "icono-amuleto.png"
 },
 {
  "id": "sushi-helmet",
  "nombre": "Kabuto del Sushi Maldito",
  "tipo": "armadura",
  "familia": "Casco",
  "conjunto": "Sushi maldito",
  "precio": 2500,
  "limite": 1,
  "detalle": "+450 PV · +30 defensa física · -5 karma",
  "icono": "icono-casco.png"
 },
 {
  "id": "sushi-torso",
  "nombre": "Coraza del Nigiri Negro",
  "tipo": "armadura",
  "familia": "Torso",
  "conjunto": "Sushi maldito",
  "precio": 1700,
  "limite": 1,
  "detalle": "+250 PV · +15 defensa física · -3 karma",
  "icono": "icono-coraza.png"
 },
 {
  "id": "sushi-hands",
  "nombre": "Garras de Wasabi",
  "tipo": "armadura",
  "familia": "Manos",
  "conjunto": "Sushi maldito",
  "precio": 1400,
  "limite": 1,
  "detalle": "+5 ataque físico · +10 ataque espiritual · -1 karma",
  "icono": "icono-guantes.png"
 },
 {
  "id": "sushi-pants",
  "nombre": "Hakama Abisal",
  "tipo": "armadura",
  "familia": "Pantalones",
  "conjunto": "Sushi maldito",
  "precio": 1600,
  "limite": 1,
  "detalle": "+15 defensa física · +30 defensa espiritual · -2 karma",
  "icono": "icono-pantalones.png"
 },
 {
  "id": "sushi-boots",
  "nombre": "Pasos del Fugu",
  "tipo": "armadura",
  "familia": "Botas",
  "conjunto": "Sushi maldito",
  "precio": 1800,
  "limite": 1,
  "detalle": "+15 defensa espiritual · +10 crítico · -3 karma",
  "icono": "icono-botas.png"
 },
 {
  "id": "sushi-amulet",
  "nombre": "Ojo del Itamae Caído",
  "tipo": "armadura",
  "familia": "Amuleto",
  "conjunto": "Sushi maldito",
  "precio": 1600,
  "limite": 1,
  "detalle": "+100 PV · +10 ataque espiritual · +3 crítico · -2 karma",
  "icono": "icono-amuleto.png"
 },
 {
  "id": "pinguino-helmet",
  "nombre": "Capucha del Pingüino",
  "tipo": "armadura",
  "familia": "Casco",
  "conjunto": "Alegrías del pingüino",
  "precio": 1400,
  "limite": 1,
  "detalle": "+180 PV · +16 defensa física · +1 karma",
  "icono": "icono-casco.png"
 },
 {
  "id": "pinguino-torso",
  "nombre": "Plumaje Festivo",
  "tipo": "armadura",
  "familia": "Torso",
  "conjunto": "Alegrías del pingüino",
  "precio": 1500,
  "limite": 1,
  "detalle": "+260 PV · +12 defensa física · -2 karma",
  "icono": "icono-coraza.png"
 },
 {
  "id": "pinguino-hands",
  "nombre": "Aletas Risueñas",
  "tipo": "armadura",
  "familia": "Manos",
  "conjunto": "Alegrías del pingüino",
  "precio": 1700,
  "limite": 1,
  "detalle": "+7 ataque físico · +7 ataque espiritual · +3 destreza · +1 karma",
  "icono": "icono-guantes.png"
 },
 {
  "id": "pinguino-pants",
  "nombre": "Pantalón del Témpano",
  "tipo": "armadura",
  "familia": "Pantalones",
  "conjunto": "Alegrías del pingüino",
  "precio": 1200,
  "limite": 1,
  "detalle": "+10 defensa física · +16 defensa espiritual · -1 karma",
  "icono": "icono-pantalones.png"
 },
 {
  "id": "pinguino-boots",
  "nombre": "Patas de Carnaval",
  "tipo": "armadura",
  "familia": "Botas",
  "conjunto": "Alegrías del pingüino",
  "precio": 1300,
  "limite": 1,
  "detalle": "+12 defensa espiritual · +5 crítico · +1 karma",
  "icono": "icono-botas.png"
 },
 {
  "id": "pinguino-amulet",
  "nombre": "Cascabel Polar",
  "tipo": "armadura",
  "familia": "Amuleto",
  "conjunto": "Alegrías del pingüino",
  "precio": 1100,
  "limite": 1,
  "detalle": "+60 PV · +4 ataque físico · +5 ataque espiritual · +2 crítico · -1 karma",
  "icono": "icono-amuleto.png"
 }
].map(Object.freeze));

// El set de inicio es equipo propio, no mercancía del armero.
window.SetMigajas=Object.freeze([
 {id:'migajas-helmet',familia:'Casco',nombre:'Sombrero de Mendrugo',icono:'icono-casco.png'},
 {id:'migajas-torso',familia:'Torso',nombre:'Chaleco Remendado',icono:'icono-coraza.png'},
 {id:'migajas-hands',familia:'Manos',nombre:'Mitones Migajosos',icono:'icono-guantes.png'},
 {id:'migajas-pants',familia:'Pantalones',nombre:'Calzones Zurcidos',icono:'icono-pantalones.png'},
 {id:'migajas-boots',familia:'Botas',nombre:'Botas de Pan Viejo',icono:'icono-botas.png'},
 {id:'migajas-amulet',familia:'Amuleto',nombre:'Colgante de Corteza',icono:'icono-amuleto.png'}
].map(i=>Object.freeze({...i,tipo:'armadura',conjunto:'Set de Migajas',detalle:'Equipo inicial'})));
