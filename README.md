# WhatsApp Sound Sticker Studio

Estudio local en español para combinar cualquier imagen, animación o video con voz, música o efectos de sonido. Cada proyecto puede tener su propio personaje, colección y etiquetas. Funciona como extensión de escritorio Manifest V3 y abre una pestaña dedicada.

## Versión 1.0.9

Al armar la captura se pausa el reel: vuelve a Instagram y pulsa reproducir cuando estés listo. El contador recibe el estado real del grabador; no comienza al pulsar el botón de Studio. Pausar, buscar o cargar el video pausa también la grabación. Finaliza tras 15 segundos de reproducción o al terminar el video. Se cancela tras dos minutos de espera total.

## Contador visible (1.0.8)

La captura muestra un panel visible: preparando reproductor, contador de grabación de 0 a 15 segundos y preparación del video para el editor. El contador comienza cuando el reproductor confirma que está grabando. El panel se retira al terminar o fallar.

## Captura sin interfaz (1.0.7)

**Capturar solo el reel con audio (15 s)** graba las pistas del reproductor seleccionado, no los píxeles de la pantalla. No incluye menús, comentarios ni botones de Instagram. Las marcas incrustadas en el video permanecen. Usa Buscar reels abiertos y selecciona un reel antes de capturar. Se graba desde su posición actual; no cambies de reel. Se restauran el volumen, silencio y pausa al terminar. Si el origen impide capturar las pistas, se informa del error. Verificado en Chrome con video y audio de prueba y un panel superpuesto; pendiente validar en la sesión real de Instagram.

## Corrección de grabaciones (1.0.6)

Corrige las grabaciones WebM sin duración que se convertían en un solo fotograma. La duración se resuelve antes de editar o convertir; si no se puede determinar, se muestra un error. La vista previa de video usa reproducción continua en lugar de buscar cada fotograma. Para corregir un sticker ya guardado, abre Editar copia y vuelve a crearlo desde el video original. Verificado con una grabación generada en Chrome y fotogramas de colores distintos; pendiente comprobar el reel concreto del usuario.

## Importación de Instagram (1.0.5)

En Inicio, usa **Buscar reels abiertos**, concede acceso opcional a Instagram, selecciona la pestaña y pulsa **Importar reel seleccionado**. Abre previamente el enlace del reel en el mismo Chrome y reprodúcelo. Se intenta importar el archivo visible (máximo 32 MB); streams fragmentados, restricciones de acceso o audio separado pueden impedirlo. No se consulta una API privada ni se piden credenciales.

Como alternativa, usa **Capturar solo el reel con audio (15 s)** después de seleccionar el reel. El resultado se abre en el editor para escuchar, recortar y confirmar su creación; no se envía automáticamente.

## Recorte y difuminado (1.0.4)

Activa **Revisar marca de agua antes de convertir el video** en Inicio para abrir la vista previa. En el editor puedes **recortar** (conservar el rectángulo indicado) o **difuminar** una zona del video. Las coordenadas se expresan como porcentajes del original. Revisa distintos momentos con el cursor: la zona es fija, no detecta ni sigue automáticamente la marca de TikTok. El audio original se conserva. Los ajustes quedan guardados para editar la copia.

## Conversión directa de video (1.0.3)

En **Inicio → Convertir video en sticker con audio**, selecciona un MP4, WebM o MOV compatible. Studio usa la imagen y el sonido original, convierte y guarda el sticker en la biblioteca. Los videos de más de 15 segundos se abren en el editor para elegir el tramo. También puedes convertir un video ya importado desde su tarjeta. No envía mensajes automáticamente.

## Corrección de envío 1.0.2

Permite intentar el envío confirmado desde Studio aunque el editor de WhatsApp indique que la creación con audio está deshabilitada o no pueda confirmarse. Se conservan la confirmación del destinatario, la comprobación del audio en el mensaje y el acuse del servidor.

