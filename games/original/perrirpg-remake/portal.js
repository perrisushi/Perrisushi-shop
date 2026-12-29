'use strict';
window.Portal=(()=>{
 const tau=2*Math.PI, periodo=3600, fps=30;
 const x0=206,y0=27,w=68,h=59,nx=112,ny=96;
 const layer=document.createElement('canvas');
 layer.width=nx;layer.height=ny;
 const ink=layer.getContext('2d',{alpha:true}), pixels=ink.createImageData(nx,ny);
 const mask=[
  [28,238,242],[29,231,249],[31,225,255],[34,219,261],
  [38,214,266],[45,210,270],[54,209,271],[80,209,271],[85,209,271]
 ];
 const shade=[[20,11,82],[36,16,130],[58,23,171],[91,32,220],[129,52,246],[176,92,255],[213,150,255]];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=v=>Math.max(0,Math.min(1,v));
 const cells=[];
 for(let j=0;j<ny;j++){
  const y=y0+(j+.5)*h/ny;
  if(y<mask[0][0]||y>85)continue;
  const i=mask.findIndex(a=>a[0]>=y);
  const a=mask[Math.max(i-1,0)], b=mask[i], k=(y-a[0])/(b[0]-a[0]||1);
  const l=a[1]+(b[1]-a[1])*k, r=a[2]+(b[2]-a[2])*k;
  for(let u=0;u<nx;u++){
   const x=x0+(u+.5)*w/nx;
   const edge=Math.min(x-l,r-x,(y-28)*1.3,85-y);
   if(edge<=0)continue;
   const dx=(x-240)/31.4,dy=(y-58.6)/26.7;
   const rr=Math.sqrt(dx*dx+dy*dy), ang=Math.atan2(dy,dx);
   const patch=(Math.sin(Math.floor(u/3)*27.19+Math.floor(j/3)*16.42)*4096)%1;
   cells.push({p:(j*nx+u)*4,r:rr,a:ang,g:14.5*rr+1.6*rr*rr,
     fleck:.57*Math.sin(u*.39+j*.68)+.34*Math.sin(u*1.17-j*.66)+patch*.81,
     alpha:Math.round(255*clamp(edge/3.6))});
  }
 }
 let last=-1;
 function dibujar(ctx,t){
  if(reduce.matches)return;
  const frame=Math.floor(((t%periodo+periodo)%periodo)*fps/1000);
  if(last!==frame){
   const f=tau*frame/(periodo*fps/1000);
   const d=pixels.data;
   for(const c of cells){
    const s=c.g-c.a+2*f+.28*Math.sin(3*c.a-1.6*c.r+f);
    const arm=(.5+.5*Math.cos(s))**2.25;
    const lace=.5+.5*Math.sin(2*s+c.r*9-f+c.fleck*.7);
    const tip=Math.max(0,1-c.r*3);
    const glint=(Math.max(0,Math.cos(5*c.a-c.r*14-f+c.fleck)))**7
              *(Math.max(0,Math.cos(s+1)))**4;
    const b=Math.max(0,Math.min(6,Math.round(1.02+arm*2.85+lace*.54+c.fleck*.47+glint*1.2+tip*.7-c.r*.51)));
    d[c.p]=shade[b][0];d[c.p+1]=shade[b][1];d[c.p+2]=shade[b][2];d[c.p+3]=c.alpha;
   }
   ink.putImageData(pixels,0,0);last=frame;
  }
  ctx.drawImage(layer,x0,y0,w,h);
 }
 return {dibujar,periodo};
})();
