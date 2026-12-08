// Ayuda de Sele integrada en el DOM de PerriWeb. Sin página ni iframe independientes.
const ASSET = './public/sele-assistant/assets/';
const VERSION = '1'; // Incrementar manualmente para volver a destacar novedades.
const SEEN_KEY = 'sele-menu-acorn-seen-version';
const SPEED = 36;
const GREETING = 'Hola soy Sele! Bienvenido a Perrisushi World. ¿Tienes alguna duda?';
const OPTIONS = [
  ['Perfil','boton-perfil-menu-sele.png'],
  ['Minijuegos','boton-minijuego-menu-sele.png'],
  ['Perricofre','boton-perricofre-menu-sele.png'],
  ['Sorteos','boton-sorteo-menu-sele.png'],
  ['Tienda','boton-tienda-menu-sele.png']
];
const PAGES = {
  Perfil: ['En Perfil puedes personalizar cómo te ven los demás. Puedes cambiar tu Perrilogo, elegir qué título de logro quieres mostrar y vincular tu cuenta con Google para facilitar el inicio de sesión.'],
  Minijuegos: [
    'En Minijuegos puedes jugar para conseguir **PC (PerriCoins)** y **PG (Polvo de Gema)**.',
    'Los **PerriCoins** se utilizan para comprar Perriboletos en la tienda y también para conseguir distintos elementos estéticos con los que personalizar tu cuenta.',
    'El **Polvo de Gema** funciona como moneda dentro de los propios Minijuegos y se utiliza en sus diferentes sistemas y mecánicas.',
    'Algunos Minijuegos también pueden darte otras recompensas, como Perricofres de Minijuego o Fragmentos de Perriboleto.',
    'Cada Minijuego funciona de una forma diferente, así que prueba varios y descubre qué puedes conseguir en cada uno.'
  ],
  Perricofre: [
    'El **Perricofre** se consigue en la Perruleta durante los directos de Twitch y contiene distintas recompensas para tu cuenta.\n\nTambién existe el **Perricofre de Minijuego**, que se consigue jugando a los Minijuegos de PerriWeb.',
    'Ambos pueden darte recursos y premios útiles, y además existe una pequeña posibilidad de conseguir un **Fragmento de Perriboleto** al abrirlos.'
  ],
  Sorteos: [
    'En los **Sorteos** puedes participar usando Perriboletos.\n\nPuedes conseguir hasta **7 Perriboletos por sorteo**: 3 en la Perruleta durante los directos de Twitch,',
    '3 comprándolos con PerriCoins en la tienda y 1 adicional reuniendo 3 Fragmentos de Perriboleto.\n\nCuantos más Perriboletos consigas, más oportunidades tendrás de ganar cuando se realice el sorteo.',
    '**No olvides entrar en el apartado de Sorteos cuando vaya a realizarse uno para poder participar.**\n\nCuando empiece un nuevo sorteo, el contador se reiniciará y podrás volver a conseguir tus 7 Perriboletos.'
  ],
  Tienda: [
    'En la **Tienda** puedes gastar tus **PC (PerriCoins)** para comprar distintos objetos y recompensas dentro de PerriWeb.\n\nAquí podrás conseguir **Perriboletos** para participar en los Sorteos y también elementos estéticos con los que personalizar tu cuenta.',
    'Ve echando un vistazo de vez en cuando, porque todo lo que compres quedará vinculado a tu usuario y podrás utilizarlo desde las distintas secciones de PerriWeb.'
  ]
};
const scene = document.querySelector('#app');
const stage = document.querySelector('#contenido');
const siteOverlay = document.querySelector('#overlay-layer');
const launcher = document.createElement('button');
launcher.type = 'button';
launcher.className = 'sele-acorn-launcher';
launcher.setAttribute('aria-label','Abrir el menú de Sele');
const acorn = document.createElement('img');
acorn.alt = '';
launcher.append(acorn);
// Compartir referencia con los controles de cabecera mantiene la alineación al escalar.
document.querySelector('.topbar-end').append(launcher);
const popup = document.createElement('div');
popup.className = 'sele-popup-layer';
popup.hidden = true;
document.body.append(popup);
let seen = false;
try {seen = localStorage.getItem(SEEN_KEY) === VERSION;} catch {}
acorn.src = ASSET + 'menu/' + (seen ? 'Bellota.png' : 'bellota-vaiven-gif.gif');
const SPEAKING = ASSET+'sele/sele-hablando-gif.gif';
const RESTING = ASSET+'sele/sele-apoyada-pestaneo-orejas-gif.gif';
for (const src of [SPEAKING,RESTING,ASSET+'menu/sele-marco-gif.gif']) {
  const preload = new Image(); preload.src = src; preload.decode().catch(()=>{});
}
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('es',{granularity:'grapheme'}) : null;
const graphemes = text => segmenter ? [...segmenter.segment(text)].map(part=>part.segment) : Array.from(text);
let state = 'closed', menuSeen = false, current = '', page = 0, typingDone = false, timer = null, lastFocus = null;

function updateLauncher() {
  launcher.hidden = state !== 'closed' || !stage.classList.contains('show-home') || !siteOverlay.hidden || document.body.dataset.access !== 'ready';
}
new MutationObserver(updateLauncher).observe(stage,{attributes:true,attributeFilter:['class']});
new MutationObserver(updateLauncher).observe(siteOverlay,{attributes:true,attributeFilter:['hidden']});
new MutationObserver(updateLauncher).observe(document.body,{attributes:true,attributeFilter:['data-access']});
updateLauncher();