Descarga [WhatsApp-Sound-Sticker-Studio.zip](https://github.com/carlosyairlarracilla/sound-sticker-studio/releases/tag/v1.0.4) desde los archivos de la release. El paquete `Sound-Sticker-Studio-1.0.4-Chrome-Store.zip` es para subir a Chrome Web Store y contiene `manifest.json` en la raíz.

Para actualizar una instalación local, respalda tu biblioteca, reemplaza los archivos en la misma carpeta y pulsa **Recargar** en la extensión. Cierra y vuelve a abrir Studio.

## Instalar en Windows

1. Extrae todo el ZIP en una carpeta que puedas conservar.
2. Abre `chrome://extensions` en Chrome o `edge://extensions` en Edge. Activa **Modo de desarrollador**.
3. Pulsa **Cargar extensión sin empaquetar** o **Cargar descomprimida**. Selecciona **studio**, la carpeta que contiene `manifest.json`.
4. Abre **WhatsApp Sound Sticker Studio** desde el menú de extensiones. No requiere Node, Python, suscripción ni clave de API para usarlo.

## Crear un sticker

1. En **Inicio**, arrastra un ZIP, WASTICKERS, GIF, WebP, APNG, PNG, JPG o video, y uno o más audios. El panel acepta archivos múltiples. Los formatos de audio incluyen MP3, WAV, Ogg, Opus, AAC y M4A. La lectura de MP4, WebM y MOV depende del códec disponible en el navegador.
2. Pulsa **Editar** en una imagen o un video y selecciona el audio en **Editor multimedia**. Para usar la voz que ya contiene un video, selecciona **Audio original del video**. Con audio externo puedes mezclar el original con el control de volumen adicional, inicialmente a cero.
3. Elige el inicio y duración de ambos tramos y el retraso del audio. La duración final determina el lienzo de tiempo de la composición. La velocidad afecta la animación. Usa **Escuchar montaje**, la forma de onda y el cursor para comprobar la sincronía antes de guardar. El subtítulo es una línea fija.
4. Escribe un nombre, una colección y etiquetas. **Crear y guardar sticker** codifica WebP animado y Ogg/Opus y los guarda en la biblioteca local. En **Editar copia** puedes guardar otra versión.
5. En **Mi biblioteca**, agrégalo a la cola. Abre **WhatsApp**, vincula WhatsApp Web normalmente, selecciona **Mi propio chat** y pulsa **Comprobar sesión**. Revisa el destino antes de confirmar cada envío.

Para el caso de Bodoque, importa tu ZIP/WASTICKERS y los siete MP3 en el primer paso. Para Gojo, una reacción familiar u otro personaje, importa sus propios archivos y escribe otro nombre de colección. El estudio no incluye ni genera las voces o los personajes. Los nombres y las duraciones sirven para sugerir asociaciones, que siempre puedes cambiar.

## Buscar y exportar

El buscador consulta los recursos locales y Wikimedia Commons. Muestra resultados que coinciden con formatos admitidos, su fuente y su licencia. Tenor, GIPHY, MyInstants y la búsqueda de Sticker.fan se abren en pestañas externas. Para incorporar material descargable, importa el archivo o pega su URL HTTPS directa. El navegador pide permiso para el dominio al usar una URL. Los enlaces con redirecciones requieren la URL final. Las políticas de GIPHY restringen el almacenamiento local de recursos de su API y Tenor dejó de aceptar clientes nuevos.

En **Mi biblioteca**, WebP conserva la imagen y Ogg conserva el sonido. El ZIP editable agrupa ambos y sus fuentes. El MP4 combina imagen y sonido para reproductores de video y usa el códec disponible en Chromium. GIF usa una paleta de 256 colores. En **Colecciones**, WASTICKERS visual exporta grupos de 3–30 WebP animados de 512 px, máximo de 500 KB y 10 s por elemento. La compatibilidad con cada importador móvil requiere comprobación. Para conservar el audio y la edición usa el respaldo propio ZIP. Importa el ZIP desde Inicio para restaurarlo.

## Envío y diagnóstico

El adaptador utiliza funciones internas, sujetas a cambios de WhatsApp. La disponibilidad del editor se muestra como información y no bloquea el transporte. Si está deshabilitada o no se puede confirmar, Studio advierte al usuario y permite intentar el envío tras confirmar el destinatario. Los errores reales de WhatsApp se muestran y el sticker permanece en la cola si el envío no se confirma. Las opciones de la cuenta se consultan en modo lectura. La creación en Web y la reproducción en el teléfono requieren comprobaciones distintas. El proyecto de referencia advierte que el uso de herramientas no oficiales puede implicar restricciones de cuenta.

| Síntoma | Qué comprobar |
|---|---|
| Falta el manifiesto | Selecciona la subcarpeta studio descomprimida. |
| Pide vincular el teléfono | Abre WhatsApp Web, escanea el QR en dispositivos vinculados y espera a que cargue. |
| Editor con audio deshabilitado | Pulsa Revisar y enviar y confirma el intento desde Studio. No es necesario activar el editor nativo. |
| Módulos incompatibles o rechazo de WhatsApp | Conserva tu ZIP editable y revisa el error. Puedes exportar los medios localmente mientras la integración esté indisponible. |
| Archivo incompatible | Prueba el original en el navegador. MOV y AAC dependen del códec y del contenedor. |
| Audio silencioso | Revisa el tramo, el volumen y el retraso. Escucha la previsualización y el Ogg exportado. |
| Resultado incierto | Revisa primero tu chat. La cola requiere una nueva confirmación para reintentar. |
| WhatsApp confirma el mensaje | Abre tu propio chat en el iPhone, toca el sticker, guárdalo como favorito y reenvíalo desde favoritos a tu chat. Comprueba otra vez el sonido. |

**Validación de la 1.0.2.** El usuario confirmó que el envío funciona en su sesión real después de esta corrección. Esto no confirma por separado la reproducción en todos los dispositivos, el guardado en favoritos ni el reenvío con sonido; esas comprobaciones siguen pendientes.

## Código y pruebas

El código instalable y las fuentes coinciden. La extensión usa módulos JavaScript nativos, IndexedDB, WebCodecs, Web Audio, canvas y MediaRecorder. Las herramientas de construcción y las pruebas usan bibliotecas estándar.

- `npm test` ejecuta pruebas unitarias y de integración con un cliente de WhatsApp simulado. Requiere Node 22 o superior.
- `npm run test:browser` abre un perfil temporal y sirve el estudio en loopback para comprobar creación WebP/Opus, SHA-256, GIF, MP4 y persistencia. Configura `STUDIO_BROWSER` con la ruta de Edge para repetir la prueba allí.
- `npm run build` valida JavaScript, referencias locales, pruebas y contenido del ZIP. Requiere Python 3.10+ y Node 22+.
- Las 27 pruebas de Node se ejecutaron satisfactoriamente. El navegador de prueba en este entorno de Windows terminó al iniciar su proceso de diagnóstico antes de completar la suite. La verificación gráfica y en dispositivos sigue pendiente.
- Las opciones de red requieren internet. El procesamiento de los medios, la biblioteca y los respaldos se mantienen en el equipo. La base local pertenece al perfil y a la extensión. Exporta un respaldo antes de desinstalar.

Consulta **ARQUITECTURA.md** para los componentes, los límites, los proyectos revisados y la licencia.

La importación de Instagram tiene pruebas simuladas de selección, formato, límites y errores. La descarga y captura de un reel real requieren comprobación en la sesión del usuario. La conversión y el editor se verificaron en Chrome.
