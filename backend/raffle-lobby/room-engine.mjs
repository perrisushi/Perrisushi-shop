export const FLOOR=Object.freeze({width:1672,height:941,minX:64,maxX:1608,minY:654,maxY:919});
// PerriLand's movement/reaction parameters, projected onto the raffle room's x/y floor.
export const PHYSICS=Object.freeze({walkSpeed:340,acceleration:1600,friction:3.2,dashSpeed:480,dashImpulse:260,dashDuration:350,dashCooldown:600,grabRange:112.5,grabDuration:2500,contactStrength:.9,radius:47,bodyHeight:126,landingRadius:54,gravity:1150,jumpSpeed:620});
const C=PHYSICS,D=C.radius*2;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),approach=(a,b,d)=>a<b?Math.min(b,a+d):Math.max(b,a-d);
const norm=(x,y)=>{const d=Math.hypot(x,y);return d?[x/d,y/d]:[0,0]};
const bound=(p,x,y,minY=FLOOR.minY)=>{
 p.x=clamp(x,FLOOR.minX,FLOOR.maxX);p.y=clamp(y,Math.min(FLOOR.maxY,Math.max(FLOOR.minY,minY)),FLOOR.maxY);
 if((p.x===FLOOR.minX&&p.vx<0)||(p.x===FLOOR.maxX&&p.vx>0))p.vx=0;
 if((p.y===FLOOR.minY&&p.vy<0)||(p.y===FLOOR.maxY&&p.vy>0))p.vy=0;
};
export class RaffleLobby{
 constructor(){this.players=new Map();this.clock=0;}
 add(id,profile={}){
  if(this.players.has(id))return this.players.get(id);
  const i=this.players.size,p={id,nick:String(profile.nick??id),tickets:Math.max(0,Math.min(7,Number(profile.tickets)||0)),composition:profile.composition??null,x:280+(i%6)*210,y:755+Math.floor(i/6)%3*65,dx:0,dy:0,fx:1,fy:0,vx:0,vy:0,grab:null,heldBy:null,grabUntil:0,grabRest:D,grabMax:126,linkBad:0,dashUntil:0,dashX:0,dashY:0,dashHits:new Set(),impactUntil:0,lastInput:this.clock,cooldown:0,z:0,vz:0,support:null,ox:0,oy:0};bound(p,p.x,p.y);this.players.set(id,p);return p;
 }
 release(p){const q=this.players.get(p.grab);if(q&&q.heldBy===p.id)q.heldBy=null;p.grab=null;p.linkBad=0;}
 remove(id){const p=this.players.get(id);if(!p)return;if(p.heldBy){const holder=this.players.get(p.heldBy);if(holder)this.release(holder);}this.release(p);for(const q of this.players.values())if(q.support===id){q.support=null;q.vz=0;}this.players.delete(id);}
 nearest(p,range){return [...this.players.values()].filter(q=>q!==p&&!q.heldBy&&Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)<=range).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)-Math.hypot(b.x-p.x,b.y-p.y,b.z-p.z))[0];}
 input(id,m){const p=this.players.get(id);if(!p||!m||typeof m!=='object')return false;
  if(m.type==='move'&&Number.isFinite(m.dx)&&Number.isFinite(m.dy)){let dx=clamp(m.dx,-1,1),dy=clamp(m.dy,-1,1),d=Math.hypot(dx,dy);if(d>1){dx/=d;dy/=d;}p.dx=dx;p.dy=dy;p.lastInput=this.clock;if(d>0)[p.fx,p.fy]=norm(dx,dy);return true;}
  if(m.type!=='action'||!['grab','push','jump'].includes(m.action))return false;
  if(m.action==='grab'&&p.heldBy){const a=this.players.get(p.heldBy);if(a)this.release(a);return true;}
  if(m.action==='grab'&&p.grab){this.release(p);return true;}
  if(m.action==='jump'){if(p.z>1&&!p.support)return false;const top=this.towerHeight(p);if(top+150>p.y-210)return false;p.support=null;p.vz=C.jumpSpeed;return true;}
  if(p.grab||p.dashUntil>this.clock||p.cooldown>this.clock)return false;
  if(m.action==='grab'){
   const q=this.nearest(p,C.grabRange);if(!q)return false;
   let ancestor=p;while(ancestor?.heldBy){ancestor=this.players.get(ancestor.heldBy);if(ancestor===q)return false;}
   const distance=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z);
   p.grab=q.id;q.heldBy=p.id;p.grabRest=clamp(distance,D,C.grabRange);p.grabMax=Math.max(126,distance+15);p.grabUntil=this.clock+C.grabDuration;p.linkBad=0;return true;
  }
  if(m.action==='push'){
   p.dashX=p.fx;p.dashY=p.fy;p.vx=p.dashX*C.dashSpeed;p.vy=p.dashY*C.dashSpeed;p.dashUntil=this.clock+C.dashDuration;p.cooldown=p.dashUntil+C.dashCooldown;p.dashHits=new Set();p.support=null;return true;
  }
  return false;
 }
 towerHeight(p){let top=p.z;const seen=new Set([p.id]);let a=p;while(a){const b=[...this.players.values()].find(q=>q.support===a.id&&!seen.has(q.id));if(!b)break;seen.add(b.id);top=Math.max(top,b.z);a=b;}return top;}
 tether(p,dt,project=false){
  if(!p.grab)return;const q=this.players.get(p.grab);if(!q||q.heldBy!==p.id){this.release(p);return}
  const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),dz=q.z-p.z,dist=Math.hypot(d,dz);if(d<.001)return;
  const nx=dx/d,ny=dy/d,stretch=dist-p.grabRest;
  if(!project&&stretch>0){const relative=(q.vx-p.vx)*nx+(q.vy-p.vy)*ny,force=clamp(36*stretch+8*relative,0,1800);q.vx-=nx*force*dt;q.vy-=ny*force*dt;p.vx+=nx*force*dt*.35;p.vy+=ny*force*dt*.35;}
  if(project&&dist>p.grabMax&&Math.abs(dz)<p.grabMax){const c=Math.min(4,(dist-p.grabMax)*.55);bound(p,p.x+nx*c*.3,p.y+ny*c*.3);bound(q,q.x-nx*c*.7,q.y-ny*c*.7)}
 }
 collide(a,b,impact){
  // Feet can share the same plane only when the upper avatar is genuinely above the lower body.
  if(Math.abs(a.z-b.z)>=C.bodyHeight-4)return;
  let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>D+.8)return;
  const nx=d>.001?dx/d:(a.id<b.id?1:-1),ny=d>.001?dy/d:0;
  if(impact)for(const [p,q] of [[a,b],[b,a]])if(p.dashUntil>this.clock&&!p.dashHits.has(q.id)){
   p.dashHits.add(q.id);q.vx+=p.dashX*C.dashImpulse;q.vy+=p.dashY*C.dashImpulse;q.impactUntil=this.clock+160;
  }
  const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rel<0){const j=-rel/2;a.vx-=nx*j;a.vy-=ny*j;b.vx+=nx*j;b.vy+=ny*j;}
  const correction=Math.max(0,D-d-.002)*C.contactStrength/2;bound(a,a.x-nx*correction,a.y-ny*correction);bound(b,b.x+nx*correction,b.y+ny*correction);
 }
 step(ms){
  ms=Math.min(Math.max(ms,0),100);
  // Fixed small substeps prevent tunnelling during the same type of collision as PerriLand.
  const steps=Math.max(1,Math.ceil(ms/(1000/120))),dt=ms/steps/1000;
  for(let n=0;n<steps;n++){
   this.clock+=ms/steps;
   const ordered=[...this.players.values()].sort((a,b)=>a.z-b.z),players=ordered;
   for(const p of players){
    if(p.grab&&this.clock>=p.grabUntil)this.release(p);
    if(this.clock-p.lastInput>700)p.dx=p.dy=0;
    if(p.dashUntil>this.clock){p.vx=approach(p.vx,p.dashX*C.dashSpeed,C.acceleration*dt);p.vy=approach(p.vy,p.dashY*C.dashSpeed,C.acceleration*dt);}
    else if((p.dx||p.dy)&&p.impactUntil<=this.clock){const speed=Math.hypot(p.vx,p.vy),dot=p.vx*p.dx+p.vy*p.dy;if(speed<=C.walkSpeed||dot<=0){p.vx=approach(p.vx,p.dx*C.walkSpeed,C.acceleration*dt);p.vy=approach(p.vy,p.dy*C.walkSpeed,C.acceleration*dt);}else{p.vx*=Math.exp(-1.8*dt);p.vy*=Math.exp(-1.8*dt);}}
    else{p.vx*=Math.exp(-C.friction*dt);p.vy*=Math.exp(-C.friction*dt);}
    const speed=Math.hypot(p.vx,p.vy);if(speed>850){p.vx*=850/speed;p.vy*=850/speed}
    if(Math.abs(p.vx)<.8)p.vx=0;if(Math.abs(p.vy)<.8)p.vy=0;
   }
   for(const p of players)this.tether(p,dt);
   for(const p of ordered){
    const mx=p.vx*dt,my=p.vy*dt,below=this.players.get(p.support);
    if(below){p.ox+=mx;p.oy+=my;bound(p,below.x+p.ox,below.y+p.oy);if(Math.hypot(p.x-below.x,p.y-below.y)<=C.landingRadius){p.z=below.z+C.bodyHeight;p.vz=0}else{p.support=null;p.vz=0}}
    else {if(p.support){p.support=null;p.vz=0;}bound(p,p.x+mx,p.y+my,this.towerHeight(p)+210);}
    if(!p.support&&(p.z>0||p.vz>0)){
     const old=p.z;p.z+=p.vz*dt-C.gravity*dt*dt/2;p.vz-=C.gravity*dt;
     if(p.vz<=0){const under=ordered.filter(q=>q!==p&&q.z+C.bodyHeight<=old+.01&&q.z+C.bodyHeight>=p.z&&Math.hypot(q.x-p.x,q.y-p.y)<=C.landingRadius&&!ordered.some(r=>r!==p&&r.support===q.id)&&q.z+C.bodyHeight<=p.y-210).sort((a,b)=>b.z-a.z)[0];
      if(under){p.z=under.z+C.bodyHeight;p.vz=0;p.support=under.id;p.ox=p.x-under.x;p.oy=p.y-under.y;p.vx=p.vy=0;}else if(p.z<=0){p.z=p.vz=0;}}
     const roof=Math.max(0,p.y-210-(this.towerHeight(p)-p.z));if(p.z>roof){p.z=roof;p.vz=Math.min(0,p.vz);}
    }
   }
   // Spatial buckets avoid testing distant avatars in a crowded room.
   const cells=new Map();for(const p of players){const k=Math.floor(p.x/D)+','+Math.floor(p.y/D);const a=cells.get(k)??[];a.push(p);cells.set(k,a)}
   for(let pass=0;pass<4;pass++){for(const a of players){const cx=Math.floor(a.x/D),cy=Math.floor(a.y/D);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const b of cells.get((cx+dx)+','+(cy+dy))??[])if(String(a.id)<String(b.id))this.collide(a,b,pass===0)}for(const p of players)this.tether(p,dt,true)}
   for(const p of players){if(p.grab){const q=this.players.get(p.grab),dist=q?Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z):Infinity;p.linkBad=dist>p.grabMax+35?p.linkBad+dt:0;if(p.linkBad>.3)this.release(p)}if(p.support){const q=this.players.get(p.support);if(q){p.ox=p.x-q.x;p.oy=p.y-q.y;}}}
  }
 }
 snapshot(){return [...this.players.values()].map(({id,nick,tickets,composition,x,y,dx,dy,fx,fy,grab,heldBy,z,vz,vx,vy,support,dashUntil,dashX,dashY,cooldown,impactUntil})=>({id,nick,tickets,composition,x,y,z,vz,dx,dy,fx,fy,vx,vy,grab,heldBy,support,moving:Math.hypot(vx,vy)>2,dash:Math.max(0,dashUntil-this.clock),dashX,dashY,cooldown:Math.max(0,cooldown-this.clock),impact:Math.max(0,impactUntil-this.clock)}));}
}
