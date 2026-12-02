# CE v6.1 — Corregir LG=0 en informe integral de Zuzu — 02/12/2026

## Causa
El informe integral recién añadido leía `state.lgs` y `state.hitos` sin cargarlos previamente. La captura PDF de Zuzu registró `tasks:0` a pesar de que existen LG en el evento. La consulta habitual de gestión usa `listAllHitosState()`.

## Cambio
- Únicamente al solicitar un informe integral con evento seleccionado, carga Hitos y LG mediante `listAllHitosState()` si aún no están disponibles en el estado.
- Filtra por el ID del evento y calcula LG cumplidas/pendientes y Hitos por separado, sin mezclar eventos.
- Usa la misma información en texto, gráfica y tabla.
- Si la consulta falla, reporta **información no disponible**; no afirma `0 LG` ni genera una gráfica engañosa. Deja una advertencia en la traza.
- La lectura no escribe en Supabase ni agrega llamadas a Gemini.

## Instalación
Para GitHub Desktop, copiar `services/event-ai.service.js` dentro del repositorio `ControlEvent_SUPABASE`, conservando la carpeta `services` y sustituyendo únicamente ese archivo. Verificar que **solo** aparece modificado `services/event-ai.service.js`. No incluir `.env`. Commit y Push a `main` para desplegar en Vercel.

## Pruebas
- `node --check services/event-ai.service.js`
- `node scripts/v6-1-integral-report-regression.cjs`
- `node scripts/v6-1-integral-lg-regression.cjs`
- Ambas pruebas pasan en entorno local y verifican el conteo por evento y la indisponibilidad no convertida en cero.

## Validación pendiente
Con datos reales, pedir el informe integral para V Jornada Solidaria vs ELA y cotejar el número de LG y su estado con la pantalla de gestión. Confirmar que no haya errores en logs Vercel. No se ha conectado a la base Supabase de producción durante esta preparación.

## Seguridad
El paquete de parche no incluye credenciales. No subir `.env` a GitHub.
