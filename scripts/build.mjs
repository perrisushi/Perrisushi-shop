import {updatePerrilandManifest} from './perriland-manifest.mjs';
await updatePerrilandManifest();
import {buildFixedLayout} from './fixed-layout.mjs';
await buildFixedLayout();
import {mkdir,copyFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {gameHtml} from '../backend/public-paths.mjs';
const root=resolve(import.meta.dirname,'..');
const files=['index.html','privacidad.html','_redirects','_headers','src/main.js','src/routes.js','src/styles.css','src/global-scale.css','src/fixed-layout.css','src/global-scale.js','src/desktop-layout-fix.css','src/preview-pages.css','src/services/api-client.js','src/services/live-ui.js','src/services/help-content.js','src/services/notifications.js','src/game-bridge.js','src/casillas-host.js','games/manifest.json'];
const {readFile}=await import('node:fs/promises');
files.push('src/services/admin-ui.js','src/admin.css','src/services/cache-policy.js','src/services/startup.js','src/services/perrilogo.js','src/services/perrilogo-catalog.js','src/perrilogo.css');
for(const name of await readdir(resolve(root,'public/assets/perrilogos'),{recursive:true}))if(/^(fondo-logo|logo|marco-basico)[\\/][\w-]+\.png$/.test(name))files.push('public/assets/perrilogos/'+name.replaceAll('\\','/'));
files.push('src/game-window.js','src/game-window.css','src/game-presentation.js','src/game-presentation.css');
files.push('src/sele-assistant-native.js','src/sele-assistant.css','src/home-notices.js','src/home-notices.css','src/news.js','src/news.css','src/news-format.js','src/news-writing.js');
for(const folder of ['menu','sele','ui','notices'])for(const name of await readdir(resolve(root,'public/sele-assistant/assets',folder)))
 if(/^[\w-]+\.(?:png|gif)$/.test(name))files.push('public/sele-assistant/assets/'+folder+'/'+name);
files.push(...JSON.parse(await readFile(resolve(root,'games/manifest.json'),'utf8')).files.map(f=>f.path));
files.push('games/raffle-lobby/index.html','games/raffle-lobby/room-client.js','games/raffle-lobby/background.webp','games/raffle-lobby/perrilogo-catalog.js');
files.push('games/perruletas/index.html','games/perruletas/admin.css','games/perruletas/admin.js','games/perruletas/web-game.js');
files.push('games/perruletas/assets/perruleta-halo-premio.webp');
for(const kind of ['v4','classic']){
 files.push(...['index.html','obs.html','core.js','styles.css'].map(name=>'games/perruletas/'+kind+'/'+name));
 for(const name of await readdir(resolve(root,'games/perruletas',kind,'assets')))
  if(/^[\w-]+\.(?:png|webp|wav)$/.test(name))files.push('games/perruletas/'+kind+'/assets/'+name);
}
for(const name of await readdir(resolve(root,'public/assets')))if(/^[\w-]+\.(webp|mp3|png)$/.test(name))files.push('public/assets/'+name);
// Nunca publicar archivos antiguos o ajenos que hayan quedado en dist.
try{for(const entry of await readdir(resolve(root,'dist'),{recursive:true,withFileTypes:true}))if(entry.isFile()){
 const name=resolve(entry.parentPath,entry.name).slice(resolve(root,'dist').length+1).replaceAll('\\','/');
 if(!files.includes(name))throw Error('dist contiene un archivo no autorizado; revisa y retíralo antes de construir');
}}catch(error){if(error.code!=='ENOENT')throw error}
for(const file of files){const target=resolve(root,'dist',file);await mkdir(resolve(target,'..'),{recursive:true});await copyFile(resolve(root,file),target);if(file.startsWith('games/original/')&&file.endsWith('.html')){const {writeFile}=await import('node:fs/promises');await writeFile(target,gameHtml(await readFile(target,'utf8'),file.endsWith('/index-production.html')))}}
console.log(`Publicados ${files.length} archivos públicos en dist; sin backend, claves, referencias ni pruebas.`);
