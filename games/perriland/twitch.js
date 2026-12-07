(() => {
 const panel = document.querySelector('#live');
 const slot = document.querySelector('#twitch-player');
 function update() {
  const {hostname, protocol} = location;
  const secure = protocol === 'https:' || ['localhost', '127.0.0.1'].includes(hostname);
  if (!panel.open || !secure || slot.clientWidth < 400) {
   slot.replaceChildren();
   return;
  }
  if (slot.firstChild) return;
  const player = document.createElement('iframe');
  const url = new URL('https://player.twitch.tv/');
  url.search = new URLSearchParams({channel: 'perrisushi', parent: hostname, autoplay: 'false'});
  player.title = 'Directo de Perrisushi en Twitch';
  player.loading = 'lazy';
  player.referrerPolicy = 'origin';
  player.allowFullscreen = true;
  player.src = url.href;
  slot.append(player);
 }
 panel.addEventListener('toggle', update);
 new ResizeObserver(update).observe(panel);
})();
