# ControlEvent v6.1 — Zuzu conversacional + donaciones por entrega
Fecha: 02/12/2026

## Base
Paquete completo ControlEvent_v6_1_COMPLETO_ZUZU_LG_REALES_20261202.zip.
Incluye las correcciones anteriores de informes integrales y LG, y el parche de agrupación de donaciones por situación de entrega del 02/12/2026.

## Cambios nuevos
- En la agrupación de donaciones, una fila de tienda/socio/otros se presenta en rojo si al menos una línea sigue Supuesta o Comprometida. En negro solo si todas constan Entregadas. No se modifica la base de datos.
- Zuzu reconoce preguntas inequívocas sobre el nombre del usuario desde la sesión autenticada. Si solo existe un identificador de acceso, evita inventar un nombre.
- Zuzu resuelve preguntas directas sobre historial/información de una persona con alias inequívoco mediante el catálogo de personas y sus apodos. Emite una consulta del dossier canónico en todos los eventos, incluyendo ingresos, compras, donaciones y gestión; no se limita al evento seleccionado.
- El compilador conversacional recibe instrucciones más precisas sobre continuidad, correcciones de contexto, narración con descripción/LG y meteorología. Las previsiones deben sustentarse en fuente externa y localidad verificada, sin inventar cifras.

## Archivos de producción modificados respecto de la base
- services/event-ai.service.js
- public/app/features/v17-hotfix-calculos-fotos-ingresos-style.js (del parche de colores)

## Pruebas ejecutadas
- `node --check services/event-ai.service.js`: OK
- `node --check public/app/features/v17-hotfix-calculos-fotos-ingresos-style.js`: OK
- `node tests/test-zuzu-identity-dossier-20261202.cjs`: 5/5 casos unitarios aislados OK
- `node tests/test-donaciones-color-grupo-20261202.cjs`: 7 verificaciones OK
- Integridad ZIP: OK

## Limitaciones importantes
- No se ejecutó el servidor completo ni sus pruebas de integración por falta de dependencias de Node instaladas en este entorno.
- No se accedió a Supabase real ni a Gemini, por lo que la resolución efectiva del alias "Pocholo", la continuidad en varios turnos, la redacción creativa y las previsiones deben comprobarse en producción.
- No se han modificado esquemas, asociaciones, credenciales ni datos de Supabase.
- La mejora sobre historias y meteorología es una corrección de instrucciones/selección de herramientas, no una nueva fuente meteorológica. No garantiza aún que una petición mixta produzca una narración extensa.

## Despliegue
1. Conservar una copia del commit actual.
2. Clonar o actualizar `Colty65/ControlEvent_SUPABASE` rama `main`.
3. Sustituir su contenido de trabajo por esta versión completa, SIN copiar ni publicar `.env` ni eliminar `.git`.
4. Confirmar que GitHub Desktop no incluye `.env`, claves ni ficheros de pruebas con secretos.
5. Commit y Push origin, y comprobar en Vercel el despliegue Production Ready.
6. Probar: ¿cómo me llamo?; historial de Pocholo; seguimiento 'es colaborador de otros eventos'; relato apoyado en descripción/LG; tiempo del día 05/12 con fuente verificable; colores de un donante con estado mixto.

La aplicación se debe desplegar sobre el mismo proyecto Vercel; no cambiar las variables de entorno salvo necesidad identificada.
