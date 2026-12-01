---
trigger: always_on
---

# Privacidad

- Las fotos y textos del usuario se quedan en su dispositivo. Ninguna petición de red lleva imágenes ni el contenido del tablero.
- Al importar una foto se reduce a un tamaño razonable en el navegador y se descarta el EXIF. Al exportar, el archivo no contiene metadatos de ubicación.
- El estado se guarda en IndexedDB (imágenes) y localStorage (diseño). Hay una opción visible para borrar todo.
- Sin cookies de seguimiento ni píxeles de terceros. Si se añade analítica, debe ser sin cookies y estar descrita en la política de privacidad.
- Las fuentes se alojan en el propio proyecto.
- Las pruebas usan imágenes de ejemplo incluidas en `fixtures/`, nunca fotos reales de nadie.
