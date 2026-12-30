# Japón 2027

Planificador de viaje estático en GitHub Pages. Abre `index.html` o sirve la carpeta con un servidor HTTP.

## Guardado y deshacer

Todos los cambios cotidianos (noches, fechas, orden de ciudades, notas, hoteles, vuelos, transportes y sitios) se aplican y guardan automáticamente en `localStorage` o en el servidor compartido. Un indicador discreto en la cabecera muestra el estado (`✓ Guardado`, `Guardando…` o error con acción para exportar/reintentar).

Las acciones reversibles —incluida la eliminación de ciudades o sitios— permiten recuperar los datos y relaciones asociadas con «Deshacer». El historial y la comparación de versiones están disponibles en el menú «Mi viaje» → «Historial de cambios». Al importar una copia `.json` se muestra un resumen breve antes de «Sustituir viaje».

## Cotizaciones

Cada importe guarda fechas, ocupación, unidad, moneda, fuente y fecha de captura. Si cambian las fechas o el número de viajeros, el importe se conserva como referencia provisional con el aviso «Precio de otras fechas» y acceso directo a «Actualizar precio». Los detalles completos (fuente, impuestos, desglose y ocupación cotizada) se muestran de forma desplegable en «Detalles del precio».

El cliente interpreta enlaces y texto pegado. Booking y Airbnb pueden bloquear la consulta directa desde el navegador; cuando ocurre, se indica «No pudimos obtener el precio» con acceso directo a «Añadir precio».

## Servidor opcional

Requiere Node.js 24, almacenamiento persistente para `server/japon.sqlite` y salida HTTPS hacia los dominios permitidos. Ejecutar `node server/server.mjs` desde la raíz. Escucha en `127.0.0.1:8791`. Sirve esta misma aplicación con `/api/info` para lectura pública de metadatos y `/api/trip` para guardar el viaje compartido. Desplegar detrás de un proxy HTTPS con autenticación para el grupo.

## Comprobaciones

Ejecutar `node tests/regression.cjs` desde la raíz del proyecto para comprobar persistencia automática tras recarga, recuperación completa con Deshacer, cotización fija con aviso tras cambiar noches, enlaces de Booking actualizados, identidad de paradas repetidas, asociación de trayectos al reordenar, flujo de importación con confirmación única, manejo de fallo de almacenamiento, renderizado de todas las pantallas y validación de servidor.
