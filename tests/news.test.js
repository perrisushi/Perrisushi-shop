import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderNews} from '../src/news.js';
import {homeNoticeCatalog,homeNoticeArt} from '../src/home-notices.js';

test('Lista todos los avisos ya existentes, conservando su título y su archivo original',async()=>{
 const feed=renderNews('#news');
 assert.equal(feed.detail,false);
 assert.equal((feed.content.match(/data-news-id=/g)||[]).length,homeNoticeCatalog.length);
 for(const {id,label,file} of homeNoticeCatalog){
  assert.ok(feed.content.includes(label));
  assert.ok(feed.content.includes('#news/'+id));
  const article=renderNews('#news/'+id);
  assert.equal(article.detail,true);
  assert.ok(article.content.includes(homeNoticeArt(file)));
  assert.ok((await readFile(new URL('../'+homeNoticeArt(file).slice(2),import.meta.url))).length>0);
 }
 assert.doesNotMatch(feed.content,/Minijuegos estrena diseño|Perfil renovado|Inventario más claro/);
});
test('Muestra el anuncio activo sin alterar el texto y sin tratarlo como HTML',()=>{
 assert.doesNotMatch(renderNews('#news').content,/Aviso de la comunidad/);
 const message='Aviso existente\n<em>Texto</em>';
 assert.match(renderNews('#news',message).content,/href="#news\/community"/);
 const detail=renderNews('#news/community',message);
 assert.equal(detail.detail,true);
 assert.match(detail.content,/Aviso existente\n&lt;em&gt;Texto&lt;\/em&gt;/);
});
test('Las noticias desconocidas o retiradas vuelven al listado',()=>{
 for(const route of ['#news/error-404','#news/community','#news/<script>','#news/a/b']){
  assert.equal(renderNews(route,null).detail,false);
 }
});
