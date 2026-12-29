'use strict';
window.ReyIdle=(()=>{
 const cuadro=448,alto=360,columnas=8;
 const hoja=new Image();
 hoja.src=new URL('cangrosio-reposo.webp',document.currentScript.src).href;
 const mini=new Image();
 mini.src=new URL('cangrosio-reposo-sala.webp',document.currentScript.src).href;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const cuadros=[[0, 130], [1, 20], [2, 90], [3, 10], [4, 100], [5, 100], [6, 50], [7, 10], [8, 40], [9, 70], [10, 30], [11, 80], [12, 20], [13, 250], [14, 50], [15, 60], [16, 40], [17, 50], [18, 20], [19, 80], [20, 50], [21, 30], [22, 70], [23, 40], [24, 10], [25, 100], [26, 50], [0, 90]];
 const periodo=cuadros.reduce((n,f)=>n+f[1],0);
 function celda(ms) {
  if(reduce.matches)return cuadros[0][0];
  let t=Math.max(0,ms)%periodo;
  for(const [i,d] of cuadros){if(t<d)return i;t-=d;}
  return cuadros[0][0];
 }
 function pintar(ctx,base,ms,x=0,y=0,w=cuadro,h=alto,usarSpriteSala=false){
  if(!hoja.complete||!hoja.naturalWidth){
   if(base?.complete&&base.naturalWidth)ctx.drawImage(base,x,y,w,h);
   return;
  }
  const i=celda(ms);
  // At room size, sample a prefiltered cell rather than minifying the full-resolution atlas every frame.
  if((usarSpriteSala||(w<=cuadro/2&&h<=alto/2))&&mini.complete&&mini.naturalWidth===2512){
   const sw=314,sh=252,m=ctx.getTransform(),px=Math.abs(m.a),py=Math.abs(m.d);
   const snap=(n,k,offset)=>(Math.round(n*k+offset)-offset)/k;
   if(px&&py&&!m.b&&!m.c){
    ctx.drawImage(mini,(i%columnas)*sw,Math.floor(i/columnas)*sh,sw,sh,snap(x,px,m.e),snap(y,py,m.f),Math.round(w*px)/px,Math.round(h*py)/py);
   }else ctx.drawImage(mini,(i%columnas)*sw,Math.floor(i/columnas)*sh,sw,sh,x,y,w,h);
   return;
  }
  ctx.drawImage(hoja,(i%columnas)*cuadro,Math.floor(i/columnas)*alto,cuadro,alto,x,y,w,h);
 }
 return {pintar,periodo,celda};
})();
