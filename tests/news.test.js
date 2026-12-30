import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderNews} from '../src/news.js';
import {homeNoticeCatalog,homeNoticeArt,homeNoticeExcerpt,homeNoticeImage} from '../src/home-notices.js';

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

test('Los carteles originales no duplican el título visible ni ofrecen un Ver más vacío',()=>{
 for(const item of homeNoticeCatalog){
  const detail=renderNews('#news/'+item.id);
  assert.match(detail.content,/news-article--visual/);
  assert.match(detail.content,/<h2[^>]+class="sr-only"/);
  assert.doesNotMatch(detail.content,/<summary/);
 }
});

test('Una noticia con imagen y texto muestra ambos desde el primer momento, sin Ver más',()=>{
 const id='00000000-1000-4000-8000-000000000001';
 const item={id,title:'Concurso',body:'Información adicional',version:1,hasImage:true};
 const render=article=>renderNews('#news/'+id,null,{current:article}).content;
 assert.match(render(item),/news-article--visual news-article--with-copy/);
 assert.match(render(item),/<img[^>]+>[\s\S]*<div class="news-message">Información adicional<\/div>/);
 assert.doesNotMatch(render(item),/<details|Ver más/);
 assert.doesNotMatch(render({...item,body:''}),/news-message|news-article--with-copy/);
 assert.doesNotMatch(render({...item,hasImage:false}),/class="sr-only"/);
 assert.match(render({...item,hasImage:false}),/Información adicional/);
});

test('El aviso toma solo el primer párrafo y no repite el título',()=>{
 assert.equal(homeNoticeExcerpt('Primer párrafo.\n\nQué hacer\nDetalles'), 'Primer párrafo.');
 assert.equal(homeNoticeExcerpt('El mismo título','El mismo título'),'');
 assert.match(homeNoticeExcerpt('Palabra '.repeat(60)),/Palabra…$/);
});

test('El aviso utiliza la imagen publicada y conserva el título para accesibilidad',()=>{
 const id='00000000-1000-4000-8000-000000000001';
 assert.equal(homeNoticeImage({id,hasImage:true,version:3}),'/api/news/image?id='+id+'&v=3');
 assert.equal(homeNoticeImage({id,hasImage:false,version:3}),'');
 assert.equal(homeNoticeImage({id:'../bad',hasImage:true,version:3}),'');
 assert.equal(homeNoticeImage({id,hasImage:true,version:0}),'');
 const original=homeNoticeCatalog[0];
 assert.equal(homeNoticeImage(original),homeNoticeArt(original.file));
});
