const catalogoSprites={"carnalia":{"reposo":{"file":"carnalia/reposo.webp","ms":2200,"mode":"loop","frames":5},"se-gira":{"file":"carnalia/se-gira.webp","ms":22800,"mode":"once","frames":25},"se-asoma":{"file":"carnalia/se-asoma.webp","ms":1920,"mode":"loop","frames":5},"cierra-la-boca":{"file":"carnalia/cierra-la-boca.webp","ms":2610,"mode":"once","frames":5},"comer":{"file":"carnalia/comer.webp","ms":2000,"mode":"once","frames":7},"feliz":{"file":"carnalia/feliz.webp","ms":2000,"mode":"once","frames":5},"enfadada":{"file":"carnalia/enfadada.webp","ms":2000,"mode":"loop","frames":5},"cansada":{"file":"carnalia/cansada.webp","ms":2270,"mode":"loop","frames":5},"triste":{"file":"carnalia/triste.webp","ms":2100,"mode":"loop","frames":5},"dormir":{"file":"carnalia/dormir.webp","ms":2160,"mode":"loop","frames":9},"critica":{"file":"carnalia/critica.webp","ms":0,"mode":"static","frames":1},"muerta":{"file":"carnalia/muerta.webp","ms":0,"mode":"static","frames":1},"reposo-de-espaldas":{"file":"carnalia/reposo-de-espaldas.webp","ms":4000,"mode":"loop","frames":5}},"floralia":{"comer":{"file":"floralia/comer.webp","ms":2000,"mode":"once","frames":5},"feliz":{"file":"floralia/feliz.webp","ms":2000,"mode":"once","frames":5},"parpadeo":{"file":"floralia/parpadeo.webp","ms":1640,"mode":"loop","frames":5},"enfadada":{"file":"floralia/enfadada.webp","ms":1800,"mode":"loop","frames":5},"cansada":{"file":"floralia/cansada.webp","ms":2180,"mode":"loop","frames":5},"triste":{"file":"floralia/triste.webp","ms":1690,"mode":"loop","frames":5},"dormir":{"file":"floralia/dormir.webp","ms":2380,"mode":"loop","frames":5},"andar-derecha":{"file":"floralia/andar-derecha.webp","ms":620,"mode":"loop","frames":4},"andar-izquierda":{"file":"floralia/andar-izquierda.webp","ms":620,"mode":"loop","frames":4},"mirada":{"file":"floralia/mirada.webp","ms":1570,"mode":"loop","frames":5},"agacharse":{"file":"floralia/agacharse.webp","ms":1500,"mode":"loop","frames":6},"giro":{"file":"floralia/giro.webp","ms":1630,"mode":"once","frames":7},"lanzas":{"file":"floralia/lanzas.webp","ms":1890,"mode":"once","frames":7},"critica":{"file":"floralia/critica.webp","ms":0,"mode":"static","frames":1},"muerta":{"file":"floralia/muerta.webp","ms":0,"mode":"static","frames":1},"balanceo":{"file":"floralia/balanceo.webp","ms":1560,"mode":"loop","frames":11}},"florian":{"parpadeo":{"file":"florian/parpadeo.webp","ms":2210,"mode":"loop","frames":5},"respira":{"file":"florian/respira.webp","ms":2380,"mode":"loop","frames":5},"mira-a-un-lado":{"file":"florian/mira-a-un-lado.webp","ms":2380,"mode":"loop","frames":5},"petalos":{"file":"florian/petalos.webp","ms":2380,"mode":"loop","frames":5},"comer":{"file":"florian/comer.webp","ms":2000,"mode":"once","frames":8},"feliz":{"file":"florian/feliz.webp","ms":2000,"mode":"once","frames":7},"critico":{"file":"florian/critico.webp","ms":2400,"mode":"static","frames":1},"muerto":{"file":"florian/muerto.webp","ms":2400,"mode":"static","frames":1},"cansado":{"file":"florian/cansado.webp","ms":2600,"mode":"loop","frames":5},"enfadado":{"file":"florian/enfadado.webp","ms":2000,"mode":"loop","frames":5},"dormido":{"file":"florian/dormido.webp","ms":2600,"mode":"loop","frames":5},"triste":{"file":"florian/triste.webp","ms":2610,"mode":"loop","frames":5},"anda-a-la-derecha":{"file":"florian/anda-a-la-derecha.webp","ms":640,"mode":"loop","frames":4},"anda-a-la-izquierda":{"file":"florian/anda-a-la-izquierda.webp","ms":640,"mode":"loop","frames":4},"salto":{"file":"florian/salto.webp","ms":2100,"mode":"once","frames":7}},"huevo":{"vaiven":{"file":"huevo/vaiven.webp","ms":2650,"mode":"loop","frames":28}},"brotin":{"respira":{"file":"brotin/respira.webp","ms":6900,"mode":"loop","frames":19},"parpadeo":{"file":"brotin/parpadeo.webp","ms":6900,"mode":"loop","frames":16},"mira":{"file":"brotin/mira.webp","ms":6900,"mode":"loop","frames":13},"brote":{"file":"brotin/brote.webp","ms":6900,"mode":"loop","frames":24},"comer":{"file":"brotin/comer.webp","ms":2003,"mode":"once","frames":19},"feliz":{"file":"brotin/feliz.webp","ms":1999,"mode":"once","frames":13},"dormir":{"file":"brotin/dormir.webp","ms":5040,"mode":"loop","frames":12},"triste":{"file":"brotin/triste.webp","ms":5040,"mode":"loop","frames":9},"enfadado":{"file":"brotin/enfadado.webp","ms":2000,"mode":"loop","frames":5},"cansado":{"file":"brotin/cansado.webp","ms":2800,"mode":"loop","frames":6},"critico":{"file":"brotin/critico.webp","ms":0,"mode":"static","frames":1},"muerto":{"file":"brotin/muerto.webp","ms":0,"mode":"static","frames":1}}};

