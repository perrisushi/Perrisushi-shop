'use strict';
// Celdas pintadas sobre un lienzo transparente. El dibujo del jefe no se toca.
window.ReyReposo=(()=>{
 const ojos=[
   {x:178,y:51,rx:17,ry:18},
   {x:271,y:51,rx:17,ry:18},
   {x:224,y:191,rx:16,ry:17}
 ];
 const ambars=['#663214','#995017','#c2781f','#e99a2b','#fab837','#ffd35a','#ffe484'];
 const placas=['#7b2b15','#a7471a','#cb5d20','#df7b2c','#ee9a40'];
 // Distintos perfiles del párpado, desde abierto hasta cerrado.
 const perfil=[-1.10,-.62,-.13,.37,1.10];
 const fases=[
   [0,0,0,560],[-2,0,0,85],[-4,0,0,105],[-6,0,0,520],
   [-4,0,0,100],[-2,0,0,85],[0,0,0,240],
   [0,1,1,65],[0,3,2,70],[0,4,3,75],[0,2,2,65],[0,1,1,70],
   [0,0,0,340],[2,0,0,95],[4,0,0,115],[6,0,0,525],
   [4,0,0,110],[2,0,0,100],[0,0,0,615]
 ];
 const periodo=fases.reduce((n,f)=>n+f[3],0);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const celdas=new Map();
 function celda(g,top,centro) {
  const name=[g,top,centro].join('/');
  if(celdas.has(name))return celdas.get(name);
  const c=document.createElement('canvas');c.width=448;c.height=360;
  const ctx=c.getContext('2d',{alpha:true});
  for (let i=0;i<ojos.length;i++){
   const {x,y,rx,ry}=ojos[i];
   const mirada=i===2?Math.round(g*.65):g, limite=perfil[i===2?centro:top];
   for(let dy=-ry;dy<ry;dy+=2)for(let dx=-rx;dx<rx;dx+=2){
    const u=(dx+1)/rx,v=(dy+1)/ry,r=Math.hypot(u,v);
    if(r>.98)continue;
    const linea=limite+.24*(1-u*u),cubierto=limite>.95||v<linea;
    let col;
    if(cubierto){
     const borde=linea-v;
     const curva=-v-u*.14;
     col=placas[Math.max(0,Math.min(4,Math.floor(2.7+curva*2.6-r*.7)))];
     if(borde>=0&&borde<.16)col='#803713';
     if(limite>.95&&v>.44)col=v>.64?'#7b2b15':'#aa4518';
    }else{
     const rad=Math.hypot(u+.22,v+.20);
     col=ambars[Math.max(0,Math.min(6,Math.floor(7.2-rad*5.15)))];
     const slit=(dx+1-mirada+.7*v);
     const half=.7+3.1*Math.sqrt(Math.max(0,1-(v/.73)**2));
     if(Math.abs(v)<.77&&Math.abs(slit)<half)col=Math.abs(slit)<2.2?'#190e15':'#482617';
     if(Math.abs(v+.41)<.13&&Math.abs(dx+1-mirada+2)<2.8)col='#fff6d5';
    }
    ctx.fillStyle=col;ctx.fillRect(x+dx,y+dy,2,2);
   }
  }
  celdas.set(name,c);return c;
 }
 const sprites=fases.map(([g,top,centro,ms])=>({sprite:celda(g,top,centro),ms}));
 function fotograma(ms) {
   if(reduced.matches)return sprites[0].sprite;
   let t=Math.max(0,ms)%periodo;
   for(const f of sprites){if(t<f.ms)return f.sprite;t-=f.ms;}
   return sprites[0].sprite;
 }
 return {fotograma,periodo};
})();
