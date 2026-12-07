# Perruletas en PerriWeb

## Activación

1. Revisar y ejecutar `sql/007-perruletas.sql` y después `sql/008-perruletas-obs-seleccion.sql` en el mismo proyecto Supabase de PerriWeb. Si 007 ya está instalado, ejecutar solo 008.
2. Configurar `PW2_PERRULETA_V4_OBS_KEY` y `PW2_PERRULETA_CLASSIC_OBS_KEY` con dos valores hexadecimales independientes de 64 caracteres. Mantenerlos solo en el servidor.
3. Desplegar la web y el backend juntos. El panel está en `/games/perruletas/index.html` y requiere una sesión con permiso de administrador.
4. En OBS, usar fuentes de navegador separadas: `/games/perruletas/v4/obs.html#clave-hexadecimal` y `/games/perruletas/classic/obs.html#clave-hexadecimal`. Cada overlay muestra el mismo menú visual que la vista de juego de la web y sigue el usuario seleccionado por el administrador; sus controles son solo una representación. La clave del fragmento no se envía en la solicitud de la página; el overlay la manda únicamente a la API mediante una cabecera. La URL completa debe mantenerse privada.

## Reglas

- `boleto_sorteo1`: hasta 3 por usuario y sorteo, solo desde Perruleta 4.0.
- `boleto_sorteo2`: hasta 4; 3 compras con PC y 1 canje de 3 `mini_sorteo`, una vez por usuario y sorteo.
- Cada Perricofre normal abierto durante el sorteo tiene un 5 % de probabilidad de entregar 1 `mini_sorteo`; cada Perricofre de minijuego, un 2,5 %. Se entregan como premio adicional. Tras recibir 3 fragmentos en el sorteo, el usuario no puede obtener más aunque ya los haya canjeado.
- Los dos tipos suman hasta 7 boletos para un único sorteo. El botón de sorteo del panel elige entre los boletos registrados con igual probabilidad por boleto.
- Renovar Perruleta 4.0 pone a cero `boleto_sorteo1`, `boleto_sorteo2` y `mini_sorteo` de todos los inventarios y abre contadores nuevos. No altera Classic.
- Classic registra gemas solo en su propia ronda. Su renovación no altera los inventarios ni el sorteo de Perruleta 4.0.

La migración conserva saldos existentes e importa sus contadores iniciales hasta el máximo permitido. Los sorteos antiguos quedan de consulta histórica; tras instalar la migración ya no aceptan inscripciones ni nuevas operaciones, para que `mini_sorteo` se use solo como fragmento y ambos boletos participen en un único sorteo.
