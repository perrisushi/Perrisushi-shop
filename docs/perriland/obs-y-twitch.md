# PERRILAND en OBS y PerriWeb

## Demostración local sin base de datos

En la carpeta del repositorio, ejecuta `node tools/perriland-preview.mjs`. La demo escucha solo en `127.0.0.1:4186`, usa cuentas ficticias y guarda el estado en memoria hasta que se cierre.

- [PerriWeb · Minijuegos](http://127.0.0.1:4186/#games). Inicia sesión como `Alpha`, `Beta` o `Perrisushi` con la contraseña de demo `perriland-local-demo`. La cuenta ficticia Perrisushi permite probar las herramientas de administración.
- [PERRILAND web](http://127.0.0.1:4186/games/perriland/index.html). Abre esta dirección después de iniciar sesión.
- Fuente de navegador de OBS para la demo

  ```text
  http://127.0.0.1:4186/games/perriland/obs.html#0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
  ```

## Configuración de OBS

1. En **Fuentes**, añade una fuente **Navegador** y pega la URL completa, incluido el fragmento a partir de `#`.
2. Pon ancho **1920**, alto **1080** y, si configuras FPS personalizados, **60 FPS**. Usa una escena base de 1920 × 1080 para componer a escala 1:1.
3. Coloca la fuente encima del vídeo o fondo. La página y el lienzo entregan alfa nativo. Puedes dejar el CSS personalizado vacío.
4. Entra en PERRILAND desde PerriWeb con una cuenta de demo y muévete. OBS recibe el movimiento de esa misma sala. Si quieres mantener la conexión al cambiar de escena, deja desmarcada la opción que cierra la fuente cuando deja de verse.

## Cuando se apruebe la activación

La migración 006 y la activación de PERRILAND en producción siguen pendientes. Para habilitar OBS cuando se publique, genera una clave exclusiva con:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Guárdala como variable privada del servidor `PW2_PERRILAND_OBS_KEY`. Con el servicio habilitado, utiliza el dominio canónico de PerriWeb por HTTPS, seguido de `/games/perriland/obs.html#` y la clave. El mismo origen debe aceptar la conexión WebSocket `/perriland/obs/socket`. La clave de la demo es pública y solo sirve para el servidor local. Guarda la URL de producción dentro de OBS y omítela al compartir capturas o colecciones de escenas.

Para revocar la clave, quita o sustituye esa variable y reinicia el backend. El reinicio cierra las conexiones existentes. La página pública de OBS queda en blanco hasta recibir un snapshot autorizado. El fragmento no viaja en la petición del documento. El navegador presenta la clave en la negociación del WebSocket. Evita registrar esa cabecera en un proxy. La clave solo permite recibir datos visuales. El observador no abre la simulación ni se registra como jugador. Si Perrisushi está probando la sala en mantenimiento, una fuente autorizada puede seguir mostrando esa sesión administrativa.

## Fondo y Twitch

La variable `--perriland-landscape` de `games/perriland/perriland.css` apunta a `games/perriland/assets/valle.svg`. Sustituye esa referencia para cambiar el paisaje. La imagen del terreno, la geometría y el renderizador son los mismos en las dos vistas.

El panel **Directo de Perrisushi** está cerrado al entrar. Al abrirlo, el reproductor oficial se carga con el dominio de PerriWeb como `parent`, con reproducción automática desactivada y a partir de 400 × 300 píxeles. Cuando el panel dispone de menos de 400 píxeles de ancho, ofrece el enlace al canal. En escritorio el vídeo queda al lado del juego y en pantallas más estrechas aparece debajo. [Requisitos de Twitch](https://dev.twitch.tv/docs/embed/) · [Parámetros del reproductor](https://dev.twitch.tv/docs/embed/video-and-clips/)

## Verificación

`node tools/verify-perriland-obs.mjs` ejecuta la prueba en Edge con Playwright. Si Playwright está instalado fuera del proyecto, indica la ruta del módulo en `PERRILAND_PLAYWRIGHT`. También se puede ejecutar `node --test tests/perriland-prediction.test.js`.

