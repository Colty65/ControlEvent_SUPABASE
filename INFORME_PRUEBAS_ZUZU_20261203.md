# Pruebas de Zuzu — 03/12/2026

| Prueba | Resultado |
|---|---|
| `node --check services/event-ai.service.js` | OK |
| `node --check services/zuzu-direct-intent.service.js` | OK |
| `node scripts/ce-direct-zuzu-regression.mjs` | OK — 25 comprobaciones |
| `node scripts/ce-direct-zuzu-adapter-test.mjs` | OK — 18 aserciones con datos sintéticos, incluyendo fichas conjuntas, memoria de un turno y paginación |
| `node tests/test-zuzu-identity-dossier-20261202.cjs` | OK — 5/5 |
| `node tests/test-donaciones-color-grupo-20261202.cjs` | OK — 7 comprobaciones |
| `node scripts/v6-conversation-first-regression.mjs` | **7/12; no supera la batería legada**. Incluye expectativas de versiones y prompts anteriores y requiere revisión individual; NO debe confundirse con prueba superada. |
| Test de integración conectado a Supabase/Gemini | No realizado: credenciales reales no disponibles |
| Rendimiento / Fluid Active CPU de Vercel | No medido |

**Qué garantizan los tests nuevos:** clasificación de expresiones concretas reportadas, paso del contexto en turnos sucesivos, generación de tablas, separación de la ruta bancaria, ausencia de llamadas a Gemini en la ruta directa, y paginación de 45 compras sintéticas.

**Qué NO garantizan:** integridad de todas las autorizaciones, correspondencia de todas las personas reales de la base de datos, respuesta de Gemini en rutas no intervenidas, ni velocidad en dispositivos físicos.
