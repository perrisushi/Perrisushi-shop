# Noticias: publicación desde la cuenta de administración

La cuenta **Perrisushi** con el rol de administración puede pulsar **Nueva noticia**
desde **Noticias**, con el icono de periódico junto a la campana. Puede completar
el título para el listado y añadir texto, una imagen JPG, PNG o WebP de hasta 12 MiB,
o ambos. Puede revisar **Vista previa** y
pulsar **Publicar noticia**. Las nuevas publicaciones aparecen como avisos en
pantalla en Inicio como texto, con **Ver más** y la X original debajo, fuera del recuadro. La campana no cambia.
Cerrar el aviso o abrir la noticia lo marca como visto en esa cuenta;
la noticia se conserva en el listado. Los avisos originales se conservan. Se puede corregir una publicación con **Editar noticia**;
los avisos originales siguen siendo recursos independientes.

## Activación en un entorno autorizado

1. Revisar y aplicar `sql/015-news.sql` en la base de datos PostgreSQL que usa
   PerriWeb. Crea las tablas de noticias y avisos vistos, y un índice; no cambia cuentas, boletos, avisos
   originales ni compras. No conceder acceso directo a los roles del navegador.
2. Desplegar el backend y frontend de esta rama. Si el proxy de Pages aplica a
   ese entorno, desplegar también el cambio de límite del endpoint.
3. Probar con dos sesiones del entorno: administrador y lector. Confirmar que
   solo la cuenta Perrisushi con el rol de administración ve el botón; otras cuentas, incluso administradoras, solo leen el tablón. Usar una
   publicación de prueba solo en un entorno aislado.

El permiso de escritura deriva de la sesión y del rol vigente en PostgreSQL.
Publicar y editar requieren la protección de origen y CSRF del backend. Los
cambios concurrentes se detectan mediante la versión de la noticia. El título es texto plano. El cuerpo usa un formato estructurado de párrafos, subtítulos, listas, énfasis y enlaces HTTP/HTTPS; el backend nunca almacena ni ejecuta HTML del editor. Si no está
aplicada la migración, el archivo de noticias originales sigue visible.

La imagen se procesa en el navegador (WebP estático, hasta 1400 px por lado y
192 KiB), se guarda al publicar y se muestra en el listado y el artículo.
Al editar, conservar, reemplazar o quitar son operaciones distintas. No se
sube ningún archivo al seleccionar o previsualizar. La imagen se entrega
desde el mismo origen, solo a lectores autenticados.

El editor muestra el formato al escribir y conserva las noticias antiguas sin
formato. Al pegar desde otras aplicaciones conserva el texto, no sus estilos.

## Noticias solo con imagen
La portada muestra la imagen completa, sin repetir el título visible. El título
sigue en el listado y accesible a lectores de pantalla. Con texto, la ficha amplia muestra la imagen reducida y el cuerpo visible de
inmediato; si el texto no cabe, puede hacerse scroll en el panel. El único botón
**Ver más** está en el aviso de Inicio y enlaza a la ficha correspondiente.
Los carteles sin texto conservan la vista completa sin scroll. Para permitir publicar una imagen sin texto, aplicar
`sql/016-news-image-without-text.sql` antes de desplegar esta revisión: ajusta
una restricción de Noticias y no modifica las publicaciones que ya existen.
