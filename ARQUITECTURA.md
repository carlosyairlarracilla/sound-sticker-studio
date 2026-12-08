# Arquitectura y compatibilidad

## Recorrido de un proyecto

La acción del navegador abre studio.html. app.js conecta navegación, biblioteca, búsqueda y editor. La interfaz admite cualquier personaje y permite reasociar recursos y crear colecciones. Los objetos importados y los resultados se almacenan en IndexedDB. SHA-256 identifica duplicados de archivos y de montajes codificados. Los originales se conservan para editar y respaldar.

| Componente | Responsabilidad |
|---|---|
| media.js | Decodificar imágenes animadas con ImageDecoder y video mediante el reproductor del navegador. Componer cuadros, escala, recorte, posición, repetición, subtítulos y mezcla de audio a 48 kHz. |
| vendor/convert.js | Utilidades de codificación Opus, contenedor Ogg, animación WebP y EXIF. |
| exports.js y packs.js | GIF de paleta fija, MP4 grabado en tiempo real y paquete visual para importadores WASTICKERS. Mantén la pestaña visible durante la exportación de MP4. |
| validate.js y zip.js | Firma de medios, directorio ZIP, descompresión limitada, rutas relativas y CRC. Se rechazan cifrado y métodos distintos de almacenar y DEFLATE. |
| storage.js | IndexedDB con almacenes para fuentes y montajes, identificadores por contenido y coincidencia de nombres. |
| wa-client.js | Selección de pestaña, comprobación de cuenta, destino, envío individual y comprobación de acuse. |
| vendor/wa.js y transport-init.js | Adaptador experimental de módulos internos de WhatsApp, que solo se carga al enviar. No persiste credenciales ni registros del chat. |

El estudio limita cada montaje a 15 segundos por consumo local. Prueba resoluciones desde 512 px y reduce tamaño, cuadros por segundo y calidad para mantener cada medio bajo un millón de bytes. El presupuesto procede de observaciones de la implementación comunitaria y puede cambiar. Se fija un máximo de 32 MiB por medio importado, 96 MiB por archivo ZIP y 128 MiB descomprimidos por paquete. Los límites de WASTICKERS se comprueban aparte. El MP4 representa el montaje en fondo oscuro; la exportación WebP admite transparencia.

## Protocolo y referencias consultadas

- El repositorio oficial de WhatsApp contiene ejemplos BSD para paquetes móviles de iOS y Android. No se identificó allí una interfaz pública para enviar el mensaje de audio desde una sesión de WhatsApp Web. [WhatsApp/stickers](https://github.com/WhatsApp/stickers)
- El estudio comunitario de Shirtep describe dos medios en un mensaje. El EXIF del WebP registra el hash del audio y el mensaje de sticker incluye una referencia al audio cifrado. También documenta diferencias entre habilitación para crear y para consumir. Este proyecto usa la sesión vinculada, exige una respuesta positiva de creación, confirma el destino y espera el acuse de servidor. El usuario valida la reproducción en su dispositivo. [Notas técnicas](https://github.com/Shirtep/WA-audio-stickers/blob/288239f827036476d786f1d330b448384b8497e7/docs/como-funciona.md)
- Sticker Sound Studio anuncia conversión local, exportación WebP y Ogg y envío en un panel de WhatsApp Web. Su página presenta diez segundos de audio como límite de su producto. Se revisó su descripción pública. [Sticker Sound Studio](https://stickersound.app/)
- La ficha de Sonoro anuncia mezcla local de GIF, imagen o video y audio, recorte y envío al chat abierto. La ficha no publica un contrato de protocolo ni otorga una licencia de reutilización del código. [Sonoro](https://chromewebstore.google.com/detail/gnmkgilakbbidhpabepidobgomjgndjo)
- Los catálogos comerciales tienen condiciones propias. [GIPHY](https://developers.giphy.com/docs/api/best-practices/) · [Tenor](https://developers.google.com/tenor/guides/quickstart)

## Atribución

Required Notice: Copyright Shirtep (https://github.com/Shirtep/WA-audio-stickers)

Los archivos vendor/convert.js, vendor/i18n.js y partes de vendor/wa.js derivan de la revisión 288239f827036476d786f1d330b448384b8497e7 de WA-audio-stickers, bajo PolyForm Noncommercial 1.0.0. Se incluye la licencia completa en studio/vendor/LICENSE.md. Se expusieron funciones del codificador y se redujo el adaptador al flujo de envío. Se excluyeron las modificaciones de opciones de cuenta, la interceptación del registro, el registro persistente y el diálogo de reenvío. Esta distribución está destinada al uso personal no comercial.
