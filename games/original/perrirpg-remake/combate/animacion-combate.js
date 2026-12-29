// The fight supplies remaining shield durability; elapsed time only drives VFX.
function crearCaparazon(estados) {
  let phase='oculto', since=0;
  function set(p,now){phase=p; since=now;}
  function avanzar(now){
    if (phase==='oculto'||phase==='activo') return;
    if (now-since>=estados[phase].ms) set(phase==='rotura'?'oculto':'activo',now);
  }
  return {
    proyectar(now){avanzar(now); if (phase!=='oculto') return false; set('despliegue',now); return true;},
    impacto(restante,now){
      if (!Number.isFinite(restante)||restante<0) throw new RangeError('Durabilidad inválida');
      avanzar(now);
      if (phase==='oculto'||phase==='rotura') return false;
      set(restante===0?'rotura':'golpe',now); return true;
    },
    fotograma(now){
      avanzar(now);
      if (phase==='oculto') return null;
      const {frames,ms}=estados[phase];
      return frames[ms?Math.min(frames.length-1,Math.floor(Math.max(0,now-since)/ms*frames.length)):0];
    }
  };
}

window.RpgCombateArte={crearCaparazon,datos:{"clips":{"Reposo":{"loop":true,"hold":null,"frames":[{"png":"sprites/quieto.png","duration_ms":850},{"png":"sprites/medio.png","duration_ms":60},{"png":"sprites/cierra.png","duration_ms":90},{"png":"sprites/medio.png","duration_ms":60},{"png":"sprites/vuelve.png","duration_ms":70},{"png":"sprites/quieto.png","duration_ms":900}]},"Zarpazo de piedra":{"loop":false,"hold":null,"frames":[{"png":"cangrosio-v2/z01.png","duration_ms":30},{"png":"cangrosio-v2/z02.png","duration_ms":60},{"png":"cangrosio-v2/z03.png","duration_ms":70},{"png":"cangrosio-v2/z04.png","duration_ms":60},{"png":"cangrosio-v2/z05.png","duration_ms":80},{"png":"cangrosio-v2/z06.png","duration_ms":80},{"png":"cangrosio-v2/z07.png","fx":"cangrosio-v2/t01.png","duration_ms":30},{"png":"cangrosio-v2/z07.png","fx":"cangrosio-v2/t02.png","duration_ms":40},{"png":"cangrosio-v2/z07.png","fx":"cangrosio-v2/t03.png","duration_ms":50},{"png":"cangrosio-v2/z07.png","fx":"cangrosio-v2/t04.png","duration_ms":40},{"png":"cangrosio-v2/z08.png","duration_ms":90},{"png":"cangrosio-v2/z09.png","duration_ms":100},{"png":"cangrosio-v2/z10.png","duration_ms":110}],"impact_ms":380,"length_ms":840},"Eco vacío":{"loop":false,"hold":null,"frames":[{"png":"cangrosio-v2/z01.png","duration_ms":30},{"png":"cangrosio-v2/e02.png","fx":"cangrosio-v2/v02.png","duration_ms":70},{"png":"cangrosio-v2/e03.png","fx":"cangrosio-v2/v03.png","duration_ms":80},{"png":"cangrosio-v2/e04.png","fx":"cangrosio-v2/v04.png","duration_ms":80},{"png":"cangrosio-v2/e05.png","fx":"cangrosio-v2/v05.png","duration_ms":80},{"png":"cangrosio-v2/e06.png","fx":"cangrosio-v2/v06.png","duration_ms":90},{"png":"cangrosio-v2/e07.png","fx":"cangrosio-v2/v07.png","duration_ms":140},{"png":"cangrosio-v2/e08.png","fx":"cangrosio-v2/v08.png","duration_ms":50},{"png":"cangrosio-v2/e09.png","fx":"cangrosio-v2/v09.png","duration_ms":60},{"png":"cangrosio-v2/e10.png","fx":"cangrosio-v2/v10.png","duration_ms":60},{"png":"cangrosio-v2/e11.png","fx":"cangrosio-v2/v11.png","duration_ms":60},{"png":"cangrosio-v2/e12.png","fx":"cangrosio-v2/v12.png","duration_ms":60},{"png":"cangrosio-v2/e13.png","fx":"cangrosio-v2/v13.png","duration_ms":60},{"png":"cangrosio-v2/e14.png","fx":"cangrosio-v2/v14.png","duration_ms":60},{"png":"cangrosio-v2/e15.png","fx":"cangrosio-v2/v15.png","duration_ms":60},{"png":"cangrosio-v2/e16.png","fx":"cangrosio-v2/v16.png","duration_ms":80},{"png":"cangrosio-v2/e17.png","fx":"cangrosio-v2/v17.png","duration_ms":100}],"impact_ms":570,"length_ms":1220},"Recibe un golpe":{"loop":false,"hold":null,"frames":[{"png":"sprites/quieto.png","duration_ms":350},{"png":"sprites/impacto.png","duration_ms":130},{"png":"sprites/quieto.png","duration_ms":420}]},"Derrota":{"loop":false,"hold":"vencido","frames":[{"png":"sprites/quieto.png","duration_ms":300},{"png":"sprites/impacto.png","duration_ms":140},{"png":"sprites/cae.png","duration_ms":170},{"png":"sprites/baja.png","duration_ms":290},{"png":"sprites/vencido.png","duration_ms":950}]}},"shield":{"despliegue":{"ms":360,"frames":["efecto/despliegue-00.png","efecto/despliegue-01.png","efecto/despliegue-02.png","efecto/despliegue-03.png","efecto/despliegue-04.png","efecto/despliegue-05.png","efecto/despliegue-06.png","efecto/despliegue-07.png","efecto/despliegue-08.png","efecto/despliegue-09.png","efecto/despliegue-10.png","efecto/despliegue-11.png"]},"activo":{"ms":0,"frames":["efecto/activo-00.png"]},"golpe":{"ms":240,"frames":["efecto/golpe-00.png","efecto/golpe-01.png","efecto/golpe-02.png","efecto/golpe-03.png","efecto/golpe-04.png","efecto/golpe-05.png","efecto/golpe-06.png","efecto/golpe-07.png"]},"rotura":{"ms":480,"frames":["efecto/rotura-00.png","efecto/rotura-01.png","efecto/rotura-02.png","efecto/rotura-03.png","efecto/rotura-04.png","efecto/rotura-05.png","efecto/rotura-06.png","efecto/rotura-07.png","efecto/rotura-08.png","efecto/rotura-09.png","efecto/rotura-10.png","efecto/rotura-11.png"]}}}};
