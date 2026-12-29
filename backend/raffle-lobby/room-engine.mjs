export const FLOOR=Object.freeze({width:1672,height:941,minX:64,maxX:1608,minY:654,maxY:919});
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)), SPEED=285, GRAB_RANGE=128, PUSH_RANGE=156, GRAB_GAP=105, PUSH_SPEED=510, BODY_HEIGHT=126, LAND_RADIUS=54, GRAVITY=1150, JUMP_SPEED=620;
const bound=(p,x,y)=>{p.x=clamp(x,FLOOR.minX,FLOOR.maxX);p.y=clamp(y,FLOOR.minY,FLOOR.maxY);};
const norm=(x,y)=>{const d=Math.hypot(x,y);return d?[x/d,y/d]:[0,0]};
export class RaffleLobby {
 constructor(){this.players=new Map();this.clock=0;}
 add(id,profile={}){
  if(this.players.has(id))return this.players.get(id);
  const i=this.players.size, p={id,nick:String(profile.nick??id),tickets:Math.max(0,Math.min(7,Number(profile.tickets)||0)),composition:profile.composition??null,x:280+(i%6)*210,y:755+Math.floor(i/6)%3*65,dx:0,dy:0,fx:1,fy:0,grab:null,heldBy:null,pushX:0,pushY:0,lastInput:this.clock,cooldown:0,grabUntil:0,immuneUntil:0,z:0,vz:0,support:null,ox:0,oy:0};bound(p,p.x,p.y);this.players.set(id,p);return p;
 }
 release(p){const q=this.players.get(p.grab);if(q&&q.heldBy===p.id){q.heldBy=null;q.immuneUntil=this.clock+700;}p.grab=null;}
 remove(id){const p=this.players.get(id);if(!p)return;if(p.heldBy){const holder=this.players.get(p.heldBy);if(holder)this.release(holder);}this.release(p);for(const q of this.players.values())if(q.support===id){q.support=null;q.vz=0;}this.players.delete(id);}
 nearest(p,range){return [...this.players.values()].filter(q=>q!==p&&!q.heldBy&&!q.grab&&q.z<1&&p.z<1&&q.immuneUntil<=this.clock&&Math.hypot(q.x-p.x,q.y-p.y)<=range).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];}
 input(id,m){const p=this.players.get(id);if(!p||!m||typeof m!=='object')return false;
  if(m.type==='move'&&Number.isFinite(m.dx)&&Number.isFinite(m.dy)){let dx=clamp(m.dx,-1,1),dy=clamp(m.dy,-1,1),d=Math.hypot(dx,dy);if(d>1){dx/=d;dy/=d;}p.dx=dx;p.dy=dy;p.lastInput=this.clock;if(d>0){[p.fx,p.fy]=norm(dx,dy);}return true;}
  if(m.type!=='action'||!['grab','push','jump'].includes(m.action))return false;
  if(m.action==='grab'&&p.heldBy){const a=this.players.get(p.heldBy);if(a)this.release(a);return true;}
  if(m.action==='grab'&&p.grab){this.release(p);return true;}
  if(p.heldBy||p.cooldown>this.clock)return false;
  if(m.action==='jump'){if(p.z>1&&!p.support)return false;if(p.grab)this.release(p);const top=this.towerHeight(p);const roof=p.y-210;if(top+150>roof)return false;p.support=null;p.vz=JUMP_SPEED;p.cooldown=this.clock+300;return true;}
  if(m.action==='grab'){
   const q=this.nearest(p,GRAB_RANGE);if(!q)return false;
   [p.fx,p.fy]=norm(q.x-p.x,q.y-p.y);if(!p.fx&&!p.fy)p.fx=1;
   p.grab=q.id;q.heldBy=p.id;q.pushX=q.pushY=0;p.grabUntil=this.clock+3500;p.cooldown=this.clock+350;return true;
  }
  if(m.action==='push'){
   const q=this.players.get(p.grab)??this.nearest(p,PUSH_RANGE);if(!q)return false;
   const [dx,dy]=norm(q.x-p.x,q.y-p.y);
   this.release(p);q.pushX=(dx||dy?dx:p.fx)*PUSH_SPEED;q.pushY=(dx||dy?dy:p.fy)*PUSH_SPEED;q.immuneUntil=this.clock+650;p.cooldown=this.clock+650;return true;
  }
  return false;
 }
 towerHeight(p){let top=p.z;const seen=new Set([p.id]);let a=p;while(a){const b=[...this.players.values()].find(q=>q.support===a.id&&!seen.has(q.id));if(!b)break;seen.add(b.id);top=Math.max(top,b.z);a=b;}return top;}
 step(ms){
  ms=Math.min(Math.max(ms,0),100);this.clock+=ms;const dt=ms/1000;
  const ordered=[...this.players.values()].sort((a,b)=>a.z-b.z);
  for(const p of ordered){
   if(p.grab&&this.clock>=p.grabUntil)this.release(p);
   if(this.clock-p.lastInput>700)p.dx=p.dy=0;
   if(p.heldBy){p.z=p.vz=0;p.support=null;continue;}
   const mx=(p.dx*SPEED+p.pushX)*dt,my=(p.dy*SPEED+p.pushY)*dt;
   const below=this.players.get(p.support);
   if(below&&!below.heldBy){
    p.ox+=mx;p.oy+=my;bound(p,below.x+p.ox,below.y+p.oy);
    if(Math.hypot(p.x-below.x,p.y-below.y)<=LAND_RADIUS){p.z=below.z+BODY_HEIGHT;p.vz=0;}
    else {p.support=null;p.vz=0;}
   }else{
    if(p.support){p.support=null;p.vz=0;}
    bound(p,p.x+mx,Math.max(p.y+my,this.towerHeight(p)+210));
   }
   if(!p.support&&(p.z>0||p.vz>0)){
    const old=p.z;p.z+=p.vz*dt-GRAVITY*dt*dt/2;p.vz-=GRAVITY*dt;
    if(p.vz<=0){
     const under=ordered.filter(q=>q!==p&&!q.heldBy&&q.z+BODY_HEIGHT<=old+.01&&q.z+BODY_HEIGHT>=p.z&&Math.hypot(q.x-p.x,q.y-p.y)<=LAND_RADIUS&&!ordered.some(r=>r!==p&&r.support===q.id)&&q.z+BODY_HEIGHT<=p.y-210).sort((a,b)=>b.z-a.z)[0];
     if(under){p.z=under.z+BODY_HEIGHT;p.vz=0;p.support=under.id;p.ox=p.x-under.x;p.oy=p.y-under.y;}
     else if(p.z<=0){p.z=0;p.vz=0;}
    }
    const roof=Math.max(0,p.y-210-(this.towerHeight(p)-p.z));if(p.z>roof){p.z=roof;p.vz=Math.min(0,p.vz);}
   }
   const decay=Math.exp(-6*dt);p.pushX*=decay;p.pushY*=decay;if(Math.abs(p.pushX)<1)p.pushX=0;if(Math.abs(p.pushY)<1)p.pushY=0;
  }
  for(const p of this.players.values()){
   const q=this.players.get(p.grab);if(!q)continue;
   // Position the grabbed avatar beside the holder, reversing the contact side near walls.
   const candidates=[[p.fx,p.fy],[-p.fx,-p.fy],[-p.fy,p.fx],[p.fy,-p.fx]];
   const chosen=candidates.map(([x,y])=>[p.x+x*GRAB_GAP,p.y+y*GRAB_GAP]).find(([x,y])=>x>=FLOOR.minX&&x<=FLOOR.maxX&&y>=FLOOR.minY&&y<=FLOOR.maxY);
   if(chosen){bound(q,...chosen);q.z=q.vz=0;q.support=null;}else {this.release(p);}
  }
 }
 snapshot(){return [...this.players.values()].map(({id,nick,tickets,composition,x,y,dx,dy,grab,heldBy,pushX,pushY,z,vz,support})=>({id,nick,tickets,composition,x,y,moving:!!(dx||dy||Math.abs(pushX)>1||Math.abs(pushY)>1),grab,heldBy,z,vz,dx,dy,pushX,pushY,support}));}
}