function renderFrame(content,dialogue=false) {
  popup.innerHTML = `<button type="button" class="sele-popup-backdrop" aria-label="Cerrar el menú de Sele"></button><section class="sele-popup-window ${dialogue?'sele-dialogue-window':'sele-menu-window'}" role="dialog" aria-modal="true" aria-label="${dialogue?'Diálogo de Sele':'Menú de Sele'}">${content}</section>`;
}

function writeText(element,value,onDone,formatted=false) {
  clearTimeout(timer);
  element.replaceChildren();
  typingDone = false;
  const letters = (formatted ? value.split('**') : [value]).flatMap((run,index)=>graphemes(run).map(character=>({character,bold:formatted&&index%2===1})));
  let position = 0, node = null, lastBold = false;
  const tick = () => {
    if (state === 'closed') return;
    const item = letters[position++];
    if (!item) {typingDone = true; timer = null; onDone(); return;}
    if (!node || item.bold !== lastBold) {
      node = item.bold ? document.createElement('strong') : document.createTextNode('');
      element.append(node);
      lastBold = item.bold;
    }
    node.textContent += item.character;
    element.scrollTop = element.scrollHeight;
    timer = setTimeout(tick,SPEED);
  };
  timer = setTimeout(tick,SPEED);
}

function showMenu() {
  clearTimeout(timer);
  state = menuSeen ? 'options' : 'greeting';
  renderFrame(`<div class="sele-menu-frame" ${menuSeen?'':'role="button" tabindex="0" aria-label="Ver opciones cuando termine el saludo"'}><img class="sele-menu-art" src="${ASSET}menu/sele-marco-gif.gif" alt=""><div class="sele-menu-content">${menuSeen?`<nav class="sele-options" aria-label="Opciones de Sele">${OPTIONS.map(([label,file])=>`<button type="button" data-sele-option="${label}" aria-label="${label}"><img src="${ASSET}menu/${file}" alt=""></button>`).join('')}</nav>`:'<p class="sele-greeting"></p><span class="sele-menu-cue" hidden>Ver opciones ▼</span>'}</div></div><div class="sele-menu-actions"><button type="button" class="sele-menu-close" aria-label="Cerrar el menú de Sele"><img src="${ASSET}menu/boton-cerrar-sele.png" alt=""></button></div>`);
  if(menuSeen) popup.querySelector('[data-sele-option]').focus({preventScroll:true});
  else {
    writeText(popup.querySelector('.sele-greeting'),GREETING,()=>{popup.querySelector('.sele-menu-cue').hidden=false;});
    popup.querySelector('.sele-menu-frame').focus({preventScroll:true});
  }
}

function showDialogue() {
  clearTimeout(timer);
  state = 'dialogue';
  renderFrame(`<div class="sele-dialogue-frame" role="button" tabindex="0" aria-label="Continuar el diálogo cuando termine de escribirse"><img class="sele-sprite" src="${SPEAKING}" alt="Sele"><picture class="sele-dialogue-art"><source media="(max-width: 600px)" srcset="${ASSET}ui/marco-dialogo-movil.png"><img src="${ASSET}ui/recuadro-dialogo-sele.png" alt=""></picture><p class="sele-dialogue-text"></p><span class="sele-advance-cue" aria-hidden="true">${page < PAGES[current].length-1?'Continuar':'Volver al menú'} ▼</span></div>`,true);
  const frame = popup.querySelector('.sele-dialogue-frame');
  writeText(popup.querySelector('.sele-dialogue-text'),PAGES[current][page],()=>{
    popup.querySelector('.sele-sprite').src = RESTING;
    frame.classList.add('is-complete');
  },true);
  frame.focus({preventScroll:true});
}

function advance() {
  if (!typingDone) return; // Durante la escritura no se puede saltar ni cambiar de GIF.
  if(state === 'greeting') {menuSeen=true;showMenu();}
  else if(state === 'dialogue') {
    if(page+1 < PAGES[current].length) {page++;showDialogue();}
    else showMenu();
  }
}

function close() {
  if(state === 'closed') return;
  clearTimeout(timer);
  state = 'closed';
  popup.hidden = true;
  popup.replaceChildren();
  scene.inert = false;
  document.body.style.overflow = '';
  updateLauncher();
  if(lastFocus?.isConnected && !lastFocus.hidden) lastFocus.focus({preventScroll:true});
}

launcher.addEventListener('click',()=>{
  lastFocus = document.activeElement;
  acorn.src = ASSET+'menu/Bellota.png';
  try {localStorage.setItem(SEEN_KEY,VERSION);} catch {}
  popup.hidden = false;
  scene.inert = true;
  document.body.style.overflow = 'hidden';
  showMenu();
  updateLauncher();
});
popup.addEventListener('click',event=>{
  if(event.target.closest('.sele-popup-backdrop,.sele-menu-close')) {close();return;}
  const option = event.target.closest('[data-sele-option]');
  if(option) {current=option.dataset.seleOption;page=0;showDialogue();return;}
  if(event.target.closest('.sele-menu-frame,.sele-dialogue-frame')) advance();
});
popup.addEventListener('keydown',event=>{
  if(event.key==='Escape') {event.preventDefault();close();return;}
  if(event.key==='Tab') {
    const focusables=[...popup.querySelectorAll('button,[role="button"][tabindex="0"]')].filter(el=>el.getClientRects().length);
    if(focusables.length){const first=focusables[0],last=focusables.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  }
  if((event.key==='Enter'||event.key===' ')&&event.target.matches('.sele-menu-frame,.sele-dialogue-frame')){event.preventDefault();advance();}
});
window.addEventListener('hashchange',()=>{if(state!=='closed'&&location.hash!=='#home')close();else updateLauncher();});
