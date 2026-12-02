# ControlEvent v6.1 — Informe integral de Zuzu — 02/12/2026

## Motivo
La solicitud «QUIERO UN INFORME CON GRAFICAS. DAME DETALLES DE TODO TIPO...» devolvía prácticamente solo el Cuadre Banco. La ruta de decisión de Zuzu v6 procesa un único FETCH por turno, por lo que un informe transversal no disponía de toda la información necesaria.

## Cambio incorporado
- Nueva ruta **específica para informes completos** en `services/event-ai.service.js`. Solo se activa cuando se solicita un informe amplio (por ejemplo, informe con gráficas, integral, completo, o que enumere varias áreas). Las demás preguntas siguen utilizando Zuzu v6 habitual.
- Datos derivados de `compactState` (cálculos económicos CE), de líneas de compras/donaciones, LG/hitos, colaboradores y la fotografía de Cuadre Banco ya obtenida por la ruta existente.
- Capítulos: resumen ejecutivo económico, ingresos, compras y tickets, donaciones y entregas, destinos, LG/hitos, conciliación, documentación y pendientes.
- Gráficas y tabla materializadas en los campos de salida `charts` y `tables` que ya admite CE.
- Reporte sin escrituras. No requiere variables nuevas ni SQL de migración.
- La ruta de informes no efectúa llamadas a Gemini. La consulta habitual de Cuadre Banco **sí continúa** antes de ensamblar el informe, igual que antes: no se afirma reducción verificada del consumo de CPU Vercel.

## Limitaciones explícitas
- **No** se ha probado aún la salida en el navegador Vercel/Supabase real. La interfaz debe verificarse allí.
- Los números de tickets corresponden a **identificadores presentes en líneas de compra**; no equivalen a recuentos de imágenes físicas ni certifican archivos almacenados. El informe lo aclara.
- Si faltan datos documentales o bancarios no se presentan como ceros confirmados.
- Los gráficos son agregados para el evento activo, no una descarga PDF automática.
- Las dos rutas IA existentes de decisión y síntesis no cambian para solicitudes ordinarias.
- Parte del histórico de tests v6 incluido en el proyecto falla antes y después por expectativas anteriores; la nueva prueba focalizada supera.

## Pruebas ejecutadas
- `node --check services/event-ai.service.js` — OK.
- `node scripts/v6-1-integral-report-regression.cjs` — OK, con estado sintético y comprobación de ausencia de mutaciones.
- `node scripts/v6-1-core-adapter-no-hardcode-audit.cjs` — OK.
- `node scripts/v6-1-final-closure-regression.cjs` — 6/14 (no atribuir estos fallos a esta modificación sin comparar baseline).

## Despliegue
En GitHub Desktop seleccionar `ControlEvent_SUPABASE`, rama `main`, y Fetch origin. Copiar el archivo `services/event-ai.service.js` del parche a la misma ruta del repositorio. El script de pruebas es opcional, pero aconsejable. Revisar la lista de cambios, especialmente que **no haya `.env`**, antes de Commit y Push origin. La actualización disparará Vercel producción si la integración Git está configurada como antes.

## Comprobación funcional en producción
1. Seleccionar «V Jornada Solidaria vs ELA» y solicitar: «Quiero un informe integral con gráficas de compras, donaciones, ingresos, tickets, LG y conciliación bancaria».
2. Comprobar que aparecen capítulos 1–9, una tabla y cuatro o cinco gráficas según disponibilidad de snapshot bancario.
3. Contrastar importes de ingresos/compras/donaciones con los paneles CE; comparar conciliación con Cuadre Banco.
4. Preguntar por un dato puntual y verificar que continúa respondiendo por la vía habitual.
5. Medir consumos CPU en Vercel; no deducirlo del ruido del ordenador.
