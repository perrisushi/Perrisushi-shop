const greeting = 'Hola soy Sele! Bienvenido a Perrisushi World. ¿Tienes alguna duda?';
const stage = document.getElementById('sele-menu');
const acornLauncher = document.getElementById('acorn-launcher');
const acornImage = document.getElementById('acorn-image');
const menuScene = document.getElementById('menu-scene');
const menuClose = document.getElementById('menu-close');
// Cambia esta versión manualmente cuando quieras volver a destacar novedades.
const ACORN_NOTICE_VERSION = '1';
const ACORN_SEEN_KEY = 'sele-menu-acorn-seen-version';
const animatedAcorn = 'assets/menu/bellota-vaiven-gif.gif';
const staticAcorn = 'assets/menu/Bellota.png';
let acornSeen = false;
try { acornSeen = localStorage.getItem(ACORN_SEEN_KEY) === ACORN_NOTICE_VERSION; } catch (_) {}
acornImage.src = acornSeen ? staticAcorn : animatedAcorn;
const text = document.getElementById('menu-text');
const cue = document.getElementById('menu-cue');
const intro = document.getElementById('menu-intro');
const options = document.getElementById('menu-options');
const status = document.getElementById('menu-status');
const backLink = document.getElementById('back-link');
const dialogueView = document.getElementById('option-dialogue-view');
const dialogueStage = document.getElementById('option-dialogue');
const dialogueText = document.getElementById('option-dialogue-text');
const optionCueLabel = document.getElementById('option-cue-label');
const dialogueSele = dialogueStage.querySelector('.sele-image');
const speakingSprite = 'assets/sele/sele-hablando-gif.gif';
const restingSprite = 'assets/sele/sele-apoyada-pestaneo-orejas-gif.gif';
const restingImage = new Image();
restingImage.src = restingSprite;
restingImage.decode().catch(() => {});
const speed = Math.max(10, parseInt(getComputedStyle(document.documentElement).getPropertyValue('--typing-speed'), 10) || 36);
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('es', { granularity: 'grapheme' }) : null;
const letters = segmenter ? [...segmenter.segment(greeting)].map(part => part.segment) : Array.from(greeting);
let position = 0;
let greetingComplete = false;
let menuOpen = false;
let greetingStarted = false;
let dialogueTimer = null;
let dialogueComplete = false;
let selectedButton = null;
let currentPages = [];
let currentPage = 0;

const optionMessages = {
  Perfil: ['En Perfil puedes personalizar cómo te ven los demás. Puedes cambiar tu Perrilogo, elegir qué título de logro quieres mostrar y vincular tu cuenta con Google para facilitar el inicio de sesión.'],
  Minijuegos: [
    'En Minijuegos puedes jugar para conseguir **PC (PerriCoins)** y **PG (Polvo de Gema)**.',
    'Los **PerriCoins** se utilizan para comprar Perriboletos en la tienda y también para conseguir distintos elementos estéticos con los que personalizar tu cuenta.',
    'El **Polvo de Gema** funciona como moneda dentro de los propios Minijuegos y se utiliza en sus diferentes sistemas y mecánicas.',
    'Algunos Minijuegos también pueden darte otras recompensas, como Perricofres de Minijuego o Fragmentos de Perriboleto.',
    'Cada Minijuego funciona de una forma diferente, así que prueba varios y descubre qué puedes conseguir en cada uno'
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
    'Ve echando un vistazo de vez en cuando, porque todo lo que compres quedará vinculado a tu usuario y podrás utilizarlo desde las distintas secciones de PerriWeb'
  ]
};

function styledLetters(value) {
  return value.split('**').flatMap((part, index) => {
    const characters = segmenter ? [...segmenter.segment(part)].map(item => item.segment) : Array.from(part);
    return characters.map(character => ({ character, bold: index % 2 === 1 }));
  });
}

