// Descripciones verificadas: inventoryItems del HTML original, PUBLIC_SHOP_ITEMS y UPGRADE_PATHS del backend original.
// Juegos: guías HTML de Duelos/RPG, getVerifiedPerriPetHarvests/Loot y reglas PERRI_CASILLAS del backend original.
export const itemCatalog=Object.freeze({
  "perri_cofres": {
    "name": "Perricofres",
    "description": "Al abrirlo, puede dar 1 fragmento de Perriboleto (5 %).",
    "image": "./public/assets/objeto-perricofre.png"
  },
  "perri_cofres_minijuego": {
    "name": "Perricofres de minijuego",
    "description": "Se consiguen al ganar duelos. Al abrirlos, pueden dar 1 fragmento de Perriboleto (2,5 %).",
    "image": "./public/assets/objeto-cofre-minijuego.webp"
  },
  "perricita": {
    "name": "Perricita",
    "description": "Mejora el porcentaje de exito al intentar mejorar equipo.",
    "image": "./public/assets/objeto-perricita.webp"
  },
  "monedas": {
    "name": "Monedas",
    "description": "Se usa para jugar a PerriCasillas.",
    "image": "./public/assets/objeto-moneda.webp"
  },
  "duelo": {
    "name": "Duelo",
    "description": "Se consume al lanzar un ataque en el minijuego de Ataque.",
    "image": "./public/assets/objeto-duelo.webp"
  },
  "boleto_sorteo2": {
    "name": "Boleto de Sorteo 2",
    "description": "Participa en el mismo sorteo que los boletos de la Perruleta 4.0. Hasta 3 se compran con PC y 1 se obtiene al unir fragmentos.",
    "image": "./public/assets/objeto-perriboleto.png"
  },
  "mini_sorteo": {
    "name": "Fragmento de Perriboleto",
    "description": "Reúne 3 para canjearlos por 1 Boleto de Sorteo 2, una vez por sorteo. Puedes recibir hasta 3 fragmentos por sorteo.",
    "image": "./public/assets/objeto-mini-sorteo.png"
  },
  "random_key": {
    "name": "Random Key",
    "description": "Se canjea en la tienda web por una key de Steam aleatoria.",
    "image": "./public/assets/objeto-random-key.webp"
  },
  "pinza_real": {
    "name": "Pinza Real",
    "description": "Trofeo conseguido al derrotar al Rey Cangrosio IV en PerriRPG.",
    "image": "./public/assets/objeto-pinza-real.webp"
  },
  "agua_divina": {
    "name": "Agua divina",
    "description": "En PerriPet reduce a la mitad el tiempo restante de crecimiento de una planta.",
    "image": "./public/assets/objeto-agua-divina.webp"
  },
  "espada_sagrada": {
    "name": "Espada sagrada",
    "description": "Arma de un solo uso en PerriRPG que inflige 500 de daño físico.",
    "image": "./public/assets/objeto-espada-sagrada.webp"
  },
  "gema_experiencia": {
    "name": "Gema de experiencia",
    "description": "Otorga 500 de experiencia a una criatura adulta de PerriPet. Un solo uso.",
    "image": "./public/assets/objeto-gema-experiencia.webp"
  },
  "incubadora_mejorada": {
    "name": "Incubadora mejorada",
    "description": "Hace eclosionar inmediatamente un huevo de PerriPet. Un solo uso.",
    "image": "./public/assets/objeto-incubadora.webp"
  },
  "pocion_divina": {
    "name": "Poción divina",
    "description": "Restaura toda la salud del jugador en PerriRPG. Un solo uso.",
    "image": "./public/assets/objeto-pocion.webp"
  },
  "reloj_cronotiempo": {
    "name": "Reloj Cronotiempo",
    "description": "Regenera inmediatamente un grupo enemigo de PerriPet que esté en espera. Un solo uso.",
    "image": "./public/assets/objeto-reloj.webp"
  },
  "bolsa_gemas": {
    "name": "Bolsa de Gemas",
    "description": "Ábrela para conseguir 100, 200 o 300 Gemas.",
    "image": "./public/assets/objeto-bolsa-gemas.webp"
  },
  "bolsa_especial": {
    "name": "Bolsa Especial",
    "description": "Ábrela para conseguir al azar uno de los seis objetos especiales.",
    "image": "./public/assets/objeto-bolsa-especial.webp"
  },
  "bolsa_chatarra": {
    "name": "Bolsa de Chatarra",
    "description": "Ábrela para conseguir 35, 70 o 120 de chatarra.",
    "image": "./public/assets/objeto-bolsa-chatarra.webp"
  },
  "cajita_armas": {
    "name": "Cajita de Armas",
    "description": "Contiene 10 armas básicas de un mismo tipo para PerriRPG.",
    "image": "./public/assets/objeto-caja-armas.webp"
  },
  "escudo": {
    "name": "Escudo",
    "description": "Defensa base para el minijuego de ataque",
    "image": "./public/assets/objeto-escudo-madera.webp"
  },
  "espada": {
    "name": "Espada",
    "description": "Arma base para el minijuego de ataque",
    "image": "./public/assets/objeto-espada.webp"
  },
  "casco_sushi": {
    "name": "Casco de Sushi",
    "description": "Equipo de defensa de PerriDuelos",
    "image": "./public/assets/objeto-casco.webp"
  },
  "guantes_sushi": {
    "name": "Guantes de Sushi",
    "description": "Equipo de defensa de PerriDuelos",
    "image": "./public/assets/objeto-guantes.webp"
  },
  "pechera_sushi": {
    "name": "Pechera de Sushi",
    "description": "Equipo de defensa de PerriDuelos",
    "image": "./public/assets/objeto-pechera.webp"
  },
  "pantalones_sushi": {
    "name": "Pantalones de Sushi",
    "description": "Equipo de defensa de PerriDuelos",
    "image": "./public/assets/objeto-pantalones.webp"
  },
  "botas_sushi": {
    "name": "Botas de Sushi",
    "description": "Equipo de defensa de PerriDuelos",
    "image": "./public/assets/objeto-botas.webp"
  },
  "llaves": {
    "name": "Llaves",
    "image": "./public/assets/objeto-llave.webp"
  },
  "polvo_gema": {
    "name": "Gemas",
    "description": "Moneda utilizada en los minijuegos",
    "image": "./public/assets/objeto-gemas.webp"
  },
  "fragmento_key": {
    "name": "Fragmento de key"
  },
  "boleto_sorteo1": {
    "name": "Boleto de Sorteo 1",
    "image": "./public/assets/objeto-perriboleto.png"
  },
  "chatarra": {
    "name": "Chatarra",
    "image": "./public/assets/objeto-chatarra.webp",
    "description": "Recurso obtenido en PerriPet"
  },
  "cuchillo": {
    "name": "Cuchillo",
    "image": "./public/assets/objeto-espada.webp"
  },
  "collar": {
    "name": "Collar",
    "image": "./public/assets/objeto-perricita.webp"
  },
  "revivir_pet": {
    "name": "Revivir Pet",
    "image": "./public/assets/objeto-revivir.webp",
    "description": "Sirve para revivir a la mascota en el minijuego PerriPet"
  },
  "saco_chatarra": {
    "name": "Saco de chatarra",
    "image": "./public/assets/objeto-bolsa-chatarra.webp"
  },
  "espada_lv2": {
    "name": "Espada Lv 2",
    "description": "Arma de PerriDuelos.",
    "image": "./public/assets/objeto-espada.webp"
  },
  "espada_lv3": {
    "name": "Espada Lv 3",
    "description": "Arma de PerriDuelos.",
    "image": "./public/assets/objeto-espada.webp"
  },
  "espada_legendaria": {
    "name": "Espada Legendaria",
    "description": "Arma de PerriDuelos.",
    "image": "./public/assets/objeto-espada-legendaria.webp"
  },
  "escudo_madera": {
    "name": "Escudo de Madera",
    "description": "Equipo de defensa de PerriDuelos.",
    "image": "./public/assets/objeto-escudo-madera.webp"
  },
  "escudo_metal": {
    "name": "Escudo de Metal",
    "description": "Equipo de defensa de PerriDuelos.",
    "image": "./public/assets/objeto-escudo-metal.webp"
  },
  "escudo_legendario": {
    "name": "Escudo Legendario",
    "description": "Equipo de defensa de PerriDuelos.",
    "image": "./public/assets/objeto-escudo-legendario.webp"
  }
});
export function itemDetails(id){const known=Object.hasOwn(itemCatalog,id)?itemCatalog[id]:{};return {name:String(id).replaceAll("_"," "),image:"./public/assets/icono-notificacion-objetos.webp",...known}}
export const gameDescriptions=Object.freeze({
  "PerriDuelos": "Combate contra un rival elegido al azar. Cada ataque consume un ticket de Duelo; el arma, el escudo y las piezas de equipo influyen en el resultado.",
  "PerriPet": "Cuida una criatura desde el huevo, aliméntala y gestiona su energía. Puedes cultivar alimentos y combatir contra grupos de enemigos.",
  "PerriCasillas": "Abre casillas para descubrir premios que se incorporan al inventario. Cada apertura cuesta una moneda y el tablero tiene un límite de jugadas por hora.",
  "PerriRPG": "Prepara tu armadura y los objetos de combate, elige tus acciones y enfréntate al enemigo por turnos. Las armas, escudos y pociones consumibles son de un solo uso."
});

