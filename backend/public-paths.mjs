export const publicPattern=/^\/(?:index\.html|privacidad\.html|src\/(?:main|global-scale|routes|game-bridge|game-window|game-presentation|casillas-host|sele-assistant-native|home-notices|news|news-format|news-writing)\.js|src\/services\/(?:api-client|live-ui|help-content|notifications|admin-ui|cache-policy|startup|perrilogo|perrilogo-catalog)\.js|src\/(?:admin|styles|fixed-layout|global-scale|desktop-layout-fix|preview-pages|game-window|game-presentation|perrilogo|sele-assistant|home-notices|news)\.css|public\/sele-assistant\/assets\/(?:menu|sele|ui|notices)\/[\w-]+\.(?:png|gif)|public\/assets\/perrilogos\/(?:fondo-logo|logo|marco-basico)\/[\w-]+\.png|public\/assets\/[\w-]+\.(?:webp|mp3|png))$/;
export const wheelPattern=/^\/games\/perruletas\/(?:index\.html|admin\.(?:css|js)|web-game\.js|assets\/[\w-]+\.webp|(?:v4|classic)\/(?:index\.html|obs\.html|core\.js|styles\.css|assets\/[\w-]+\.(?:png|webp|wav)))$/;
export const raffleLobbyPattern=/^\/games\/raffle-lobby\/(?:index\.html|room-client\.js|background\.webp|perrilogo-catalog\.js)$/;
export function gamePath(path){
 if(path==='/privacidad'||path==='/privacidad/')return '/privacidad.html';
 if(path==='/musica-web.mp3')return '/public/assets/musica-web.mp3';
 if(path==='/perricasillas'||path==='/perricasillas/')return '/games/original/index-production.html';
 if(path==='/perrirpg.html'||path==='/perrirpg.js'||path==='/perrirpg.css'||path==='/ui-layout-editor.js'||path==='/ui-layout-editor.css'||path==='/home-layout.css')return '/games/original'+path;
 for(const prefix of ['/assets/','/perripet-app/','/perriduelos-app/'])if(path.startsWith(prefix))return '/games/original'+path;
 return path;
}
export function gameHtml(html,casillas){
 if(html.includes('data-raffle-room')||html.includes('data-perriland')||html.includes('data-perruleta')||/<html\b[^>]*\sdata-pw2-pet-child(?:\s|>)/i.test(html))return html;
 html=html.replace(/<script src="\.\/ui-layout-editor\.js[^\"]*"><\/script>/g,'');
 if(!html.includes('data-pw2-game'))html=html.replace(/<html\b/i,'<html data-pw2-game');
 if(!html.includes('src="/src/game-bridge.js"'))html=html.replace('</head>','<script src="/src/game-bridge.js"></script></head>');
 if(!html.includes('href="/src/game-presentation.css"'))html=html.replace('</head>','<link rel="stylesheet" href="/src/game-presentation.css"><script defer src="/src/game-presentation.js"></script></head>');
 if(casillas&&!html.includes('src="/src/casillas-host.js"'))html=html.replace('</body>','<script src="/src/casillas-host.js"></script></body>');
 return html;
}
