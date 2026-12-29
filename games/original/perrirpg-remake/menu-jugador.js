'use strict';
window.MenuJugador=(()=>{
 const $=s=>document.querySelector(s);
 const slots=[
  ['Casco','icono-casco.png'],['Torso','icono-coraza.png'],
  ['Manos','icono-guantes.png'],['Pantalones','icono-pantalones.png'],
  ['Botas','icono-botas.png'],['Amuleto','icono-amuleto.png']
 ];
 const equipo=()=>RpgOnline.snapshot()?.equipment??{};
 const loadout=()=>RpgOnline.snapshot()?.loadout??[];
 const el=(tag,clase,text)=>{const n=document.createElement(tag);if(clase)n.className=clase;if(text)n.textContent=text;return n};
 function icono(fichero,simbolo){
  const n=el(fichero?'img':'span','icono-menu',simbolo);
  if(fichero){n.src='articulos/'+fichero;n.alt=''}else n.setAttribute('aria-hidden','true');
  return n;
 }
 function fila(i,n){
  const r=el('div','objeto-menu'),txt=el('div','nombre-menu');
  txt.append(el('strong','',i.nombre));
  if(i.nota)txt.append(el('small','',i.nota));
  r.append(icono(i.icono,i.simbolo),txt,el('span','stock-menu','×'+n));
  return r;
 }
 function pintarEquipo(stock){
  const host=$('.huecos-equipo');host.replaceChildren();
  for(const [slot,img] of slots){
   const piezas=[...SetMigajas,...CatalogoTienda].filter(i=>i.tipo==='armadura'&&i.familia===slot&&stock[i.id]>0);
   const equipada=piezas.find(i=>i.id===equipo()[Object.keys(RpgOnline.slots).find(k=>RpgOnline.slots[k]===slot)]);
   const celda=el('div','hueco-equipo');
   const texto=el('div','datos-equipo'), nombre=el('span','pieza-equipada',equipada?.nombre??'Sin equipar');texto.append(el('strong','',slot),nombre);
   if(piezas.length){
    const select=el('select','seleccion-equipo');select.setAttribute('aria-label','Equipar '+slot.toLowerCase());
    if(!equipada){const vacio=el('option','','Sin equipar');vacio.value='';vacio.disabled=true;select.append(vacio);}
    for(const pieza of piezas){const o=el('option','',pieza.nombre);o.value=pieza.id;select.append(o)}
    select.value=equipada?.id??'';
    select.onchange=async()=>{
     const nueva=piezas.find(i=>i.id===select.value);if(!nueva)return;const key=Object.keys(RpgOnline.slots).find(k=>RpgOnline.slots[k]===slot);
     select.disabled=true;
     try{
      await RpgOnline.api('publicShopRpgEquipArmor',{slot:key,itemId:nueva?.id??''});
      await Comercio.refrescar();
      nombre.textContent=nueva?.nombre??'Sin equipar';
      $('.equipo-aviso').textContent=nueva?'Equipado: '+nueva.nombre:slot+' sin equipar.';
     }catch(e){select.value=anterior;$('.equipo-aviso').textContent=RpgOnline.error(e);}
     select.disabled=false;
    };
    const flecha=el('span','cambiar-equipo');flecha.setAttribute('aria-hidden','true');
    celda.append(icono(img),texto,flecha,select);
   }else celda.append(icono(img),texto);
   host.append(celda);
  }
 }
 function listar(host,lista,vacio){
  host.replaceChildren(...(lista.length?lista.map(([i,n])=>fila(i,n)):[el('p','inventario-vacio',vacio)]));
 }
 function abrir(atlas){
  const {items}=Comercio.estado(),armas=[],consumibles=[],monstruos=[];
  for(const i of CatalogoTienda){
   if(i.tipo!=='suministro'||!items[i.id])continue;
   (i.familia==='Pociones'?consumibles:armas).push([{...i,nota:i.familia},items[i.id]]);
  }

  if(items['boss-reward-royal-claw'])monstruos.push([{...Comercio.guardados['boss-reward-royal-claw'],nota:'Trofeo'},items['boss-reward-royal-claw']]);
  pintarEquipo(items);
  listar($('.lista-armas'),armas,'No llevas armas ni escudos.');
  $('.otros-consumibles').hidden=!consumibles.length;
  listar($('.lista-consumibles'),consumibles,'');
  listar($('.lista-monstruos'),monstruos,'No llevas botín de monstruos.');
  for(const [host,list] of [[$('.lista-armas'),armas],[$('.lista-consumibles'),consumibles]])for(const [index,[i]] of list.entries()){
   const row=host.children[index];if(!row)continue;
   const b=el('button','preparar-rpg',loadout().includes(i.id)?'Quitar':'Preparar');b.type='button';
   b.setAttribute('aria-label',(loadout().includes(i.id)?'Quitar ':'Preparar ')+i.nombre);
   b.onclick=async()=>{
    b.disabled=true;
    try{
     await RpgOnline.api('publicShopRpgSetLoadout',{itemId:i.id,enabled:!loadout().includes(i.id)});
     await Comercio.refrescar();abrir(atlas);
    }catch(e){$('.equipo-aviso').textContent=RpgOnline.error(e);b.disabled=false}
   };
   row.append(b);
  }
  $('.equipo-aviso').textContent='';
  const c=$('.retrato-jugador canvas'),t=c.getContext('2d');
  t.clearRect(0,0,c.width,c.height);t.imageSmoothingEnabled=false;
  const r=window.PerriAtlas?.down?.[0];
  if(r&&atlas.naturalWidth){
   const [sx,sy,sw,sh]=r,h=75,w=Math.round(sw*h/sh);
   t.drawImage(atlas,sx,sy,sw,sh,Math.round((c.width-w)/2),c.height-h-5,w,h);
  }
 }
 return {abrir};
})();