// Nombres públicos verificados en ACHIEVEMENT_CATALOG de games-original.cjs.
export const achievementNames=Object.freeze({
 me_gusta_el_marisco:'Me gusta el marisco',
 classic_coleccionista_amarilla:'Coleccionista de Gemas Amarillas',
 classic_coleccionista_naranja:'Coleccionista de Gemas Naranjas',
 classic_coleccionista_morada:'Coleccionista de Gemas Moradas',
 classic_coleccionista_rosa:'Coleccionista de Gemas Rosas',
 classic_coleccionista_azul:'Coleccionista de Gemas Azules',
 classic_senor_gemas:'El señor de las Gemas',
 classic_arcoiris_gemantico:'Arcoíris Gemántico',
 v4_fan_perruleta:'Fan de la Perruleta',
 v4_suertudo:'Suertudo',
 v4_ganador_perruleta:'Ganador de Perruleta',
 v4_triganador:'Triganador',
 v4_me_gustan_arcades:'Me gustan las arcades'
});
export function achievementName(value){
 if(typeof value!=='string')return '';
 const key=value.trim();
 if(Object.hasOwn(achievementNames,key))return achievementNames[key];
 // Conservar los nombres antiguos; hacer legibles los identificadores sin catálogo.
 if(/^[a-f0-9]{8}-[a-f0-9-]{27}$/i.test(key))return '';
 const name=key.replace(/[_-]+/g,' ').replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g,'$1 $2').replace(/\s+/g,' ').trim();
 return name?name[0].toLocaleUpperCase('es-ES')+name.slice(1):'';
}
