'use strict';
window.TiendaSala=(()=>{
 const $=s=>document.querySelector(s), el=(tag,css,text)=>{
  const n=document.createElement(tag);if(css)n.className=css;if(text)n.textContent=text;return n;
 };
 const tabs=$('.pestanas'), lista=$('.lista'), saldo=$('.saldo'), resultado=$('.resultado-comercio');
 let npc='', filtro='suministro', elegida=null;
 function render(){
  const {pg,items}=Comercio.estado(), vender=npc==='tasador';
  elegida=null;tabs.replaceChildren();lista.replaceChildren();
  saldo.hidden=!npc;saldo.textContent=npc?`Saldo: ${pg} PG`:'';
  if(!npc)return;
  if(npc!=='mochila')for(const [id,nombre] of (vender?[['botin','Botín'],['mochila','Mochila']]:[['suministro','Suministros'],['armadura','Armaduras'],['mochila','Mochila']])){
   const b=el('button','pestana',nombre);b.type='button';b.setAttribute('aria-pressed',String(filtro===id));
   b.dataset.filtro=id;b.onclick=()=>{filtro=id;resultado.textContent='';render();tabs.querySelector('[data-filtro="'+id+'"]').focus()};tabs.append(b);
  }
  const fila=(i,stock,modo)=>{
   const row=el('article','fila-ficha');
   const icon=i.icono?el('img','icono-articulo'):el('span','icono-articulo ficha-loot','◆');
   if(i.icono){icon.src='articulos/'+i.icono;icon.alt='';}else icon.setAttribute('aria-hidden','true');
   const name=el('strong','nombre-articulo',i.nombre), head=el('div','titulo-articulo');
   head.append(name,el('span','cantidad-articulo',modo==='venta'?`×${stock}`:`En mochila: ${stock}`));
   const words=el('div','datos-articulo');words.append(head,el('small','detalle-articulo',(i.conjunto?i.conjunto+' · ':'')+i.detalle));
   row.append(icon,words);
   if(modo){
    const qty=el('select','cantidad-comercio');
    const restante=Math.max(0,i.limite-stock);
    for(const n of i.limite>1?[1,5,30]:[1]){
     const option=el('option','',String(Math.min(n,restante)));option.value=String(n);
     option.disabled=n>1&&n!==Math.min(n,restante)&&n!==[5,30].find(pack=>pack>=restante);
     qty.append(option);
    }
    qty.disabled=restante<1;
    qty.setAttribute('aria-label','Cantidad de '+i.nombre);
    const b=el('button','accion-comercio');b.type='button';b.dataset.objeto=i.id;
    function precio(){
     const n=Number(qty.value), real=Math.min(n,restante), money=real*i.precio;
     b.disabled=real<1||money>pg;
     b.setAttribute('aria-label','Comprar '+i.nombre);
     b.textContent=restante<1?'Límite':money>pg?money+' PG':'Comprar · '+money+' PG';
     if(b.disabled)b.title=restante?'Saldo insuficiente':'Límite de inventario';
     else b.removeAttribute('title');
    }
    function seleccionar(){
     if(b.disabled)return;
     lista.querySelector('.elegida')?.classList.remove('elegida');
     row.classList.add('elegida');elegida=b;
    }
    qty.onchange=()=>{precio();seleccionar()};
    qty.addEventListener('focus',seleccionar);
    row.addEventListener('click',e=>{if(!e.target.closest('button'))seleccionar()});
    precio();
    b.onclick=async()=>{
     if(b.disabled)return; b.disabled=true;qty.disabled=true;
     const r=await Comercio.operar(modo,i.id,Number(qty.value));
     const scroll=lista.scrollTop;
     resultado.textContent=r.mensaje;render();lista.scrollTop=scroll;
     const next=lista.querySelector('[data-objeto="'+i.id+'"]');
     if(next&&!next.disabled)next.focus({preventScroll:true});else tabs.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    };
    const actions=el('div','acciones-comercio');actions.append(qty,b);row.append(actions);
   }
   lista.append(row);
  };
  if(filtro==='mochila'){
   for(const [id,stock] of Object.entries(items))if(stock>0){
    const i=Comercio.info(id)??(id===Comercio.venta.id?Comercio.venta:Comercio.guardados[id]);
    if(i)fila(i,stock,null);
   }
   if(!lista.childNodes.length)lista.append(el('p','vacio-comercio','La mochila está vacía.'));
  }else if(vender){
   const trofeos=Object.entries(Comercio.guardados).filter(([id])=>items[id]>0);
   for(const [id,i] of trofeos)fila(i,items[id],null);
   lista.append(el('p','vacio-comercio',trofeos.length?'El tasador aún no compra este botín.':'No llevas botín que tasar.'));
  }else for(const i of CatalogoTienda.filter(i=>i.tipo===filtro&&i.original.purchasable&&i.precio!==null))fila(i,items[i.id]??0,'compra');
 }
 function abrir(id){
  npc=['armero','tasador','mochila'].includes(id)?id:'';
  filtro=npc==='tasador'?'botin':npc==='mochila'?'mochila':'suministro';resultado.textContent='';
  $('.caja-comercio').hidden=!npc;render();
 }
 function aceptar(){
  if(elegida?.isConnected&&!elegida.disabled)elegida.click();
  else if(lista.querySelector('.accion-comercio:not(:disabled)'))resultado.textContent='Toca un artículo para seleccionarlo.';
 }
 return {abrir,aceptar};
})();
