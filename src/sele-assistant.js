// Lanzador de Sele, limitado a la portada. La prueba local vive en public/sele-assistant/.
const VERSION = '1'; // Incrementar manualmente para volver a destacar novedades.
const KEY = 'sele-menu-acorn-seen-version';
const scene = document.querySelector('#app');
const stage = document.querySelector('#contenido');
const existingOverlay = document.querySelector('#overlay-layer');
const launcher = document.createElement('button');
launcher.type = 'button';
launcher.className = 'sele-acorn-launcher';
launcher.setAttribute('aria-label', 'Abrir el menú de Sele');
const image = document.createElement('img');
image.alt = '';
launcher.append(image);
scene.append(launcher);
const layer = document.createElement('div');
layer.className = 'sele-popup-layer';
layer.hidden = true;
document.body.append(layer); // Fuera del lienzo escalado para centrar sobre el viewport real.
let seen = false;
try { seen = localStorage.getItem(KEY) === VERSION; } catch {}
image.src = `./public/sele-assistant/assets/menu/${seen ? 'Bellota.png' : 'bellota-vaiven-gif.gif'}`;
let priorFocus = null;

function updateLauncher() {
  launcher.hidden = !layer.hidden || !stage.classList.contains('show-home') || !existingOverlay.hidden || document.body.dataset.access !== 'ready';
}
new MutationObserver(updateLauncher).observe(stage, {attributes:true, attributeFilter:['class']});
new MutationObserver(updateLauncher).observe(existingOverlay, {attributes:true, attributeFilter:['hidden']});
new MutationObserver(updateLauncher).observe(document.body, {attributes:true, attributeFilter:['data-access']});
updateLauncher();

function closeSele() {
  if (layer.hidden) return;
  layer.hidden = true;
  layer.replaceChildren();
  scene.inert = false;
  document.body.style.overflow = '';
  updateLauncher();
  if (priorFocus?.isConnected && !priorFocus.hidden) priorFocus.focus({preventScroll:true});
}

launcher.addEventListener('click', () => {
  priorFocus = document.activeElement;
  image.src = './public/sele-assistant/assets/menu/Bellota.png';
  try { localStorage.setItem(KEY, VERSION); } catch {}
  const backdrop = document.createElement('button');
  backdrop.type = 'button';
  backdrop.className = 'sele-popup-backdrop';
  backdrop.setAttribute('aria-label', 'Cerrar el menú de Sele');
  backdrop.addEventListener('click', closeSele);
  const iframe = document.createElement('iframe');
  iframe.className = 'sele-popup-frame';
  iframe.src = './public/sele-assistant/menu.html?embedded=1';
  iframe.title = 'Menú de Sele';
  iframe.addEventListener('load', () => iframe.contentDocument?.querySelector('#sele-menu')?.focus());
  layer.replaceChildren(backdrop, iframe);
  layer.hidden = false;
  scene.inert = true;
  document.body.style.overflow = 'hidden';
  updateLauncher();
});
window.addEventListener('message', event => {
  if (event.origin === location.origin && event.source === layer.querySelector('iframe')?.contentWindow && event.data?.type === 'sele-close') closeSele();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !layer.hidden) { event.preventDefault(); closeSele(); } });
window.addEventListener('hashchange', () => { if (!layer.hidden && location.hash !== '#home') closeSele(); else updateLauncher(); });