const adultos=new Set(['carnalia','floralia']);
export const criaturaSprite=({stage,youngVariant})=>{
 switch(stage){
  case 'egg':return 'huevo';
  case 'baby':return 'brotin';
  case 'young':return youngVariant!==2?'florian':null;
  case 'adult1':return 'carnalia';
  case 'adult2':return 'floralia';
  default:return null;
 }
};
export const nombreSprite={huevo:'Huevo',brotin:'Brotín',florian:'Florián',carnalia:'Carnalia',floralia:'Floralia'};
export const vueltasSprite={
 huevo:['vaiven'],
 brotin:['respira','parpadeo','mira','brote'],
 florian:['respira','parpadeo','mira-a-un-lado','petalos'],
 carnalia:['reposo','se-asoma','reposo','cierra-la-boca','reposo','se-gira'],
 floralia:['balanceo','parpadeo','balanceo','mirada','balanceo','agacharse']
};
export function estadoSprite(c,p){
 const {hp,maxHp,energy,hunger,angry,sleeping,reaction}=p;
 if(c==='huevo')return null;
 const adulto=adultos.has(c),s=adulto?'a':'o';
 if(Number.isFinite(hp)&&hp<=0)return 'muert'+s;
 if(Number.isFinite(hp)&&Number.isFinite(maxHp)&&maxHp>0&&hp<maxHp*.5)return 'critic'+s;
 if(sleeping||reaction==='sleeping')return c==='florian'?'dormido':'dormir';
 if(angry)return 'enfadad'+s;
 if(reaction==='eating')return 'comer';
 if(reaction==='happy')return 'feliz';
 if(c!=='brotin'&&hunger<=25)return 'enfadad'+s;
 if(energy<=25)return 'cansad'+s;
 if(Number.isFinite(hp)&&Number.isFinite(maxHp)&&hp<maxHp)return 'triste';
 return null;
}
export const animacionSprite=(c,k)=>catalogoSprites[c]?.[k]??null;
