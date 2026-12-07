(() => {
 const key = location.hash.slice(1);
 if (!/^[a-f0-9]{64}$/.test(key)) return;
 const endpoint = new URL('/perriland/obs/socket', location.href);
 endpoint.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
 let socket, retry, delay = 500;
 const publish = state => window.dispatchEvent(new CustomEvent('perriland-state', {detail: state}));
 function connect() {
  socket = new WebSocket(endpoint, ['pw2-perriland-obs', 'key.' + key]);
  socket.onmessage = ({data}) => {
   const state = JSON.parse(data);
   if (state.type !== 'state') return;
   delay = 500;
   publish(state);
  };
  socket.onclose = () => {
   publish(null);
   retry = setTimeout(connect, delay);
   delay = Math.min(delay * 2, 15000);
  };
 }
 window.addEventListener('pagehide', () => {
  clearTimeout(retry);
  socket.onclose = null;
  socket.close();
  publish(null);
 });
 window.addEventListener('pageshow', event => { if (event.persisted) connect(); });
 connect();
})();
