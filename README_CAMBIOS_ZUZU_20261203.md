# Control Event v6.1 — Zuzu, primera corrección controlada (03/12/2026)

**Base exclusiva:** `ControlEvent_v6_1_COMPLETO_DONACIONES_COLOR_CACHE_20261202.zip`.
La REV3 de Codex NO ha sido utilizada como base ni integrada.

## Qué se ha cambiado

- `services/event-ai.service.js`: una ruta de consultas directas, de solo lectura, se ejecuta **antes** del Cuadre Banco y Gemini para determinadas preguntas frecuentes que anteriormente fallaban.
- `services/zuzu-direct-intent.service.js`: clasificador focalizado, sin nombres propios hardcodeados, que detecta identidad, personas, referencias conversacionales y listados sencillos.
- Continúan intactos el informe integral, el dossier canónico existente de personas, el cálculo contable y las funcionalidades de UI. Se conservan las mejoras de color de donaciones de la base.
- El dossier resuelve personas individuales **y fichas conjuntas** mediante `v26ResolvePersonFamily` y `v26ToolPersonDossier` existentes; NO impone un único ID a las consultas de personas.
- Las preguntas «dime compras», «dime donaciones», «dime ingresos» y «quiénes no han ingresado» devuelven tablas reales del evento seleccionado, no promesas de tablas futuras. Donaciones incorporan donante y situación de entrega.
- Las listas se muestran en páginas de 40 registros: escribir `siguiente`, `anterior` o `pagina 2`. La respuesta conserva el estado necesario para la página siguiente.
- La referencia de una persona continúa en la pregunta inmediatamente posterior; se permite cambiar de sujeto expresamente.
- Las preguntas de historia, comparación o tiempo siguen su mecanismo anterior: este cambio no pretende simular una solución a esas peticiones.

## Seguridad y alcance

Sin nuevas escrituras a Supabase, migraciones, dependencias ni variables de entorno. No se incluye `.env`. La identidad leída de la sesión utiliza el mecanismo ya presente en la versión base, que **no constituye una nueva validación de autenticación en servidor**.

## Despliegue

1. Guardar copia de la versión desplegada y, preferiblemente, crear rama/commit de respaldo.
2. Abrir la copia limpia del repositorio en GitHub Desktop, rama `main`.
3. Copiar el contenido de ESTE ZIP dentro de la raíz del repositorio, conservando `.git`.
4. Confirmar que no aparecen `.env` ni secretos en Changes.
5. Hacer Commit y Push; comprobar que Vercel termina en Ready.
6. Verificar: identidad; Pocholo con sus fichas conjuntas y eventos; «dime las compras/donaciones/ingresos»; «siguiente»; una consulta normal de Cuadre Banco y el informe integral.

## Limitaciones

No se han consultado datos reales de Supabase ni ejecutado el servicio completo con Gemini/Vercel. No afirmar que Pocholo tiene un número concreto de eventos ni que todas las respuestas conversacionales complejas están resueltas. Las consultas sobre eventos autorizados dependen de la política de acceso existente: NO se ha auditado ni reemplazado la autenticación del proyecto.
