import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {adminFixture} from './helpers/admin-fixture.mjs';
import {createNews} from '../backend/news.mjs';
import {createBackend} from '../backend/app.mjs';
import {renderNews,newsEditorMarkup} from '../src/news.js';
import {newsDocumentHtml,normalizeNewsDocument,plainNewsDocument} from '../src/news-format.js';

test('Noticias: permiso admin, publicación persistente, edición y listado de la comunidad',async()=>{
 const {db,pool,repository,admin,user,moderation}=await adminFixture({extended:true});
 const news=createNews({pool,moderation}),service=createServer();
 try{
  await new Promise(r=>service.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+service.address().port;
  service.on('request',createBackend({news,repository,moderation,publicOrigin:origin,sessionStore:'supabase',allowSessionWrites:true}));
  const read=(who,route)=>fetch(origin+'/api/'+route,{headers:who?{cookie:'pw2_session='+who.token}:{}});
  const session=async who=>(await read(who,'session')).headers.get('x-csrf-token');
  const adminCsrf=await session(admin),userCsrf=await session(user);
  const post=(who,csrf,body)=>fetch(origin+'/api/admin/news',{method:'POST',headers:{cookie:'pw2_session='+who.token,origin,'x-csrf-token':csrf??'','content-type':'application/json'},body:JSON.stringify(body)});
  const form={id:randomUUID(),title:'Noticia del tablón',body:'Esta noticia existe.\nUn segundo párrafo.',expectedVersion:null};
  assert.equal((await read(null,'news')).status,401);
  assert.equal((await read(admin,'news')).status,503,'La migración se aplica por separado');
  await db.exec(await readFile(new URL('../sql/015-news.sql',import.meta.url),'utf8'));
  assert.equal((await read(admin,'news').then(r=>r.json())).canPublish,true);
  assert.deepEqual(await read(user,'news').then(r=>r.json()),{items:[],next:null,canPublish:false});
  assert.equal((await read(user,'news').then(r=>r.json())).canPublish,false);
  await db.query('UPDATE shop_access SET is_admin=true WHERE nick=$1',[user.nick]);
  assert.equal((await read(user,'news').then(r=>r.json())).canPublish,false);
  assert.equal((await post(user,userCsrf,form)).status,403);
  await db.query('UPDATE shop_access SET is_admin=false WHERE nick=$1',[user.nick]);
  assert.equal((await post(user,userCsrf,form)).status,403);
  assert.equal((await post(admin,null,form)).status,403);
  assert.equal((await post(admin,adminCsrf,{...form,title:''})).status,400);
  const publication=await post(admin,adminCsrf,form);
  assert.equal(publication.status,200);
  const {item}=await publication.json();
  assert.equal(item.version,1);assert.equal(item.title,form.title);assert.equal(item.body,form.body);
  assert.ok(item.publishedAt);
  assert.equal((await post(admin,adminCsrf,form)).status,200);
  const readAsUser=await read(user,'news').then(r=>r.json());
  assert.equal(readAsUser.items.length,1);assert.equal(readAsUser.items[0].id,item.id);
  assert.equal(readAsUser.canPublish,false);
  assert.equal(Object.hasOwn(readAsUser.items[0],'published_by'),false);
  assert.equal((await read(user,'news?id='+item.id).then(r=>r.json())).item.id,item.id);
  const popup=who=>read(who,'news?popup=1').then(r=>r.json());
  const dismiss=(who,csrf,body)=>fetch(origin+'/api/news/dismiss',{method:'POST',headers:{cookie:'pw2_session='+who.token,origin,'x-csrf-token':csrf??'','content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await popup(user)).item.id,item.id);
  assert.deepEqual(Object.keys((await popup(user)).item).sort(),['body','hasImage','id','title','version']);
  assert.equal((await dismiss(user,null,{id:item.id})).status,403);
  assert.equal((await dismiss(user,userCsrf,{id:item.id,nick:admin.nick})).status,400);
  assert.equal((await dismiss(user,userCsrf,{id:item.id})).status,200);
  assert.equal((await dismiss(user,userCsrf,{id:item.id})).status,200);
  assert.deepEqual(await popup(user),{item:null});
  assert.equal((await popup(admin)).item.id,item.id,'Visto solo por el lector');
  assert.equal((await read(user,'news').then(r=>r.json())).items[0].id,item.id,'Sigue en el archivo');

  const edit={...form,body:'Texto revisado',expectedVersion:1};
  const revised=await post(admin,adminCsrf,edit).then(r=>r.json());
  assert.equal(revised.item.version,2);assert.equal(revised.item.publishedAt,item.publishedAt);
  assert.equal((await post(admin,adminCsrf,edit)).status,200);
  assert.equal((await post(admin,adminCsrf,{...edit,body:'Otra edición'})).status,409);
  await db.query('UPDATE shop_access SET is_admin=false WHERE nick=$1',[admin.nick]);
  assert.equal((await post(admin,adminCsrf,{...form,id:randomUUID()})).status,403);
  assert.equal((await read(admin,'news').then(r=>r.json())).canPublish,false);
  assert.equal((await read(user,'news?id='+randomUUID())).status,404);
 }finally{await new Promise(r=>service.close(r));await db.close()}
});

test('Noticias: lista todas las publicaciones por páginas, sin duplicarlas',async()=>{
 const {db,pool,admin,user}=await adminFixture();
 try{
  await db.exec(await readFile(new URL('../sql/015-news.sql',import.meta.url),'utf8'));
  for(let i=0;i<22;i++)await db.query("INSERT INTO pw2_news_articles(id,title,body,published_by,updated_by,published_at) VALUES($1,$2,'Texto','admin','admin',now()-$3*interval '1 hour')",[randomUUID(),'Noticia '+i,i]);
  const news=createNews({pool}),list=await news.read(user,new URLSearchParams());
  assert.equal(list.items.length,20);
  assert.equal(list.items[0].title,'Noticia 0');
  const second=await news.read(admin,new URLSearchParams({after:list.next}));
  assert.deepEqual(second.items.map(i=>i.title),['Noticia 20','Noticia 21']);
  assert.equal(second.next,null);
 }finally{await db.close()}
});

test('Noticias: el lector no ve el botón de edición ni interpreta el contenido como HTML',()=>{
 const item={id:randomUUID(),title:'Titular',body:'<texto>\nLínea dos',version:1,publishedAt:'2026-12-23T12:00:00Z'};
 const route='#news/'+item.id;
 const read=renderNews(route,null,{items:[item]});
 assert.match(read.content,/&lt;texto&gt;\nLínea dos/);
 assert.doesNotMatch(read.content,/Editar noticia/);
 assert.match(renderNews(route,null,{items:[item],canPublish:true}).content,/Editar noticia/);
 assert.match(newsEditorMarkup(item),/Guardar cambios/);
});

test('Noticias con imagen: conservar, reemplazar, quitar y servir WebP autenticado',async()=>{
 const {db,pool,repository,admin,user}=await adminFixture();
 const service=createServer();
 try{
  await db.exec(await readFile(new URL('../sql/015-news.sql',import.meta.url),'utf8'));
  await new Promise(r=>service.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+service.address().port;
  const news=createNews({pool});
  service.on('request',createBackend({news,repository,publicOrigin:origin,sessionStore:'supabase',allowSessionWrites:true}));
  const read=(who,route)=>fetch(origin+'/api/'+route,{headers:who?{cookie:'pw2_session='+who.token}:{}});
  const csrf=(await read(admin,'session')).headers.get('x-csrf-token');
  const post=body=>fetch(origin+'/api/admin/news',{method:'POST',headers:{cookie:'pw2_session='+admin.token,origin,'x-csrf-token':csrf,'content-type':'application/json'},body:JSON.stringify(body)});
  const [image,other]=['UklGRkAAAABXRUJQVlA4IDQAAADwAgCdASoaABAAPm0skkWkIqGYBABABsSgC1FoAAgbAAD+8FMf+HKn07qX/dF9qKl+hwAA', 'UklGRkgAAABXRUJQVlA4IDwAAAAwAwCdASoaABAAPm0skkWkIqGYBABABsSgC7LoB+AACEUAAP7rZF/+bAgZofTB/9QZ8gz5Bn6ir24AAAA='];
  const input={id:randomUUID(),title:'Anuncio',body:'Una noticia con imagen',expectedVersion:null};
  assert.equal((await post({...input,image:'invalid'})).status,400);
  const created=await post({...input,image});assert.equal(created.status,200);
  let {item}=await created.json();
  assert.equal(item.hasImage,true);assert.equal(Object.hasOwn(item,'image_webp'),false);
  const popup=await read(user,'news?popup=1').then(r=>r.json());
  assert.equal(popup.item.id,item.id);assert.equal(popup.item.hasImage,true);
  assert.equal(popup.item.version,item.version);assert.equal(Object.hasOwn(popup.item,'image_webp'),false);
  const view=version=>'news/image?id='+input.id+'&v='+version;
  assert.equal((await read(null,view(1))).status,401);
  let served=await read(user,view(1));assert.equal(served.headers.get('content-type'),'image/webp');
  assert.equal(Buffer.from(await served.arrayBuffer()).toString('base64'),image);
  ({item}=await post({...input,expectedVersion:1,body:'Editada'}).then(r=>r.json()));
  assert.equal(item.hasImage,true);
  ({item}=await post({...input,expectedVersion:2,image:other}).then(r=>r.json()));
  assert.equal(item.hasImage,true);assert.equal((await read(user,view(2))).status,404);
  served=await read(user,view(3));assert.equal(Buffer.from(await served.arrayBuffer()).toString('base64'),other);
  const remove={...input,expectedVersion:3,image:null};
  ({item}=await post(remove).then(r=>r.json()));assert.equal(item.hasImage,false);
  assert.equal((await post(remove)).status,200);
  assert.equal((await read(user,view(4))).status,404);
  const markup=renderNews('#news/'+input.id,null,{items:[{...item,hasImage:true}]}).content;
  assert.match(markup,/class="news-photo"/);assert.match(markup,/\/api\/news\/image\?id=/);
 }finally{await new Promise(r=>service.close(r));await db.close()}
});

test('Noticias con formato: se conserva al publicar y al leer',async()=>{
 const {db,pool,admin,user}=await adminFixture();
 try{
  await db.exec(await readFile(new URL('../sql/015-news.sql',import.meta.url),'utf8'));
  const richBody=[{k:'h',lines:[[{t:'Subtítulo'}]]},{k:'p',lines:[[{t:'Importante',m:3},{t:' · '},{t:'Volver a PerriWeb',l:'https://www.perrisushi.com/'}]]},{k:'ul',lines:[[{t:'Primero'}],[{t:'Segundo',m:4}]]}];
  const news=createNews({pool}),body=plainNewsDocument(richBody),input={id:randomUUID(),title:'Noticia con formato',body,richBody,expectedVersion:null};
  const {item}=await news.publish(admin,input);
  assert.deepEqual(item.richBody,richBody);
  assert.equal((await news.publish(admin,input)).item.version,1);
  await assert.rejects(news.publish(admin,{...input,id:randomUUID(),body:'No coincide con el texto'}),{status:400});
  const read=(await news.read(user,new URLSearchParams({id:item.id}))).item;
  const html=renderNews('#news/'+read.id,null,{items:[read]}).content;
  for(const sample of ['<h3>Subtítulo</h3>','<em><strong>Importante</strong></em>','<ul><li>Primero</li><li><u>Segundo</u></li></ul>','href="https://www.perrisushi.com/"'])assert.ok(html.includes(sample),sample);
  assert.match(newsEditorMarkup(read),/<h3>Subtítulo<\/h3>/);
  assert.match(newsDocumentHtml([{k:'p',lines:[[{t:'<Etiqueta>'}]]}]),/&lt;Etiqueta&gt;/);
  assert.equal(normalizeNewsDocument([{k:'custom',lines:[[{t:'Texto'}]]}]),null);
 }finally{await db.close()}
});

test('Noticias: permite publicar solo imagen, conservarla y evita artículos vacíos',async()=>{
 const {db,pool,admin,user}=await adminFixture();
 try{
  for(const name of ['015-news','016-news-image-without-text']){
   await db.exec(await readFile(new URL('../sql/'+name+'.sql',import.meta.url),'utf8'));
  }
  const news=createNews({pool});
  const image='UklGRkAAAABXRUJQVlA4IDQAAADwAgCdASoaABAAPm0skkWkIqGYBABABsSgC1FoAAgbAAD+8FMf+HKn07qX/dF9qKl+hwAA';
  const base={id:randomUUID(),title:'Cartel',body:'',expectedVersion:null,richBody:[]};
  await assert.rejects(news.publish(admin,base),{code:'invalid_news'});
  const {item}=await news.publish(admin,{...base,image});
  assert.equal(item.body,'');assert.equal(item.hasImage,true);
  const {item:edited}=await news.publish(admin,{...base,expectedVersion:item.version,title:'Cartel revisado'});
  assert.equal(edited.hasImage,true);
  await assert.rejects(news.publish(admin,{...base,expectedVersion:edited.version,image:null}),{code:'invalid_news'});
  const {item:withText}=await news.publish(admin,{id:base.id,title:base.title,body:'Más información',expectedVersion:edited.version,image:null});
  await assert.rejects(news.publish(admin,{...base,expectedVersion:withText.version}),{code:'invalid_news'});
  assert.equal((await news.read(user,new URLSearchParams({id:base.id}))).item.body,'Más información');
  await assert.rejects(db.query('UPDATE public.pw2_news_articles SET body=$1 WHERE id=$2',['',base.id]),/check constraint/);
 }finally{await db.close()}
});