function showDialoguePage(index) {
  clearTimeout(dialogueTimer);
  currentPage = index;
  dialogueComplete = false;
  dialogueSele.src = speakingSprite;
  dialogueStage.classList.remove('is-complete');
  dialogueText.textContent = '';
  optionCueLabel.textContent = index < currentPages.length - 1 ? 'Continuar' : 'Volver al menú';
  const characters = styledLetters(currentPages[index]);
  let letter = 0;
  let node = null;
  let lastBold = null;
  function writeLetter() {
    const item = characters[letter++];
    if (!node || item.bold !== lastBold) {
      node = item.bold ? document.createElement('strong') : document.createTextNode('');
      dialogueText.append(node);
      lastBold = item.bold;
    }
    node.textContent += item.character;
    dialogueText.scrollTop = dialogueText.scrollHeight;
    if (letter < characters.length) {
      dialogueTimer = setTimeout(writeLetter, speed);
    } else {
      dialogueSele.src = restingSprite;
      dialogueComplete = true;
      dialogueStage.classList.add('is-complete');
      dialogueTimer = null;
    }
  }
  dialogueTimer = setTimeout(writeLetter, speed);
}

function showOptionDialogue(button) {
  selectedButton = button;
  menuScene.hidden = true;
  status.hidden = true;
  backLink.hidden = true;
  dialogueView.hidden = false;
  document.body.classList.add('is-dialogue-view');
  currentPages = optionMessages[button.dataset.option];
  showDialoguePage(0);
  dialogueStage.focus();
}

function advanceOptionDialogue() {
  if (!dialogueComplete) return;
  if (currentPage < currentPages.length - 1) {
    showDialoguePage(currentPage + 1);
    return;
  }
  dialogueView.hidden = true;
  menuScene.hidden = false;
  backLink.hidden = false;
  status.hidden = false;
  document.body.classList.remove('is-dialogue-view');
  selectedButton.focus();
}

function typeNext() {
  if (position < letters.length) text.textContent += letters[position++];
  if (position < letters.length) {
    setTimeout(typeNext, speed);
  } else {
    greetingComplete = true;
    cue.hidden = false;
  }
}

function openMenu() {
  if (!greetingComplete || menuOpen) return;
  menuOpen = true;
  intro.hidden = true;
  options.hidden = false;
  menuClose.hidden = false;
  stage.classList.add('is-menu-open');
  stage.removeAttribute('role');
  stage.tabIndex = -1;
  status.hidden = false;
  status.textContent = 'Elige una opción para probar el menú.';
  options.querySelector('button').focus();
}

acornLauncher.addEventListener('click', () => {
  acornImage.src = staticAcorn;
  try { localStorage.setItem(ACORN_SEEN_KEY, ACORN_NOTICE_VERSION); } catch (_) {}
  acornLauncher.hidden = true;
  menuScene.hidden = false;
  backLink.hidden = false;
  if (!greetingStarted) {
    greetingStarted = true;
    setTimeout(typeNext, speed);
  }
  if (menuOpen) options.querySelector('button').focus();
  else stage.focus();
});

stage.addEventListener('click', event => {
  if (event.target.closest('.menu-option')) return;
  openMenu();
});
stage.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') {
    if (event.target.closest('.menu-option')) return;
    event.preventDefault();
    openMenu();
  }
});

options.addEventListener('click', event => {
  const button = event.target.closest('.menu-option');
  if (!button) return;
  for (const option of options.querySelectorAll('.menu-option')) {
    option.setAttribute('aria-pressed', String(option === button));
  }
  showOptionDialogue(button);
});

menuClose.addEventListener('click', () => {
  if (new URLSearchParams(location.search).has('embedded')) parent.postMessage({type:'sele-close'}, location.origin);
  menuScene.hidden = true;
  status.hidden = true;
  backLink.hidden = true;
  acornLauncher.hidden = false;
  acornLauncher.focus();
});

dialogueStage.addEventListener('click', advanceOptionDialogue);
dialogueStage.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    advanceOptionDialogue();
  }
});

// En la web principal la bellota externa ya ha recibido el clic.
// La interna está oculta: inicia directamente el saludo dentro de la ventana.
if (new URLSearchParams(location.search).has('embedded')) acornLauncher.click();

