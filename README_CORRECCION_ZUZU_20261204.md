# ControlEvent v6.1 — corrección crítica de arranque de Zuzu (04/12/2026)

## Error reproducido mediante la traza de producción
`Cannot access 'state' before initialization`. El método `runZuzuV6Agent` invocaba la función `ceDirectConversationQuery({userPrompt,state,...,started,...})` **antes** de declarar `state` y `started` con `const`.

## Corrección
Se adelanta la inicialización de `started`, `model` y `state` para que la consulta directa se ejecute después de tener esas variables disponibles. No se altera la lógica de las consultas ni los datos persistidos.

## Pruebas ejecutadas
- `node --check services/event-ai.service.js`: correcto.
- `node tests/test-zuzu-startup-order-20261204.cjs`: correcto.
- `node tests/test-zuzu-identity-dossier-20261202.cjs`: 5/5 correcto (prueba aislada).
- `node tests/test-donaciones-color-grupo-20261202.cjs`: 7 verificaciones correctas.
- Importación completa de `event-ai.service.js`: **no ejecutable aquí**, falta `@supabase/supabase-js` (dependencias `node_modules` no presentes).
- No se ha conectado a Supabase, Gemini o Vercel, ni probado con datos reales.

## Comprobación al desplegar
1. Comprobar que Vercel marca Ready.
2. En Zuzu: «¿Cómo me llamo?» y «Dame información de este evento».
3. Verificar que la traza **no** dice `Cannot access 'state' before initialization`.
4. Buscar a Pocholo y pedir compras o donaciones para comprobar la ruta directa.
5. Si persiste cualquier fallo, descargar la nueva traza y revisar el error concreto.

## Seguridad
ZIP sin `.env`, `.git` ni `node_modules`. Se conservan las variables de Vercel.
