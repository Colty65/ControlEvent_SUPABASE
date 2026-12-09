# CE v6.1 — Justificante TK12 en Cuadre Banco — 09/12/2026

## Síntoma
Cuadre Banco marca TK12 (Cafés Mora, 1.020,46 €) conciliado, pero al ampliar muestra "No hay foto adjunta"; Resumen Presupuestario sí muestra la imagen.

## Diagnóstico en código
`public/app/features/v24-cuadre-banco.js` usaba solo la respuesta de `/api/ticket-images?eventId=`; el visor de Resumen Presupuestario también consulta y fusiona fuentes de imagen locales existentes en `ControlEventV17CalculosFotos`. No se ha comprobado el estado real de la tabla de imágenes de Supabase.

## Modificaciones
- Relectura bajo demanda de `/api/ticket-images` cuando no encuentra el ticket, evitando usar indefinidamente una caché vacía.
- Fallback al resolvedor ya existente de Resumen Presupuestario, exclusivamente si el evento del ticket coincide con el seleccionado; usa las tiendas del detalle contable para resolver la etiqueta.
- Comparación de tickets con límites exactos para no confundir TK12 con TK120 y restricción de claves con prefijo de evento.
- Nuevo identificador de versión de script en `public/index.html` para evitar cargar el JavaScript anterior desde caché.
- El resto de CE queda como estaba, incluidos saldos, importes, asociaciones y datos de Supabase.

## Pruebas
- `node --check public/app/features/v24-cuadre-banco.js`: OK.
- `node tests/ce-tk12-photo-lookup.cjs`: 6/6.
- ZIP completo: prueba de integridad OK, sin `.env`.
- PENDIENTE: prueba real en Vercel/Supabase y verificación visual con TK12 de Cafés Mora. No se garantiza que una fotografía existente solo en caché local sea visible desde otros dispositivos: en ese caso sería necesario revisar su persistencia en Supabase Storage y `ce_ticket_images`.

## Publicación
Conserva una copia del commit de producción anterior. Copia el contenido de este ZIP en el repositorio de GitHub Desktop (sin sustituir `.git`) y verifica cambios. Solo deberían aparecer `public/app/features/v24-cuadre-banco.js`, `public/index.html`, este README y la prueba nueva. Después commit y push; Vercel debe indicar Ready.
